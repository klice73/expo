"""
donnees_gouv.py
Declinaisons du connecteur CKAN pour les portails gouvernementaux.
  - Donnees Quebec
  - Portail des donnees ouvertes du Canada
  - INRP (Inventaire national des rejets de polluants), via le portail canadien
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations

from noyau.client_http import ClientPoli
from noyau.schema import Enregistrement
from connecteurs import ckan

QUEBEC_API = "https://www.donneesquebec.ca/recherche/api/3/action/package_search"
QUEBEC_PORTAIL = "https://www.donneesquebec.ca/recherche"

CANADA_API = "https://open.canada.ca/data/api/3/action/package_search"
CANADA_PORTAIL = "https://open.canada.ca/data/fr"


def donnees_quebec(client: ClientPoli, requete: str, nb_max: int = 15) -> list[Enregistrement]:
    return ckan.rechercher(client, QUEBEC_API, QUEBEC_PORTAIL, "donnees_quebec", requete, nb_max)


def donnees_canada(client: ClientPoli, requete: str, nb_max: int = 15) -> list[Enregistrement]:
    return ckan.rechercher(client, CANADA_API, CANADA_PORTAIL, "donnees_canada", requete, nb_max)


def inrp(client: ClientPoli, requete: str, nb_max: int = 15) -> list[Enregistrement]:
    """
    INRP : on interroge le portail canadien en ciblant l'inventaire national des
    rejets de polluants. La requete est enrichie pour privilegier les jeux INRP.
    Si tu connais l'URL directe du CSV de rejets d'une installation, tu peux la
    donner au module qualite_air pour extraction ciblee.
    """
    requete_inrp = f"INRP NPRI {requete}"
    resultats = ckan.rechercher(client, CANADA_API, CANADA_PORTAIL, "inrp", requete_inrp, nb_max)
    return resultats
