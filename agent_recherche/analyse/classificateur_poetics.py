"""
classificateur_poetics.py
Etiquette chaque enregistrement par les dimensions POETICS-SN qu'il informe,
au moyen de lexiques par dimension (approche par regles, transparente).
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
from noyau.schema import Enregistrement

# Lexiques indicatifs par dimension POETICS-SN (Robert-Jay Green, adapte).
LEXIQUES = {
    "P": ["definition", "cadrage", "zone de sacrifice", "risque chronique", "probleme", "nommer"],
    "O": ["acteur", "structure", "pouvoir", "gouvernance", "organisation", "cartographie"],
    "E": ["explication", "cause", "attribution", "discours", "hegemonie", "recit", "narratif"],
    "T": ["echeance", "calendrier", "fenetre", "delai", "historique", "chronologie", "2027"],
    "I": ["interaction", "schismogenese", "conflit", "echange", "relation", "tension"],
    "C": ["coalition", "alliance", "solidarite", "partenaire", "mobilisation", "reseau"],
    "S": ["systemique", "structure", "fonction", "levier", "paradigme", "transformation"],
    "N": ["negociation", "dialogue", "mediation", "entente", "concession", "table"],
}


def etiqueter(e: Enregistrement) -> str:
    """Retourne les dimensions detectees, separees par virgule."""
    texte = " ".join([e.titre, e.resume, e.mots_cles]).lower()
    dims = [d for d, mots in LEXIQUES.items() if any(m in texte for m in mots)]
    return ",".join(dims)


def classifier_corpus(enregistrements: list[Enregistrement]) -> None:
    """Etiquette tout le corpus en place."""
    for e in enregistrements:
        e.dimensions_poetics = etiqueter(e)
