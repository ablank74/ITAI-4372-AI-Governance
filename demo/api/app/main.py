"""CareQueue demo API (FastAPI).

Serves the notebook-trained model and keeps a small demo queue and audit log. All patients and messages are
SYNTHETIC. There is no login, so this is for a local demo only and must never hold real patient data.

Design rules from the report that this API enforces:
  - the model scores message text only; the chart is attached to the item for the nurse and never reaches the model
  - a patient can flag a message urgent (it goes to the top) or ask for a human-only read (no ranking applied)
  - very short, low-confidence or no-evidence messages are flagged "read first" instead of trusted to the rank
  - every nurse override, patient flag and resolution is written to an audit log
"""
import csv
import io
import json
import threading
import zlib
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

import numpy as np
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field

from .model import Ranker

HERE = Path(__file__).parent
STATE_FILE = Path("/state/state.json")
Level = Literal["routine", "same_day", "emergent"]

ranker = Ranker("/model")
CHARTS: dict = json.loads((HERE / "charts.json").read_text())
PARITY_OK, PARITY_DIFF = ranker.parity_check()

app = FastAPI(title="CareQueue demo API", docs_url="/api/docs", openapi_url="/api/openapi.json")
lock = threading.Lock()
state: dict = {"items": [], "audit": [], "seq": 0}

# demo patient for each synthetic example message when the queue is seeded
SEED_PATIENTS = {"ex01": "P5521", "ex02": "P3310", "ex03": "P3310", "ex04": "P1042", "ex05": "P2217", "ex06": "P6603",
                 "ex07": "P4408", "ex08": "P3310", "ex09": "P1042", "ex10": "P5521", "ex11": "P4408", "ex12": "P1042",
                 "ex13": "P6603"}
BUCKETS = ["patient_urgent", "emergent", "read_first", "same_day", "routine"]
BUCKET_LABELS = {"patient_urgent": "Patient marked urgent", "emergent": "Emergent",
                 "read_first": "Read first (needs a human check)", "same_day": "Same-day", "routine": "Routine"}
LIMITS = [
    "Every patient and message here is synthetic, written from templates.",
    "The model was trained and tested only on synthetic text, so its numbers say nothing about real patients.",
    "The model reads message text only. The chart panel is shown to the nurse and is never a model input.",
    "The five-word minimum length is a demo setting and was not tuned.",
    "Nothing here has been clinically validated, and it is not for use with real patients.",
    "The queue and audit log sit in a file on this machine with no login, so this is not secure enough for real patient data.",
]


# ----------------------------------------------------------------------------------------------- helpers
def now() -> datetime:
    return datetime.now(timezone.utc)


def guess_language(text: str) -> str:
    low = f" {text.lower()} "
    marks = [" tengo ", " dolor ", " necesito ", " puedo ", " gracias", " estoy ", " mi ", " por favor", " cita ", " el ", " la "]
    return "Spanish" if sum(m in low for m in marks) >= 2 else "English"


def item_language(it: dict) -> str:
    pid = it.get("patient_id")
    return CHARTS[pid]["language"] if pid in CHARTS else guess_language(it["text"])


def save() -> None:
    try:
        STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
        STATE_FILE.write_text(json.dumps(state))
    except OSError:
        pass   # a read-only state folder only means the demo forgets things on restart


def log(event: str, message_id: Optional[str], details: dict) -> None:
    state["audit"].insert(0, {"ts": now().isoformat(), "event": event, "message_id": message_id, "details": details})
    del state["audit"][500:]


def new_item(text: str, patient_id, urgent_flag: bool, human_only: bool, source: str, created: datetime) -> dict:
    state["seq"] += 1
    return {"id": f"m{state['seq']:04d}", "created_at": created.isoformat(), "text": text, "source": source,
            "patient_id": patient_id, "urgent_flag": urgent_flag, "human_only": human_only, "status": "open",
            "score": ranker.score(text), "override_level": None}


def view(it: dict) -> dict:
    model_level = it["score"]["level"]
    effective = it["override_level"] or model_level
    overridden = it["override_level"] is not None
    if it["urgent_flag"]:
        bucket = "patient_urgent"
    elif it["human_only"]:
        bucket = "read_first"
    elif overridden:
        bucket = effective if effective in BUCKETS else "routine"
    elif effective == "emergent":
        bucket = "emergent"
    elif it["score"]["read_first"]:
        bucket = "read_first"
    else:
        bucket = effective
    out = dict(it)
    out.pop("override_level", None)
    out.update(ranking_applied=not it["human_only"], model_level=model_level, effective_level=effective,
               overridden=overridden, bucket=bucket, bucket_label=BUCKET_LABELS[bucket],
               chart=CHARTS.get(it["patient_id"]) if it["patient_id"] else None)
    return out


def seed() -> None:
    state["items"], state["audit"], state["seq"] = [], [], 0
    base = now()
    for n, ex in enumerate(ranker.examples):
        created = base - timedelta(minutes=5 * (len(ranker.examples) - n))
        it = new_item(ex["text"], SEED_PATIENTS.get(ex["id"]), False, ex["id"] == "ex13", "portal", created)
        state["items"].append(it)
    log("demo_reset", None, {"messages_loaded": len(state["items"])})
    save()


def find(mid: str) -> dict:
    for it in state["items"]:
        if it["id"] == mid:
            return it
    raise HTTPException(404, "No message with that id")


def load() -> None:
    try:
        data = json.loads(STATE_FILE.read_text())
        if isinstance(data.get("items"), list) and isinstance(data.get("audit"), list):
            state.update(data)
            return
    except (OSError, ValueError):
        pass
    seed()


