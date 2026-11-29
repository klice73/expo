# Installer Micro Montre sur ton Android

**Expo Go ne fonctionne pas pour cette application.** Elle contient du code natif
Kotlin — c'est lui qui ouvre la liaison audio Bluetooth vers la montre. Il faut
donc produire un vrai APK. Deux chemins, et dans les deux il te faut un
ordinateur.

---

## Étape 0 — Récupérer le dossier (commune aux deux chemins)

L'app vit dans un dépôt qui contient aussi tout le code source d'Expo, soit
plusieurs centaines de mégaoctets. **Sors-la de là avant de compiler** : elle est
autonome, et ça évite que l'outil de compilation essaie d'envoyer le dépôt entier.

```bash
git clone https://github.com/klice73/expo.git
cd expo
git checkout claude/android-app-free-services-8nu012
cp -r app-micro-montre ~/micro-montre
cd ~/micro-montre
npm install
```

Vérifié : depuis ce dossier isolé, la vérification de types passe, le bundle se
génère et le module natif est bien détecté.

---

## Chemin A — APK via EAS Build (recommandé, pas d'Android Studio)

La compilation se fait sur les serveurs d'Expo. Compte Expo nécessaire.

```bash
npm install -g eas-cli
eas login                 # ou : eas register
eas build --platform android --profile preview
```

Le profil `preview` est déjà réglé dans `eas.json` pour produire un **APK**
installable directement — et non un `.aab`, qui ne s'installe pas à la main.

Au premier lancement, EAS demandera de créer un projet et ajoutera un
identifiant dans `app.json` : accepte, c'est normal.

À la fin, tu obtiens un lien de téléchargement **et un QR code** que tu peux
scanner depuis le téléphone pour récupérer l'APK directement.

[?] Les quotas du niveau gratuit d'EAS Build (nombre de compilations par mois,
temps d'attente) changent régulièrement. Vérifie la page de tarification d'Expo.

---

## Chemin B — Compiler en local, sans compte ni quota

Prérequis, installés une fois :
- **JDK 17 ou 21** (`java -version`)
- **Android Studio**, qui installe le SDK Android

Déclare le SDK (Linux/macOS ; sous Windows, par les variables d'environnement) :

```bash
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

Branche le téléphone en USB avec le **débogage USB** activé
(Paramètres → À propos → appuyer 7 fois sur « Numéro de version » pour activer
les options de développement, puis Options de développement → Débogage USB), et :

```bash
npx expo run:android --variant release
```

L'app se compile, s'installe et se lance toute seule sur le téléphone branché.

Pour seulement produire le fichier APK sans téléphone branché :

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```

L'APK est alors ici :

```
~/micro-montre/android/app/build/outputs/apk/release/app-release.apk
```

---

## Installer l'APK sur le téléphone

1. Récupère le fichier sur le téléphone : lien EAS ouvert dans le navigateur,
   câble USB, ou envoi à toi-même.
2. Appuie sur le fichier téléchargé.
3. Android demande d'autoriser l'installation depuis cette source — accepte
   (Paramètres → Applications → Accès spécial → Installer des applis inconnues).
4. L'icône apparaît dans le tiroir d'applications. L'ordinateur n'est plus
   nécessaire.

L'APK est signé avec la clé de débogage générée automatiquement : suffisant pour
tes propres appareils, pas pour une publication sur le Play Store.

---

## Au premier lancement — dans cet ordre

1. **Accorde les autorisations** demandées : micro, et appareils à proximité
   (Bluetooth) sur Android 12 et plus. Sans le micro, le bouton
   ENREGISTRER reste inactif.
2. **Va d'abord dans « Voir toutes les entrées audio ».** Cet écran liste ce
   qu'Android voit réellement.
   - Une ligne marquée **micro montre** apparaît → la HT26 expose bien son
     micro, tu peux enregistrer.
   - Aucune ligne de ce type → la montre n'est reliée qu'en Bluetooth basse
     consommation, par son application de suivi d'activité, et cette liaison ne
     transporte pas de son. Va dans Paramètres → Connexions → Bluetooth et
     regarde si la montre peut y être appairée **comme périphérique audio**
     (elle apparaît alors comme une oreillette). Si elle n'en est pas capable,
     aucune application ne pourra lire son micro.
3. Laisse **Appel virtuel** coché : c'est l'option qui bascule le téléphone en
   mode communication et ouvre la liaison audio vers la montre. Décochée, c'est
   le micro du téléphone qui enregistre.

---

## Si la compilation échoue

Le code Kotlin **n'a jamais été compilé** : le SDK Android et le dépôt Maven de
Google étaient inaccessibles depuis l'environnement où l'application a été
écrite. Une erreur de compilation reste donc possible.

Dans ce cas, copie le message d'erreur complet (les lignes commençant par
`e: file:///...` pour Kotlin, ou `FAILURE:` pour Gradle) et envoie-le moi : je
corrige sur le code réel.

---

## Statut de vérification

- [V] Dossier autonome : depuis une copie placée hors du dépôt, `tsc --noEmit`
  passe sans erreur, `expo export --platform android` génère le bundle, et
  `expo-modules-autolinking` détecte le module natif local.
- [V] `eas.json` présent et valide, profil `preview` réglé en `buildType: apk`.
- [V] Icône, icône adaptative et écran de démarrage résolus par `expo config`.
- [?] Aucun des deux chemins n'a pu être exécuté jusqu'au bout ici : compiler
  pour Android exige `dl.google.com` et le dépôt Maven de Google, tous deux
  bloqués par la politique réseau de cet environnement. Les commandes sont les
  commandes standard d'Expo, mais elles n'ont pas été testées sur place.
- [?] Quotas du niveau gratuit d'EAS Build : non vérifiés.
