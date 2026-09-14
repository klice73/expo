# Installer « Ma Boutique » sur ton téléphone Android

Trois chemins possibles, du plus rapide au plus autonome. Il te faut un ordinateur
dans les trois cas : Android ne peut pas compiler une application tout seul.

---

## Chemin A — Essayer tout de suite avec Expo Go (5 minutes, rien à compiler)

Le plus rapide pour voir l'app tourner. L'application vit dans Expo Go, pas comme
une icône séparée sur ton écran d'accueil.

**Sur le téléphone :** installe **Expo Go** depuis le Play Store.

**Sur l'ordinateur :**

```bash
git clone https://github.com/klice73/expo.git
cd expo
git checkout claude/android-app-free-services-8nu012
cd app-createur
npm install
npx expo start
```

Un QR code s'affiche dans le terminal. Ouvre Expo Go sur le téléphone, appuie sur
« Scan QR code », vise le terminal. L'app se charge.

**Si le téléphone ne trouve pas l'ordinateur** (réseaux différents, Wi-Fi
d'entreprise) :

```bash
npx expo start --tunnel
```

**Limites :** il faut que l'ordinateur reste allumé et lancé. Dès que tu fermes le
terminal, l'app ne s'ouvre plus. C'est un mode test, pas une installation.

---

## Chemin B — Un vrai APK sans installer Android Studio (via EAS Build)

La compilation se fait sur les serveurs d'Expo ; tu récupères un fichier `.apk` à
installer comme n'importe quelle application. Il faut créer un compte Expo
(gratuit à la création).

```bash
cd app-createur
npm install -g eas-cli
eas login                       # ou : eas register
eas build --platform android --profile preview
```

Le profil `preview` est déjà configuré dans `eas.json` pour produire un **APK**
(et non un `.aab`, qui ne s'installe pas directement).

À la fin, la commande affiche un lien de téléchargement, et un QR code que tu peux
scanner directement depuis le téléphone pour récupérer l'APK.

**Installation de l'APK sur le téléphone :**
1. Ouvre le lien depuis le navigateur du téléphone, télécharge le fichier.
2. Appuie sur le fichier téléchargé.
3. Android demandera d'autoriser l'installation depuis cette source : accepte
   (Paramètres → Applications → Accès spécial → Installer des applis inconnues).
4. L'icône apparaît dans ton tiroir d'applications. Plus besoin de l'ordinateur.

**À vérifier toi-même :** les quotas du niveau gratuit d'EAS Build (nombre de
compilations par mois, temps d'attente en file) changent régulièrement. Consulte
la page de tarification d'Expo avant de t'engager.

---

## Chemin C — Compiler l'APK toi-même, 100 % en local et sans compte

Aucun service tiers, aucun quota. Il faut installer la chaîne Android une fois.

**Prérequis :**
- **JDK 17 ou 21** (`java -version` pour vérifier)
- **Android Studio**, qui installe le SDK Android. Note le chemin du SDK
  (Android Studio → Settings → Languages & Frameworks → Android SDK).

**Déclare le SDK** (Linux/macOS, à adapter pour Windows) :

```bash
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

**Compile :**

```bash
cd app-createur
npm install
npx expo prebuild --platform android      # génère le dossier android/
cd android
./gradlew assembleRelease
```

L'APK se trouve dans :

```
app-createur/android/app/build/outputs/apk/release/app-release.apk
```

**Installe-le**, au choix :
- par câble USB, avec le débogage USB activé sur le téléphone :
  ```bash
  adb install app-release.apk
  ```
- ou en copiant le fichier sur le téléphone (câble, Drive, email à toi-même) puis
  en appuyant dessus, après avoir autorisé l'installation d'applis inconnues.

**Note sur la signature :** cet APK est signé avec la clé de débogage générée
automatiquement. C'est suffisant pour l'installer sur tes propres appareils. Pour
une publication sur le Play Store, il faudrait générer ta propre clé de signature.

---

## Lequel choisir ?

| Tu veux… | Chemin |
|---|---|
| voir l'app maintenant, quitte à ce que ce soit temporaire | **A** (Expo Go) |
| une icône sur ton écran d'accueil, sans installer Android Studio | **B** (EAS Build) |
| ne dépendre d'aucun service et d'aucun compte | **C** (local) |

---

## Statut de vérification

- [V] `eas.json` est présent et valide, profil `preview` configuré en `buildType: apk`.
- [V] Le code passe `tsc --noEmit` et `expo export --platform android` (bundle généré).
- [?] Aucun de ces trois chemins n'a pu être exécuté jusqu'au bout depuis
  l'environnement où l'app a été écrite : `dl.google.com` et le dépôt Maven de
  Google y sont bloqués par la politique réseau, ce qui empêche toute compilation
  Android sur place. Les commandes sont les commandes standard d'Expo, mais elles
  n'ont pas été testées ici.
- [?] Quotas du niveau gratuit d'EAS Build : non vérifiés (domaine inaccessible).
