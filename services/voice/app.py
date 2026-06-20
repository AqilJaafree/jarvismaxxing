import tempfile
import numpy as np
from fastapi import FastAPI, UploadFile, File
import whisper
from voiceprint import embed_wav, average_embedding, cosine_match

app = FastAPI()
STORE: dict[str, np.ndarray] = {}
THRESHOLD = 0.75
_whisper_model = None

def _save_tmp(f: UploadFile) -> str:
    suffix = ".wav"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    tmp.write(f.file.read())
    tmp.close()
    return tmp.name

def embed_upload(f: UploadFile) -> np.ndarray:
    return embed_wav(_save_tmp(f))

def _wmodel():
    global _whisper_model
    if _whisper_model is None:
        _whisper_model = whisper.load_model("base")
    return _whisper_model

@app.post("/enroll")
async def enroll(samples: list[UploadFile] = File(...)):
    embs = [embed_upload(s) for s in samples]
    STORE["default"] = average_embedding(embs)
    return {"enrolled": True, "count": len(embs)}

@app.post("/verify")
async def verify(audio: UploadFile = File(...)):
    enrolled = STORE.get("default")
    if enrolled is None:
        return {"verified": False, "score": 0.0, "reason": "no-enrollment"}
    live = embed_upload(audio)
    score = cosine_match(enrolled, live)
    return {"verified": score >= THRESHOLD, "score": score}

@app.post("/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    path = _save_tmp(audio)
    result = _wmodel().transcribe(path)
    return {"text": result["text"].strip()}
