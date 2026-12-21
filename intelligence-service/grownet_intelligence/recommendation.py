from __future__ import annotations

import math
from typing import Any

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from .data import Datasets
from .features import FEATURE_COLUMNS, build_candidate_features, build_interaction_features


def _ranking_metrics(candidates, relevant_pairs: set[tuple[int, int]], score_column: str, k: int = 5) -> dict[str, float | int]:
    precisions: list[float] = []
    recalls: list[float] = []
    ndcgs: list[float] = []
    evaluated_users = 0
    for senior_id, group in candidates.groupby("senior_id"):
        ranked = group.sort_values([score_column, "volunteer_id"], ascending=[False, True]).head(k)
        relevant = {(int(senior_id), int(row.volunteer_id)) for row in group.itertuples() if (int(senior_id), int(row.volunteer_id)) in relevant_pairs}
        hits = sum((int(senior_id), int(row.volunteer_id)) in relevant_pairs for row in ranked.itertuples())
        ideal_count = min(k, len(relevant))
        precisions.append(hits / k)
        if ideal_count:
            recalls.append(hits / len(relevant))
        dcg = sum((1.0 / math.log2(rank + 2)) for rank, row in enumerate(ranked.itertuples()) if (int(senior_id), int(row.volunteer_id)) in relevant_pairs)
        ideal_dcg = sum(1.0 / math.log2(rank + 2) for rank in range(ideal_count))
        ndcgs.append(dcg / ideal_dcg if ideal_dcg else 0.0)
        evaluated_users += 1
    return {
        f"precision_at_{k}": float(np.mean(precisions)) if precisions else 0.0,
        f"recall_at_{k}_users_with_relevant": float(np.mean(recalls)) if recalls else 0.0,
        f"ndcg_at_{k}": float(np.mean(ndcgs)) if ndcgs else 0.0,
        "test_seniors_ranked": evaluated_users,
    }


def evaluate_recommendation_baseline(data: Datasets) -> tuple[dict[str, Any], Any]:
    frame = build_interaction_features(data)
    if frame["positive_outcome"].nunique() < 2:
        return ({"status": "not_evaluable", "reason": "The observed outcome has only one class."}, None)
    split = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=42)
    train_index, test_index = next(split.split(frame[FEATURE_COLUMNS], frame["positive_outcome"], groups=frame["senior_id"]))
    train = frame.iloc[train_index].copy()
    test = frame.iloc[test_index].copy()
    model = make_pipeline(StandardScaler(), LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42))
    model.fit(train[FEATURE_COLUMNS], train["positive_outcome"])
    probabilities = model.predict_proba(test[FEATURE_COLUMNS])[:, 1]

    test_seniors = sorted(test["senior_id"].astype(int).unique().tolist())
    candidate_pairs = build_candidate_features(data, test_seniors)
    candidate_pairs = candidate_pairs[candidate_pairs["distance_km"] <= 50].copy()
    if not candidate_pairs.empty:
        candidate_pairs["model_score"] = model.predict_proba(candidate_pairs[FEATURE_COLUMNS])[:, 1]
        candidate_pairs["nearest_contact_baseline"] = (candidate_pairs["same_city"] * 10.0 + candidate_pairs["known_contact"] * 3.0 - candidate_pairs["distance_km"] / 50.0)
    positive_pairs = set(zip(
        test.loc[test["positive_outcome"] == 1, "senior_id"].astype(int),
        test.loc[test["positive_outcome"] == 1, "volunteer_id"].astype(int),
        strict=False,
    ))
    in_candidate_pool = set(zip(candidate_pairs["senior_id"].astype(int), candidate_pairs["volunteer_id"].astype(int), strict=False)) if not candidate_pairs.empty else set()
    relevant_pairs = positive_pairs & in_candidate_pool
    base_report: dict[str, Any] = {
        "status": "exploratory_only",
        "model": "StandardScaler + class-weighted LogisticRegression",
        "target": "completed == 1 AND family_approval == 1 AND complaints == 0 AND rating >= 4",
        "features": FEATURE_COLUMNS,
        "split": {"method": "GroupShuffleSplit by senior_id", "test_size": 0.25, "random_state": 42},
        "train_rows": int(len(train)),
        "test_rows": int(len(test)),
        "train_senior_count": int(train["senior_id"].nunique()),
        "test_senior_count": int(test["senior_id"].nunique()),
        "train_positive_rate": float(train["positive_outcome"].mean()),
        "test_positive_rate": float(test["positive_outcome"].mean()),
        "roc_auc": float(roc_auc_score(test["positive_outcome"], probabilities)) if test["positive_outcome"].nunique() == 2 else None,
        "average_precision": float(average_precision_score(test["positive_outcome"], probabilities)),
        "candidate_pairs_in_test_pool": int(len(candidate_pairs)),
        "heldout_positive_pairs_in_candidate_pool": int(len(relevant_pairs)),
        "ranking_model": _ranking_metrics(candidate_pairs, relevant_pairs, "model_score") if not candidate_pairs.empty else {},
        "ranking_nearest_contact_baseline": _ranking_metrics(candidate_pairs, relevant_pairs, "nearest_contact_baseline") if not candidate_pairs.empty else {},
        "interpretation": "These metrics are diagnostic smoke-test outputs for synthetic demo data. They are not evidence of real-world quality or safety and are not deployable recommendations.",
    }
    coefficients = model[-1].coef_[0]
    base_report["standardized_logistic_coefficients"] = {feature: float(value) for feature, value in zip(FEATURE_COLUMNS, coefficients, strict=True)}
    return base_report, model
