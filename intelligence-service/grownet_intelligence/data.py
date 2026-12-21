from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pandas as pd


REQUIRED_COLUMNS = {
    "users": {"user_id", "role", "age", "city", "latitude", "longitude", "availability"},
    "contacts": {"user_id", "contact_user_id", "contact_frequency"},
    "interactions": {
        "interaction_id", "senior_id", "volunteer_id", "request_time", "response_time",
        "completed", "help_type",
    },
    "feedback": {"interaction_id", "rating", "family_approval", "bonus_given", "complaints"},
    "sos": {"sos_id", "senior_id", "time", "location", "response_count", "resolved"},
}
FILES = {
    "users": "users.csv",
    "contacts": "contacts.csv",
    "interactions": "interaction.csv",
    "feedback": "feedback.csv",
    "sos": "sos.csv",
}


class DataQualityError(ValueError):
    """Raised when inputs cannot be safely analyzed."""


@dataclass(frozen=True)
class Datasets:
    users: pd.DataFrame
    contacts: pd.DataFrame
    interactions: pd.DataFrame
    feedback: pd.DataFrame
    sos: pd.DataFrame


def load_datasets(data_dir: Path) -> Datasets:
    tables: dict[str, pd.DataFrame] = {}
    for name, filename in FILES.items():
        path = data_dir / filename
        if not path.is_file():
            raise DataQualityError(f"Required input is missing: {path}")
        frame = pd.read_csv(path)
        missing = sorted(REQUIRED_COLUMNS[name] - set(frame.columns))
        if missing:
            raise DataQualityError(f"{filename} is missing required columns: {', '.join(missing)}")
        tables[name] = frame
    return Datasets(**tables)


def _duplicate_count(frame: pd.DataFrame, columns: list[str]) -> int:
    return int(frame.duplicated(subset=columns).sum())


def quality_report(data: Datasets) -> dict[str, Any]:
    users = data.users
    user_ids = set(users["user_id"].dropna().astype(int))
    interaction_ids = set(data.interactions["interaction_id"].dropna().astype(int))
    numeric_users = users[["user_id", "age", "latitude", "longitude"]]
    invalid_coords = (~users["latitude"].between(-90, 90)) | (~users["longitude"].between(-180, 180))
    unknown_roles = sorted(set(users["role"].dropna()) - {"senior", "volunteer", "family"})
    orphan_contacts = int((~data.contacts["user_id"].isin(user_ids) | ~data.contacts["contact_user_id"].isin(user_ids)).sum())
    orphan_interactions = int((~data.interactions["senior_id"].isin(user_ids) | ~data.interactions["volunteer_id"].isin(user_ids)).sum())
    orphan_feedback = int((~data.feedback["interaction_id"].isin(interaction_ids)).sum())
    orphan_sos = int((~data.sos["senior_id"].isin(user_ids)).sum())
    role_by_id = users.set_index("user_id")["role"]
    wrong_senior_role = int(data.interactions["senior_id"].map(role_by_id).ne("senior").sum())
    wrong_volunteer_role = int(data.interactions["volunteer_id"].map(role_by_id).ne("volunteer").sum())
    duplicates = {
        "users.user_id": _duplicate_count(users, ["user_id"]),
        "contacts.user_id_contact_user_id": _duplicate_count(data.contacts, ["user_id", "contact_user_id"]),
        "interactions.interaction_id": _duplicate_count(data.interactions, ["interaction_id"]),
        "feedback.interaction_id": _duplicate_count(data.feedback, ["interaction_id"]),
        "sos.sos_id": _duplicate_count(data.sos, ["sos_id"]),
    }
    missing = {name: {str(key): int(value) for key, value in frame.isna().sum().items() if value} for name, frame in {
        "users": data.users, "contacts": data.contacts, "interactions": data.interactions,
        "feedback": data.feedback, "sos": data.sos,
    }.items()}
    report = {
        "rows": {"users": len(users), "contacts": len(data.contacts), "interactions": len(data.interactions), "feedback": len(data.feedback), "sos": len(data.sos)},
        "roles": {str(key): int(value) for key, value in users["role"].value_counts(dropna=False).items()},
        "cities": {str(key): int(value) for key, value in users["city"].value_counts(dropna=False).items()},
        "missing_values": missing,
        "duplicate_key_rows": duplicates,
        "integrity": {
            "invalid_coordinates": int(invalid_coords.sum()),
            "invalid_ages": int((~users["age"].between(18, 120)).sum()),
            "unknown_roles": unknown_roles,
            "orphan_contacts": orphan_contacts,
            "orphan_interactions": orphan_interactions,
            "orphan_feedback": orphan_feedback,
            "orphan_sos": orphan_sos,
            "interaction_rows_with_wrong_senior_role": wrong_senior_role,
            "interaction_rows_with_wrong_volunteer_role": wrong_volunteer_role,
        },
        "numeric_summary": {
            "age": {str(key): float(value) for key, value in users["age"].describe().items()},
            "contact_frequency": {str(key): float(value) for key, value in data.contacts["contact_frequency"].describe().items()},
            "rating": {str(key): float(value) for key, value in data.feedback["rating"].describe().items()},
        },
        "all_primary_keys_unique": all(value == 0 for key, value in duplicates.items() if key.endswith("user_id") or key.endswith("interaction_id") or key.endswith("sos_id")),
    }
    return report


def validate_for_model(data: Datasets) -> None:
    report = quality_report(data)
    issues = []
    for key, count in report["duplicate_key_rows"].items():
        if count and key in {"users.user_id", "interactions.interaction_id", "feedback.interaction_id"}:
            issues.append(f"{key} has {count} duplicate rows")
    integrity = report["integrity"]
    for key in ("invalid_coordinates", "invalid_ages", "orphan_interactions", "orphan_feedback", "interaction_rows_with_wrong_senior_role", "interaction_rows_with_wrong_volunteer_role"):
        if integrity[key]:
            issues.append(f"{key} has {integrity[key]} rows")
    if issues:
        raise DataQualityError("Data integrity checks failed: " + "; ".join(issues))


def response_delay_minutes(interactions: pd.DataFrame) -> pd.Series:
    """Recover a minute delay from time-only records; mark hour rollover ambiguity in the audit."""
    request = pd.to_datetime(interactions["request_time"], format="%H:%M", errors="coerce")
    response = pd.to_datetime(interactions["response_time"], format="%H:%M", errors="coerce")
    same_hour = request.dt.hour.eq(response.dt.hour)
    minute_delta = (response.dt.minute - request.dt.minute) % 60
    day_delta = ((response.dt.hour * 60 + response.dt.minute) - (request.dt.hour * 60 + request.dt.minute)) % 1440
    return pd.Series(day_delta.where(~same_hour, minute_delta), index=interactions.index, dtype="float64")
