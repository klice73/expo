"""
qualite_air.py
Telecharge un CSV de station de qualite de l'air et en extrait les valeurs
d'arsenic (ng/m3), pour alimenter la variable urgence_percue via le pont APES.

Le nom de colonne, le separateur et le format decimal sont configurables, car
les schemas de CSV varient d'une station a l'autre.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import csv
import io

from noyau.client_http import ClientPoli


def _en_float(valeur: str, decimale: str) -> float | None:
    if valeur is None:
        return None
    v = valeur.strip()
    if not v:
        return None
    # Valeurs sous le seuil de detection (ex. "< 3", "<0,5") : la vraie mesure
    # est sous la limite indiquee, donc jamais un depassement. On retient la
    # limite comme borne haute prudente. Un ">" eventuel est retire de meme.
    v = v.lstrip("<>").strip()
    if decimale == ",":
        # Retire un separateur de milliers "." puis convertit la virgule.
        v = v.replace(".", "").replace(",", ".")
    v = v.replace(" ", "")   # espaces insecables ou de milliers
    try:
        return float(v)
    except ValueError:
        return None


def _resoudre_colonne(entetes: list[str], voulue: str) -> str | None:
    """
    Trouve le vrai nom de colonne dans le CSV en tolerant la casse, les
    espaces et un BOM residuel. Retourne None si aucune colonne ne correspond.
    """
    if not entetes:
        return None
    cible = voulue.strip().lower().lstrip("﻿")
    for entete in entetes:
        if entete is None:
            continue
        if entete.strip().lower().lstrip("﻿") == cible:
            return entete
    return None


def extraire_arsenic(
    client: ClientPoli,
    url_csv: str,
    colonne_arsenic: str,
    separateur: str = ",",
    decimale: str = ".",
) -> tuple[list[float], str]:
    """
    Retourne (liste des mesures d'arsenic en ng/m3, url source).
    Retourne une liste vide si le CSV est inaccessible ou la colonne absente.

    Tolere : BOM en tete de fichier, nom de colonne a la casse/aux espaces
    differents, virgule decimale, separateurs de milliers et valeurs sous le
    seuil de detection ("< 3").
    """
    if not url_csv or not colonne_arsenic:
        return [], url_csv
    r = client.obtenir(url_csv)
    if r is None:
        return [], url_csv
    # Retire un BOM eventuel pour que la premiere entete soit propre.
    texte = r.text.lstrip("﻿")
    lecteur = csv.DictReader(io.StringIO(texte), delimiter=separateur)
    colonne = _resoudre_colonne(lecteur.fieldnames or [], colonne_arsenic)
    if colonne is None:
        return [], url_csv
    mesures = []
    for ligne in lecteur:
        valeur = _en_float(ligne.get(colonne), decimale)
        if valeur is not None:
            mesures.append(valeur)
    return mesures, url_csv
