"""
schema.py
Schema unifie d'un enregistrement collecte, quelle que soit la source.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone


@dataclass
class Enregistrement:
    id: str
    type: str                 # scientifique, donnees, media, web, lien
    titre: str
    source: str               # pubmed, europepmc, media_rss, recherche_web, ...
    url: str
    date_publication: str = ""
    date_acces: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    identifiant_perenne: str = ""   # PMID ou DOI ou identifiant institutionnel
    auteurs: str = ""
    resume: str = ""
    mots_cles: str = ""
    statut_lien: str = ""           # code HTTP ou etat de verification
    dimensions_poetics: str = ""    # etiquettes P,O,E,T,I,C,S,N separees par virgule
    variables_indices: str = ""     # variables contextuelles temoignees

    def to_dict(self) -> dict:
        return asdict(self)
