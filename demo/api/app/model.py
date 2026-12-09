"""Inference for the CareQueue urgency ranker.

This file does NOT train anything. It loads what notebook 01 (section 7b) exported: the fitted TF-IDF vectorizer,
the weight matrix, and the threshold. The math is the same as the notebook's `featurize`, `predict_proba`,
`decide` and `explain_message`, so a score in the browser equals a score in the notebook (checked at startup
against parity.json).
"""
import json
import pickle
from pathlib import Path

import numpy as np


def softmax(z: np.ndarray) -> np.ndarray:
    z = z - z.max(axis=1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)


class Ranker:
    def __init__(self, model_dir: str = "/model"):
        d = Path(model_dir)
        with open(d / "vectorizer.pkl", "rb") as f:
            self.vec = pickle.load(f)               # produced by our own notebook, mounted read-only
        self.W = np.load(d / "weights.npy")         # shape (n_features + 1, 3); last row is the bias
        self.cfg = json.loads((d / "config.json").read_text())
        self.labels = self.cfg["labels"]            # ["routine", "same_day", "emergent"]
        self.threshold = float(self.cfg["threshold"])
        self.cutoff = float(self.cfg["confidence_cutoff"])
        self.min_words = int(self.cfg["min_words"])
        self.names = np.array(self.vec.get_feature_names_out())
        self.examples = json.loads((d / "examples.json").read_text())
        self.parity = json.loads((d / "parity.json").read_text())

    def _features(self, text: str) -> np.ndarray:
        x = self.vec.transform([text]).toarray().astype(np.float32)
        return np.hstack([x, np.ones((1, 1), dtype=np.float32)])   # last column = bias

    def probs(self, text: str) -> np.ndarray:
        return softmax(self._features(text) @ self.W)[0]

    def decide(self, p: np.ndarray) -> int:
        """Emergent whenever P(emergent) >= threshold, otherwise the likelier of routine / same_day."""
        if p[2] >= self.threshold:
            return 2
        return int(np.argmax(p[:2]))

    def score(self, text: str, k: int = 6) -> dict:
        x = self._features(text)
        p = softmax(x @ self.W)[0]
        level = self.decide(p)
        xv = x[0, :-1]
        contrib = xv * (self.W[:-1, 2] - self.W[:-1, 0])   # each word's push toward emergent (+) or routine (-)
        present = np.where(xv > 0)[0]
        order = present[np.argsort(-np.abs(contrib[present]))][:k]
        terms = [{"term": str(self.names[i]), "contribution": round(float(contrib[i]), 3)} for i in order]
        n_words = len(text.split())
        confidence = float(p.max())
        flags = []
        if confidence < self.cutoff:
            flags.append("low_confidence")
        if n_words < self.min_words:
            flags.append("too_short")
        if len(present) == 0:
            flags.append("no_evidence")        # none of the words are in the model's vocabulary
        return {
            "level": self.labels[level],
            "probs": {self.labels[i]: round(float(p[i]), 4) for i in range(3)},
            "p_emergent": round(float(p[2]), 4),
            "confidence": round(confidence, 4),
            "terms": terms,
            "n_words": n_words,
            "n_recognized": int(len(present)),
            "flags": flags,
            "read_first": bool(flags),
        }

    def parity_check(self) -> tuple[bool, float]:
        worst = 0.0
        for row in self.parity:
            got = self.probs(row["text"])
            worst = max(worst, float(np.abs(got - np.array(row["probs"], dtype=np.float32)).max()))
        return worst < 1e-4, worst
