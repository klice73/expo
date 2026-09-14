import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';

/** Ecrit un fichier dans le cache de l'app puis ouvre la feuille de partage Android. */
export async function ecrireEtPartager(
  nomFichier: string,
  contenu: string,
  typeMime: string,
  titreDialogue: string
): Promise<void> {
  try {
    const fichier = new File(Paths.cache, nomFichier);
    if (fichier.exists) fichier.delete();
    fichier.create();
    fichier.write(contenu);

    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert('Partage indisponible', `Fichier enregistre ici :\n${fichier.uri}`);
      return;
    }
    await Sharing.shareAsync(fichier.uri, {
      mimeType: typeMime,
      dialogTitle: titreDialogue,
      UTI: Platform.OS === 'ios' ? 'public.data' : undefined,
    });
  } catch (erreur) {
    Alert.alert('Echec de l export', String(erreur));
  }
}

function champCsv(valeur: string | number): string {
  const texte = String(valeur ?? '');
  return `"${texte.replace(/"/g, '""')}"`;
}

export function versCsv(entetes: string[], lignes: (string | number)[][]): string {
  const corps = lignes.map((ligne) => ligne.map(champCsv).join(','));
  // BOM UTF-8 : Excel ouvre alors correctement les accents.
  return '\ufeff' + [entetes.map(champCsv).join(','), ...corps].join('\r\n');
}
