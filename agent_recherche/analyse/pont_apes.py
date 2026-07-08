"""
pont_apes.py
Transforme le corpus collecte en signaux de preuve pour les variables
contextuelles APES, en conservant la provenance (URL qui justifient chaque
mise a jour). Les variables non prouvables sont reportees telles quelles.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import math
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

from noyau.schema import Enregistrement


def _normaliser_volume(n: int, saturation: int = 15) -> float:
    """Convertit un decompte en signal 0 a 1 (saturation douce)."""
    return round(1.0 - math.exp(-n / saturation), 3)


def _analyser_date(brut: str) -> datetime | None:
    """
    Convertit une date de publication en datetime aware (UTC), ou None si la
    date est absente ou illisible. Tolere les formats des differentes sources
    (ISO complet, date seule, mois seul, annee seule).
    """
    if not brut:
        return None
    texte = brut.strip()
    try:
        d = datetime.fromisoformat(texte.replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except ValueError:
        pass
    for longueur, fmt in ((10, "%Y-%m-%d"), (10, "%Y/%m/%d"), (7, "%Y-%m"), (4, "%Y")):
        try:
            return datetime.strptime(texte[:longueur], fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    # Dernier recours : format courrier RFC822 des flux RSS (ex. "Mon, 08 Mar
    # 2026 12:00:00 GMT") si le connecteur n'a pas deja normalise en ISO.
    try:
        d = parsedate_to_datetime(texte)
        return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except (TypeError, ValueError):
        return None


def deriver_signaux(cfg: dict, corpus: list[Enregistrement]) -> tuple[dict, dict, list]:
    """
    Retourne (valeurs_mises_a_jour, provenance, liste_variables_maj).
    Seules les variables cartographiees et prouvees sont mises a jour ;
    le reste des valeurs_courantes est reporte par l'appelant.
    """
    carto = cfg.get("cartographie_variables", {})
    valeurs = dict(cfg["p_contexte"]["valeurs_courantes"])  # point de depart
    provenance: dict = {}
    maj: list = []

    for variable, regle in carto.items():
        methode = regle.get("methode")

        if methode == "volume_recence_media":
            types = set(regle.get("types_source", []))
            items = [e for e in corpus if e.source in types]
            if items:
                valeurs[variable] = _normaliser_volume(len(items))
                provenance[variable] = [e.url for e in items[:10]]
                maj.append(variable)

        elif methode == "presence_indices":
            indices = [i.lower() for i in regle.get("indices", [])]
            preuves = []
            for e in corpus:
                texte = " ".join([e.titre, e.resume, e.mots_cles]).lower()
                if any(ind in texte for ind in indices):
                    preuves.append(e.url)
            if preuves:
                valeurs[variable] = _normaliser_volume(len(preuves), saturation=8)
                provenance[variable] = preuves[:10]
                maj.append(variable)

        elif methode == "depassement_norme":
            # Alimente par le connecteur qualite de l'air (a brancher).
            # Ici on laisse la valeur reportee ; le connecteur air ecrira
            # directement urgence_percue via signaux_air si disponible.
            pass

    return valeurs, provenance, maj


def integrer_signaux_air(
    valeurs: dict, provenance: dict, maj: list, cfg: dict,
    mesures_arsenic_ng_m3: list[float] | None, urls_source: list[str] | None,
) -> None:
    """
    Optionnel : si des mesures d'arsenic sont fournies, calcule urgence_percue
    a partir des depassements du seuil (45 ng/m3) versus la norme RAA (3 ng/m3).
    """
    if not mesures_arsenic_ng_m3:
        return
    regle = cfg["cartographie_variables"].get("urgence_percue", {})
    seuil = regle.get("seuil_arsenic_ng_m3", 45)
    total = len(mesures_arsenic_ng_m3)
    depassements = sum(1 for m in mesures_arsenic_ng_m3 if m >= seuil)
    if total:
        ratio = depassements / total
        # Plus il y a de depassements, plus l'urgence percue monte.
        valeurs["urgence_percue"] = round(min(1.0, 0.5 + 0.5 * ratio), 3)
        provenance["urgence_percue"] = (urls_source or [])[:10]
        maj.append("urgence_percue")


def compter_evenements_positifs(
    corpus: list[Enregistrement], fenetre_jours: int, maintenant: datetime | None = None
) -> int:
    """
    Compte les evenements recents servant de proxy de momentum pour P_dynamique.

    Seuls les items dont la date de publication tombe dans la fenetre glissante
    ([maintenant - fenetre_jours, maintenant]) sont comptes. Un item sans date
    lisible n'est pas compte : sans preuve de recence, il ne peut pas temoigner
    du momentum. La saturation de P_dynamique reste geree par son plafond dans
    la config (calcul_p_dynamique), donc aucun plafond arbitraire ici.

    A raffiner avec un vrai fichier d'evenements horodates (README, point 5).
    """
    maintenant = maintenant or datetime.now(timezone.utc)
    debut = maintenant - timedelta(days=fenetre_jours)
    compte = 0
    for e in corpus:
        date = _analyser_date(e.date_publication)
        if date is not None and debut <= date <= maintenant:
            compte += 1
    return compte


def force_catalyseur(corpus: list[Enregistrement]) -> float:
    """
    Estime la force agregee des catalyseurs a partir d'indices forts.
    A remplacer par le fichier CATALYSEURS horodate quand disponible.
    """
    indices_forts = ["biosurveillance", "recours collectif", "upac", "onu", "suspension"]
    trouve = 0
    for e in corpus:
        texte = " ".join([e.titre, e.resume, e.mots_cles]).lower()
        if any(i in texte for i in indices_forts):
            trouve += 1
    if trouve == 0:
        return 0.3
    return round(min(0.9, 0.5 + 0.08 * trouve), 3)
