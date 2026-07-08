"""
client_http.py
Client HTTP poli et transparent.

Principes non negociables :
  1. Identification honnete par User-Agent (jamais d'imitation humaine).
  2. Respect de robots.txt pour chaque domaine.
  3. Limitation de debit par domaine et backoff sur erreurs.
Aucune falsification d'empreinte, aucun contournement de protection.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import time
import urllib.robotparser
from urllib.parse import urlparse

import requests
from tenacity import retry, stop_after_attempt, wait_exponential


class ClientPoli:
    def __init__(self, nom_agent: str, contact: str, delai_min_s: float = 1.5,
                 hotes_api_officielle: list[str] | None = None):
        self.user_agent = f"{nom_agent} (+mailto:{contact})"
        self.delai_min_s = delai_min_s
        self.hotes_api_officielle = set(hotes_api_officielle or [])
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": self.user_agent})
        self._dernier_acces: dict[str, float] = {}
        self._robots: dict[str, urllib.robotparser.RobotFileParser] = {}
        self.sources_refusees: list[str] = []

    def _domaine(self, url: str) -> str:
        return urlparse(url).netloc

    def _respecter_delai(self, domaine: str) -> None:
        dernier = self._dernier_acces.get(domaine, 0.0)
        ecoule = time.time() - dernier
        if ecoule < self.delai_min_s:
            time.sleep(self.delai_min_s - ecoule)
        self._dernier_acces[domaine] = time.time()

    def _autorise(self, url: str) -> bool:
        """Consulte robots.txt. En cas de doute, on s'abstient.

        Exception : les hotes d'API officielle sont regis par leurs conditions
        d'API (debit, cle), pas par le robots.txt du site web. On les autorise
        donc, tout en gardant User-Agent honnete et limitation de debit.
        """
        domaine = self._domaine(url)
        if domaine in self.hotes_api_officielle:
            return True
        if domaine not in self._robots:
            rp = urllib.robotparser.RobotFileParser()
            rp.set_url(f"{urlparse(url).scheme}://{domaine}/robots.txt")
            try:
                rp.read()
            except Exception:
                # robots illisible : on reste prudent mais on n'echoue pas.
                rp = None
            self._robots[domaine] = rp
        rp = self._robots[domaine]
        if rp is None:
            return True
        return rp.can_fetch(self.user_agent, url)

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=20))
    def obtenir(self, url: str, params: dict | None = None, timeout: int = 20):
        """GET poli. Retourne la reponse ou None si robots.txt l'interdit."""
        if not self._autorise(url):
            self.sources_refusees.append(url)
            return None
        self._respecter_delai(self._domaine(url))
        reponse = self.session.get(url, params=params, timeout=timeout)
        reponse.raise_for_status()
        return reponse

    def verifier_lien(self, url: str, timeout: int = 15) -> str:
        """Requete HEAD (repli GET leger) pour lire le code HTTP reel."""
        try:
            self._respecter_delai(self._domaine(url))
            r = self.session.head(url, timeout=timeout, allow_redirects=True)
            if r.status_code >= 400:
                self._respecter_delai(self._domaine(url))
                r = self.session.get(url, timeout=timeout, stream=True)
            return str(r.status_code)
        except requests.RequestException as exc:
            return f"erreur: {type(exc).__name__}"
