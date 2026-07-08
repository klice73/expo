"""
cli.py
Orchestrateur de l'agent de collecte et du moteur APES.

Enchainement : collecte multi-sources, verification des liens, classification
POETICS-SN, derivation des variables contextuelles (avec provenance), calcul
de P(E) versionne, exports et bibliographie.

Usage :
    python cli.py --config config_apes.yaml

Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import argparse
import json
import sys
from pathlib import Path

import yaml

from noyau.client_http import ClientPoli
from noyau.stockage import Stockage
from noyau.deduplication import dedupliquer
from connecteurs import pubmed, europepmc, openalex, crossref
from connecteurs import donnees_gouv, recherche_web, qualite_air
from connecteurs.veille_rss import veille_rss, verifier_liens
from analyse import classificateur_poetics
from analyse import pont_apes
from analyse.moteur_apes import calculer_p_e


def charger_config(chemin: str) -> dict:
    with open(chemin, encoding="utf-8") as f:
        return yaml.safe_load(f)


def _collecte_sure(nom: str, fonction) -> list:
    """Execute un connecteur en isolant ses erreurs.

    Une source qui echoue (reseau, 403, delai) est journalisee et ignoree ;
    les autres sources continuent. Conforme au cahier de charges.
    """
    try:
        return fonction()
    except Exception as exc:
        print(f"   [avertissement] source {nom} indisponible : {type(exc).__name__}")
        return []


def executer(chemin_config: str) -> None:
    cfg = charger_config(chemin_config)
    client = ClientPoli(
        nom_agent=cfg["nom_agent"],
        contact=cfg["contact_agent"],
        delai_min_s=cfg["delai_min_par_domaine_s"],
        hotes_api_officielle=cfg.get("hotes_api_officielle", []),
    )
    stock = Stockage()

    print("1. Collecte scientifique (PubMed, Europe PMC, OpenAlex, Crossref) ...")
    requete = " ".join(cfg["mots_cles"][:3])
    mailto = cfg.get("contact_agent", "")
    corpus: list = []
    corpus += _collecte_sure("pubmed", lambda: pubmed.rechercher(client, requete, nb_max=15))
    corpus += _collecte_sure("europepmc", lambda: europepmc.rechercher(client, requete, nb_max=15))
    corpus += _collecte_sure("openalex", lambda: openalex.rechercher(client, requete, nb_max=15, mailto=mailto))
    corpus += _collecte_sure("crossref", lambda: crossref.rechercher(client, requete, nb_max=15, mailto=mailto))
    brut = len(corpus)
    corpus = dedupliquer(corpus)
    print(f"   {brut} references brutes, {len(corpus)} apres deduplication croisee.")

    print("2. Donnees gouvernementales (Donnees Quebec, Canada, INRP) ...")
    requete_data = " ".join(cfg["mots_cles"][:2])
    corpus += _collecte_sure("donnees_quebec", lambda: donnees_gouv.donnees_quebec(client, requete_data))
    corpus += _collecte_sure("donnees_canada", lambda: donnees_gouv.donnees_canada(client, requete_data))
    corpus += _collecte_sure("inrp", lambda: donnees_gouv.inrp(client, requete_data))

    print("3. Recherche web (API officielle) ...")
    rw = cfg.get("recherche_web", {})
    if rw.get("actif"):
        cle = recherche_web.cle_depuis_env(rw.get("cle_env", "BRAVE_API_KEY"))
        if cle:
            corpus += _collecte_sure(
                "recherche_web",
                lambda: recherche_web.rechercher(requete, cle, rw.get("nb_max", 10)),
            )
        else:
            print("   [info] pas de cle Brave dans l'environnement, recherche web ignoree.")
    else:
        print("   recherche web desactivee dans la config.")

    if cfg.get("flux_rss"):
        print("4. Veille media (RSS) ...")
        media = veille_rss(cfg["flux_rss"], cfg["mots_cles"])
        corpus.extend(media)
        print(f"   {len(media)} items media.")
    else:
        print("4. Veille media : aucun flux configure, ignore.")

    print("5. Verification des liens (HEAD) ...")
    verifier_liens(client, corpus)

    print("6. Classification POETICS-SN ...")
    classificateur_poetics.classifier_corpus(corpus)

    print("7. Stockage et deduplication ...")
    retenus = 0
    for e in corpus:
        if stock.inserer(e):
            retenus += 1
    print(f"   {retenus} nouveaux enregistrements ({len(corpus) - retenus} doublons ecartes).")

    print("8. Derivation des variables contextuelles APES ...")
    valeurs, provenance, maj = pont_apes.deriver_signaux(cfg, corpus)

    # Qualite de l'air : si un CSV de station est configure, on extrait les
    # mesures d'arsenic et on alimente urgence_percue par les depassements.
    qa = cfg.get("qualite_air", {})
    if qa.get("url_csv"):
        mesures, url_src = qualite_air.extraire_arsenic(
            client, qa["url_csv"], qa.get("colonne_arsenic", "arsenic"),
            qa.get("separateur", ","), qa.get("decimale", "."),
        )
        if mesures:
            pont_apes.integrer_signaux_air(valeurs, provenance, maj, cfg, mesures, [url_src])
            depass = sum(1 for m in mesures if m >= cfg["cartographie_variables"]["urgence_percue"]["seuil_arsenic_ng_m3"])
            print(f"   Qualite air : {len(mesures)} mesures, {depass} depassements du seuil.")
        else:
            print("   Qualite air : CSV inaccessible ou colonne absente, ignore.")

    nb_evenements = pont_apes.compter_evenements_positifs(
        corpus, cfg["p_dynamique"]["fenetre_jours"]
    )
    force_cat = pont_apes.force_catalyseur(corpus)
    print(f"   Variables mises a jour par preuve : {', '.join(maj) or 'aucune'}")

    print("9. Calcul de P(E) ...")
    instantane = calculer_p_e(
        cfg=cfg,
        valeurs_contexte=valeurs,
        nb_evenements_positifs=nb_evenements,
        force_catalyseur=force_cat,
        variables_mises_a_jour=maj,
        provenance=provenance,
    )
    stock.enregistrer_instantane(instantane.to_dict())

    print("10. Exports ...")
    stock.exporter_csv()
    stock.exporter_json()
    Path("sortie").mkdir(exist_ok=True)
    with open("sortie/apes_instantane.json", "w", encoding="utf-8") as f:
        json.dump(instantane.to_dict(), f, ensure_ascii=False, indent=2)

    print()
    print("=========================================================")
    print(f"  P(E) = {instantane.p_e}   IC 95 pourcent [{instantane.ic_bas}, {instantane.ic_haut}]")
    print(f"  P_base={instantane.p_base}  P_contexte={instantane.p_contexte}  "
          f"P_dynamique={instantane.p_dynamique}  P_catalyseur={instantane.p_catalyseur}")
    print(f"  POETICS-SN global = {instantane.poetics_global} / 100")
    print(f"  Version : {instantane.version}")
    if instantane.variables_reportees:
        print(f"  Variables reportees (non prouvees ce cycle) : "
              f"{', '.join(instantane.variables_reportees)}")
    print("=========================================================")

    if client.sources_refusees:
        with open("sortie/sources_a_verifier_manuellement.csv", "w", encoding="utf-8") as f:
            f.write("url_refusee_par_robots\n")
            for u in client.sources_refusees:
                f.write(u + "\n")
        print(f"  {len(client.sources_refusees)} source(s) refusee(s) par robots.txt, journalisees.")

    stock.fermer()


def main() -> None:
    parseur = argparse.ArgumentParser(description="Agent de collecte et moteur APES")
    parseur.add_argument("--config", default="config_apes.yaml")
    args = parseur.parse_args()
    if not Path(args.config).exists():
        print(f"Configuration introuvable : {args.config}", file=sys.stderr)
        sys.exit(1)
    executer(args.config)


if __name__ == "__main__":
    main()
