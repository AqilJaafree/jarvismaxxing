import numpy as np
from resemblyzer import VoiceEncoder, preprocess_wav

_encoder = None

def _enc():
    global _encoder
    if _encoder is None:
        _encoder = VoiceEncoder()
    return _encoder

def embed_wav(path: str) -> np.ndarray:
    wav = preprocess_wav(path)
    return _enc().embed_utterance(wav)

def average_embedding(embs: list[np.ndarray]) -> np.ndarray:
    return np.mean(np.stack(embs), axis=0)

def cosine_match(a: np.ndarray, b: np.ndarray) -> float:
    denom = (np.linalg.norm(a) * np.linalg.norm(b)) or 1e-9
    return float(np.dot(a, b) / denom)
