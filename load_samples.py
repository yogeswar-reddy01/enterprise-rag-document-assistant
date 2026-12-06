import sys
from pathlib import Path

import httpx

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
PREFIX = {"hr_": "HR", "it_": "IT", "finance_": "Finance", "general_": "General"}

with httpx.Client(base_url=BASE, timeout=180) as client:
    for sample_path in sorted(Path(__file__).parent.joinpath("samples").iterdir()):
        department = next(
            (department for prefix, department in PREFIX.items() if sample_path.name.startswith(prefix)),
            None,
        )
        if not department:
            continue
        response = client.post(
            "/api/documents/upload",
            files={"file": (sample_path.name, sample_path.read_bytes())},
            data={"department": department},
        )
        print(
            f"{sample_path.name:40} {department:8} ->",
            f"{response.json()['chunk_count']} chunks"
            if response.is_success
            else f"ERROR {response.status_code}: {response.text}",
        )
