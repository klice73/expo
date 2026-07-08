"""
test_pont_apes.py
Tests du pont corpus vers variables APES : analyse des dates et fenetre
glissante de P_dynamique (la regression corrigee), plus integration des
mesures d'arsenic dans urgence_percue.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
from datetime import datetime, timezone

from noyau.schema import Enregistrement
from analyse.pont_apes import (
    _analyser_date,
    compter_evenements_positifs,
    integrer_signaux_air,
)

MAINTENANT = datetime(2026, 3, 8, tzinfo=timezone.utc)


def _item(date: str) -> Enregistrement:
    return Enregistrement(
        id="x" + date, type="media", titre="t", source="media_rss",
        url="http://ex", date_publication=date,
    )


def test_analyser_date_formats_varies():
    assert _analyser_date("2026-03-08T12:00:00+00:00").year == 2026
    assert _analyser_date("2026-03-08").month == 3
    assert _analyser_date("2026/03/08").day == 8
    assert _analyser_date("2026").year == 2026
    # RFC822 des flux RSS non normalises.
    d = _analyser_date("Mon, 05 Mar 2026 12:00:00 GMT")
    assert d is not None and d.month == 3 and d.day == 5
    # Toujours aware (UTC) pour permettre la comparaison.
    assert _analyser_date("2026-03-08").tzinfo is not None


def test_analyser_date_invalide_ou_vide():
    assert _analyser_date("") is None
    assert _analyser_date("   ") is None
    assert _analyser_date("pas une date") is None
    assert _analyser_date(None) is None


def test_fenetre_ne_compte_que_les_items_recents_dates():
    corpus = [
        _item("2026-03-01"),                     # 7 jours avant : dans la fenetre
        _item("2026-02-10"),                     # 26 jours avant : dans la fenetre
        _item("Mon, 05 Mar 2026 12:00:00 GMT"),  # RFC822 recent : dans la fenetre
        _item("2025-12-01"),                     # 97 jours avant : hors fenetre
        _item("2026"),                           # 1er janv. 2026 : hors fenetre (>45 j)
        _item(""),                               # sans date : non compte
        _item("2026-06-01"),                     # futur : non compte
    ]
    compte = compter_evenements_positifs(corpus, fenetre_jours=45, maintenant=MAINTENANT)
    assert compte == 3


def test_fenetre_vide_si_aucune_date():
    corpus = [_item(""), _item("date bidon")]
    assert compter_evenements_positifs(corpus, 45, maintenant=MAINTENANT) == 0


def test_integrer_signaux_air_calcule_urgence(cfg):
    valeurs, provenance, maj = {}, {}, []
    # Seuil de depassement = 45 ng/m3 (config). 3 mesures sur 4 depassent.
    mesures = [50.0, 60.0, 10.0, 90.0]
    integrer_signaux_air(valeurs, provenance, maj, cfg, mesures, ["http://station"])
    # urgence = 0.5 + 0.5 * (3/4) = 0.875
    assert abs(valeurs["urgence_percue"] - 0.875) < 1e-9
    assert "urgence_percue" in maj
    assert provenance["urgence_percue"] == ["http://station"]


def test_integrer_signaux_air_sans_mesures_ne_touche_rien(cfg):
    valeurs, provenance, maj = {}, {}, []
    integrer_signaux_air(valeurs, provenance, maj, cfg, [], [])
    assert valeurs == {} and maj == []
