"""
pubmed.py
Connecteur PubMed via NCBI E-utilities (esearch, esummary).
API officielle, gratuite. Chaque PMID retenu est verifie comme resolvable.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import hashlib

from noyau.client_http import ClientPoli
from noyau.schema import Enregistrement

BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"


def rechercher(client: ClientPoli, requete: str, nb_max: int = 20) -> list[Enregistrement]:
    """Recherche PubMed et retourne des enregistrements normalises."""
    r = client.obtenir(
        f"{BASE}/esearch.fcgi",
        params={"db": "pubmed", "term": requete, "retmax": nb_max, "retmode": "json"},
    )
    if r is None:
        return []
    ids = r.json().get("esearchresult", {}).get("idlist", [])
    if not ids:
        return []

    s = client.obtenir(
        f"{BASE}/esummary.fcgi",
        params={"db": "pubmed", "id": ",".join(ids), "retmode": "json"},
    )
    if s is None:
        return []
    resultat = s.json().get("result", {})

    enregistrements = []
    for pmid in ids:
        item = resultat.get(pmid, {})
        if not item:
            continue
        titre = item.get("title", "").strip()
        auteurs = ", ".join(a.get("name", "") for a in item.get("authors", []))
        annee = item.get("pubdate", "")[:4]
        doi = ""
        for aid in item.get("articleids", []):
            if aid.get("idtype") == "doi":
                doi = aid.get("value", "")
        url = f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
        enregistrements.append(
            Enregistrement(
                id="pmid:" + pmid,
                type="scientifique",
                titre=titre,
                source="pubmed",
                url=url,
                date_publication=annee,
                identifiant_perenne=(f"PMID:{pmid}" + (f"; DOI:{doi}" if doi else "")),
                auteurs=auteurs,
                mots_cles=requete,
            )
        )
    return enregistrements


def verifier_pmid(client: ClientPoli, pmid: str) -> bool:
    """Confirme qu'un PMID resout reellement avant citation officielle."""
    pmid = pmid.replace("PMID:", "").strip()
    r = client.obtenir(
        f"{BASE}/esummary.fcgi",
        params={"db": "pubmed", "id": pmid, "retmode": "json"},
    )
    if r is None:
        return False
    return pmid in r.json().get("result", {}).get("uids", [])
