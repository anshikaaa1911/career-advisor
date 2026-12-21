from __future__ import annotations

from itertools import combinations
from typing import Any

import networkx as nx

from .data import Datasets


def outgoing_mutual_contacts(data: Datasets, first_user_id: int, second_user_id: int) -> list[int]:
    graph = nx.DiGraph()
    graph.add_edges_from(data.contacts[["user_id", "contact_user_id"]].itertuples(index=False, name=None))
    return sorted(set(graph.successors(first_user_id)) & set(graph.successors(second_user_id))) if graph.has_node(first_user_id) and graph.has_node(second_user_id) else []


def graph_summary(data: Datasets) -> dict[str, Any]:
    directed = nx.DiGraph()
    directed.add_nodes_from(data.users["user_id"].astype(int).tolist())
    directed.add_edges_from(data.contacts[["user_id", "contact_user_id"]].itertuples(index=False, name=None))
    undirected = directed.to_undirected()
    in_degree = dict(directed.in_degree())
    out_degree = dict(directed.out_degree())
    components = list(nx.connected_components(undirected))
    # These are dataset graph statistics only, not trust or safety scores.
    communities = nx.community.greedy_modularity_communities(undirected) if undirected.number_of_edges() else []
    return {
        "nodes": directed.number_of_nodes(),
        "directed_contact_edges": directed.number_of_edges(),
        "isolated_nodes": len(list(nx.isolates(undirected))),
        "connected_components_undirected": len(components),
        "largest_component_size": max((len(component) for component in components), default=0),
        "mean_in_degree": float(sum(in_degree.values()) / max(1, len(in_degree))),
        "mean_out_degree": float(sum(out_degree.values()) / max(1, len(out_degree))),
        "top_in_degree_user_ids": [int(user_id) for user_id, _ in sorted(in_degree.items(), key=lambda item: (-item[1], item[0]))[:10]],
        "top_out_degree_user_ids": [int(user_id) for user_id, _ in sorted(out_degree.items(), key=lambda item: (-item[1], item[0]))[:10]],
        "community_count_modularity_diagnostic": len(communities),
        "largest_community_sizes": sorted((len(item) for item in communities), reverse=True)[:10],
        "privacy_and_semantics": "The CSV contacts are synthetic, directional demo rows; they are not consented active relationship edges and must not drive production trust or access decisions.",
    }
