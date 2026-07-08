"""
recherche_web.py
Connecteur de recherche web via l'API officielle Brave Search.
Necessite une cle (aucune API de recherche serieuse n'est sans cle, et on ne
contourne aucun moteur). Si aucune cle n'est fournie, le connecteur ne fait rien.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import hashlib
import os

import requests

from noyau.schema import Enregistrement

BASE = "https://api.search.brave.com/res/v1/web/search"


def rechercher(requete: str, cle: str = "", nb_max: int = 10) -> list[Enregistrement]:
    if not cle:
        return []
    entetes = {"Accept": "application/json", "X-Subscription-Token": cle}
    try:
        r = requests.get(BASE, headers=entetes, params={"q": requete, "count": nb_max}, timeout=20)
        r.raise_for_status()
    except requests.RequestException:
        return []

    resultats = r.json().get("web", {}).get("results", [])
    enregistrements = []
    for item in resultats:
        url = item.get("url", "")
        uid = "web:" + hashlib.sha1(url.encode()).hexdigest()[:16]
        enregistrements.append(
            Enregistrement(
                id=uid,
                type="web",
                titre=(item.get("title", "") or "").strip(),
                source="recherche_web",
                url=url,
                date_publication=item.get("age", ""),
                resume=(item.get("description", "") or "")[:500],
                mots_cles=requete,
            )
        )
    return enregistrements


def cle_depuis_env(nom_variable: str) -> str:
    """Lit la cle Brave depuis une variable d'environnement, si presente."""
    return os.environ.get(nom_variable, "")
