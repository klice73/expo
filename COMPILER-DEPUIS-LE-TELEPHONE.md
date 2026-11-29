# Compiler l'APK depuis le téléphone, sans ordinateur

Cette branche ne contient **que** l'application, à la racine. C'est ce qui permet
aux services de compilation de la traiter directement, sans avoir à leur
expliquer où chercher dans un dépôt plus gros.

Tout se fait dans le navigateur du téléphone.

---

## Étape 1 — Créer un compte Expo

Va sur **expo.dev**, crée un compte (gratuit). Note l'identifiant choisi.

## Étape 2 — Relier GitHub à Expo

Sur expo.dev : **Account settings → Connections → GitHub → Connect**.

Autorise l'application Expo à accéder au dépôt **klice73/expo**. Tu peux lui
donner accès à ce seul dépôt plutôt qu'à tous.

## Étape 3 — Créer le projet Expo

Toujours sur expo.dev : **Projects → Create a project**.

- Nom : `micro-montre`
- Il doit correspondre au champ `slug` du fichier `app.json`, qui vaut
  déjà `micro-montre`.

## Étape 4 — Relier le dépôt au projet

Dans le projet : **Project settings → GitHub → Connect a repository**.

- Dépôt : `klice73/expo`
- **Branche : `micro-montre-app`** — c'est la branche de ce fichier, celle qui
  contient l'app à la racine. Ne prends pas la branche principale.
- Répertoire de base : laisse vide, l'app est déjà à la racine de cette branche.

## Étape 5 — Lancer la compilation

Page **Builds** du projet → bouton **Build from GitHub** (ou
**Project settings → GitHub → Build triggers → New build trigger**).

- Plateforme : **Android**
- Profil : **preview** — il est déjà configuré dans `eas.json` pour produire un
  fichier `.apk` directement installable, et non un `.aab` qui ne s'installe pas
  à la main.

## Étape 6 — Installer

Quand la compilation se termine, la page du build affiche un lien de
téléchargement et un code QR.

1. Télécharge l'APK depuis le navigateur du téléphone.
2. Appuie sur le fichier téléchargé.
3. Android demande d'autoriser l'installation depuis cette source : accepte
   (Paramètres → Applications → Accès spécial → Installer des applis inconnues).
4. L'icône apparaît dans le tiroir d'applications.

---

## Si la compilation échoue

Le code Kotlin du module natif (`modules/micro-montre/android/`) **n'a jamais
été compilé**. Une erreur est possible à cette étape.

La page du build affiche le journal complet. Cherche les lignes commençant par
`e: file:///` (erreurs Kotlin) ou `FAILURE:` (erreurs Gradle), copie-les et
envoie-les moi : je corrige le code et tu relances.

---

## Réserves

- Expo recommande dans sa documentation d'avoir réussi une première compilation
  depuis un ordinateur avant d'utiliser les déclencheurs GitHub. Je ne sais pas
  s'il s'agit d'une exigence ferme ou d'un simple conseil. Si l'interface te
  bloque pour cette raison, dis-le moi.
- Les libellés exacts de l'interface d'expo.dev peuvent avoir changé depuis la
  rédaction de ce guide.
- **Bitrise** est une solution de rechange entièrement pilotable depuis un
  navigateur, si la voie Expo se referme.
