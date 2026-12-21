# GROWNet Phase 6: offline data science

This package adds a reproducible data quality and EDA report, privacy-aware feature engineering, an offline recommendation baseline, contact graph diagnostics, and anomaly review candidates. It runs as a batch job and does not change the application API or make live assignments.

## Run

From the `career-advisor` project root:

```powershell
py -3.13 -m venv intelligence-service/.venv
intelligence-service/.venv/Scripts/python -m pip install -r intelligence-service/requirements.txt
intelligence-service/.venv/Scripts/python -m pytest intelligence-service/tests
intelligence-service/.venv/Scripts/python -m grownet_intelligence.cli
```

The command writes JSON summaries and CSV feature/anomaly detail under `intelligence-service/reports/generated/`. Override locations with `--data-dir` and `--output-dir`.

## Method and limits

- The checked-in CSV files are synthetic demo data. The run metadata records provenance and SHA-256 hashes so an output can be tied back to its inputs.
- The baseline predicts an observed proxy: completed, family approval, no complaints, and rating of at least four. A held-out split keeps senior IDs disjoint between train and test. Reported metrics are smoke-test diagnostics, not estimates of real service quality.
- Candidate features are city match, a contact edge, volunteer availability, and geographic distance. Age and other protected or sensitive attributes are excluded. A 50 km radius is a demo filter, not a validated service policy.
- Contact graph statistics describe the CSV's directional edges. They are not trust scores; the data does not establish consent, current relationships, or endorsement.
- Isolation Forest flags unusual feature combinations for hypothetical human review. There is no verified anomaly ground truth, and a flag is not a fraud or safety finding.
- Time fields have no date. Response delay is therefore ambiguous around hour/day rollover and is only descriptive.
- `deidentified_real` is a provenance label for a future authorized dataset; setting it does not establish consent, de-identification, or approval. Validate governance and labels before using such data.

The outputs must not be used to rank or exclude members, determine trust, or assign helpers. Real deployment needs consented and representative data, documented labels, fairness and privacy review, calibrated evaluation, and human oversight.
