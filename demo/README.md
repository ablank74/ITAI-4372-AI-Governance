# CareQueue demo: a usable prototype of the urgency ranker

This folder turns the notebook-trained model into something a person can click through. It is a second container set, separate from
`../container/` (the lab). Everything is **synthetic**: the messages, the patients and the charts. It is not a clinical tool and has no
login, so it must never hold real patient data.

## Run it

```
..\container\run.ps1 -Stage lab     # once: runs notebooks 00 and 01, which also export the model to ..\container\output\model
.\run.ps1                           # build and start the demo, then open http://localhost:8080
.\run.ps1 -Stage check              # run notebook\Demo_API_Check.ipynb against the live demo and save its output
.\run.ps1 -Stage reset              # clear the saved queue and audit log
.\run.ps1 -Stage down               # stop it
```

Everything builds inside Docker (the TypeScript is compiled in a Node build stage, then served by nginx). Nothing is installed on the host.
The page is bound to `127.0.0.1` only.

## How the pieces fit

| Piece | What it does |
|---|---|
| `web/` (nginx + a Vite/React/TypeScript single-page app) | The four screens. nginx serves the built files and passes `/api/` to FastAPI. |
| `api/` (FastAPI) | Scores messages, keeps the demo queue and the audit log, attaches synthetic charts. `app/model.py` is inference only, `app/main.py` holds the routes and queue rules. |
| `../container/output/model/` | The model, exported by notebook 01 (section 7b) and mounted read-only: the fitted TF-IDF, the weights, the 0.57 threshold, the 0.6 confidence cutoff, 13 synthetic example messages and 25 reference scores. |
| `notebook/Demo_API_Check.ipynb` | Tests the running demo from outside and saves the output as evidence. |

**Where the code lives.** The analysis, training, tests and numbers are all in the notebooks in `../container/notebook/`, with their output.
This folder is different: a web service and a user interface are made of source files, so `api/` and `web/` hold ordinary `.py` and `.ts(x)`
files. They contain no training or measurement. The model they serve is the notebook's model, and the check notebook proves it.

## The four screens

1. **Nurse queue.** Messages sorted the way the report describes: patient-flagged urgent first, then emergent, then "read first" (the
   model is not sure, the message is very short, or the patient asked for a human-only read), then same-day, then routine. The selected
   message shows the model result, the words that pushed the rank, a chart panel for the nurse, and re-rank buttons that require a reason.
   There is an audit log with a count of overrides and patient flags by language, and a CSV download.
2. **Patient portal.** The plain-language notice (English and Spanish), a "this is urgent" box and a "human-only read" box. Sending a message
   puts it in the nurse queue.
3. **Stress test.** Type or paste a message, then cut it to 8 words, add typos, add a minimizing phrase or add a negation sentence, and see
   whether the rank changes. This is the robustness section of the report made hands-on.
4. **About the model.** The threshold in plain words, the headline numbers from the lab, the words the model learned (including the
   shortcut words) and a list of what the demo is not.

## The design rules the demo enforces

- **The model reads text only.** The chart is attached to the queue item for the nurse and never reaches the model. Section 4 of
  `Demo_API_Check.ipynb` submits the same text for three different patients and for none, and shows the score is identical.
- **A human decides.** The model only orders the queue. Every override needs a written reason and is logged.
- **Uncertain or thin input is not trusted.** A message below the 0.6 confidence cutoff, under 5 words, or with no words the model knows is
  flagged "read first". This catches the Spanish emergency the lab found at 0.495, which sits just under the 0.57 threshold.
- **Patients keep control.** The urgent box moves a message to the top. The human-only box turns the ranking off for that message and
  puts it in the "read first" group, not at the bottom.
- **Watching for unequal treatment.** The audit summary splits messages, overrides and urgent flags by patient language, because
  overrides piling up in one language is the signal the report says to watch for.

## Reading the demo honestly

- The numbers shown in **About the model** come from the lab notebook. They describe synthetic data, so they say little about real patients.
- The model is the lab's reference model. At the safety threshold it still ranked 1.0% of synthetic emergencies as routine, and it is much
  weaker on short or cut-off messages. That is why those messages are flagged.
- The 5-word minimum length is a demo setting. I did not tune it.
- The demo patients and charts are invented. The chart panel exists to show the interface idea (the nurse sees context, the model does not),
  not to test whether chart data would help a model. The report explains why I kept chart data out of the model.
- There is no login, no encryption of the saved queue, and no rate limiting. That is fine for a local demo and wrong for anything real.

## Mistakes and rough edges

- The exported TF-IDF vectorizer is a pickle. That is safe here because our own notebook wrote it and the folder is mounted read-only, but
  it ties the API image to the same scikit-learn and numpy versions as the lab. Those versions are pinned in `api/requirements.txt`.
  A production service would export the vocabulary and idf values as plain data instead.
- Message language for the audit summary comes from the demo patient's record, or a rough word-list guess when there is no patient.
  It is only good enough for the demo.
- The queue refreshes every few seconds by polling. A real system would push updates.
