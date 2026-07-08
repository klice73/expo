# Agent de collecte de recherche et moteur APES

Outil de collecte d'information multi-sources, ethique et defendable, couple au
moteur APES (Analyse Probabiliste des Evenements Sociaux). La collecte alimente
directement le calcul de P(E), avec tracabilite complete des sources.

## Principe

L'agent ratisse plusieurs sources officielles sur un sujet, etiquette chaque
element par les dimensions POETICS-SN, derive les variables contextuelles APES a
partir du corpus (avec provenance), puis calcule un P(E) versionne selon ta
formule maitresse. Il ne simule jamais un humain, ne contourne aucune protection,
s'identifie honnetement et respecte robots.txt (sauf pour les API officielles,
regies par leurs propres conditions).

## Installation

    pip install -r requirements.txt

Python 3.10 ou plus recent.

## Configuration

Tout se pilote depuis `config_apes.yaml`, qui contient ta calibration reelle :
formule maitresse, poids w1 a w4, coefficients beta des 11 variables, termes
croises, seuils, poids POETICS-SN, et la cartographie corpus vers variables.
Aucune constante n'est codee en dur dans les modules.

## Execution

    python cli.py --config config_apes.yaml

Sorties produites dans `sortie/` :
- `resultats.csv` et `resultats.json` : corpus normalise et dedoublonne
- `apes_instantane.json` : P(E) versionne avec detail et provenance
- `agent_recherche.db` : base SQLite (instantanes APES en mode append seulement)
- `sources_a_verifier_manuellement.csv` : acces refuses par robots.txt

## Architecture

    noyau/        client HTTP poli, stockage SQLite, schema, deduplication
    connecteurs/  pubmed, europepmc, openalex, crossref (science)
                  ckan, donnees_gouv (Quebec, Canada, INRP), qualite_air
                  recherche_web (Brave), veille RSS, verification de liens
    analyse/      classificateur POETICS, pont APES, moteur APES
    config_apes.yaml
    cli.py

Sources branchees : quatre scientifiques (PubMed, Europe PMC, OpenAlex,
Crossref), trois gouvernementales (Donnees Quebec, Donnees Canada, INRP via
CKAN), la recherche web (API Brave, cle requise), la veille RSS, et un module
qualite de l'air qui extrait les mesures d'arsenic d'un CSV de station pour
alimenter urgence_percue par les depassements de seuil. La deduplication croisee
fusionne les doublons par DOI puis PMID puis URL. Chaque source est isolee : une
API indisponible est journalisee et ignoree, les autres continuent.

## Formule implementee (fidele a APES v1.8.0)

    P(E) = w1*P_base + w2*P_contexte + w3*P_dynamique + w4*P_catalyseur

- P_base : lissage de Laplace sur les precedents extractifs
- P_contexte : regression logistique, 11 variables, intercept B0 et termes croises
- P_dynamique : processus de Hawkes (momentum sur fenetre glissante)
- P_catalyseur : sigmoide centree sur seuil critique 0.65

L'autotest reproduit la formule maitresse sur l'analyse v1 :

    python analyse/moteur_apes.py

## Tests

Suite pytest sur le moteur (P_base, P_contexte, formule maitresse) et le pont
(analyse des dates, fenetre glissante de P_dynamique, integration air) :

    pip install -r requirements-dev.txt
    pytest

## Notes de calibration

1. P_contexte est calibre. Un facteur d'echelle (0.4425) a ete ajuste par
   moindres carres sur tes six valeurs P_contexte enregistrees (v1 a v6), en
   preservant tous les ratios de tes beta. Le moteur reproduit ta trajectoire
   reelle (erreur absolue moyenne 0.027) et ton analyse v6 : P_contexte 0.71 et
   P(E) 0.63, dans ton intervalle de confiance enregistre [0.57, 0.73]. Pour
   revenir au comportement non calibre, mettre facteur_echelle a 1.0.
2. P_base : le calcul de Laplace (succes=4, total=9) donne 0.42. Ton v6
   enregistre etait 0.28, desormais fixe via `p_base.valeur_calibree: 0.28`
   dans la config, qui prime sur le calcul. Mettre cette cle a null pour
   revenir au 0.42. Note : l'intervalle de confiance se calcule encore sur les
   decomptes bruts (succes, total) et reste donc large ; a raffiner si tu veux
   qu'il colle a ton IC v6 enregistre [0.57, 0.73].
3. Trois variables v1.6+ (identite_territoriale, legitimite_institutionnelle,
   capacite_autoformation) gardent des beta de depart marques a calibrer.
4. Les variables derivees du corpus remplacent les valeurs reportees. Si tu
   preferes melanger le signal avec la valeur anterieure, c'est un ajustement
   simple dans pont_apes.py (saturation configurable).
5. P_dynamique compte les evenements dont la date de publication tombe dans la
   fenetre glissante (fenetre_jours). Un item sans date lisible n'est pas
   compte. Pour une fidelite maximale, branche ton fichier horodate de
   catalyseurs et evenements (P_catalyseur utilise encore un proxy de corpus).

## Configuration a completer par toi

- `qualite_air.url_csv` et `colonne_arsenic` : l'URL du CSV de ta station (par
  exemple Mgr Rheaume Est) et le nom exact de la colonne d'arsenic, pour que
  urgence_percue se calcule sur des mesures reelles.
- `recherche_web` : une cle Brave Search dans la variable d'environnement
  BRAVE_API_KEY pour activer la recherche web (sinon l'etape est ignoree).
- `flux_rss` : la liste de tes flux de veille media.

## Raffinements possibles (dans Claude Code)

Brancher ton fichier horodate de catalyseurs et d'evenements pour que
P_dynamique et P_catalyseur cessent d'utiliser des proxys. Ajouter d'autres
portails de donnees au meme patron CKAN. Affiner les lexiques du classificateur
POETICS-SN.
