"""
europepmc.py
Connecteur Europe PMC (API REST publique, sans cle).
Complete PubMed, donne acces au texte integral en libre acces quand disponible.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import hashlib

from noyau.client_http import ClientPoli
from noyau.schema import Enregistrement

BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"


def rechercher(client: ClientPoli, requete: str, nb_max: int = 20) -> list[Enregistrement]:
    r = client.obtenir(
        BASE,
        params={
            "query": requete,
            "format": "json",
            "pageSize": nb_max,
            "resultType": "core",
        },
    )
    if r is None:
        return []
    resultats = r.json().get("resultList", {}).get("result", [])

    enregistrements = []
    for item in resultats:
        pmid = item.get("pmid", "")
        doi = item.get("doi", "")
        titre = (item.get("title", "") or "").strip()
        identifiant = ""
        if pmid:
            identifiant = f"PMID:{pmid}"
        if doi:
            identifiant = (identifiant + "; " if identifiant else "") + f"DOI:{doi}"
        # identifiant d'enregistrement : DOI en priorite, sinon PMID, sinon source id.
        if doi:
            uid = "doi:" + doi.lower()
        elif pmid:
            uid = "pmid:" + pmid
        else:
            uid = "epmc:" + str(item.get("id", hashlib.sha1(titre.encode()).hexdigest()[:12]))

        url = ""
        if doi:
            url = f"https://doi.org/{doi}"
        elif pmid:
            url = f"https://europepmc.org/article/MED/{pmid}"

        enregistrements.append(
            Enregistrement(
                id=uid,
                type="scientifique",
                titre=titre,
                source="europepmc",
                url=url,
                date_publication=str(item.get("pubYear", "")),
                identifiant_perenne=identifiant,
                auteurs=item.get("authorString", ""),
                resume=(item.get("abstractText", "") or "")[:800],
                mots_cles=requete,
            )
        )
    return enregistrements
