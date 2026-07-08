"""
deduplication.py
Deduplication croisee du corpus multi-sources.
Cle canonique : DOI en priorite, sinon PMID, sinon empreinte d'URL.
En cas de doublon, on conserve l'enregistrement et on complete les champs vides
avec ceux du doublon (resume, auteurs, identifiant).
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import hashlib
import re

from noyau.schema import Enregistrement


def _cle_canonique(e: Enregistrement) -> str:
    ident = (e.identifiant_perenne or "").lower()
    m_doi = re.search(r"doi:\s*([^\s;]+)", ident)
    if m_doi:
        return "doi:" + m_doi.group(1)
    m_pmid = re.search(r"pmid:\s*([0-9]+)", ident)
    if m_pmid:
        return "pmid:" + m_pmid.group(1)
    if e.url:
        return "url:" + hashlib.sha1(e.url.lower().encode()).hexdigest()[:16]
    return "titre:" + hashlib.sha1(e.titre.lower().encode()).hexdigest()[:16]


def _completer(garde: Enregistrement, autre: Enregistrement) -> None:
    """Complete les champs vides de garde avec ceux de autre."""
    for champ in ("resume", "auteurs", "identifiant_perenne", "date_publication", "url"):
        if not getattr(garde, champ) and getattr(autre, champ):
            setattr(garde, champ, getattr(autre, champ))
    # trace des sources fusionnees dans les mots cles.
    if autre.source and autre.source not in garde.mots_cles:
        garde.mots_cles = (garde.mots_cles + f"; source:{autre.source}").strip("; ")


def dedupliquer(corpus: list[Enregistrement]) -> list[Enregistrement]:
    """Retourne un corpus dedoublonne, fusion des champs les plus riches."""
    par_cle: dict[str, Enregistrement] = {}
    for e in corpus:
        cle = _cle_canonique(e)
        if cle in par_cle:
            garde = par_cle[cle]
            # on garde le resume le plus long des deux.
            if len(e.resume) > len(garde.resume):
                garde.resume = e.resume
            _completer(garde, e)
        else:
            par_cle[cle] = e
    return list(par_cle.values())
