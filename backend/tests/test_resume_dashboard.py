"""Resume upload/analysis and dashboard aggregation tests."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _resume_pdf() -> bytes:
    """Build a small, valid text-based PDF without optional binary dependencies."""

    lines = [
        "Asha Rao",
        "asha.rao@example.com | +91 98765 43210 | linkedin.com/in/asha-rao",
        "Professional Summary",
        "Final-year Computer Science student focused on data analytics and reliable backend services.",
        "Technical Skills",
        "Python, SQL, Power BI, Excel, Git & GitHub, React and TypeScript.",
        "Education",
        "B.Tech in Computer Science, Example Institute of Technology, 2026.",
        "Projects",
        "Built a sales analytics dashboard in Power BI and SQL that reduced weekly reporting by 35 percent.",
        "Developed a Python service that processed 10k records and improved validation coverage.",
        "Experience",
        "Internship: analysed support data with SQL and presented findings to a product team.",
    ]
    escaped = [line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") for line in lines]
    content = "BT /F1 11 Tf 50 750 Td 14 TL\n" + "".join(f"({line}) Tj T*\n" for line in escaped) + "ET"
    content_bytes = content.encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        (
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"
        ),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length " + str(len(content_bytes)).encode() + b" >>\nstream\n" + content_bytes + b"\nendstream",
    ]
    pdf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: list[int] = []
    for index, body in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf.extend(f"{index} 0 obj\n".encode())
        pdf.extend(body)
        pdf.extend(b"\nendobj\n")
    xref_offset = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode())
    pdf.extend(b"0000000000 65535 f \n")
    for offset in offsets:
        pdf.extend(f"{offset:010d} 00000 n \n".encode())
    pdf.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n"
        ).encode()
    )
    return bytes(pdf)


def test_resume_upload_analyze_history_ownership_and_delete(
    client: TestClient,
    auth_factory,
) -> None:
    first = auth_factory()
    second = auth_factory()

    upload = client.post(
        "/api/resume/upload",
        headers=first,
        files={"file": ("Asha_Rao_Data_Analyst.pdf", _resume_pdf(), "application/pdf")},
    )
    assert upload.status_code == 201, upload.text
    uploaded = upload.json()
    resume_id = uploaded["resume"]["id"]
    assert uploaded["resume"]["file_type"] == "pdf"
    assert uploaded["extracted_characters"] > 80
    assert "Gemini is not configured" in uploaded["privacy_note"]

    analysis = client.post(
        "/api/resume/analyze",
        headers=first,
        json={"resume_id": resume_id},
    )
    assert analysis.status_code == 200, analysis.text
    result = analysis.json()
    assert result["analysis"]["provider"] == "rules_engine"
    assert 0 <= result["analysis"]["score"] <= 100
    assert result["analysis"]["strengths"]
    assert result["analysis"]["ats_tips"]
    assert result["meta"]["word_count"] > 50

    history = client.get("/api/resume/history", headers=first)
    assert history.status_code == 200
    assert history.json()["items"][0]["resume"]["id"] == resume_id
    assert history.json()["items"][0]["latest_analysis"]["provider"] == "rules_engine"

    assert (
        client.post(
            "/api/resume/analyze",
            headers=second,
            json={"resume_id": resume_id},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/resume/{resume_id}", headers=second).status_code == 404

    deleted = client.delete(f"/api/resume/{resume_id}", headers=first)
    assert deleted.status_code == 204
    assert client.get("/api/resume/history", headers=first).json()["items"] == []


def test_resume_rejects_unsupported_or_unreadable_files(client: TestClient, auth: dict[str, str]) -> None:
    unsupported = client.post(
        "/api/resume/upload",
        headers=auth,
        files={"file": ("resume.txt", b"plain text", "text/plain")},
    )
    assert unsupported.status_code == 415

    fake_pdf = client.post(
        "/api/resume/upload",
        headers=auth,
        files={"file": ("resume.pdf", b"not a real pdf", "application/pdf")},
    )
    assert fake_pdf.status_code == 422

    empty_docx = client.post(
        "/api/resume/upload",
        headers=auth,
        files={"file": ("resume.docx", b"", "application/octet-stream")},
    )
    assert empty_docx.status_code == 422


def test_dashboard_aggregates_user_specific_data(client: TestClient, auth: dict[str, str]) -> None:
    client.put(
        "/api/profile",
        headers=auth,
        json={
            "full_name": "Dashboard User",
            "education_qualification": "Bachelor's degree",
            "degree": "B.Tech",
            "graduation_year": 2026,
            "skills": ["Python", "SQL"],
            "preferred_roles": ["Data Analyst"],
            "preferred_locations": ["Hyderabad"],
            "work_mode": "hybrid",
            "onboarding_completed": True,
        },
    )

    response = client.get("/api/dashboard", headers=auth)
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["greeting_name"] == "Dashboard User"
    assert payload["stats"]["profile_completion"] >= 50
    assert payload["stats"]["matched_opportunities"] > 0
    assert payload["demo_data_present"] is True
    assert payload["integrations"]["gemini_configured"] is False
    assert len(payload["charts"]["categories"]) == 4
    assert len(payload["charts"]["applications_over_time"]) == 6
    assert len(payload["charts"]["weekly_activity"]) == 7
    assert len(payload["charts"]["application_status"]) == 9
    assert payload["recommended"]
    assert payload["ai_suggestions"]
    assert payload["generated_at"]
