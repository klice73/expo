"""
ckan.py
Connecteur generique pour portails de donnees ouvertes CKAN (package_search).
Utilise par Donnees Quebec, Donnees Canada et INRP.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import hashlib

from noyau.client_http import ClientPoli
from noyau.schema import Enregistrement


def _titre(item: dict) -> str:
    titre = item.get("title")
    if titre:
        return titre.strip()
    tt = item.get("title_translated") or {}
    return (tt.get("fr") or tt.get("en") or "").strip()


def rechercher(
    client: ClientPoli,
    base_api: str,
    base_portail: str,
    source: str,
    requete: str,
    nb_max: int = 15,
) -> list[Enregistrement]:
    """Recherche de jeux de donnees CKAN. base_api pointe sur package_search."""
    r = client.obtenir(base_api, params={"q": requete, "rows": nb_max})
    if r is None:
        return []
    resultats = r.json().get("result", {}).get("results", [])

    enregistrements = []
    for item in resultats:
        titre = _titre(item)
        slug = item.get("name", "")
        organisation = (item.get("organization") or {}).get("title", "")
        # ressources CSV du jeu de donnees (utiles pour extraction ulterieure).
        ressources_csv = [
            res.get("url", "")
            for res in item.get("resources", [])
            if (res.get("format", "") or "").lower() in ("csv", "txt", "tsv")
        ]
        url_portail = f"{base_portail}/dataset/{slug}" if slug else base_portail
        resume = (item.get("notes", "") or "")[:500]
        if ressources_csv:
            resume += " | ressources CSV: " + " ; ".join(ressources_csv[:3])

        uid = f"{source}:" + (slug or hashlib.sha1(titre.encode()).hexdigest()[:12])
        enregistrements.append(
            Enregistrement(
                id=uid,
                type="donnees",
                titre=titre,
                source=source,
                url=url_portail,
                date_publication=item.get("metadata_modified", "")[:10],
                identifiant_perenne=f"{source}:{slug}" if slug else "",
                auteurs=organisation,
                resume=resume,
                mots_cles=requete,
            )
        )
    return enregistrements
