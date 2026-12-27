# Evaluation record

## Reproducible demonstration

Run `python -m unittest discover -s tests -v`. The fixtures exercise weighted averages, quarter completeness, missing denominators, parsing synthetic tables, bilingual scope, refusal behaviour and report provenance. To inspect a result by hand, open a linked demo row and calculate the percentage change as 100 × (current / previous − 1). Do the calculation before rounding.

## Archived prototype benchmark

A previous 132-question development evaluation of the full system used 117 numerical questions, six document questions and nine expected refusals. These counts describe that particular run. This repository excludes the private answer keys, data and model predictions.

| Automated check | Calculation baseline | Local retrieval assistant |
|---|---:|---:|
| Numerical agreement | 117 / 117 | 117 / 117 |
| Required document match | 0 / 6 | 6 / 6 |
| Expected refusal | 8 / 9 | 8 / 9 |

The engines share the numerical tools, so the two columns do not constitute independent replications. The earlier baseline lacked document search. Matching a passage does not guarantee that every generated sentence is correct. The missed refusal remains a limitation of the archived run.

## Human feedback and follow-up

One independent reviewer completed the bilingual comparison of 16 scenarios presented in both languages. The reviewer identified mixed-language prompts and a lost comparison context. Developer replays checked those cases after the fixes. There was no second scored ballot for this assessment, no agreement statistic and no new human score after the changes. The owner separately reviewed the website in person. No private notes or individual scores are included.
