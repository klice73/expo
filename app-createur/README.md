# Ma Boutique — application Android pour créateurs

Application Expo / React Native qui reprend, **sans abonnement ni frais de plateforme**, les
fonctions d'un « link‑in‑bio » commercial : page de vente, produits numériques, réservations,
liste email et suivi du chiffre d'affaires.

Toutes les données restent **sur le téléphone** (AsyncStorage). Aucun serveur, aucun compte.

## Les cinq onglets

| Onglet | Ce qu'il fait |
|---|---|
| 🏪 **Boutique** | Profil (nom, bio, couleur, réseaux) et blocs de la page : lien, produit, réservation, inscription email. Réordonnables, masquables. Aperçu natif fidèle, puis export. |
| 📦 **Produits** | Catalogue de produits numériques : prix, description, lien de paiement, lien de téléchargement. Envoi du fichier au client par email pré-rempli. |
| 📅 **Agenda** | Prestations (durée, prix) et créneaux. Réservation avec nom + email (le contact est créé automatiquement). Export de chaque rendez-vous en fichier `.ics` (RFC 5545) lisible par Google Agenda, Outlook, agenda du téléphone. |
| ✉️ **Contacts** | Liste email possédée en propre : ajout, recherche, envoi groupé en copie cachée via l'app mail, export CSV (BOM UTF‑8, ouvrable dans Excel). |
| 📈 **Suivi** | Chiffre d'affaires total et sur 30 jours, meilleures offres, historique, export CSV, effacement complet des données. |

## Publication de la page

L'écran **Publier** génère un fichier `index.html` **autonome** : aucun script externe, aucune
police distante, aucune requête réseau, mode sombre géré, responsive. Il s'ouvre même hors ligne.
Trois hébergeurs statiques gratuits sont proposés (Netlify Drop, GitHub Pages, Cloudflare Pages) ;
l'application n'en dépend d'aucun — le fichier est à vous.

## Lancer l'application

Prérequis : Node.js 20+ et un téléphone Android.

```bash
cd app-createur
npm install
npx expo start        # puis scanner le QR code avec l'app Expo Go
```

Pour un APK autonome installable sans Expo Go, voir **[INSTALLATION.md](INSTALLATION.md)** :
trois chemins détaillés (Expo Go, EAS Build, compilation locale).

Vérifications déjà passées sur ce code :

```bash
npx tsc --noEmit                 # 0 erreur
npx expo export --platform android   # bundle Hermes généré
```


## Icône

Un sac de boutique dont le flanc laisse voir deux blocs — ceux de la page de
vente que l'application génère — blanc sur dégradé vert `#2F6F4E`, la couleur
d'accent de l'application.

| Fichier | Rôle |
|---|---|
| `assets/icon.png` | icône carrée 1024×1024, fond compris |
| `assets/adaptive-icon.png` | calque avant de l'icône adaptative Android : glyphe seul, fond transparent, contenu dans la zone sûre centrale. Sert aussi de calque monochrome pour les icônes thématisées d'Android 13+. |
| `assets/splash-icon.png` | glyphe de l'écran de démarrage |
| `assets/source/dessiner-icone.py` | le script qui génère les trois images |

Les images sont tracées géométriquement avec Pillow, suréchantillonnées 4× avant
réduction pour des bords nets. Pour changer la couleur ou les proportions,
modifie le script et relance-le :

```bash
python3 assets/source/dessiner-icone.py   # nécessite Pillow
```

Lisibilité contrôlée à 192, 96, 72 et 48 px, sous masque rond et sous masque
arrondi, les deux découpes qu'Android applique selon le lanceur.

## Ce que l'application ne fait pas

Choix assumés, pour rester réellement gratuite et sans serveur :

- **Elle n'encaisse pas les paiements.** Vous collez vos propres liens de paiement ; votre
  prestataire prélève ses frais de transaction habituels. L'application ne prélève rien.
- **Elle ne mesure pas les visites** de la page publiée : compter des visites suppose un serveur.
  Le suivi porte sur les ventes que vous enregistrez vous-même.
- **Elle n'envoie pas d'emails à votre place** : elle prépare le message et ouvre votre
  application mail.
- **Pas de synchronisation entre appareils.** Exportez vos CSV pour garder une copie.

## Statut de vérification des affirmations

Conformément au protocole demandé :

- [V] TypeScript sans erreur, bundle Android généré, générateurs HTML/ICS/CSV testés
  (échappement HTML, normalisation d'URL, durée d'événement, échappement RFC 5545).
- [V] Versions des dépendances alignées sur `expo/bundledNativeModules.json` du SDK 57.
- [V] Icône : `expo config` résout `icon`, `adaptiveIcon` (avant, monochrome, fond)
  et l'écran de démarrage ; rendu vérifié visuellement à quatre tailles et sous
  les deux masques Android.
- [?] Offres gratuites de Netlify / GitHub Pages / Cloudflare Pages : citées de mémoire, non
  revérifiées en ligne (le proxy réseau de l'environnement bloquait ces domaines). À confirmer
  avant de s'engager.
- [?] Aucun essai sur un appareil Android physique n'a été effectué depuis cet environnement.
