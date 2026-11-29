# Micro Montre

Application Android qui enregistre le son capté par le **microphone d'une montre
connectée**, avec amplification réglable, indicateur de niveau en direct et export
des enregistrements en WAV.

Écrite en Expo / React Native + un **module natif Kotlin** : l'accès au micro
Bluetooth passe par des API Android (`AudioManager`, `AudioRecord`) qui n'existent
pas en JavaScript.

---

## Le point qui décide de tout : la montre expose-t-elle un micro ?

Une montre peut être reliée au téléphone de **deux façons indépendantes** :

| Liaison | Ce qu'elle transporte | Micro accessible ? |
|---|---|---|
| **Bluetooth basse consommation (BLE)** — c'est par là que passe l'application de suivi d'activité : pas, sommeil, synchronisation | des données | **non** |
| **Bluetooth classique, profil mains libres (HFP/SCO)** — la montre apparaît comme une oreillette dans les réglages Bluetooth d'Android | de la voix | **oui** |

Une montre « Connectée » dans son application compagnon n'est donc pas forcément
connectée en audio. Si elle n'est pas appairée comme périphérique audio, aucune
application ne pourra lire son micro — ce n'est pas un bug d'implémentation.

**L'écran Diagnostic de l'app répond à la question de façon factuelle** : il liste
toutes les entrées audio vues par Android et signale celle de type
`TYPE_BLUETOOTH_SCO`. S'il n'y en a aucune, la montre n'offre pas de micro au
téléphone, point.

---

## Fonctionnement

1. **État de la montre** — détection du micro Bluetooth, nom du périphérique,
   bouton d'accès direct aux réglages Bluetooth d'Android.
2. **Appel virtuel** — bascule le téléphone en `MODE_IN_COMMUNICATION` et ouvre la
   liaison SCO (`setCommunicationDevice` sur Android 12+, `startBluetoothSco` en
   dessous), puis attend jusqu'à 4 secondes que la liaison s'établisse. Sans cette
   option, c'est le micro du téléphone qui enregistre.
3. **Capture** — `AudioRecord` en PCM 16 bits mono. Source
   `VOICE_COMMUNICATION` en mode montre, `MIC` sinon. Fréquence choisie par essais
   successifs : 16 000 Hz en priorité via Bluetooth (le profil mains libres ne
   transporte pas davantage), 44 100 Hz sur le micro du téléphone.
4. **Amplification** — gain linéaire `10^(dB/20)` appliqué échantillon par
   échantillon, avec écrêtage borné et comptage des saturations. Réglable **pendant**
   l'enregistrement.
5. **Niveau** — valeur efficace (RMS) envoyée à l'interface toutes les 80 ms ; la
   barre passe au rouge quand le signal sature.
6. **Fichier** — WAV standard écrit dans le stockage privé de l'app, en-tête RIFF
   complété à la fermeture. Écoute, partage et suppression depuis la liste.

---

## Installer

Cette application **ne fonctionne pas dans Expo Go** : elle contient du code natif.
L'écran d'accueil le dit explicitement au lieu de planter.

```bash
cd app-micro-montre
npm install
eas build --platform android --profile preview   # APK, sans Android Studio
```

ou en local, avec le SDK Android installé :

```bash
npx expo run:android
```

Voir `../app-createur/INSTALLATION.md` pour le détail des deux chemins.

---

## Permissions demandées

| Permission | Pourquoi |
|---|---|
| `RECORD_AUDIO` | capter le son (demandée à l'exécution) |
| `MODIFY_AUDIO_SETTINGS` | basculer en mode communication et router vers le Bluetooth |
| `BLUETOOTH_CONNECT` | lire le nom du périphérique audio (Android 12+, demandée à l'exécution) |

Aucune connexion réseau : les enregistrements restent sur le téléphone.

---

## Icône

Une montre dont le cadran est évidé en forme de microphone, blanc sur dégradé
vert (`#0F7B63`), la couleur d'accent de l'application.

| Fichier | Rôle |
|---|---|
| `assets/icon.png` | icône carrée 1024×1024, fond compris |
| `assets/adaptive-icon.png` | calque avant de l'icône adaptative Android : glyphe seul, fond transparent, contenu dans la zone sûre centrale. Sert aussi de calque monochrome pour les icônes thématisées d'Android 13+. |
| `assets/splash-icon.png` | glyphe de l'écran de démarrage |
| `assets/source/dessiner-icone.py` | le script qui génère les trois images |

Les images ne sont pas dessinées à la main : `dessiner-icone.py` les trace
géométriquement avec Pillow, en suréchantillonnant 4× avant réduction pour des
bords nets. Pour changer la couleur ou les proportions, modifie le script et
relance-le — c'est reproductible.

```bash
python3 assets/source/dessiner-icone.py   # nécessite Pillow
```

Lisibilité contrôlée à 192, 96, 72 et 48 px, sous masque rond et sous masque
arrondi, les deux découpes qu'Android applique selon le lanceur.

---

## Statut de vérification

- [V] `tsc --noEmit` : 0 erreur.
- [V] `expo export --platform android` : bundle Hermes généré (2,5 Mo).
- [V] Icône : `expo config` résout bien `icon`, `adaptiveIcon` (avant, monochrome,
  fond) et le module d'écran de démarrage ; rendu vérifié visuellement à quatre
  tailles et sous les deux masques Android.
- [V] **Autolinking vérifié** : `expo-modules-autolinking resolve -p android` renvoie
  bien `micro-montre → expo.modules.micromontre.MicroMontreModule`, `isLocal: true`.
  Le module natif sera donc bien compilé dans l'APK.
- [V] API Expo Modules (DSL Kotlin, `sendEvent`, `requireOptionalNativeModule`,
  `CodedException`) relues dans le code source d'Expo, pas de mémoire.
- [V] Forme du `build.gradle` alignée sur celle des modules du SDK 58 installé
  (`id 'expo-module-gradle-plugin'`), et non sur l'ancien `ExpoModulesCorePlugin.gradle`
  qui n'existe plus dans cette version.
- [?] **Le code Kotlin n'a pas été compilé** : le SDK Android et le dépôt Maven de
  Google sont bloqués par la politique réseau de l'environnement de développement.
  Une erreur de compilation reste donc possible et apparaîtra au premier build.
- [?] Aucun essai sur un appareil réel, ni avec une montre.
- [?] Spécifications de la montre HT26 : aucune fiche technique trouvée en ligne.
  Qu'elle possède ou non un micro exploitable par Android reste à vérifier — c'est
  précisément ce que l'écran Diagnostic tranchera.
