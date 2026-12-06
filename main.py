from __future__ import annotations

import logging
import os
import tempfile
import threading
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import database as db
import rag_core
from rag_core import ROLE_PERMISSIONS
from seed import seed_samples

logger = logging.getLogger("doc-assistant")

ALLOWED_EXT = {".pdf", ".docx", ".txt"}
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "20"))
DEPARTMENTS = list(dict.fromkeys(d for deps in ROLE_PERMISSIONS.values() for d in deps))


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    if os.getenv("SEED_SAMPLES", "").lower() == "true":
        threading.Thread(target=seed_samples, daemon=True).start()
    yield


app = FastAPI(title="Enterprise Document Assistant", version="2.0", lifespan=lifespan)

def _cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000")
    return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX") or None,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DocumentOut(BaseModel):
    id: str
    filename: str
    department: str
    file_type: str
    upload_date: str
    chunk_count: int


class Citation(BaseModel):
    document_id: str
    filename: str
    department: str
    page: int | None = None
    chunk_index: int
    score: float
    snippet: str
    text: str = ""


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    role: str


class HistoryItem(BaseModel):
    id: int
    question: str
    role: str
    answer: str
    is_procedural: bool
    steps: list[str]
    answer_found: bool
    citations: list[Citation]
    created_at: str


class DepartmentsOut(BaseModel):
    departments: list[str]
    roles: dict[str, list[str]]


def _allowed_departments(role: str) -> list[str]:
    if role not in ROLE_PERMISSIONS:
        raise HTTPException(400, f"Unknown role '{role}'. Valid roles: {list(ROLE_PERMISSIONS)}")
    return ROLE_PERMISSIONS[role]


def _history_scope(role: str) -> str | None:
    allowed = _allowed_departments(role)
    return None if set(allowed) >= set(DEPARTMENTS) else role

@app.post("/api/documents/upload", response_model=DocumentOut, status_code=201)
def upload_document(file: UploadFile = File(...), department: str = Form(...)):
    """Upload and index a document."""
    if department not in DEPARTMENTS:
        raise HTTPException(400, f"Unknown department '{department}'. Valid: {DEPARTMENTS}")

    filename = Path((file.filename or "").replace("\\", "/")).name
    ext = Path(filename).suffix.lower()
    if not filename or ext not in ALLOWED_EXT:
        raise HTTPException(415, f"Unsupported file type. Allowed: {sorted(ALLOWED_EXT)}")

    limit = MAX_UPLOAD_MB * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"File too large (max {MAX_UPLOAD_MB} MB)")
    if not data:
        raise HTTPException(400, "Uploaded file is empty")

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        path = Path(tmp) / filename
        path.write_bytes(data)
        try:
            doc_id, chunk_count = rag_core.ingest_document(str(path), department)
        except ValueError as error:
            raise HTTPException(422, str(error))
        except Exception:
            logger.exception("Ingestion failed for %s", filename)
            raise HTTPException(500, "Failed to process document. Check server logs.")

    return db.upsert_document(doc_id, filename, department, ext.lstrip("."), chunk_count)

@app.get("/api/documents", response_model=list[DocumentOut])
def list_documents(
    department: str | None = Query(None, description="Filter by department"),
    role: str | None = Query(None, description="If set, only list documents this role may access"),
):
    """List documents available to a role."""
    allowed = _allowed_departments(role) if role is not None else None
    if department is not None:
        if department not in DEPARTMENTS:
            raise HTTPException(400, f"Unknown department '{department}'")
        if allowed is not None and department not in allowed:
            raise HTTPException(403, f"Role '{role}' cannot access department '{department}'")
    return db.list_documents(department=department, allowed=allowed)


@app.get("/api/documents/{doc_id}", response_model=DocumentOut)
def get_document(doc_id: str, role: str | None = Query(None)):
    """Get document metadata when the role may access it."""
    doc = db.get_document(doc_id)
    if doc and role is not None and doc["department"] not in _allowed_departments(role):
        doc = None
    if not doc:
        raise HTTPException(404, "Document not found")
    return doc


@app.delete("/api/documents/{doc_id}")
def delete_document(doc_id: str):
    """Delete a document and its indexed passages."""
    if not db.get_document(doc_id):
        raise HTTPException(404, "Document not found")
    try:
        rag_core.delete_document(doc_id)
    except Exception:
        logger.exception("Chroma delete failed for %s", doc_id)
        raise HTTPException(500, "Failed to delete document vectors. Nothing was removed from the database.")
    db.delete_document(doc_id)
    return {"deleted": doc_id}


@app.get("/api/departments", response_model=DepartmentsOut)
def get_departments():
    """Get available departments and role permissions."""
    return {"departments": DEPARTMENTS, "roles": ROLE_PERMISSIONS}

@app.post("/api/ask", response_model=HistoryItem)
def ask(req: AskRequest):
    """Answer a question using documents available to the role."""
    _allowed_departments(req.role)
    question = req.question.strip()
    if not question:
        raise HTTPException(422, "Question must not be empty")

    try:
        result = rag_core.generate_answer(question, req.role)
    except Exception:
        logger.exception("Ask failed")
        raise HTTPException(502, "Could not generate an answer right now. Check server logs.")

    return db.add_history(question, req.role, result)

@app.get("/api/history", response_model=list[HistoryItem])
def list_history(
    role: str = Query(..., description="Requesting role"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    """List question history visible to a role."""
    return db.list_history(_history_scope(role), limit, offset)


@app.get("/api/history/{history_id}", response_model=HistoryItem)
def get_history(history_id: int, role: str = Query(..., description="Requesting role")):
    """Get one history entry when the role may access it."""
    item = db.get_history(history_id)
    scope = _history_scope(role)
    if not item or (scope is not None and item["role"] != scope):
        raise HTTPException(404, "History entry not found")
    return item


@app.get("/api/health")
def health():
    """Report backend availability."""
    return {"status": "ok"}
