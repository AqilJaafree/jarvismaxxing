from fastapi.testclient import TestClient
import numpy as np
import app as appmod
from app import app

client = TestClient(app)

def test_verify_returns_score_and_decision(monkeypatch):
    fixed = np.array([1.0, 2.0, 3.0])
    monkeypatch.setattr(appmod, "embed_upload", lambda f: fixed)
    appmod.STORE["default"] = fixed

    res = client.post("/verify", files={"audio": ("v.wav", b"FAKE", "audio/wav")})
    body = res.json()
    assert res.status_code == 200
    assert body["verified"] is True
    assert body["score"] > 0.99

def test_verify_rejects_when_no_enrollment(monkeypatch):
    appmod.STORE.clear()
    monkeypatch.setattr(appmod, "embed_upload", lambda f: np.array([1.0, 0.0]))
    res = client.post("/verify", files={"audio": ("v.wav", b"FAKE", "audio/wav")})
    assert res.json()["verified"] is False
