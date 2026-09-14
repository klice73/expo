import * as Clipboard from 'expo-clipboard';
import React from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';

import { genererPageBoutique, normaliserUrl } from '../src/lib/exportHtml';
import { ecrireEtPartager } from '../src/lib/fichiers';
import { useBoutique } from '../src/store';
import { T } from '../src/theme';
import { Bouton, Carte, Champ, Ecran, TitreSection } from '../src/ui';

const HEBERGEURS: { nom: string; url: string; comment: string }[] = [
  {
    nom: 'Netlify Drop',
    url: 'https://app.netlify.com/drop',
    comment: 'Glisse le fichier index.html dans la page : un lien public est cree immediatement.',
  },
  {
    nom: 'GitHub Pages',
    url: 'https://pages.github.com',
    comment: 'Depose index.html dans un depot public, active Pages dans les reglages du depot.',
  },
  {
    nom: 'Cloudflare Pages',
    url: 'https://pages.cloudflare.com',
    comment: 'Televerse le dossier contenant index.html depuis le tableau de bord.',
  },
];

export default function EcranPublier() {
  const { etat, maj } = useBoutique();

  async function exporter() {
    const page = genererPageBoutique(etat);
    await ecrireEtPartager('index.html', page, 'text/html', 'Exporter ma page');
  }

  async function copierHtml() {
    await Clipboard.setStringAsync(genererPageBoutique(etat));
    Alert.alert('Copie', 'Le code HTML complet est dans le presse-papiers.');
  }

  async function copierLien() {
    const lien = normaliserUrl(etat.profil.urlPublique);
    if (!lien) {
      Alert.alert('Aucune adresse', 'Renseigne d abord l adresse de ta page publiee.');
      return;
    }
    await Clipboard.setStringAsync(lien);
    Alert.alert('Copie', 'Colle ce lien dans ta bio Instagram ou TikTok.');
  }

  return (
    <Ecran
      titre="Publier"
      sousTitre="La page est generee sur le telephone. Tu l heberges ensuite ou tu veux : le fichier t appartient.">
      <TitreSection>1. Exporter la page</TitreSection>
      <Carte>
        <Text style={st.texte}>
          Un seul fichier index.html, sans script externe ni dependance. Il fonctionne meme ouvert
          hors ligne.
        </Text>
        <View style={{ gap: 10, marginTop: 12 }}>
          <Bouton titre="Exporter le fichier index.html" onPress={exporter} />
          <Bouton titre="Copier le code HTML" variante="secondaire" onPress={copierHtml} />
        </View>
      </Carte>

      <TitreSection>2. Heberger gratuitement</TitreSection>
      {HEBERGEURS.map((h) => (
        <Carte key={h.nom}>
          <Text style={st.titre}>{h.nom}</Text>
          <Text style={st.texte}>{h.comment}</Text>
          <View style={{ marginTop: 10 }}>
            <Bouton
              titre="Ouvrir le site"
              variante="secondaire"
              petit
              onPress={() => Linking.openURL(h.url)}
            />
          </View>
        </Carte>
      ))}
      <Carte>
        <Text style={st.aide}>
          Ces trois services proposent une offre gratuite pour les pages statiques au moment ou cette
          application a ete ecrite. Verifie leurs conditions actuelles avant de t engager : elles
          peuvent changer.
        </Text>
      </Carte>

      <TitreSection>3. Mettre le lien dans ta bio</TitreSection>
      <Carte>
        <Champ
          label="Adresse de ma page publiee"
          valeur={etat.profil.urlPublique}
          onChange={(v) => maj((p) => ({ ...p, profil: { ...p.profil, urlPublique: v } }))}
          placeholder="ma-boutique.netlify.app"
          clavier="url"
        />
        <Bouton titre="Copier mon lien" variante="secondaire" onPress={copierLien} />
      </Carte>

      <TitreSection>Ce que l application ne fait pas</TitreSection>
      <Carte>
        <Text style={st.aide}>
          Elle n encaisse aucun paiement : tu relies tes propres liens de paiement, et ton
          prestataire preleve ses frais de transaction habituels. Elle ne mesure pas les visites de
          la page publiee, car cela demanderait un serveur. Elle n envoie pas d emails a ta place :
          elle prepare le message et ouvre ton application mail.
        </Text>
      </Carte>
    </Ecran>
  );
}

const st = StyleSheet.create({
  titre: { fontSize: 16, fontWeight: '700', color: T.texte, marginBottom: 4 },
  texte: { fontSize: 14, color: T.texteDoux, lineHeight: 20 },
  aide: { fontSize: 13, color: T.texteDoux, lineHeight: 19 },
});
