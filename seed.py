import logging
from pathlib import Path

import database as db
import rag_core

logger = logging.getLogger("doc-assistant")

SAMPLES_DIR = Path(__file__).parent / "samples"
PREFIX_TO_DEPARTMENT = {"hr_": "HR", "it_": "IT", "finance_": "Finance", "general_": "General"}


def seed_samples() -> None:
    """Index the bundled sample documents when the library is empty."""
    if db.list_documents() or not SAMPLES_DIR.exists():
        return
    for path in sorted(SAMPLES_DIR.iterdir()):
        department = next(
            (dept for prefix, dept in PREFIX_TO_DEPARTMENT.items() if path.name.startswith(prefix)),
            None,
        )
        if department is None:
            continue
        try:
            doc_id, chunk_count = rag_core.ingest_document(str(path), department)
            db.upsert_document(doc_id, path.name, department, path.suffix.lstrip(".").lower(), chunk_count)
        except Exception:
            logger.exception("Could not seed %s", path.name)
