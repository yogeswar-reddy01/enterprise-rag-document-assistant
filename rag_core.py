from __future__ import annotations

import hashlib
import os
from pathlib import Path

from dotenv import load_dotenv
from pydantic import BaseModel, Field
from langchain_core.documents import Document
from langchain_core.prompts import ChatPromptTemplate
from langchain_community.document_loaders import (
    Docx2txtLoader,
    PyPDFLoader,
    TextLoader,
)
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from langchain_chroma import Chroma

load_dotenv()

if os.getenv("GEMINI_API_KEY") and not os.getenv("GOOGLE_API_KEY"):
    os.environ["GOOGLE_API_KEY"] = os.environ["GEMINI_API_KEY"]

CHROMA_DIR = os.getenv("CHROMA_PERSIST_DIR") or os.getenv("CHROMA_DIR", "./chroma_db")
COLLECTION_NAME = "enterprise_docs"
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "models/gemini-embedding-001")
LLM_MODEL = os.getenv("LLM_MODEL", "gemini-3.5-flash-lite")

ROLE_PERMISSIONS: dict[str, list[str]] = {
    "Employee": ["General"],
    "HR": ["HR", "General"],
    "IT": ["IT", "General"],
    "Finance": ["Finance", "General"],
    "Admin": ["HR", "IT", "Finance", "General"],
}

LOADERS = {
    ".pdf": PyPDFLoader,
    ".docx": Docx2txtLoader,
    ".txt": lambda p: TextLoader(p, encoding="utf-8"),
}


def _require_key() -> None:
    if not os.getenv("GOOGLE_API_KEY"):
        raise RuntimeError("GEMINI_API_KEY is not set. Add it to your .env file or hosting dashboard.")


def load_and_chunk(
    file_path: str,
    department: str,
    document_id: str | None = None,
    chunk_size: int = 1000,
    chunk_overlap: int = 150,
) -> list[Document]:
    """Load a document and split it into searchable chunks."""
    path = Path(file_path)
    ext = path.suffix.lower()
    if ext not in LOADERS:
        raise ValueError(f"Unsupported file type: {ext}. Use one of {list(LOADERS)}")

    raw_docs = LOADERS[ext](str(path)).load()

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    chunks = splitter.split_documents(raw_docs)

    if not document_id:
        h = hashlib.sha256(department.encode() + path.read_bytes())
        document_id = h.hexdigest()[:32]
    for i, chunk in enumerate(chunks):
        page = chunk.metadata.get("page")
        chunk.metadata = {
            "department": department,
            "document_id": document_id,
            "filename": path.name,
            "page": int(page) + 1 if page is not None else -1,
            "chunk_index": i,
        }
    return chunks

def get_vectorstore() -> Chroma:
    _require_key()
    embeddings = GoogleGenerativeAIEmbeddings(model=EMBEDDING_MODEL)
    return Chroma(
        collection_name=COLLECTION_NAME,
        embedding_function=embeddings,
        persist_directory=CHROMA_DIR,
        collection_metadata={"hnsw:space": "cosine"},
    )


def ingest_document(
    file_path: str, department: str, document_id: str | None = None
) -> tuple[str, int]:
    """Chunk and store one document in the vector database."""
    if department not in {d for deps in ROLE_PERMISSIONS.values() for d in deps}:
        raise ValueError(f"Unknown department: {department}")

    vs = get_vectorstore()
    chunks = load_and_chunk(file_path, department, document_id)
    if not chunks:
        raise ValueError(f"No text extracted from {file_path}")

    doc_id = chunks[0].metadata["document_id"]
    vs.delete(where={"document_id": doc_id})
    vs.add_documents(chunks, ids=[f"{doc_id}_{c.metadata['chunk_index']}" for c in chunks])
    return doc_id, len(chunks)


def index_document(file_path: str, department: str, document_id: str | None = None) -> str:
    return ingest_document(file_path, department, document_id)[0]


def delete_document(document_id: str) -> None:
    get_vectorstore().delete(where={"document_id": document_id})

def allowed_departments(role: str) -> list[str]:
    if role not in ROLE_PERMISSIONS:
        raise ValueError(f"Unknown role: {role}. Valid: {list(ROLE_PERMISSIONS)}")
    return ROLE_PERMISSIONS[role]


def search(query: str, role: str, k: int = 5) -> list[tuple[Document, float]]:
    """Search documents available to a role and return ranked matches."""
    departments = allowed_departments(role)
    vs = get_vectorstore()

    results = vs.similarity_search_with_score(
        query,
        k=k,
        filter={"department": {"$in": departments}},
    )
    ranked = sorted(((doc, 1.0 - dist) for doc, dist in results), key=lambda x: -x[1])
    return ranked

