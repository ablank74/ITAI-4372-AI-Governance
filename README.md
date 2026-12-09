# ITAI-4372 AI Governance: CareQueue demo

A small, clickable prototype from my AI Governance final project at Houston Community College (ITAI-4372). It ranks patient portal
messages as routine, same-day or emergent so a nurse reads the urgent ones first, and it is built to show Responsible AI ideas in
practice: a human decides, uncertain or very short messages are flagged for a person, patients can ask for a human-only read, and
every override is logged.

**Everything is synthetic.** The messages, patients and charts are invented, and the model was trained only on synthetic text. This is a
course project. It is not a clinical tool, it has no login, and it must not be used with real patient data.

## Run it

You need Docker. From the `demo` folder in PowerShell:

```
.\run.ps1
```

then open http://localhost:8080. The page is bound to localhost only. Nothing is installed on your machine; the TypeScript is built
inside Docker.

## What is in this repo

| Path | What it is |
|---|---|
| `demo/` | nginx, a FastAPI service and a TypeScript (React, Vite) front end. See `demo/README.md` for the screens and the design rules it enforces. |
| `demo/notebook/Demo_API_Check.ipynb` | A notebook, saved with its output, that tests the running demo. It checks the demo scores 25 reference messages the same way the lab notebook did, and that a patient's chart never changes a score. |
| `container/output/model/` | The trained model the demo serves: a fitted TF-IDF vectorizer (a pickle written by my own notebook), the weights, the thresholds, and synthetic example messages. |

The lab notebooks that train and test the model (privacy, subgroup safety, robustness, explainability) are part of the course
submission and are not in this repo.

## Notes

- The model is a TF-IDF plus logistic regression classifier written in numpy. At the safety threshold it still ranks about 1% of the
  synthetic emergencies as routine and it is weak on cut-off messages, which is why those messages are flagged for a nurse.
- The vectorizer is a pickle, so only load it from a source you trust. Here it comes from my own notebook.
- No license is set. All rights reserved unless I add one.

## AI use

I built this with an AI assistant (Claude Code, Anthropic), including a subagent for the front end. I chose the project and design
direction and reviewed the result. The AI wrote and ran the code.
