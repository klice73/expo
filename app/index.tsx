import Slider from '@react-native-community/slider';
import * as Clipboard from 'expo-clipboard';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import MicroMontre, {
  type EtatEntrees,
  type FichierEnregistre,
  type SourceCapture,
} from '../modules/micro-montre';
import { exporterJournal } from '../src/journal';
import { T, formatDuree, formatTaille } from '../src/theme';
import { BarreNiveau, Bouton, Carte, Choix, Texte, Titre } from '../src/ui';

export default function EcranPrincipal() {
  const router = useRouter();
  useKeepAwake();

  const [etat, setEtat] = useState<EtatEntrees | null>(null);
  const [permissionOk, setPermissionOk] = useState(false);
  const [gainDb, setGainDb] = useState(20);
  const [source, setSource] = useState<SourceCapture>('montre_discret');
  const [enregistre, setEnregistre] = useState(false);
  const [mesure, setMesure] = useState({ niveau: 0, ecrete: false, duree: 0 });
  const [statut, setStatut] = useState('');
  const [fichiers, setFichiers] = useState<FichierEnregistre[]>([]);
  const lecteur = useRef<AudioPlayer | null>(null);
  const [enLecture, setEnLecture] = useState<string | null>(null);

  const rafraichir = useCallback(async () => {
    if (!MicroMontre) return;
    try {
      setEtat(await MicroMontre.listerEntrees());
      setFichiers(await MicroMontre.lister());
    } catch (erreur) {
      setStatut(String(erreur));
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    (async () => {
      const demandes: string[] = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
      if (Number(Platform.Version) >= 31) {
        demandes.push(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
      }
      const resultats = await PermissionsAndroid.requestMultiple(demandes as never[]);
      const micro = resultats[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
      setPermissionOk(micro === PermissionsAndroid.RESULTS.GRANTED);
      await rafraichir();
    })();
  }, [rafraichir]);

  useEffect(() => {
    if (!MicroMontre) return;
    const niveaux = MicroMontre.addListener('onNiveau', (evenement) => {
      setMesure({
        niveau: evenement.niveau,
        ecrete: evenement.ecrete,
        duree: evenement.dureeMs,
      });
    });
    const statuts = MicroMontre.addListener('onStatut', (evenement) => {
      setStatut(evenement.message);
    });
    return () => {
      niveaux.remove();
      statuts.remove();
    };
  }, []);

  useEffect(() => {
    return () => {
      lecteur.current?.remove();
    };
  }, []);

  async function basculerEnregistrement() {
    if (!MicroMontre) return;
    try {
      if (enregistre) {
        // L interface repond tout de suite : la fermeture du fichier et le calcul
        // de l empreinte prennent un instant, l utilisateur ne doit pas attendre
        // devant un bouton qui semble mort.
        setEnregistre(false);
        setMesure({ niveau: 0, ecrete: false, duree: 0 });
        setStatut('Arret en cours...');
        const fin = await MicroMontre.arreter();
        setStatut(
          `Enregistrement termine : ${formatDuree(fin.dureeMs)}. ` +
            `Empreinte ${fin.sha256.slice(0, 16)}... ` +
            (fin.cheminPublic
              ? `Copie dans ${fin.cheminPublic}`
              : `Copie publique impossible : ${fin.erreurCopie || 'raison inconnue'}`)
        );
        await rafraichir();
      } else {
        if (!permissionOk) {
          Alert.alert('Micro refuse', 'Autorise l acces au micro dans les reglages Android.');
          return;
        }
        setMesure({ niveau: 0, ecrete: false, duree: 0 });
        const debut = await MicroMontre.demarrer(gainDb, source);
        setEnregistre(true);
        setStatut(
          debut.viaBluetooth
            ? `Capture via la montre, ${debut.frequence} Hz.`
            : `Capture via le micro du telephone, ${debut.frequence} Hz.`
        );
      }
    } catch (erreur) {
      setEnregistre(false);
      Alert.alert('Erreur', String(erreur));
    }
  }

  async function changerGain(valeur: number) {
    setGainDb(valeur);
    if (enregistre && MicroMontre) {
      try {
        await MicroMontre.reglerGain(valeur);
      } catch {
        // Le reglage reprendra au prochain enregistrement.
      }
    }
  }

  async function lire(fichier: FichierEnregistre) {
    try {
      lecteur.current?.remove();
      lecteur.current = null;

      // Apres un enregistrement, le telephone peut encore router le son vers le
      // canal de communication : sans ce reglage la lecture reste muette.
      await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' });

      const joueur = createAudioPlayer({ uri: `file://${fichier.chemin}` });
      lecteur.current = joueur;
      setEnLecture(fichier.chemin);

      let demarre = false;
      const lancer = () => {
        if (demarre || lecteur.current !== joueur) return;
        demarre = true;
        joueur.play();
      };

      joueur.addListener('playbackStatusUpdate', (statut) => {
        if (lecteur.current !== joueur) return;
        // Le chargement est asynchrone : appeler play() avant qu il soit termine
        // ne produit rien du tout. On attend que le lecteur se declare pret.
        if (statut.isLoaded) lancer();
        if (statut.didJustFinish) arreterLecture();
      });

      if (joueur.isLoaded) lancer();
    } catch (erreur) {
      setEnLecture(null);
      Alert.alert('Lecture impossible', String(erreur));
    }
  }

  function arreterLecture() {
    lecteur.current?.remove();
    lecteur.current = null;
    setEnLecture(null);
  }

  async function copierEmpreinte(fichier: FichierEnregistre) {
    if (!fichier.sha256) {
      Alert.alert('Pas d empreinte', 'Cet enregistrement precede l ajout du journal.');
      return;
    }
    await Clipboard.setStringAsync(fichier.sha256);
    Alert.alert('Empreinte copiee', 'SHA-256 du fichier place dans le presse-papiers.');
  }

  async function partager(fichier: FichierEnregistre) {
    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert('Partage indisponible', fichier.chemin);
      return;
    }
    await Sharing.shareAsync(`file://${fichier.chemin}`, {
      mimeType: 'audio/wav',
      dialogTitle: 'Partager l enregistrement',
    });
  }

  function supprimer(fichier: FichierEnregistre) {
    Alert.alert('Supprimer ?', fichier.nom, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          if (enLecture === fichier.chemin) arreterLecture();
          await MicroMontre?.supprimer(fichier.chemin);
          await rafraichir();
        },
      },
    ]);
  }

  if (!MicroMontre) {
    return (
      <SafeAreaView style={st.ecran} edges={['bottom']}>
        <ScrollView contentContainerStyle={st.contenu}>
          <Carte ton="alerte">
            <Titre>Module natif absent</Titre>
            <Texte>
              Cette application lit le micro d une montre Bluetooth, ce qui demande du code natif
              Android. Elle ne peut donc pas fonctionner dans Expo Go. Compile-la avec
              {' '}
              <Text style={st.code}>eas build --platform android --profile preview</Text> ou{' '}
              <Text style={st.code}>npx expo run:android</Text>.
            </Texte>
          </Carte>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const montreDetectee = etat?.microBluetoothDisponible ?? false;

  return (
    <SafeAreaView style={st.ecran} edges={['bottom']}>
      <ScrollView contentContainerStyle={st.contenu} keyboardShouldPersistTaps="handled">
        <Carte ton={montreDetectee ? 'succes' : 'alerte'}>
          <Titre>
            {montreDetectee
              ? `Micro Bluetooth detecte${etat?.nomMicroBluetooth ? ` : ${etat.nomMicroBluetooth}` : ''}`
              : 'Aucun micro Bluetooth detecte'}
          </Titre>
          {montreDetectee ? (
            <Texte>La montre expose un micro. Appuie sur Enregistrer.</Texte>
          ) : (
            <Texte>
              Android ne voit aucun micro Bluetooth. Une montre reliee seulement a son application
              de suivi d activite passe par le Bluetooth basse consommation, qui ne transporte pas
              de son. Pour capter son micro, la montre doit aussi etre appairee comme peripherique
              audio (profil mains libres) dans les reglages Bluetooth d Android, et en etre capable.
            </Texte>
          )}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <View style={{ flex: 1 }}>
              <Bouton titre="Rafraichir" variante="secondaire" petit onPress={rafraichir} />
            </View>
            <View style={{ flex: 1 }}>
              <Bouton
                titre="Reglages Bluetooth"
                variante="secondaire"
                petit
                onPress={() => Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS')}
              />
            </View>
          </View>
        </Carte>

        <Carte>
          <Titre>Niveau du son</Titre>
          <BarreNiveau niveau={mesure.niveau} ecrete={mesure.ecrete} />
          <View style={st.ligneInfo}>
            <Text style={st.info}>
              {mesure.ecrete ? 'Saturation : baisse l amplification' : ' '}
            </Text>
            <Text style={st.chrono}>{formatDuree(mesure.duree)}</Text>
          </View>
        </Carte>

        <Carte>
          <Titre>Amplification : +{Math.round(gainDb)} dB</Titre>
          <Slider
            minimumValue={0}
            maximumValue={40}
            step={1}
            value={gainDb}
            onValueChange={changerGain}
            minimumTrackTintColor={T.accent}
            maximumTrackTintColor={T.bord}
            thumbTintColor={T.accent}
          />
          <Texte doux>
            L amplification multiplie le signal capte. Au-dela du niveau ou la barre devient rouge,
            le son se degrade au lieu de gagner en clarte.
          </Texte>
        </Carte>

        <Carte>
          <Titre>Quel microphone</Titre>
          <Choix
            valeur={source}
            onChange={setSource}
            options={[
              {
                valeur: 'montre_discret',
                titre: '⌚ Montre, mode discret',
                detail:
                  'La liaison est annoncee comme une reconnaissance vocale et non comme un appel : la plupart des montres gardent alors leur ecran noir. Toutes ne l acceptent pas.',
              },
              {
                valeur: 'montre',
                titre: '⌚ Montre, appel virtuel',
                detail:
                  'Liaison mains libres classique. Fonctionne partout, mais la montre allume son ecran et affiche une icone d appel.',
              },
              {
                valeur: 'telephone',
                titre: '📱 Micro du telephone',
                detail:
                  'Rien ne s allume sur la montre, et la qualite est meilleure : 44,1 kHz contre 16 kHz au mieux en Bluetooth.',
              },
            ]}
          />
        </Carte>

        <View style={{ marginTop: 16 }}>
          <Bouton
            titre={enregistre ? 'ARRETER' : 'ENREGISTRER'}
            variante={enregistre ? 'arret' : 'principal'}
            onPress={basculerEnregistrement}
            desactive={!permissionOk}
          />
        </View>

        {statut ? <Text style={st.statut}>{statut}</Text> : null}

        <View style={{ marginTop: 20 }}>
          <Bouton
            titre="Voir toutes les entrees audio"
            variante="secondaire"
            petit
            onPress={() => router.push('/diagnostic')}
          />
        </View>

        <View style={st.ligneSection}>
          <Text style={st.sectionTitre}>Enregistrements ({fichiers.length})</Text>
          <Bouton
            titre="Exporter le journal"
            variante="secondaire"
            petit
            onPress={() => exporterJournal(fichiers)}
          />
        </View>
        {fichiers.length === 0 ? (
          <Carte>
            <Texte doux>Aucun enregistrement pour l instant.</Texte>
          </Carte>
        ) : (
          fichiers.map((fichier) => (
            <Carte key={fichier.chemin}>
              <Text style={st.nomFichier}>{fichier.nom}</Text>
              <Text style={st.info}>
                {(fichier.debut
                  ? new Date(fichier.debut)
                  : new Date(fichier.modifieLe)
                ).toLocaleString('fr-CA')}
                {fichier.dureeMs ? ` · ${formatDuree(fichier.dureeMs)}` : ''} ·{' '}
                {formatTaille(fichier.octets)}
              </Text>
              {fichier.cheminPublic ? (
                <Text style={st.info}>📁 {fichier.cheminPublic}</Text>
              ) : null}
              {fichier.sha256 ? (
                <Pressable onPress={() => copierEmpreinte(fichier)}>
                  <Text style={st.empreinte} numberOfLines={2}>
                    SHA-256 {fichier.sha256}
                  </Text>
                </Pressable>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <View style={{ flex: 1 }}>
                  <Bouton
                    titre={enLecture === fichier.chemin ? 'Arreter' : 'Ecouter'}
                    variante="secondaire"
                    petit
                    onPress={() =>
                      enLecture === fichier.chemin ? arreterLecture() : lire(fichier)
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Bouton titre="Partager" variante="secondaire" petit onPress={() => partager(fichier)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Bouton titre="Supprimer" variante="danger" petit onPress={() => supprimer(fichier)} />
                </View>
              </View>
            </Carte>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: T.fond },
  contenu: { padding: 16, paddingBottom: 48 },
  ligneInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  info: { fontSize: 12, color: T.texteDoux },
  chrono: { fontSize: 18, fontWeight: '700', color: T.texte, fontVariant: ['tabular-nums'] },
  statut: { fontSize: 13, color: T.texteDoux, marginTop: 12, lineHeight: 18 },
  sectionTitre: { flex: 1, fontSize: 17, fontWeight: '700', color: T.texte },
  nomFichier: { fontSize: 15, fontWeight: '600', color: T.texte },
  empreinte: {
    fontSize: 11,
    color: T.texteDoux,
    marginTop: 8,
    fontFamily: Platform.OS === 'android' ? 'monospace' : 'Courier',
  },
  ligneSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 28,
  },
  code: { fontFamily: Platform.OS === 'android' ? 'monospace' : 'Courier', fontSize: 13 },
});