class RAGAnswer(BaseModel):
    answer: str = Field(description="Answer grounded ONLY in the provided context.")
    answer_found: bool = Field(
        description="True only if the context actually contains the answer; false if you could not find it."
    )
    is_procedural: bool = Field(
        description="True only if the question asks how to do something (a process/how-to)."
    )
    steps: list[str] = Field(
        default_factory=list,
        description="Ordered steps. Fill ONLY when is_procedural is true; otherwise empty.",
    )


PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are an enterprise document assistant. Answer using ONLY the context "
            "below. If the context does not contain the answer, say you could not find "
            "it in the documents available to the user. For procedures, include EVERY step "
            "from the context, in order, without skipping any. "
            "Do not invent facts and do not "
            "mention sources or citations; they are attached separately.\n\n"
            "Context:\n{context}",
        ),
        ("human", "{question}"),
    ]
)


def build_citations(results: list[tuple[Document, float]]) -> list[dict]:
    citations: dict[tuple, dict] = {}
    for doc, score in results:
        m = doc.metadata
        key = (m["document_id"], m["page"])
        if key not in citations:
            citations[key] = {
                "document_id": m["document_id"],
                "filename": m["filename"],
                "department": m["department"],
                "page": m["page"] if m["page"] != -1 else None,
                "chunk_index": m["chunk_index"],
                "score": round(score, 4),
                "snippet": doc.page_content[:200],
                "text": doc.page_content,
            }
    return list(citations.values())


def generate_answer(query: str, role: str, k: int = 5) -> dict:
    """Generate a role-filtered answer with supporting citations."""
    results = search(query, role, k)

    if not results:
        return {
            "answer": "I couldn't find relevant information in the documents available to your role.",
            "is_procedural": False,
            "steps": [],
            "answer_found": False,
            "citations": [],
        }

    context = "\n\n".join(
        f"[{i}] ({d.metadata['filename']})\n{d.page_content}"
        for i, (d, _) in enumerate(results, 1)
    )

    llm = ChatGoogleGenerativeAI(model=LLM_MODEL)
    chain = PROMPT | llm.with_structured_output(RAGAnswer)
    out: RAGAnswer = chain.invoke({"context": context, "question": query})

    steps = out.steps if out.is_procedural else []
    return {
        "answer": out.answer,
        "is_procedural": out.is_procedural,
        "steps": steps,
        "answer_found": out.answer_found,
        "citations": build_citations(results) if out.answer_found else [],
    }

if __name__ == "__main__":
    import json
    import tempfile

    samples = {
        "HR": ("leave_policy.txt",
               "Leave Policy\n\nEmployees get 24 days of paid leave per year.\n\n"
               "How to apply for leave: 1. Log in to the HR portal. 2. Click 'Apply Leave'. "
               "3. Choose dates and submit. 4. Your manager approves within 2 working days."),
        "IT": ("vpn_setup.txt",
               "VPN Setup Guide\n\nTo set up VPN: 1. Install the company VPN client. "
               "2. Sign in with your work email. 3. Select the 'Corp-India' server. 4. Click Connect."),
        "Finance": ("salary_bands.txt",
                    "Confidential Salary Bands\n\nSenior engineers fall in band L5. "
                    "Band L5 annual compensation ranges are restricted to Finance."),
    }

    tmp = Path(tempfile.mkdtemp())
    for dept, (name, text) in samples.items():
        f = tmp / name
        f.write_text(text, encoding="utf-8")
        print(f"Indexed {name} ({dept}) -> {index_document(str(f), dept)}")

    print("\n--- Task 3: role filtering check ---")
    for role in ["HR", "IT", "Admin"]:
        hits = search("salary band for senior engineers", role, k=5)
        depts = sorted({d.metadata["department"] for d, _ in hits})
        print(f"{role:8} sees departments in results: {depts}")
        if role != "Admin" and "Finance" in depts:
            raise AssertionError("LEAK: Finance chunk returned to non-Finance role")

    print("\n--- Task 4: structured answers ---")
    for role, q in [("HR", "How do I apply for leave?"),
                    ("IT", "How do I set up the VPN?"),
                    ("HR", "What is the salary band for senior engineers?")]:
        print(f"\n[{role}] {q}")
        print(json.dumps(generate_answer(q, role), indent=2, ensure_ascii=False))
