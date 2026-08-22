# VERDICT Nano — Robustness score. NOT probability. Every change has a TimelineEvent cause.
# robustness = evidence_coverage * 60 + stability * 40   (0-100)
# evidence_coverage = verified / total assumptions
# stability = margin to nearest flip threshold, normalized (30% margin = full score)

from . import decision_model as dm


def compute_robustness(assumptions: list, inputs: dict) -> dict:
    total = len(assumptions)
    verified = sum(1 for a in assumptions if a["status"] == "verified")
    challenged = sum(1 for a in assumptions if a["status"] == "challenged")
    coverage = (verified / total) if total else 0.0

    wcm = dm.what_would_change_mind(inputs)
    margins = [b["margin_pct"] for b in wcm["bindings"] if b["margin_pct"] is not None]
    stability_margin = min(margins) / 100.0 if margins else 0.0
    stability_score = max(0.0, min(1.0, stability_margin / 0.30))

    robustness = round(coverage * 60 + stability_score * 40)
    if robustness <= 30:
        tier = "Low — speculative"
    elif robustness <= 60:
        tier = "Medium — partial support"
    elif robustness <= 80:
        tier = "High — well-supported"
    else:
        tier = "Very High — multiple sources"
    return {
        "robustness": robustness,
        "tier": tier,
        "evidence_coverage": {"verified": verified, "total": total, "pct": round(coverage * 100)},
        "stability_margin_pct": round(stability_margin * 100, 1),
        "conflicts_count": challenged,
        "binding_flip": wcm["binding"],
        "formula": "robustness = coverage*60 + stability*40 | stability = margin/30% capped 1.0",
    }
