from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from .anomaly import detect_interaction_anomalies
from .data import load_datasets, quality_report, validate_for_model
from .features import build_interaction_features, eda_summary
from .graph import graph_summary
from .recommendation import evaluate_recommendation_baseline


def _write_json(path: Path, value: Any) -> None:
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")


def run_pipeline(data_dir: Path, output_dir: Path, provenance: str = "synthetic_demo") -> dict[str, Any]:
    data = load_datasets(data_dir)
    validate_for_model(data)
    output_dir.mkdir(parents=True, exist_ok=True)
    quality = quality_report(data)
    features = build_interaction_features(data)
    eda = eda_summary(data, features)
    graph = graph_summary(data)
    recommendation, _ = evaluate_recommendation_baseline(data)
    anomaly, anomaly_rows = detect_interaction_anomalies(data)
    hashes = {name: hashlib.sha256((data_dir / filename).read_bytes()).hexdigest() for name, filename in {
        "users": "users.csv", "contacts": "contacts.csv", "interactions": "interaction.csv",
        "feedback": "feedback.csv", "sos": "sos.csv",
    }.items()}
    for filename, report in (("data_quality.json", quality), ("eda.json", eda), ("graph.json", graph),
                             ("recommendation_evaluation.json", recommendation), ("anomaly_summary.json", anomaly)):
        _write_json(output_dir / filename, report)
    features.to_csv(output_dir / "interaction_features.csv", index=False)
    anomaly_rows.to_csv(output_dir / "anomaly_candidates.csv", index=False)
    metadata = {
        "provenance": provenance,
        "diagnostic_only": True,
        "input_sha256": hashes,
        "limitations": [
            "Synthetic/demo provenance is not evidence of real-world quality or safety.",
            "Recommendation labels and anomaly flags are exploratory diagnostics, not decisions.",
            "Do not use these outputs to rank, exclude, verify, or assign community members.",
        ],
    }
    _write_json(output_dir / "run_metadata.json", metadata)
    return {"quality": quality, "eda": eda, "graph": graph, "recommendation": recommendation, "anomaly": anomaly, "metadata": metadata}


def main() -> None:
    parser = argparse.ArgumentParser(description="Run GROWNet's offline, diagnostic-only data science pipeline.")
    parser.add_argument("--data-dir", type=Path, default=Path(__file__).resolve().parents[2] / "data")
    parser.add_argument("--output-dir", type=Path, default=Path(__file__).resolve().parents[1] / "reports" / "generated")
    parser.add_argument("--provenance", choices=("synthetic_demo", "deidentified_real"), default="synthetic_demo")
    args = parser.parse_args()
    result = run_pipeline(args.data_dir, args.output_dir, args.provenance)
    print(json.dumps({"status": "complete", "provenance": result["metadata"]["provenance"],
                      "rows": result["quality"]["rows"], "recommendation_status": result["recommendation"].get("status"),
                      "anomaly_rows_flagged": result["anomaly"]["rows_flagged"], "output_dir": str(args.output_dir)}, indent=2))


if __name__ == "__main__":
    main()
