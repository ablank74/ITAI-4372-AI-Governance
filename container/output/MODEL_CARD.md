# Model Card: CareQueue Urgency Ranker (prototype, SYNTHETIC data)

**This is a research prototype trained and tested only on synthetic messages. It is not a clinical tool and is not for use with real patients.**

## Model details
- This is the CareQueue urgency ranker, prototype v0.1 (Final project, ITAI-4372, December 2026). The developer is Adam Blank, and the code was written and run by an AI assistant at his direction (see the report's disclosure).
- It is a TF-IDF (word 1-2 grams, 3000 features) plus multinomial logistic regression model, implemented in numpy (section 0 below).
- It outputs a probability for each of three urgency levels (routine, same_day, emergent). The queue is ordered by these and a nurse reads the queue.
- It predicts EMERGENT whenever P(emergent) >= 0.57 (chosen on validation data to reach 97% emergent recall), and otherwise takes the more likely of routine and same_day.
- The variants evaluated were pooled training, federated averaging across 3 clinics, and DP-SGD at epsilon 1, 2, 4 and 8 (delta 1e-5), shown in the table below.

## Intended use
- The primary use is re-ordering a nurse's inbox of patient portal and phone-intake messages by urgency at outpatient clinics, with a clinician making every clinical decision.
- The users are triage nurses and clinic staff, and the people affected are patients writing to the clinic.
- It is not meant for diagnosing, replacing a nurse's reading of any message, auto-replying to patients, messages from minors' guardians in crisis lines, languages other than English and Spanish, voice transcripts, or any setting without a human reading the queue.

## Factors (subgroups evaluated)
Language (English, Spanish), writing style (standard, terse limited-English), age group (18-39, 40-64, 65+), sex (F, M), clinic (A, B, C). Subgroup labels are attributes of the synthetic generator, not real demographics. Race and ethnicity are not in the data; a real deployment must add them where the clinic lawfully records them.

## Metrics
The primary safety metrics are emergent recall and under-triage (true emergent ranked routine). It also reports false alarms on routine messages (over-triage), same-day messages ranked routine, macro F1, calibration (ECE = 0.091), and the share of messages a low-confidence rule sends to a nurse first.

## Evaluation data
1500 synthetic test messages (15% of the data, stratified by clinic). Validation and test labels are treated as adjudicated; train labels have 4% annotation noise. See the datasheet.

## Quantitative analysis: overall (test set, safety threshold 0.57)
Emergent recall 96.6%; emergent ranked routine 1.0%; same-day ranked routine 0.0%; false alarm on routine 0.0%; accuracy 99.3%.

## Quantitative analysis: by subgroup
| Group | Value | n | Emergent msgs | Emergent recall (95% CI) | Missed as routine | False alarm on routine |
|---|---|---|---|---|---|---|
| ALL | all | 1500 | 295 | 96.6% (94.3% to 98.5%) | 1.0% | 0.0% |
| language | en | 1146 | 225 | 98.7% (96.9% to 100.0%) | 0.0% | 0.0% |
| language | es | 354 | 70 | 90.0% (82.6% to 96.9%) | 4.3% | 0.0% |
| age_group | 18-39 | 526 | 94 | 97.9% (94.7% to 100.0%) | 1.1% | 0.0% |
| age_group | 40-64 | 544 | 107 | 96.3% (92.5% to 99.1%) | 0.9% | 0.0% |
| age_group | 65+ | 430 | 94 | 95.7% (91.8% to 99.1%) | 1.1% | 0.0% |
| sex | F | 759 | 148 | 96.6% (93.5% to 99.3%) | 1.4% | 0.0% |
| sex | M | 741 | 147 | 96.6% (93.4% to 99.3%) | 0.7% | 0.0% |
| clinic | A | 675 | 128 | 96.1% (92.7% to 99.2%) | 1.6% | 0.0% |
| clinic | B | 450 | 92 | 97.8% (94.4% to 100.0%) | 0.0% | 0.0% |
| clinic | C | 375 | 75 | 96.0% (91.4% to 100.0%) | 1.3% | 0.0% |
| style | standard | 1246 | 244 | 97.1% (94.8% to 99.1%) | 1.2% | 0.0% |
| style | terse | 254 | 51 | 94.1% (86.7% to 100.0%) | 0.0% | 0.0% |

Small groups have few emergent messages, so their intervals are wide. A wide interval means "cannot tell yet", not "no problem".

## Privacy and federated variants (test set, each with its own validation-chosen threshold)
| Model | Emergent recall | Missed as routine | False alarm on routine | Macro F1 |
|---|---|---|---|---|
| central (pooled data) | 96.6% | 1.0% | 0.0% | 0.991 |
| federated (FedAvg, 3 clinics) | 98.3% | 1.4% | 0.0% | 0.995 |
| local only, clinic A | 97.3% | 2.0% | 0.1% | 0.962 |
| local only, clinic B | 95.9% | 3.0% | 0.0% | 0.987 |
| local only, clinic C | 98.0% | 0.0% | 0.0% | 0.995 |
| DP-SGD eps=1 (delta=1e-5) | 97.0% | 2.7% | 0.0% | 0.978 |
| DP-SGD eps=2 (delta=1e-5) | 96.3% | 3.0% | 0.0% | 0.989 |
| DP-SGD eps=4 (delta=1e-5) | 96.3% | 3.0% | 0.0% | 0.989 |
| DP-SGD eps=8 (delta=1e-5) | 97.3% | 2.4% | 0.0% | 0.992 |

The membership-inference attack AUC was central (no privacy) 0.527, DP-SGD eps=8 0.527, DP-SGD eps=1 0.521 (0.5 means the attacker cannot tell members from non-members).

## Robustness (frozen model, perturbed test set)
| Test | Emergent recall | Missed as routine | False alarm on routine |
|---|---|---|---|
| clean test set | 96.6% | 1.0% | 0.0% |
| typos (15% of long words) | 92.5% | 4.8% | 0.0% |
| minimizing prefix added | 97.0% | 1.0% | 0.0% |
| truncated to first 8 words | 41.7% | 41.0% | 0.0% |
| negation trap appended | 94.9% | 2.0% | 0.0% |

In the white-box word deletion test on correctly escalated emergent messages, 98.2% flip to non-emergent within 6 deleted words and 9.5% flip after deleting a single word.

## Ethical considerations
- A missed emergency is the harm that matters most. The threshold is set to favor escalation, which costs nurse workload. That trade-off is a governance decision, documented here and owned by the committee, not by the engineer.
- Possible unequal performance by language, age and writing style is measured above and must be re-measured on real data before any pilot.
- The model must show nurses why a message was ranked high (word contributions) and must never be the only reader of a message.
- Patients can contest a ranking and ask for a human read (see the report, user rights section).

## Caveats and recommendations
- Synthetic, templated data is easier than real messages. Real performance will be lower, and real gaps may differ in size and kind.
- The model sees only text. It cannot see vitals, chart history or tone of voice. That is on purpose, because chart history is shown to the nurse in a separate panel and is never a model input (report Section 7.1).
- Re-run all subgroup and robustness tests on real, consented data and on every retrain. Monitor monthly after launch, with a pre-set rollback trigger (CareQueue governance gate 4).
- This prototype is a course project by Adam Blank.
