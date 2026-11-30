import { NativeModule, requireOptionalNativeModule } from 'expo';

export type EntreeAudio = {
  nom: string;
  type: string;
  bluetooth: boolean;
};

export type EtatEntrees = {
  /** Vrai quand Android voit un micro Bluetooth (profil mains libres, dit SCO). */
  microBluetoothDisponible: boolean;
  nomMicroBluetooth: string;
  scoPrisEnCharge: boolean;
  entrees: EntreeAudio[];
};

export type EvenementNiveau = {
  /** Valeur efficace du signal, entre 0 et 1. */
  niveau: number;
  ecrete: boolean;
  dureeMs: number;
};

export type EvenementStatut = {
  code: 'sco_actif' | 'sco_absent' | 'erreur' | string;
  message: string;
};

/**
 * - `telephone` : micro de l appareil, 44,1 kHz, rien ne s allume sur la montre.
 * - `montre` : liaison mains libres classique. La montre la voit comme un appel
 *   et allume son ecran.
 * - `montre_discret` : meme liaison, annoncee comme une reconnaissance vocale.
 *   Beaucoup d appareils n allument alors pas leur ecran, mais c est leur
 *   micrologiciel qui decide : toutes les montres ne l acceptent pas.
 */
export type SourceCapture = 'telephone' | 'montre' | 'montre_discret';

export type DebutCapture = {
  chemin: string;
  frequence: number;
  source: SourceCapture;
  viaBluetooth: boolean;
  /** Instant de debut, ISO 8601 avec decalage horaire. */
  debut: string;
};

/** Fiche d un enregistrement termine, telle qu elle est aussi ecrite dans le journal. */
export type FinCapture = {
  chemin: string;
  nom: string;
  debut: string;
  fin: string;
  dureeMs: number;
  octets: number;
  /** Empreinte SHA-256 du fichier definitif, en hexadecimal minuscule. */
  sha256: string;
  gainDb: number;
  appareil: string;
  android: string;
  /** Emplacement de la copie publique, vide si elle n a pas pu etre ecrite. */
  cheminPublic: string;
  /** Detail de l echec quand la copie publique n a pas abouti. */
  erreurCopie: string;
};

export type FichierEnregistre = {
  chemin: string;
  nom: string;
  octets: number;
  modifieLe: number;
  debut: string;
  fin: string;
  dureeMs: number;
  sha256: string;
  gainDb: number;
  appareil: string;
  cheminPublic: string;
};

type Evenements = {
  onNiveau: (evenement: EvenementNiveau) => void;
  onStatut: (evenement: EvenementStatut) => void;
};

declare class ModuleMicroMontre extends NativeModule<Evenements> {
  listerEntrees(): Promise<EtatEntrees>;
  demarrer(gainDb: number, source: SourceCapture): Promise<DebutCapture>;
  reglerGain(gainDb: number): Promise<number>;
  arreter(): Promise<FinCapture>;
  supprimer(chemin: string): Promise<boolean>;
  lister(): Promise<FichierEnregistre[]>;
}

/**
 * Vaut `null` dans Expo Go : le module est natif, il exige une compilation
 * (EAS Build ou `expo run:android`). L interface le signale au lieu de planter.
 */
const MicroMontre = requireOptionalNativeModule<ModuleMicroMontre>('MicroMontre');

export default MicroMontre;
