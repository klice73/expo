"""
veille_rss.py et verification de liens.
Connecteurs legers. Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import hashlib
from datetime import datetime, timezone

import feedparser

from noyau.client_http import ClientPoli
from noyau.schema import Enregistrement


def _date_entree(entree) -> str:
    """
    Date de publication normalisee en ISO (UTC) quand feedparser a su analyser
    le flux ; sinon la chaine brute publiee (le pont sait lire le RFC822).
    """
    structure = entree.get("published_parsed") or entree.get("updated_parsed")
    if structure:
        return datetime(*structure[:6], tzinfo=timezone.utc).isoformat()
    return entree.get("published", "") or entree.get("updated", "")


def veille_rss(flux: list[str], mots_cles: list[str], nb_max: int = 30) -> list[Enregistrement]:
    """Parcourt des flux RSS et filtre par mots cles du sujet."""
    resultats = []
    mots = [m.lower() for m in mots_cles]
    for url_flux in flux:
        parse = feedparser.parse(url_flux)
        for entree in parse.entries[:nb_max]:
            texte = (entree.get("title", "") + " " + entree.get("summary", "")).lower()
            if not any(m in texte for m in mots):
                continue
            lien = entree.get("link", "")
            uid = "rss:" + hashlib.sha1(lien.encode("utf-8")).hexdigest()[:16]
            resultats.append(
                Enregistrement(
                    id=uid,
                    type="media",
                    titre=entree.get("title", "").strip(),
                    source="media_rss",
                    url=lien,
                    date_publication=_date_entree(entree),
                    resume=entree.get("summary", "")[:500],
                    mots_cles=", ".join(mots_cles),
                )
            )
    return resultats


def verifier_liens(client: ClientPoli, enregistrements: list[Enregistrement]) -> None:
    """Met a jour le statut_lien de chaque enregistrement (code HTTP reel)."""
    for e in enregistrements:
        if e.url:
            e.statut_lien = client.verifier_lien(e.url)
