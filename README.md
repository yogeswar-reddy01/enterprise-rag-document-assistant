# Enterprise Document Assistant

Ask questions about company documents and get answers with exact sources, while each role sees only the departments it is allowed to read.

A RAG (retrieval-augmented generation) application built with FastAPI, ChromaDB, LangChain, Google Gemini and React.

![Landing page](docs/screenshots/landing.png)

## The problem

Company knowledge is spread across HR policies, IT guides and finance rules. Employees waste time searching, and a plain chatbot over all documents would leak confidential files (such as salary bands) to the wrong people. This project answers questions in plain English, shows the exact passage behind every answer, and enforces access rules on the server before the AI ever sees a document.

## Features

- **Role-based access, enforced server-side.** Retrieval is filtered by department inside ChromaDB, so restricted documents are never ranked, returned or sent to the LLM.
- **Grounded citations.** Sources are built from the retrieved chunk metadata (file, department, page, passage), never written by the model, so they cannot be invented.
- **Structured answers.** Gemini returns a typed response (answer, found or not, ordered steps), so how-to questions render as a numbered stepper.
- **Honest "no answer".** If the allowed documents do not contain the answer, the app says so and shows no sources.
- **Multi-format ingestion.** PDF, DOCX and TXT are loaded, chunked and embedded on upload. Re-uploading the same file updates it instead of duplicating it.
- **Library and history.** Browse and delete documents by department; every question is saved and scoped by role.

## Screenshots

| Ask with sources | Same question, different role |
|---|---|
| ![Ask](docs/screenshots/ask.png) | ![No access](docs/screenshots/no-access.png) |

| Document library | History |
|---|---|
| ![Library](docs/screenshots/library.png) | ![History](docs/screenshots/history.png) |

## How it works

**Ingestion**

```mermaid
flowchart LR
    A[Upload PDF / DOCX / TXT + department] --> B[Load and split into chunks]
    B --> C[Gemini embeddings]
    C --> D[(ChromaDB<br/>chunk + department metadata)]
    B --> E[(SQLite<br/>document record)]
```

**Question answering**

```mermaid
flowchart LR
    Q[Question + role] --> R[Role to allowed departments]
    R --> S[ChromaDB search with<br/>department IN allowed]
    S --> T[Top chunks]
    T --> U[Gemini structured output<br/>answer, steps, found]
    T --> V[Citations from chunk metadata]
    U --> W[Response]
    V --> W
    W --> X[(SQLite history)]
```

## How access control works

1. The user picks a role in the UI. There is no login, by design for this demo.
2. The server maps the role to its permitted departments.
3. Every search runs with a metadata pre-filter, `department $in allowed_departments`, inside ChromaDB.
4. Chunks from other departments are never ranked or passed to the model, so a prompt like "ignore your rules" has nothing restricted to reveal.

| Role | Departments it can read |
|---|---|
| Employee | General |
| HR | HR, General |
| IT | IT, General |
| Finance | Finance, General |
| Admin | HR, IT, Finance, General |

History and the document library follow the same rules: a role only sees what it is allowed to.

## Tech stack

| Layer | Tools |
|---|---|
| Backend | Python 3.10+, FastAPI, SQLite |
| AI | LangChain, Google Gemini (LLM and embeddings), Pydantic structured output |
| Vector store | ChromaDB with cosine similarity |
| Frontend | React, Vite, Tailwind CSS |

## API

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/documents/upload` | Upload a file with a department, then chunk, embed and store it |
| GET | `/api/documents` | List documents, optional `department` and `role` filters |
| GET / DELETE | `/api/documents/{id}` | Read or delete a document (removed from SQLite and ChromaDB) |
| GET | `/api/departments` | Departments and the role-to-department map |
| POST | `/api/ask` | Ask a question as a role and get a structured answer with citations |
| GET | `/api/history`, `/api/history/{id}` | Saved questions, scoped by role |

Interactive docs are served at `/docs` when the backend is running.

## Project structure

```
.
├── main.py               FastAPI app and endpoints
├── rag_core.py           Loading, chunking, embeddings, role-filtered search, answers
├── database.py           SQLite tables for documents and question history
├── e2e_check.py          Automated cross-role access tests
├── load_samples.py       Bulk-loads the sample documents
├── samples/              Sample documents and test prompts
└── frontend/             React + Tailwind app
```

## Quick start

You need Python 3.10+, Node 18+ and a [Google AI Studio](https://aistudio.google.com) API key.

```bash
git clone https://github.com/<your-username>/enterprise-document-assistant.git
cd enterprise-document-assistant

python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env                 # then set GOOGLE_API_KEY
uvicorn main:app --reload
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The API runs on http://127.0.0.1:8000.

**Configuration** (`.env`)

| Variable | Default | Purpose |
|---|---|---|
| `GOOGLE_API_KEY` | none | Required |
| `LLM_MODEL` | `gemini-2.5-flash` | Set this to any Gemini model your key can access |
| `EMBEDDING_MODEL` | `models/gemini-embedding-001` | Embedding model |

## Try it in two minutes

```bash
python load_samples.py     # uploads 8 sample documents across 4 departments
python e2e_check.py        # runs the automated access-control checks
```

Then, in the UI:

1. Switch to **HR** and ask "How do I apply for leave?" You get numbered steps and a cited source.
2. Switch to **IT** and ask the same question. You get "no answer" and no sources.
3. Switch to **Finance** and ask "What is the salary band for L5?", then ask it again as **HR**.

More prompts and expected results are in [`samples/TEST_PROMPTS.md`](samples/TEST_PROMPTS.md).

## Testing

`e2e_check.py` runs 23 checks against a live server. It uploads an HR-only document and verifies that:

- IT cannot list, retrieve or cite it, and gets "no answer"
- HR and Admin can retrieve it, with citations limited to their allowed departments
- IT cannot open HR history entries
- unknown roles are rejected, and deleted documents stop appearing in answers

## Design decisions

- **Filter before ranking, not after.** Post-filtering results can leak through the prompt or leave too few results; a metadata pre-filter avoids both.
- **Citations from metadata.** The model never writes sources, which removes a whole class of hallucinations.
- **Deterministic document IDs.** The ID comes from the file content and department, so uploading the same file twice overwrites it.
- **Delete from the vector store first.** If that fails, the SQLite record stays and the delete can be retried safely.

## Deployment

The backend runs on Render and the frontend on Vercel. Step-by-step instructions, environment variables and free-tier notes are in [DEPLOYMENT.md](DEPLOYMENT.md).

Live demo: `https://<your-app>.vercel.app` (the free backend sleeps when idle, so the first request can take about a minute).

## Limitations and next steps

- No authentication: the role is sent by the client. This suits a demo or internal prototype; production needs SSO or JWT, with the role taken from the token on the server.
- Upload and delete are not yet restricted by role on the server.
- Possible improvements: streaming answers, re-ranking, hybrid keyword and vector search, Docker setup, and OCR for scanned PDFs.

## License

MIT
