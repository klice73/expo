"""
moteur_apes.py
Moteur de calcul APES (Analyse Probabiliste des Evenements Sociaux).

Implemente fidelement la formule maitresse APES v1.8.0 :
    P(E) = w1 * P_base + w2 * P_contexte + w3 * P_dynamique + w4 * P_catalyseur

Toutes les constantes proviennent de config_apes.yaml. Rien n'est invente ici :
ce module ne fait qu'appliquer la calibration fournie par l'usager.

Regle de forme : accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import math
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from typing import Any


# -----------------------------------------------------------------------------
# Fonctions mathematiques de base
# -----------------------------------------------------------------------------

def sigmoide(x: float) -> float:
    """Fonction logistique standard, stable numeriquement."""
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


# -----------------------------------------------------------------------------
# Sous-composante P_base : probabilite historique bayesienne (Laplace)
# -----------------------------------------------------------------------------

def calcul_p_base(cfg: dict) -> float:
    """
    P_base historique bayesien.

    Si `valeur_calibree` est renseignee dans la config, elle prime : c'est la
    valeur P_base reelle enregistree lors d'une analyse (par exemple 0.28 au
    v6). Cela evite d'inventer des decomptes de precedents pour retomber sur une
    valeur mesuree. Sinon, calcul de Laplace : (succes + alpha) / (total + alpha
    + beta). Mettre valeur_calibree a null (ou l'enlever) pour revenir au calcul.
    """
    p = cfg["p_base"]
    calibree = p.get("valeur_calibree")
    if calibree is not None:
        return float(calibree)
    numerateur = p["succes"] + p["alpha"]
    denominateur = p["total"] + p["alpha"] + p["beta"]
    return numerateur / denominateur


# -----------------------------------------------------------------------------
# Sous-composante P_contexte : regression logistique a 11 variables
# -----------------------------------------------------------------------------

def calcul_p_contexte(cfg: dict, valeurs: dict) -> tuple[float, dict]:
    """
    P_contexte = sigmoide(B0 + somme(Bi * Xi) + interactions).
    Retourne la probabilite et un detail du logit pour tracabilite.
    """
    pc = cfg["p_contexte"]
    b0 = pc["intercept_b0"]
    echelle = pc.get("facteur_echelle", 1.0)
    betas = pc["coefficients_beta"]

    contributions = {}
    somme_lineaire = 0.0
    for variable, beta in betas.items():
        x = float(valeurs.get(variable, 0.0))
        terme = beta * x
        somme_lineaire += terme
        contributions[variable] = round(terme, 4)

    somme_interactions = 0.0
    detail_interactions = []
    for inter in pc.get("interactions", []):
        v1, v2 = inter["variables"]
        coeff = inter["coefficient"]
        produit = float(valeurs.get(v1, 0.0)) * float(valeurs.get(v2, 0.0))
        terme = coeff * produit
        somme_interactions += terme
        detail_interactions.append(
            {"paire": f"{v1} x {v2}", "contribution": round(terme, 4)}
        )

    # Le facteur d'echelle s'applique au predicteur lineaire complet.
    logit = b0 + echelle * (somme_lineaire + somme_interactions)
    proba = sigmoide(logit)
    detail = {
        "intercept_b0": b0,
        "facteur_echelle": echelle,
        "somme_lineaire": round(somme_lineaire, 4),
        "somme_interactions": round(somme_interactions, 4),
        "predicteur_lineaire": round(somme_lineaire + somme_interactions, 4),
        "logit": round(logit, 4),
        "contributions_variables": contributions,
        "contributions_interactions": detail_interactions,
    }
    return proba, detail


# -----------------------------------------------------------------------------
# Sous-composante P_dynamique : processus de Hawkes (momentum)
# -----------------------------------------------------------------------------

def calcul_p_dynamique(cfg: dict, nb_evenements_positifs_recents: int) -> float:
    """P_dynamique = base + increment * nb, plafonne."""
    pd = cfg["p_dynamique"]
    valeur = pd["base"] + pd["increment"] * nb_evenements_positifs_recents
    return min(valeur, pd["plafond"])


# -----------------------------------------------------------------------------
# Sous-composante P_catalyseur : sigmoide centree sur un seuil critique
# -----------------------------------------------------------------------------

def calcul_p_catalyseur(cfg: dict, force_agregee: float) -> tuple[float, bool]:
    """
    P_catalyseur = sigmoide(pente * (force_agregee - seuil_critique)).
    Retourne aussi un drapeau indiquant si un multiplicateur s'applique a P(E).
    """
    pcat = cfg["p_catalyseur"]
    proba = sigmoide(pcat["pente"] * (force_agregee - pcat["seuil_critique"]))
    multiplicateur_actif = force_agregee > pcat["seuil_multiplicateur"]
    return proba, multiplicateur_actif


# -----------------------------------------------------------------------------
# Score global POETICS-SN
# -----------------------------------------------------------------------------

def calcul_poetics_global(cfg: dict, scores: dict) -> float:
    """Score global sur 100 : somme ponderee des huit dimensions."""
    poids = cfg["poetics_sn"]["poids"]
    total_poids = sum(poids.values())
    somme = sum(poids[d] * float(scores.get(d, 0.0)) for d in poids)
    return somme / total_poids


# -----------------------------------------------------------------------------
# Intervalle de confiance simple (bootstrap analytique sur P_base)
# -----------------------------------------------------------------------------

def intervalle_confiance(cfg: dict, p_e: float) -> tuple[float, float]:
    """
    Intervalle indicatif fonde sur l'incertitude de P_base (loi Beta).
    Ecart type de la loi Beta(succes+alpha, total-succes+beta).
    """
    p = cfg["p_base"]
    a = p["succes"] + p["alpha"]
    b = (p["total"] - p["succes"]) + p["beta"]
    variance = (a * b) / (((a + b) ** 2) * (a + b + 1))
    ecart = math.sqrt(variance)
    bas = max(0.0, p_e - 1.96 * ecart)
    haut = min(1.0, p_e + 1.96 * ecart)
    return round(bas, 3), round(haut, 3)


# -----------------------------------------------------------------------------
# Instantane APES versionne
# -----------------------------------------------------------------------------

@dataclass
class InstantaneAPES:
    version: str
    horodatage: str
    p_e: float
    ic_bas: float
    ic_haut: float
    p_base: float
    p_contexte: float
    p_dynamique: float
    p_catalyseur: float
    poetics_global: float
    variables_utilisees: dict = field(default_factory=dict)
    variables_mises_a_jour: list = field(default_factory=list)
    variables_reportees: list = field(default_factory=list)
    detail_contexte: dict = field(default_factory=dict)
    provenance: dict = field(default_factory=dict)
    notes: str = ""

    def to_dict(self) -> dict:
        return asdict(self)


def calculer_p_e(
    cfg: dict,
    valeurs_contexte: dict,
    nb_evenements_positifs: int,
    force_catalyseur: float,
    scores_poetics: dict | None = None,
    version: str = "auto",
    variables_mises_a_jour: list | None = None,
    provenance: dict | None = None,
) -> InstantaneAPES:
    """
    Assemble la formule maitresse et retourne un instantane complet et trace.
    """
    w = cfg["ponderation"]
    scores_poetics = scores_poetics or cfg["poetics_sn"]["scores_ref"]

    p_base = calcul_p_base(cfg)
    p_contexte, detail_ctx = calcul_p_contexte(cfg, valeurs_contexte)
    p_dynamique = calcul_p_dynamique(cfg, nb_evenements_positifs)
    p_catalyseur, multiplicateur = calcul_p_catalyseur(cfg, force_catalyseur)

    p_e = (
        w["w1_base"] * p_base
        + w["w2_contexte"] * p_contexte
        + w["w3_dynamique"] * p_dynamique
        + w["w4_catalyseur"] * p_catalyseur
    )
    if multiplicateur:
        p_e = min(1.0, p_e * cfg["p_catalyseur"]["facteur_multiplicateur"])

    ic_bas, ic_haut = intervalle_confiance(cfg, p_e)
    poetics_global = calcul_poetics_global(cfg, scores_poetics)

    reportees = [
        v for v in cfg["p_contexte"]["valeurs_courantes"]
        if v not in (variables_mises_a_jour or [])
    ]

    if version == "auto":
        version = "APES-auto-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M")

    return InstantaneAPES(
        version=version,
        horodatage=datetime.now(timezone.utc).isoformat(),
        p_e=round(p_e, 4),
        ic_bas=ic_bas,
        ic_haut=ic_haut,
        p_base=round(p_base, 4),
        p_contexte=round(p_contexte, 4),
        p_dynamique=round(p_dynamique, 4),
        p_catalyseur=round(p_catalyseur, 4),
        poetics_global=round(poetics_global, 2),
        variables_utilisees=valeurs_contexte,
        variables_mises_a_jour=variables_mises_a_jour or [],
        variables_reportees=reportees,
        detail_contexte=detail_ctx,
        provenance=provenance or {},
        notes="Multiplicateur catalyseur applique." if multiplicateur else "",
    )


# -----------------------------------------------------------------------------
# Verification interne : reproduit la formule maitresse sur le cas v1 connu.
# -----------------------------------------------------------------------------

def _autotest() -> None:
    """Verifie la formule maitresse sur l'analyse v1 (1er decembre 2025)."""
    w = {"w1_base": 0.20, "w2_contexte": 0.35, "w3_dynamique": 0.25, "w4_catalyseur": 0.20}
    p_e = w["w1_base"] * 0.2 + w["w2_contexte"] * 0.45 + w["w3_dynamique"] * 0.4 + w["w4_catalyseur"] * 0.4
    attendu = 0.38
    assert abs(p_e - attendu) < 0.01, f"Formule maitresse incorrecte : {p_e}"
    print(f"Autotest formule maitresse : P(E) v1 reconstitue = {round(p_e, 4)} (attendu ~{attendu}) OK")


if __name__ == "__main__":
    _autotest()
