# Compiler l'APK depuis Termux

C'est la meilleure voie sans ordinateur. **La compilation elle-même se fait sur
les serveurs d'Expo** : Termux n'a besoin ni du SDK Android ni de Gradle, juste
de Node et de l'outil `eas`.

---

## Avant de commencer

**Termux doit venir de F-Droid ou de GitHub, pas du Play Store.** La version du
Play Store est une variante distincte, signée avec une autre clé, que les
mainteneurs déclarent dépréciée. Si tu as celle-là, désinstalle-la d'abord : on
ne peut pas installer une version par-dessus l'autre.

**Place nécessaire**, mesurée sur ce projet :

| Élément | Taille |
|---|---|
| Le clone du dépôt | **860 Ko** |
| Les dépendances (`node_modules`) | **491 Mo** |

Prévois donc environ **600 Mo** libres.

---

## Les commandes, dans l'ordre

```bash
pkg update -y && pkg upgrade -y
pkg install -y nodejs-lts git
```

Vérifie la version de Node :

```bash
node -v
```

Il faut **22 ou plus**. L'outil `eas` accepte encore Node 20.18.3 et plus, mais
cette prise en charge est dépréciée.

Récupère l'application — uniquement la branche qui la contient, d'où les 860 Ko
au lieu des 3 Go du dépôt complet :

```bash
git clone --branch micro-montre-app --single-branch --depth 1 \
  https://github.com/klice73/expo.git micro-montre
cd micro-montre
npm install
```

Le dépôt est public : aucun mot de passe demandé. `npm install` est l'étape la
plus longue, quelques minutes selon ta connexion.

Connecte-toi à Expo (crée le compte sur expo.dev si ce n'est pas fait) :

```bash
npx eas-cli@latest login
```

Puis lance la compilation :

```bash
npx eas-cli@latest build --platform android --profile preview
```

Le profil `preview` est déjà réglé dans `eas.json` pour produire un **`.apk`**
directement installable, et non un `.aab` qui ne s'installe pas à la main.

À la première exécution, `eas` propose de créer le projet et d'inscrire son
identifiant dans `app.json` : accepte.

---

## Récupérer l'APK

À la fin, la commande affiche un lien de téléchargement. Ouvre-le, télécharge le
fichier, appuie dessus. Android demande d'autoriser l'installation depuis cette
source : accepte (Paramètres → Applications → Accès spécial → Installer des
applis inconnues).

---

## Si ça coince

**`npm install` échoue** — passe à la voie sans installation locale décrite dans
`COMPILER-DEPUIS-LE-TELEPHONE.md` : tout se fait alors depuis le navigateur, via
l'application GitHub d'Expo, sans rien installer sur le téléphone.

**La compilation échoue** — le code Kotlin du module natif
(`modules/micro-montre/android/`) n'a jamais été compilé à ce jour. Le journal du
build s'affiche dans Termux et sur la page du build. Copie les lignes commençant
par `e: file:///` (Kotlin) ou `FAILURE:` (Gradle) et envoie-les moi.

**Manque de place** — `rm -rf node_modules` libère les 491 Mo une fois l'APK
récupéré. Le projet reste utilisable, il suffira de relancer `npm install`.

---

## Réserves

- Les quotas du niveau gratuit d'EAS Build changent régulièrement : vérifie-les
  dans ton tableau de bord Expo avant de lancer.
- Les tailles ci-dessus ont été mesurées sur une machine Linux. Sur Termux elles
  peuvent différer un peu.
- Ces commandes sont les commandes standard d'Expo et de Termux ; elles n'ont pas
  été exécutées dans Termux depuis ici.
