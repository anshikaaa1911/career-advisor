from __future__ import annotations

from typing import Any

import pandas as pd
from sklearn.ensemble import IsolationForest

from .data import Datasets
from .features import build_interaction_features


ANOMALY_FEATURES = ["response_delay_minutes", "rating", "family_approval", "complaints", "completed"]


def detect_interaction_anomalies(data: Datasets, contamination: float = 0.05) -> tuple[dict[str, Any], pd.DataFrame]:
    features = build_interaction_features(data)
    matrix = features[ANOMALY_FEATURES].replace([float("inf"), -float("inf")], pd.NA)
    matrix = matrix.fillna(matrix.median()).fillna(0)
    model = IsolationForest(n_estimators=200, contamination=contamination, random_state=42, n_jobs=1)
    labels = model.fit_predict(matrix)
    scores = model.decision_function(matrix)
    output = features[["interaction_id", "senior_id", "volunteer_id", "help_type", *ANOMALY_FEATURES]].copy()
    output["anomaly_flag"] = labels == -1
    output["anomaly_score"] = scores
    flagged = output[output["anomaly_flag"]].sort_values("anomaly_score").head(100)
    report = {
        "method": "IsolationForest",
        "contamination_parameter": contamination,
        "rows_scored": int(len(output)),
        "rows_flagged": int(output["anomaly_flag"].sum()),
        "flagged_interaction_ids": flagged["interaction_id"].astype(int).tolist(),
        "features": ANOMALY_FEATURES,
        "interpretation": "Flags are review candidates only. They are not fraud, abuse, or safety labels; this dataset is synthetic and has no validated anomaly ground truth.",
    }
    return report, output
