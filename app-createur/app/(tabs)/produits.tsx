import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { normaliserUrl } from '../../src/lib/exportHtml';
import { nouvelId } from '../../src/lib/id';
import { useBoutique } from '../../src/store';
import { T, formatPrix } from '../../src/theme';
import { Produit } from '../../src/types';
import { Bouton, Carte, Champ, Ecran, Etiquette, TitreSection, Vide } from '../../src/ui';

type Brouillon = {
  id: string | null;
  titre: string;
  description: string;
  prix: string;
  lienPaiement: string;
  lienLivraison: string;
};

const VIDE: Brouillon = {
  id: null,
  titre: '',
  description: '',
  prix: '',
  lienPaiement: '',
  lienLivraison: '',
};

export default function EcranProduits() {
  const { etat, maj } = useBoutique();
  const [brouillon, setBrouillon] = useState<Brouillon>(VIDE);
  const [ouvert, setOuvert] = useState(false);

  const set = (champ: keyof Brouillon, valeur: string) =>
    setBrouillon((b) => ({ ...b, [champ]: valeur }));

  function enregistrer() {
    if (!brouillon.titre.trim()) {
      Alert.alert('Titre manquant', 'Donne un nom a ton produit.');
      return;
    }
    const prix = Number(brouillon.prix.replace(',', '.'));
    if (!Number.isFinite(prix) || prix < 0) {
      Alert.alert('Prix invalide', 'Saisis un montant, par exemple 19,90.');
      return;
    }
    const produit: Produit = {
      id: brouillon.id ?? nouvelId('prod'),
      titre: brouillon.titre.trim(),
      description: brouillon.description.trim(),
      prix,
      lienPaiement: brouillon.lienPaiement.trim(),
      lienLivraison: brouillon.lienLivraison.trim(),
      actif: true,
    };
    maj((p) => ({
      ...p,
      produits: brouillon.id
        ? p.produits.map((x) => (x.id === brouillon.id ? { ...x, ...produit } : x))
        : [...p.produits, produit],
    }));
    setBrouillon(VIDE);
    setOuvert(false);
  }

  function modifier(produit: Produit) {
    setBrouillon({
      id: produit.id,
      titre: produit.titre,
      description: produit.description,
      prix: String(produit.prix).replace('.', ','),
      lienPaiement: produit.lienPaiement,
      lienLivraison: produit.lienLivraison,
    });
    setOuvert(true);
  }

  function supprimer(id: string) {
    Alert.alert('Supprimer ce produit ?', 'Les blocs qui le mettaient en avant disparaitront aussi.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          maj((p) => ({
            ...p,
            produits: p.produits.filter((x) => x.id !== id),
            blocs: p.blocs.filter((b) => !(b.type === 'produit' && b.refId === id)),
          })),
      },
    ]);
  }

  async function copier(texte: string, message: string) {
    if (!texte.trim()) {
      Alert.alert('Rien a copier', 'Ce champ est vide.');
      return;
    }
    await Clipboard.setStringAsync(texte.trim());
    Alert.alert('Copie', message);
  }

  async function envoyerLivraison(produit: Produit) {
    if (!produit.lienLivraison.trim()) {
      Alert.alert('Lien de livraison manquant', 'Ajoute le lien de telechargement du fichier.');
      return;
    }
    const sujet = encodeURIComponent(`Ton achat : ${produit.titre}`);
    const corps = encodeURIComponent(
      `Bonjour,\n\nMerci pour ton achat de "${produit.titre}".\n\nVoici ton lien de telechargement :\n${normaliserUrl(produit.lienLivraison)}\n\nBonne lecture !\n${etat.profil.nom}`
    );
    const url = `mailto:?subject=${sujet}&body=${corps}`;
    const possible = await Linking.canOpenURL(url);
    if (!possible) {
      Alert.alert('Aucune application mail', 'Installe ou configure une application email.');
      return;
    }
    await Linking.openURL(url);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: T.fond }} edges={['top']}>
      <Ecran
        titre="Produits numeriques"
        sousTitre="Ebooks, modeles, presets, formations : le fichier reste chez toi, l app gere la vitrine et la livraison.">
        <TitreSection
          action={
            <Bouton
              titre={ouvert ? 'Fermer' : '+ Nouveau'}
              variante="secondaire"
              petit
              onPress={() => {
                setOuvert((o) => !o);
                if (ouvert) setBrouillon(VIDE);
              }}
            />
          }>
          {brouillon.id ? 'Modifier le produit' : 'Catalogue'}
        </TitreSection>

        {ouvert ? (
          <Carte>
            <Champ label="Nom du produit" valeur={brouillon.titre} onChange={(v) => set('titre', v)} />
            <Champ
              label="Description"
              valeur={brouillon.description}
              onChange={(v) => set('description', v)}
              multiligne
            />
            <Champ
              label={`Prix (${etat.devise})`}
              valeur={brouillon.prix}
              onChange={(v) => set('prix', v)}
              placeholder="19,90"
              clavier="numeric"
            />
            <Champ
              label="Lien de paiement"
              valeur={brouillon.lienPaiement}
              onChange={(v) => set('lienPaiement', v)}
              placeholder="paypal.me/monpseudo/19.90"
              clavier="url"
              aide="Un lien de paiement cree gratuitement chez ton prestataire (PayPal.me, lien de paiement Stripe, Ko-fi...). Le prestataire preleve sa commission sur la transaction, pas l application."
            />
            <Champ
              label="Lien de livraison"
              valeur={brouillon.lienLivraison}
              onChange={(v) => set('lienLivraison', v)}
              placeholder="drive.google.com/..."
              clavier="url"
              aide="Le fichier heberge sur un stockage gratuit (Drive, Dropbox, Framadrop). Tu l envoies apres paiement."
            />
            <Bouton titre={brouillon.id ? 'Enregistrer' : 'Ajouter au catalogue'} onPress={enregistrer} />
          </Carte>
        ) : null}

        {etat.produits.length === 0 ? (
          <Vide texte="Aucun produit. Cree ta premiere offre : un titre, un prix, un lien de paiement et un lien de telechargement suffisent." />
        ) : (
          etat.produits.map((produit) => (
            <Carte key={produit.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Etiquette>{produit.actif ? 'En vente' : 'Masque'}</Etiquette>
                <Text style={st.prix}>{formatPrix(produit.prix, etat.devise)}</Text>
              </View>
              <Text style={st.titre}>{produit.titre}</Text>
              {produit.description ? <Text style={st.sous}>{produit.description}</Text> : null}
              <Text style={st.meta}>
                {produit.lienPaiement ? '✅ paiement' : '⚠️ pas de lien de paiement'} ·{' '}
                {produit.lienLivraison ? '✅ livraison' : '⚠️ pas de fichier'}
              </Text>

              <View style={{ gap: 8, marginTop: 12 }}>
                <Bouton
                  titre="Envoyer le fichier par email"
                  variante="secondaire"
                  petit
                  onPress={() => envoyerLivraison(produit)}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Bouton
                      titre="Copier le lien"
                      variante="secondaire"
                      petit
                      onPress={() =>
                        copier(normaliserUrl(produit.lienPaiement), 'Lien de paiement copie.')
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Bouton
                      titre={produit.actif ? 'Masquer' : 'Afficher'}
                      variante="secondaire"
                      petit
                      onPress={() =>
                        maj((p) => ({
                          ...p,
                          produits: p.produits.map((x) =>
                            x.id === produit.id ? { ...x, actif: !x.actif } : x
                          ),
                        }))
                      }
                    />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Bouton titre="Modifier" variante="secondaire" petit onPress={() => modifier(produit)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Bouton titre="Supprimer" variante="danger" petit onPress={() => supprimer(produit.id)} />
                  </View>
                </View>
              </View>
            </Carte>
          ))
        )}
      </Ecran>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  titre: { fontSize: 17, fontWeight: '700', color: T.texte, marginTop: 8 },
  sous: { fontSize: 14, color: T.texteDoux, marginTop: 4, lineHeight: 19 },
  meta: { fontSize: 12, color: T.texteDoux, marginTop: 8 },
  prix: { fontSize: 16, fontWeight: '700', color: T.accent },
});
