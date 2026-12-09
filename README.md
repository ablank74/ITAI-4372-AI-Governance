# ITAI-4372 AI Governance: CareQueue lab and demo

A small Responsible AI prototype from my AI Governance final project at Houston Community College (ITAI-4372). CareQueue Health is a
made-up startup whose model ranks patient portal messages as routine, same-day or emergent so a nurse reads the urgent ones first.
The repo has two parts: the lab that trains and audits the model (privacy, subgroup safety, robustness, explainability), and a
clickable demo that serves it.

**Everything is synthetic.** The messages, patients and charts are invented, and the model was trained only on synthetic text. This is a
course project. It is not a clinical tool, the demo has no login, and it must not be used with real patient data.

## Run it

You need Docker. Everything builds inside containers and nothing is installed on your machine.

```
cd container
.\run.ps1 -Stage lab      # runs notebooks 00 and 01, writes the results, model card, datasheet and the model export (about 2 minutes)

cd ..\demo
.\run.ps1                 # builds and starts the demo, then open http://localhost:8080 (bound to localhost only)
```

The exported model is already in the repo, so the demo also runs without re-running the lab.

## What is in this repo

| Path | What it is |
|---|---|
| `container/` | The lab. Jupyter notebooks hold all the analysis code, saved with their output (`.ipynb`, `.html`, `.pdf`). `container/README.md` explains each step and lists the mistakes and limitations. |
| `container/notebook/00_Data_Generation.ipynb` | Builds the synthetic dataset (`container/data/`). |
| `container/notebook/01_Final_Lab_Notebook.ipynb` | The model, FedAvg and differential privacy, subgroup safety metrics, robustness tests, explanations, the Model Card and the Datasheet. |
| `container/output/` | `results.json` (every reported number), `MODEL_CARD.md`, `DATASHEET.md`, figures, and the model export the demo serves. `_v1_superseded/` keeps my first, flawed run on purpose. |
| `demo/` | nginx, a FastAPI service and a TypeScript (React, Vite) front end. `demo/README.md` describes the screens and the design rules it enforces. |
| `demo/notebook/Demo_API_Check.ipynb` | A notebook, saved with its output, that tests the running demo against the lab's numbers. |

My written report and slides are course submission files and are not in this repo.

## Notes

- At the safety threshold the model still ranks about 1% of the synthetic emergencies as routine, and it is weak on cut-off messages,
  which is why the demo flags those for a nurse. The data is easy, so no number here says how a real triage tool would perform.
- The exported vectorizer is a pickle, so only load one from a source you trust. Here it comes from my own notebook.
- No license is set. All rights reserved unless I add one.

## AI use

I built this with an AI assistant (Claude Code, Anthropic), including a subagent for the demo front end. I chose the project and
design direction and reviewed the result. The AI wrote and ran the code.
