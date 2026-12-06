import sys
import uuid

import httpx

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
results: list[tuple[str, bool]] = []


def check(name: str, ok: bool) -> None:
    results.append((name, ok))
    print(f"[{'PASS' if ok else 'FAIL'}] {name}")


def main() -> None:
    client = httpx.Client(base_url=BASE, timeout=120)
    configuration = client.get("/api/departments").json()
    roles = configuration["roles"]
    for required_role in ("HR", "IT", "Admin"):
        assert required_role in roles, f"Role {required_role} missing from /api/departments"

    marker = uuid.uuid4().hex[:8]
    text = (
        f"HR Policy {marker}\n\n"
        f"Maternity leave under policy {marker} is 180 days. "
        f"To request it: 1. Open the HR portal. 2. Choose 'Maternity {marker}'. "
        f"3. Attach the medical certificate. 4. Submit to your HR partner."
    )
    response = client.post(
        "/api/documents/upload",
        files={"file": (f"hr_policy_{marker}.txt", text.encode(), "text/plain")},
        data={"department": "HR"},
    )
    check("Upload HR document returns 201", response.status_code == 201)
    document_id = response.json()["id"]
    question = f"What is the maternity leave duration under policy {marker}?"

    try:
        document_ids = lambda role: {
            document["id"]
            for document in client.get("/api/documents", params={"role": role}).json()
        }
        check("HR library lists the document", document_id in document_ids("HR"))
        check("Admin library lists the document", document_id in document_ids("Admin"))
        check("IT library does NOT list the document", document_id not in document_ids("IT"))
        check("IT asking for HR department list is forbidden (403)",
              client.get("/api/documents", params={"role": "IT", "department": "HR"}).status_code == 403)

        answers = {}
        for role in ("IT", "HR", "Admin"):
            answer_response = client.post("/api/ask", json={"question": question, "role": role})
            check(f"Ask as {role} returns 200", answer_response.status_code == 200)
            answers[role] = answer_response.json()
            cited_ids = {citation["document_id"] for citation in answers[role]["citations"]}
            departments = {citation["department"] for citation in answers[role]["citations"]}
            check(f"{role}: citations only from allowed departments", departments <= set(roles[role]))
            if role == "IT":
                check("IT: HR document NOT retrieved", document_id not in cited_ids)
                check("IT: no answer found", answers[role]["answer_found"] is False)
            else:
                check(f"{role}: HR document retrieved and cited", document_id in cited_ids)
                check(f"{role}: answer found", answers[role]["answer_found"] is True)

        hr_entry = answers["HR"]["id"]
        check("IT cannot open an HR history entry (404)",
              client.get(f"/api/history/{hr_entry}", params={"role": "IT"}).status_code == 404)
        it_history = {
            entry["id"]
            for entry in client.get("/api/history", params={"role": "IT"}).json()
        }
        check("IT history list excludes the HR entry", hr_entry not in it_history)
        check("HR can open its own history entry",
              client.get(f"/api/history/{hr_entry}", params={"role": "HR"}).status_code == 200)

        check("Unknown role rejected (400)",
              client.post("/api/ask", json={"question": "hi", "role": "Hacker"}).status_code == 400)
    finally:
        delete_response = client.delete(f"/api/documents/{document_id}")
        check("Cleanup: delete document", delete_response.status_code == 200)

    final_answer = client.post("/api/ask", json={"question": question, "role": "HR"}).json()
    check("After delete: HR no longer retrieves it",
          document_id not in {citation["document_id"] for citation in final_answer["citations"]})

    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
