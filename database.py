from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

def _sqlite_path() -> str:
    url = os.getenv("DATABASE_URL")
    if not url:
        return os.getenv("SQLITE_PATH", "./app.db")
    if not url.startswith("sqlite:///"):
        raise RuntimeError("DATABASE_URL must be a SQLite URL, e.g. sqlite:///./app.db")
    return url[len("sqlite:///"):]


DB_PATH = _sqlite_path()


@contextmanager
def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def init_db() -> None:
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    with get_conn() as c:
        c.executescript(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id           TEXT PRIMARY KEY,
                filename     TEXT NOT NULL,
                department   TEXT NOT NULL,
                file_type    TEXT NOT NULL,
                upload_date  TEXT NOT NULL,
                chunk_count  INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_documents_department ON documents(department);

            CREATE TABLE IF NOT EXISTS qa_history (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                question      TEXT NOT NULL,
                role          TEXT NOT NULL,
                answer        TEXT NOT NULL,
                is_procedural INTEGER NOT NULL,
                steps         TEXT NOT NULL,
                answer_found  INTEGER NOT NULL,
                citations     TEXT NOT NULL,
                created_at    TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_history_role ON qa_history(role, id);
            """
        )

def upsert_document(
    doc_id: str, filename: str, department: str, file_type: str, chunk_count: int
) -> dict:
    with get_conn() as c:
        c.execute(
            """
            INSERT INTO documents (id, filename, department, file_type, upload_date, chunk_count)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                filename=excluded.filename,
                department=excluded.department,
                file_type=excluded.file_type,
                upload_date=excluded.upload_date,
                chunk_count=excluded.chunk_count
            """,
            (doc_id, filename, department, file_type, _now(), chunk_count),
        )
    return get_document(doc_id)


def list_documents(department: str | None = None, allowed: list[str] | None = None) -> list[dict]:
    sql, params, where = "SELECT * FROM documents", [], []
    if department is not None:
        where.append("department = ?")
        params.append(department)
    if allowed is not None:
        where.append(f"department IN ({','.join('?' * len(allowed))})")
        params.extend(allowed)
    if where:
        sql += " WHERE " + " AND ".join(where)
    sql += " ORDER BY upload_date DESC, filename"
    with get_conn() as c:
        return [dict(r) for r in c.execute(sql, params).fetchall()]


def get_document(doc_id: str) -> dict | None:
    with get_conn() as c:
        row = c.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
    return dict(row) if row else None


def delete_document(doc_id: str) -> bool:
    with get_conn() as c:
        return c.execute("DELETE FROM documents WHERE id = ?", (doc_id,)).rowcount > 0

def _history_row(r: sqlite3.Row) -> dict:
    d = dict(r)
    d["is_procedural"] = bool(d["is_procedural"])
    d["answer_found"] = bool(d["answer_found"])
    d["steps"] = json.loads(d["steps"])
    d["citations"] = json.loads(d["citations"])
    return d


def add_history(question: str, role: str, result: dict) -> dict:
    with get_conn() as c:
        cur = c.execute(
            """
            INSERT INTO qa_history
                (question, role, answer, is_procedural, steps, answer_found, citations, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                question,
                role,
                result["answer"],
                int(result["is_procedural"]),
                json.dumps(result["steps"], ensure_ascii=False),
                int(result.get("answer_found", True)),
                json.dumps(result["citations"], ensure_ascii=False),
                _now(),
            ),
        )
        new_id = cur.lastrowid
    return get_history(new_id)


def list_history(role: str | None, limit: int = 50, offset: int = 0) -> list[dict]:
    sql, params = "SELECT * FROM qa_history", []
    if role is not None:
        sql += " WHERE role = ?"
        params.append(role)
    sql += " ORDER BY id DESC LIMIT ? OFFSET ?"
    params.extend([limit, offset])
    with get_conn() as c:
        return [_history_row(r) for r in c.execute(sql, params).fetchall()]


def get_history(history_id: int) -> dict | None:
    with get_conn() as c:
        row = c.execute("SELECT * FROM qa_history WHERE id = ?", (history_id,)).fetchone()
    return _history_row(row) if row else None
