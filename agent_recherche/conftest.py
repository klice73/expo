"""
conftest.py
Configuration commune des tests : ajoute la racine du projet au chemin
d'import (pour que `analyse`, `noyau`, `connecteurs` soient importables) et
fournit une fixture qui charge la config reelle config_apes.yaml.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import sys
from pathlib import Path

import pytest
import yaml

RACINE = Path(__file__).resolve().parent
if str(RACINE) not in sys.path:
    sys.path.insert(0, str(RACINE))


@pytest.fixture
def cfg() -> dict:
    """Config APES reelle, telle que livree."""
    with open(RACINE / "config_apes.yaml", encoding="utf-8") as f:
        return yaml.safe_load(f)
