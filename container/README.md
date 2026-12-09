# Final project container: CareQueue Health Responsible-AI prototype

A small, fully **synthetic** prototype behind the final report and presentation. CareQueue Health is the made-up startup from
Module 12: it ranks incoming patient portal messages by urgency (routine, same-day, emergent) so a nurse reads the chest-pain
message before the refill request. The container builds that model and then does the Responsible AI work around it. Everything runs in
Docker, CPU only, nothing is installed on the host (course rule 1). Deleting this folder removes everything.

**About the public repo.** The GitHub copy of this folder holds notebooks 00 and 01 with their outputs, the data, the model
export and the Docker files. Notebooks 02 (slides) and 03 (docx export) and the report drafts are course submission files and are
not in the repo, so `run.ps1` skips them when they are missing.

## Run it

```
.\run.ps1                 # build image, execute notebooks 00, 01 and 02, export .ipynb + .html + .pdf for each (about 2 minutes, log in output\run_log.txt)
.\run.ps1 -Stage lab      # notebooks 00 and 01 only (data + analysis)
.\run.ps1 -Stage pptx     # notebook 02 only: rebuild Final_Presentation.pptx from Final_Slides_Draft.md
.\run.ps1 -Stage jupyter  # Jupyter Lab at http://localhost:8890 to explore
.\run.ps1 -Stage export   # notebook 03: Markdown -> .docx, only after Final_Draft.md is final (see "Not built yet")
```

**There are no standalone .py files.** All code lives in the notebooks, so each notebook, saved with its output, is the evidence
and can be presented as is. (I first wrote the code as scripts and a notebook-builder script, then moved it all into the notebooks
so the code and its results sit together. Result check after the move: `results.json` is byte-identical to the script version.)

Results are deterministic: re-running reproduces `output/results.json` byte for byte (checked).
No Ollama or GPU is used in this module.

## What is in here

| Path | What it is |
|---|---|
| `Dockerfile`, `requirements.txt` | python 3.11 + pandoc + LaTeX (so `nbconvert --to pdf` runs inside the container) + numpy, pandas, scikit-learn, matplotlib, `dp-accounting`, Jupyter |
| `notebook/00_Data_Generation.ipynb` | Generates the **synthetic** dataset `data/careque_messages.csv` (10,000 messages, English and Spanish, 3 clinics) from hand-written templates, fixed seed |
| `notebook/01_Final_Lab_Notebook.ipynb` | The lab. Section 0 is the library (softmax model, FedAvg, DP-SGD with a Renyi-DP accountant, subgroup safety metrics, robustness tests, explanations, commented to teach). Sections 1-9 are the analysis. Section 8 writes the Model Card and Datasheet from the saved results so the documents cannot drift from the evidence |
| `notebook/02_Build_Slides.ipynb` | Builds `../Final_Presentation.pptx` from `../Final_Slides_Draft.md`, renders the slides, checks ASCII, and shows a contact sheet of the rendered slides |
| `notebook/03_Export_Docx.ipynb` | Markdown -> .docx exporter (from Module 14), now pointed at `Final_Draft.md`. **Not executed yet**, on purpose: it runs only after the draft is final |
| `notebook/*.html`, `notebook/*.pdf` | Executed copies of each notebook with all tables and figures |
| `output/results.json` | Every number the report and slides use |
| `output/MODEL_CARD.md`, `output/DATASHEET.md` | The documentation artifacts the assignment asks for |
| `output/fig_*.png` | Subgroup recall chart, privacy-vs-utility chart |
| `output/_v1_superseded/` | Results from my first, flawed data generator. Kept on purpose, see "Mistakes" |

## What it does, and the course concept each step teaches

1. **Synthetic data with built-in mechanisms** (Datasheet, Module 7). The generator deliberately includes things that can cause unequal
   performance: Spanish is the majority language at one clinic, some patients write tersely, older patients minimize emergencies more, and there are hard cases (negation,
   family history, mixed intents). Those are *my assumptions*. The gaps that show up are properties of the generator, not findings about real patients.
2. **A deliberately explainable model** (transparency). TF-IDF + softmax regression in numpy. A linear model can be explained exactly, and it lets the privacy methods reach inside the training loop.
3. **Under-triage as the headline metric, with a safety threshold** (Module 13 healthcare ethics). A missed emergency is worse than a false alarm, so the decision threshold is
   chosen on the validation set to reach 97% emergent recall. Moving it is a governance decision, which is why it is in the model card.
