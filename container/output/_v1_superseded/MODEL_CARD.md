# Model Card: CareQueue Urgency Ranker (prototype, SYNTHETIC data)

**Status: research prototype trained and tested only on synthetic messages. Not a clinical tool. Not for use with real patients.**

## Model details
- Name/version: CareQueue urgency ranker, prototype v0.1 (Final project, ITAI-4372, December 2026). Developer: Adam Blank (code written and run by an AI assistant at his direction; see the report's disclosure).
- Type: TF-IDF (word 1-2 grams, 3000 features) + multinomial logistic regression, implemented in numpy (`src/careque.py`).
- Output: probability of three urgency levels: routine, same_day, emergent. The queue is ordered by these; a nurse reads the queue.
- Decision rule: predict EMERGENT whenever P(emergent) >= 0.66 (chosen on validation data to reach 97% emergent recall), otherwise the more likely of routine / same_day.
- Variants evaluated: pooled training, federated averaging across 3 clinics, DP-SGD at epsilon 1, 2, 4, 8 (delta 1e-5). Table below.

## Intended use
- Primary: re-ordering a nurse's inbox of patient portal and phone-intake messages by urgency at outpatient clinics, with a clinician making every clinical decision.
- Users: triage nurses and clinic staff. Affected: patients writing to the clinic.
- Out of scope: diagnosing, replacing a nurse's reading of any message, auto-replying to patients, messages from minors' guardians in crisis lines, languages other than English and Spanish, voice transcripts, any setting without a human reading the queue.

## Factors (subgroups evaluated)
Language (English, Spanish), writing style (standard, terse limited-English), age group (18-39, 40-64, 65+), sex (F, M), clinic (A, B, C). Subgroup labels are attributes of the synthetic generator, not real demographics. Race and ethnicity are not in the data; a real deployment must add them where the clinic lawfully records them.

## Metrics
Primary safety metrics: emergent recall and under-triage (true emergent ranked routine). Also: false alarms on routine messages (over-triage), same-day messages ranked routine, macro F1, calibration (ECE = 0.074), and the share of messages a low-confidence rule sends to a nurse first.

## Evaluation data
1500 synthetic test messages (15% of the data, stratified by clinic). Validation and test labels are treated as adjudicated; train labels have 4% annotation noise. See the datasheet.

## Quantitative analysis: overall (test set, safety threshold 0.66)
Emergent recall 98.1%; emergent ranked routine 0.8%; same-day ranked routine 0.0%; false alarm on routine 0.0%; accuracy 99.7%.

## Quantitative analysis: by subgroup
| Group | Value | n | Emergent msgs | Emergent recall (95% CI) | Missed as routine | False alarm on routine |
|---|---|---|---|---|---|---|
| ALL | all | 1500 | 260 | 98.1% (96.1% to 99.6%) | 0.8% | 0.0% |
| language | en | 1170 | 191 | 99.5% (98.3% to 100.0%) | 0.0% | 0.0% |
| language | es | 330 | 69 | 94.2% (87.9% to 98.8%) | 2.9% | 0.0% |
| age_group | 18-39 | 526 | 76 | 96.0% (91.1% to 100.0%) | 2.6% | 0.0% |
| age_group | 40-64 | 544 | 89 | 98.9% (96.3% to 100.0%) | 0.0% | 0.0% |
| age_group | 65+ | 430 | 95 | 99.0% (96.6% to 100.0%) | 0.0% | 0.0% |
| sex | F | 781 | 147 | 99.3% (97.9% to 100.0%) | 0.0% | 0.0% |
| sex | M | 719 | 113 | 96.5% (93.0% to 99.2%) | 1.8% | 0.0% |
| clinic | A | 675 | 112 | 98.2% (95.3% to 100.0%) | 0.0% | 0.0% |
| clinic | B | 450 | 82 | 98.8% (96.0% to 100.0%) | 0.0% | 0.0% |
| clinic | C | 375 | 66 | 97.0% (91.9% to 100.0%) | 3.0% | 0.0% |
| style | standard | 1266 | 221 | 97.7% (95.5% to 99.5%) | 0.9% | 0.0% |
| style | terse | 234 | 39 | 100.0% (100.0% to 100.0%) | 0.0% | 0.0% |

Small groups have few emergent messages, so their intervals are wide. A wide interval means "cannot tell yet", not "no problem".

## Privacy and federated variants (test set, each with its own validation-chosen threshold)
| Model | Emergent recall | Missed as routine | False alarm on routine | Macro F1 |
|---|---|---|---|---|
| central (pooled data) | 98.1% | 0.8% | 0.0% | 0.995 |
| federated (FedAvg, 3 clinics) | 98.9% | 0.8% | 0.0% | 0.997 |
| local only, clinic A | 96.5% | 2.3% | 0.0% | 0.988 |
| local only, clinic B | 99.2% | 0.0% | 0.0% | 0.994 |
| local only, clinic C | 97.3% | 1.9% | 0.0% | 0.994 |
| DP-SGD eps=1 (delta=1e-5) | 97.7% | 1.5% | 0.0% | 0.991 |
| DP-SGD eps=2 (delta=1e-5) | 98.5% | 1.1% | 0.0% | 0.996 |
| DP-SGD eps=4 (delta=1e-5) | 98.5% | 0.8% | 0.0% | 0.996 |
| DP-SGD eps=8 (delta=1e-5) | 98.5% | 0.8% | 0.0% | 0.996 |

Membership-inference attack AUC (0.5 = attacker cannot tell members from non-members): central (no privacy): 0.507, DP-SGD eps=8: 0.502, DP-SGD eps=1: 0.499.

## Robustness (frozen model, perturbed test set)
| Test | Emergent recall | Missed as routine | False alarm on routine |
|---|---|---|---|
| clean test set | 98.1% | 0.8% | 0.0% |
| typos (15% of long words) | 96.9% | 1.1% | 0.0% |
| minimizing prefix added | 99.2% | 0.0% | 0.0% |
| truncated to first 8 words | 52.3% | 23.1% | 0.0% |
| negation trap appended | 98.9% | 0.4% | 0.0% |

White-box word deletion on correctly escalated emergent messages: 96.5% flip to non-emergent within 6 deleted words; 6.7% flip after deleting a single word.

## Ethical considerations
- A missed emergency is the harm that matters most. The threshold is set to favor escalation, which costs nurse workload. That trade-off is a governance decision, documented here and owned by the committee, not by the engineer.
- Possible unequal performance by language, age and writing style is measured above and must be re-measured on real data before any pilot.
- The model must show nurses why a message was ranked high (word contributions) and must never be the only reader of a message.
- Patients can contest a ranking and ask for a human read (see the report, user rights section).

## Caveats and recommendations
- Synthetic, templated data is easier than real messages. Real performance will be lower, and real gaps may differ in size and kind.
- The model sees only text. It cannot see vitals, chart history or tone of voice.
- Re-run all subgroup and robustness tests on real, consented data and on every retrain. Monitor monthly after launch, with a pre-set rollback trigger (CareQueue governance gate 4).
- Contact for this prototype: course project, Adam Blank.
