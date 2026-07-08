"""
test_moteur_apes.py
Tests du moteur APES : sous-composantes et formule maitresse.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import copy
import math

from analyse.moteur_apes import (
    sigmoide,
    calcul_p_base,
    calcul_p_contexte,
    calcul_p_dynamique,
    calcul_p_catalyseur,
    calculer_p_e,
)


def test_sigmoide_bornes_et_centre():
    assert sigmoide(0.0) == 0.5
    assert sigmoide(100.0) > 0.999
    assert sigmoide(-100.0) < 0.001
    # Symetrie de la logistique.
    assert math.isclose(sigmoide(2.0) + sigmoide(-2.0), 1.0, abs_tol=1e-9)


def test_p_base_valeur_calibree_prime(cfg):
    # La config livree porte valeur_calibree = 0.28 (v6).
    assert calcul_p_base(cfg) == 0.28


def test_p_base_retombe_sur_laplace_sans_calibration(cfg):
    sans = copy.deepcopy(cfg)
    sans["p_base"]["valeur_calibree"] = None
    # (4 + 1) / (9 + 1 + 2) = 5 / 12 = 0.4167
    assert math.isclose(calcul_p_base(sans), 5 / 12, abs_tol=1e-9)


def test_p_contexte_reproduit_le_v6(cfg):
    # Avec les valeurs_courantes de la config et le facteur d'echelle calibre,
    # P_contexte doit reproduire la valeur enregistree au v6 (~0.71).
    valeurs = cfg["p_contexte"]["valeurs_courantes"]
    proba, detail = calcul_p_contexte(cfg, valeurs)
    assert abs(proba - 0.71) < 0.006
    # Le detail expose bien le predicteur lineaire et le logit pour tracabilite.
    assert "logit" in detail and "predicteur_lineaire" in detail


def test_p_dynamique_croit_puis_plafonne(cfg):
    base = cfg["p_dynamique"]["base"]
    incr = cfg["p_dynamique"]["increment"]
    plafond = cfg["p_dynamique"]["plafond"]
    assert calcul_p_dynamique(cfg, 0) == base
    assert math.isclose(calcul_p_dynamique(cfg, 3), base + 3 * incr, abs_tol=1e-9)
    assert calcul_p_dynamique(cfg, 100) == plafond


def test_p_catalyseur_seuil_et_multiplicateur(cfg):
    seuil = cfg["p_catalyseur"]["seuil_critique"]
    # Pile au seuil critique : sigmoide(0) = 0.5, pas de multiplicateur.
    proba, mult = calcul_p_catalyseur(cfg, seuil)
    assert math.isclose(proba, 0.5, abs_tol=1e-9)
    assert mult is False
    # Force elevee : multiplicateur actif (au dela de seuil_multiplicateur 0.8).
    proba_haut, mult_haut = calcul_p_catalyseur(cfg, 0.85)
    assert proba_haut > 0.8
    assert mult_haut is True


def test_formule_maitresse_integre_les_quatre_composantes(cfg):
    valeurs = cfg["p_contexte"]["valeurs_courantes"]
    instantane = calculer_p_e(
        cfg=cfg,
        valeurs_contexte=valeurs,
        nb_evenements_positifs=3,
        force_catalyseur=0.7,
        variables_mises_a_jour=[],
    )
    # P(E) = 0.20*0.28 + 0.35*0.7089 + 0.25*0.6 + 0.20*0.5987 = 0.5738
    assert abs(instantane.p_e - 0.5738) < 0.003
    assert instantane.p_base == 0.28
    assert 0.0 <= instantane.p_e <= 1.0
    assert instantane.ic_bas <= instantane.p_e <= instantane.ic_haut


def test_multiplicateur_catalyseur_rehausse_p_e(cfg):
    valeurs = cfg["p_contexte"]["valeurs_courantes"]
    sans = calculer_p_e(cfg=cfg, valeurs_contexte=valeurs,
                        nb_evenements_positifs=3, force_catalyseur=0.70)
    avec = calculer_p_e(cfg=cfg, valeurs_contexte=valeurs,
                        nb_evenements_positifs=3, force_catalyseur=0.90)
    # Au dela du seuil multiplicateur, P(E) est rehausse et une note l'indique.
    assert avec.p_e > sans.p_e
    assert "Multiplicateur" in avec.notes
