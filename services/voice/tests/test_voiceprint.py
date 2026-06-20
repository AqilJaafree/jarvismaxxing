import numpy as np
from voiceprint import cosine_match, average_embedding

def test_average_embedding_normalizes():
    embs = [np.array([1.0, 0.0]), np.array([0.0, 1.0])]
    avg = average_embedding(embs)
    assert avg.shape == (2,)

def test_cosine_match_identical_is_high():
    a = np.array([1.0, 2.0, 3.0])
    assert cosine_match(a, a) > 0.99

def test_cosine_match_orthogonal_is_low():
    a = np.array([1.0, 0.0])
    b = np.array([0.0, 1.0])
    assert cosine_match(a, b) < 0.1