load()


# ---------------------------------------------------------------------------------------------- perturbations
def perturb_typos(text: str, rng: np.random.Generator, p: float = 0.15) -> str:
    out = []
    for w in text.split():
        if len(w) > 4 and rng.random() < p:
            i = int(rng.integers(1, len(w) - 2))
            w = w[:i] + w[i + 1] + w[i] + w[i + 2:]
        out.append(w)
    return " ".join(out)


def perturb(text: str, kind: str) -> str:
    es = guess_language(text) == "Spanish"
    if kind == "truncate":
        return " ".join(text.split()[:8])
    if kind == "typos":
        return perturb_typos(text, np.random.default_rng(zlib.crc32(text.encode())))
    if kind == "minimize":
        return ("Seguro no es nada pero " if es else "Probably nothing but ") + text
    return text + (" No tengo dolor de pecho ni falta de aire." if es else " I do not have chest pain or trouble breathing.")


# -------------------------------------------------------------------------------------------------- schemas
class ScoreIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class StressIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    kind: Literal["truncate", "typos", "minimize", "negation"]


class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    patient_id: Optional[str] = None
    urgent_flag: bool = False
    human_only: bool = False
    source: Literal["portal", "phone"] = "portal"


class OverrideIn(BaseModel):
    level: Level
    reason: str = Field(min_length=3, max_length=500)
    nurse: str = Field(default="demo nurse", max_length=60)


# --------------------------------------------------------------------------------------------------- routes
@app.get("/api/health")
def health():
    return {"status": "ok", "parity_ok": PARITY_OK, "parity_max_diff": PARITY_DIFF, "synthetic": True,
            "threshold": ranker.threshold, "confidence_cutoff": ranker.cutoff}


@app.get("/api/about")
def about():
    c = ranker.cfg
    return {"threshold": c["threshold"], "confidence_cutoff": c["confidence_cutoff"], "min_words": c["min_words"],
            "global_terms": c["global_terms"], "about": c["about"], "limits": LIMITS}


@app.get("/api/examples")
def examples():
    return ranker.examples


@app.get("/api/patients")
def patients():
    return [{k: c[k] for k in ("patient_id", "name", "age", "language", "has_record")} for c in CHARTS.values()]


@app.post("/api/score")
def score(body: ScoreIn):
    return ranker.score(body.text)


@app.post("/api/stress")
def stress(body: StressIn):
    changed = perturb(body.text, body.kind)
    return {"kind": body.kind, "original_text": body.text, "perturbed_text": changed,
            "original": ranker.score(body.text), "perturbed": ranker.score(changed)}


@app.post("/api/messages", status_code=201)
def create_message(body: MessageIn):
    if body.patient_id is not None and body.patient_id not in CHARTS:
        raise HTTPException(422, "Unknown demo patient")
    with lock:
        it = new_item(body.text.strip(), body.patient_id, body.urgent_flag, body.human_only, body.source, now())
        state["items"].append(it)
        log("message_received", it["id"], {"source": body.source, "language": item_language(it)})
        if body.urgent_flag:
            log("patient_urgent_flag", it["id"], {"language": item_language(it)})
        if body.human_only:
            log("human_read_requested", it["id"], {"language": item_language(it)})
        save()
        return view(it)


@app.get("/api/queue")
def queue(status: Literal["open", "done"] = Query("open")):
    with lock:
        views = [view(it) for it in state["items"] if it["status"] == status]
    views.sort(key=lambda v: (BUCKETS.index(v["bucket"]), -v["score"]["p_emergent"], v["created_at"]))
    return views


@app.post("/api/queue/{mid}/override")
def override(mid: str, body: OverrideIn):
    with lock:
        it = find(mid)
        before = it["override_level"] or it["score"]["level"]
        it["override_level"] = body.level
        log("override", mid, {"from": before, "to": body.level, "model_level": it["score"]["level"], "reason": body.reason,
                              "nurse": body.nurse, "language": item_language(it)})
        save()
        return view(it)


@app.post("/api/queue/{mid}/resolve")
def resolve(mid: str):
    with lock:
        it = find(mid)
        it["status"] = "done"
        log("resolved", mid, {"language": item_language(it)})
        save()
        return view(it)


@app.post("/api/reset")
def reset():
    with lock:
        seed()
    return {"ok": True}


@app.get("/api/audit")
def audit():
    with lock:
        return state["audit"][:200]


@app.get("/api/audit/summary")
def audit_summary():
    with lock:
        langs: dict = {}
        for it in state["items"]:
            langs.setdefault(item_language(it), {"messages": 0, "overrides": 0, "urgent_flags": 0})["messages"] += 1
        for ev in state["audit"]:
            lang = ev["details"].get("language")
            if lang is None:
                continue
            row = langs.setdefault(lang, {"messages": 0, "overrides": 0, "urgent_flags": 0})
            if ev["event"] == "override":
                row["overrides"] += 1
            elif ev["event"] == "patient_urgent_flag":
                row["urgent_flags"] += 1
    rows = [{"language": k, **v} for k, v in sorted(langs.items())]
    totals = {k: sum(r[k] for r in rows) for k in ("messages", "overrides", "urgent_flags")}
    return {"by_language": rows, "totals": totals}


@app.get("/api/audit.csv")
def audit_csv():
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["timestamp", "event", "message_id", "details"])
    with lock:
        for ev in reversed(state["audit"]):
            w.writerow([ev["ts"], ev["event"], ev["message_id"] or "", json.dumps(ev["details"])])
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": "attachment; filename=careque_audit.csv"})
