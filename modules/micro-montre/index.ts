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

export type DebutCapture = {
  chemin: string;
  frequence: number;
  source: 'communication' | 'micro' | string;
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
};

type Evenements = {
  onNiveau: (evenement: EvenementNiveau) => void;
  onStatut: (evenement: EvenementStatut) => void;
};

declare class ModuleMicroMontre extends NativeModule<Evenements> {
  listerEntrees(): Promise<EtatEntrees>;
  demarrer(gainDb: number, appelVirtuel: boolean): Promise<DebutCapture>;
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