4. **Subgroup safety with confidence intervals** (Modules 9-10 bias, Module 7 model card). One overall number hides who is failed. Small groups get wide intervals, and the right reading of a wide interval is "cannot tell yet".
5. **Privacy** (Module 6). FedAvg across the 3 clinics (only weights are shared), DP-SGD at epsilon 1, 2, 4, 8 with delta 1e-5 (per-message gradient clipping + Gaussian noise, epsilon from an accountant),
   and a membership-inference attack to ask whether the privacy risk shows up at all.
6. **Reliability** (Module 8). Calibration (ECE) and a "low confidence -> a nurse reads it first" rule, with the workload cost shown.
7. **Robustness** (Module 8). Typos, truncation, minimizing language, a negation trap, and a white-box attack that deletes the most influential words.
8. **Explainability** (Module 11 right to explanation). Global top words per urgency level and a per-message word-contribution breakdown.
9. **Documentation** (Module 7). Model Card and Datasheet generated from the saved results.

## Headline results (all from `output/results.json`; test set, 1,500 synthetic messages, 295 emergent)

- Reference model at the safety threshold 0.57: emergent recall 96.6% (95% CI 94.4 to 98.5), 1.0% of emergent messages ranked routine, about 0% false alarms on routine.
- The language gap is the one clear subgroup gap. Emergent recall was 90.0% for Spanish (CI 82.6 to 96.9, 70 emergent messages) against 98.7% for English (CI 96.9 to 100), the intervals barely overlap, and the likely cause is simply less Spanish training data.
- Federated emergent recall was 98.3% against 96.6% pooled, and clinics training alone ranged from 95.9% to 98.0%. At this scale, differences of 1-2 points are within noise.
- DP-SGD emergent recall was 97.0% at epsilon 1 and 97.3% at epsilon 8, so privacy was nearly free **on this easy synthetic data**. Do not generalize that.
- Membership inference AUC was 0.52 to 0.53 for every model including the non-private one, so this attack finds almost nothing and cannot show DP helping.
- In the robustness tests typos gave 92.5% recall and the negation trap gave 94.9%, while **truncating messages to 8 words drops emergent recall to 41.7%**, the biggest fragility found. Deleting words flipped 98% of emergent messages within 6 deleted words, with a median of 3.
- Calibration error (ECE) was 0.091. A confidence cutoff of 0.6 flags 1.1% of messages for a human first and leaves 0 emergent messages missed and unflagged (3 are missed with no cutoff).
- The explanation caught a shortcut. Connector words ("and", "also", "am") scored toward emergent because of my mixed-intent templates, which is a case of explainability exposing a model that learned an artifact.

## Mistakes and dead ends (kept on purpose)

- My first generator leaked the label. It only put minimizing phrases ("probably nothing but") on urgent messages. The model learned "minimizing = urgent", so the minimizing stress test *raised* emergent recall (98.1% -> 99.2%), which is backwards from the real-world worry. The result looked too good, I checked the data, and I changed the generator so routine messages use those openers too. First-run outputs are in `output/_v1_superseded/`.
- The data is still easy. Even after adding borderline phrases and trap sentences, overall accuracy is about 99%, and false alarms are about 0%, so lowering the emergent threshold looks free. It would not be on real messages.
- A sex gap showed up and then disappeared. In the first version, male patients showed lower recall (96.5% vs 99.3%) although I built in no sex mechanism. It vanished when the data changed, which is a reminder that small-group gaps can be noise. Always read the interval.

## Limitations

- Synthetic and templated, so everything is optimistic. Not clinically validated, not for use with real patients.
- DP and federated learning are measured separately. The combined system proposed in the report was not run.
- The TF-IDF vocabulary is fit on pooled training text, which a real federated deployment could not do (it would need hashing or a public vocabulary), so the federated result is a little optimistic.
- DP hyperparameters (learning rate, clip) were set once, not tuned per epsilon, because tuning on private data spends privacy budget.
- Race and ethnicity are not in the data, which is a real gap for a fairness audit.

## Not built yet

- The `.docx` export of the report (`../Final_Draft.md` exists, DRAFT 1). `notebook/03_Export_Docx.ipynb` is pointed at it but not run. Its output name and checks (ASCII, no em-dashes) still need a review before the first run.
- The clickable interface is built, in the separate `../demo/` container set (see `../demo/README.md`). Notebook 01 section 7b exports the model it serves.
