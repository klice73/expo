"""
crossref.py
Connecteur Crossref (API publique, sans cle).
Metadonnees bibliographiques normalisees et resolution de DOI.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import re

from noyau.client_http import ClientPoli
from noyau.schema import Enregistrement

BASE = "https://api.crossref.org/works"


def _nettoyer_resume(brut: str) -> str:
    """Retire les balises JATS eventuelles du resume Crossref."""
    if not brut:
        return ""
    return re.sub(r"<[^>]+>", "", brut)[:800]


def rechercher(client: ClientPoli, requete: str, nb_max: int = 20, mailto: str = "") -> list[Enregistrement]:
    params = {"query": requete, "rows": nb_max}
    if mailto:
        params["mailto"] = mailto
    r = client.obtenir(BASE, params=params)
    if r is None:
        return []
    items = r.json().get("message", {}).get("items", [])

    enregistrements = []
    for item in items:
        doi = (item.get("DOI") or "").lower()
        titres = item.get("title") or [""]
        titre = (titres[0] if titres else "").strip()
        auteurs = ", ".join(
            f"{a.get('given','')} {a.get('family','')}".strip()
            for a in item.get("author", [])
        )
        conteneur = item.get("container-title") or [""]
        journal = conteneur[0] if conteneur else ""
        parties = (item.get("issued", {}).get("date-parts") or [[None]])[0]
        annee = str(parties[0]) if parties and parties[0] else ""

        if not doi:
            continue
        enregistrements.append(
            Enregistrement(
                id="doi:" + doi,
                type="scientifique",
                titre=titre,
                source="crossref",
                url=f"https://doi.org/{doi}",
                date_publication=annee,
                identifiant_perenne=f"DOI:{doi}",
                auteurs=auteurs,
                resume=_nettoyer_resume(item.get("abstract", "")),
                mots_cles=(requete + (f"; {journal}" if journal else "")),
            )
        )
    return enregistrements


def valider_doi(client: ClientPoli, doi: str) -> bool:
    """Confirme qu'un DOI resout reellement chez Crossref."""
    doi = doi.replace("DOI:", "").replace("https://doi.org/", "").strip().lower()
    r = client.obtenir(f"{BASE}/{doi}")
    if r is None:
        return False
    return r.json().get("status") == "ok"
