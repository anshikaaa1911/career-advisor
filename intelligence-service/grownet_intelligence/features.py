from __future__ import annotations

import math

import numpy as np
import pandas as pd

from .data import Datasets, response_delay_minutes


FEATURE_COLUMNS = ["same_city", "known_contact", "volunteer_available", "distance_km"]


def haversine_km(lat_a: float, lon_a: float, lat_b: float, lon_b: float) -> float:
    radius = 6371.0088
    phi_a, phi_b = math.radians(lat_a), math.radians(lat_b)
    delta_phi = math.radians(lat_b - lat_a)
    delta_lambda = math.radians(lon_b - lon_a)
    value = math.sin(delta_phi / 2) ** 2 + math.cos(phi_a) * math.cos(phi_b) * math.sin(delta_lambda / 2) ** 2
    return 2 * radius * math.asin(math.sqrt(min(1.0, value)))


def _pair_features(users: pd.DataFrame, contacts: pd.DataFrame, pairs: pd.DataFrame) -> pd.DataFrame:
    seniors = users.set_index("user_id")
    edges = set(zip(contacts["user_id"].astype(int), contacts["contact_user_id"].astype(int), strict=False))
    result = pairs[["senior_id", "volunteer_id"]].copy()
    for source, field, suffix in (("senior_id", "city", "senior"), ("senior_id", "latitude", "senior"), ("senior_id", "longitude", "senior"),
                                  ("volunteer_id", "city", "volunteer"), ("volunteer_id", "latitude", "volunteer"), ("volunteer_id", "longitude", "volunteer"),
                                  ("volunteer_id", "availability", "volunteer")):
        result[f"_{suffix}_{field}"] = result[source].map(seniors[field])
    result["same_city"] = result["_senior_city"].eq(result["_volunteer_city"]).astype("int8")
    result["known_contact"] = [int((int(senior), int(volunteer)) in edges) for senior, volunteer in zip(result.senior_id, result.volunteer_id, strict=False)]
    result["volunteer_available"] = result["_volunteer_availability"].eq("yes").astype("int8")
    result["distance_km"] = [haversine_km(*seniors.loc[int(senior), ["latitude", "longitude"]], *seniors.loc[int(volunteer), ["latitude", "longitude"]]) for senior, volunteer in zip(result.senior_id, result.volunteer_id, strict=False)]
    return result[["senior_id", "volunteer_id", *FEATURE_COLUMNS]]


def build_interaction_features(data: Datasets) -> pd.DataFrame:
    interactions = data.interactions.copy()
    feedback_columns = ["interaction_id", "rating", "family_approval", "bonus_given", "complaints"]
    joined = interactions.merge(data.feedback[feedback_columns], on="interaction_id", how="left", validate="many_to_one")
    joined[["rating", "family_approval", "bonus_given", "complaints"]] = joined[["rating", "family_approval", "bonus_given", "complaints"]].fillna(0)
    pair = _pair_features(data.users, data.contacts, joined[["senior_id", "volunteer_id"]])
    result = pd.concat([joined.reset_index(drop=True), pair[FEATURE_COLUMNS].reset_index(drop=True)], axis=1)
    result["response_delay_minutes"] = response_delay_minutes(result)
    result["positive_outcome"] = ((result["completed"] == 1) & (result["family_approval"] == 1) & (result["complaints"] == 0) & (result["rating"] >= 4)).astype("int8")
    return result


def build_candidate_features(data: Datasets, senior_ids: list[int]) -> pd.DataFrame:
    seniors = data.users[(data.users["user_id"].isin(senior_ids)) & (data.users["role"] == "senior")]
    volunteers = data.users[(data.users["role"] == "volunteer") & (data.users["availability"] == "yes")]
    if seniors.empty or volunteers.empty:
        return pd.DataFrame(columns=["senior_id", "volunteer_id", *FEATURE_COLUMNS])
    left = seniors[["user_id"]].rename(columns={"user_id": "senior_id"})
    right = volunteers[["user_id"]].rename(columns={"user_id": "volunteer_id"})
    pairs = left.merge(right, how="cross")
    return _pair_features(data.users, data.contacts, pairs)


def eda_summary(data: Datasets, features: pd.DataFrame) -> dict[str, object]:
    interactions = data.interactions
    return {
        "help_type_counts": {str(key): int(value) for key, value in interactions["help_type"].value_counts().items()},
        "completion_rate": float(interactions["completed"].mean()),
        "observed_positive_outcome_rate": float(features["positive_outcome"].mean()),
        "response_delay_minutes": {
            "median": float(features["response_delay_minutes"].median()),
            "p90": float(features["response_delay_minutes"].quantile(0.9)),
            "same_hour_wrap_rows": int((pd.to_datetime(interactions["request_time"], format="%H:%M").dt.hour == pd.to_datetime(interactions["response_time"], format="%H:%M").dt.hour).mul(pd.to_datetime(interactions["response_time"], format="%H:%M").dt.minute < pd.to_datetime(interactions["request_time"], format="%H:%M").dt.minute).sum()),
        },
        "outcome_by_help_type": {str(key): float(value) for key, value in features.groupby("help_type")["positive_outcome"].mean().items()},
        "outcome_by_same_city": {str(int(key)): float(value) for key, value in features.groupby("same_city")["positive_outcome"].mean().items()},
        "outcome_by_known_contact": {str(int(key)): float(value) for key, value in features.groupby("known_contact")["positive_outcome"].mean().items()},
        "note": "Descriptive statistics from the supplied dataset; synthetic-demo values are not population estimates.",
    }
