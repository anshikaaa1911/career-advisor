from pathlib import Path

import pytest

from grownet_intelligence.anomaly import detect_interaction_anomalies
from grownet_intelligence.data import DataQualityError, load_datasets, validate_for_model
from grownet_intelligence.features import build_interaction_features, haversine_km
from grownet_intelligence.graph import graph_summary, outgoing_mutual_contacts
from grownet_intelligence.recommendation import evaluate_recommendation_baseline


DATA_DIR = Path(__file__).resolve().parents[2] / "data"


def test_supplied_dataset_integrity_and_features():
    data = load_datasets(DATA_DIR)
    validate_for_model(data)
    assert len(data.users) == 600
    features = build_interaction_features(data)
    assert len(features) == len(data.interactions)
    assert set(features.positive_outcome.unique()) <= {0, 1}
    assert haversine_km(0, 0, 0, 0) == 0


def test_recommendation_is_group_split_and_diagnostic_only():
    report, _ = evaluate_recommendation_baseline(load_datasets(DATA_DIR))
    assert report["status"] == "exploratory_only"
    assert report["split"]["method"] == "GroupShuffleSplit by senior_id"
    assert 0 <= report["ranking_model"]["precision_at_5"] <= 1
    assert "not evidence of real-world" in report["interpretation"]


def test_graph_outputs_are_not_trust_scores():
    data = load_datasets(DATA_DIR)
    summary = graph_summary(data)
    assert summary["nodes"] == len(data.users)
    assert "not consented" in summary["privacy_and_semantics"]
    assert isinstance(outgoing_mutual_contacts(data, 1, 2), list)


def test_anomaly_flags_are_review_candidates_only():
    report, rows = detect_interaction_anomalies(load_datasets(DATA_DIR))
    assert len(rows) == report["rows_scored"]
    assert rows["anomaly_flag"].sum() == report["rows_flagged"]
    assert "not fraud" in report["interpretation"]


def test_missing_input_is_rejected(tmp_path):
    with pytest.raises(DataQualityError, match="Required input is missing"):
        load_datasets(tmp_path)
