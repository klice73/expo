import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

import type { FichierEnregistre } from '../modules/micro-montre';
import { formatDuree, formatTaille } from './theme';

function dateLisible(iso: string, repli: number): string {
  const date = iso ? new Date(iso) : new Date(repli);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('fr-CA');
}

/**
 * Journal lisible des enregistrements : une fiche par fichier, avec son
 * empreinte. Recalculer l empreinte d un fichier et la comparer a celle d ici
 * demontre qu il n a pas ete modifie depuis l enregistrement.
 */
export function texteJournal(fichiers: FichierEnregistre[]): string {
  const entete = [
    'JOURNAL DES ENREGISTREMENTS',
    `Genere le ${new Date().toLocaleString('fr-CA')}`,
    `${fichiers.length} enregistrement${fichiers.length > 1 ? 's' : ''}`,
    '',
    "Chaque fiche porte l'empreinte SHA-256 du fichier audio telle que calculee",
    "a la fin de l'enregistrement, avant toute copie. Pour verifier qu'un fichier",
    "n'a pas ete modifie, recalculer son empreinte et la comparer a celle-ci.",
    '',
    '='.repeat(60),
    '',
  ].join('\n');

  const fiches = fichiers.map((fichier, index) =>
    [
      `${index + 1}. ${fichier.nom}`,
      `   Debut      : ${dateLisible(fichier.debut, fichier.modifieLe)}`,
      fichier.fin ? `   Fin        : ${dateLisible(fichier.fin, fichier.modifieLe)}` : '',
      `   Duree      : ${formatDuree(fichier.dureeMs)}`,
      `   Taille     : ${formatTaille(fichier.octets)}`,
      fichier.gainDb ? `   Ampli.     : +${Math.round(fichier.gainDb)} dB` : '',
      fichier.appareil ? `   Appareil   : ${fichier.appareil}` : '',
      `   SHA-256    : ${fichier.sha256 || '(non disponible)'}`,
      '',
    ]
      .filter(Boolean)
      .join('\n')
  );

  return entete + fiches.join('\n');
}

export async function exporterJournal(fichiers: FichierEnregistre[]): Promise<void> {
  if (fichiers.length === 0) {
    Alert.alert('Journal vide', 'Aucun enregistrement a consigner.');
    return;
  }
  try {
    const nom = `journal-enregistrements-${new Date().toISOString().slice(0, 10)}.txt`;
    const fichier = new File(Paths.cache, nom);
    if (fichier.exists) fichier.delete();
    fichier.create();
    await fichier.write(texteJournal(fichiers));

    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert('Partage indisponible', fichier.uri);
      return;
    }
    await Sharing.shareAsync(fichier.uri, {
      mimeType: 'text/plain',
      dialogTitle: 'Exporter le journal',
    });
  } catch (erreur) {
    Alert.alert('Echec de l export', String(erreur));
  }
}
