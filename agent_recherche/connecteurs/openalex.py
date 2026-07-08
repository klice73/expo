"""
openalex.py
Connecteur OpenAlex (API publique, sans cle).
Graphe de citations et large couverture. Le resume est reconstruit a partir
de l'index inverse fourni par OpenAlex.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import hashlib

from noyau.client_http import ClientPoli
from noyau.schema import Enregistrement

BASE = "https://api.openalex.org/works"


def _reconstruire_resume(index_inverse: dict | None) -> str:
    """Recompose le texte du resume depuis l'index inverse {mot: [positions]}."""
    if not index_inverse:
        return ""
    positions = []
    for mot, indices in index_inverse.items():
        for i in indices:
            positions.append((i, mot))
    positions.sort(key=lambda p: p[0])
    return " ".join(mot for _, mot in positions)[:800]


def rechercher(client: ClientPoli, requete: str, nb_max: int = 20, mailto: str = "") -> list[Enregistrement]:
    params = {"search": requete, "per_page": nb_max}
    if mailto:
        params["mailto"] = mailto
    r = client.obtenir(BASE, params=params)
    if r is None:
        return []
    resultats = r.json().get("results", [])

    enregistrements = []
    for item in resultats:
        doi = (item.get("doi") or "").replace("https://doi.org/", "")
        titre = (item.get("title") or "").strip()
        auteurs = ", ".join(
            a.get("author", {}).get("display_name", "")
            for a in item.get("authorships", [])
        )
        journal = (item.get("primary_location") or {}).get("source") or {}
        journal_nom = journal.get("display_name", "") if journal else ""

        if doi:
            uid = "doi:" + doi.lower()
            url = f"https://doi.org/{doi}"
            identifiant = f"DOI:{doi}"
        else:
            oaid = (item.get("id") or "").split("/")[-1]
            uid = "openalex:" + (oaid or hashlib.sha1(titre.encode()).hexdigest()[:12])
            url = item.get("id", "")
            identifiant = f"OpenAlex:{oaid}"

        enregistrements.append(
            Enregistrement(
                id=uid,
                type="scientifique",
                titre=titre,
                source="openalex",
                url=url,
                date_publication=str(item.get("publication_year", "")),
                identifiant_perenne=identifiant,
                auteurs=auteurs,
                resume=_reconstruire_resume(item.get("abstract_inverted_index")),
                mots_cles=(requete + (f"; {journal_nom}" if journal_nom else "")),
            )
        )
    return enregistrements
