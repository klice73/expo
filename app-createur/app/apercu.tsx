import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { normaliserUrl } from '../src/lib/exportHtml';
import { useBoutique } from '../src/store';
import { T, formatPrix } from '../src/theme';
import { Bloc } from '../src/types';

export default function EcranApercu() {
  const { etat } = useBoutique();
  const { profil } = etat;
  const actifs = etat.blocs.filter((b) => b.actif);

  function contenuBloc(bloc: Bloc): { titre: string; sous: string; prix: string; lien: string } | null {
    if (bloc.type === 'produit') {
      const produit = etat.produits.find((p) => p.id === bloc.refId);
      if (!produit || !produit.actif) return null;
      return {
        titre: bloc.titre || produit.titre,
        sous: bloc.sousTitre || produit.description,
        prix: formatPrix(produit.prix, etat.devise),
        lien: normaliserUrl(produit.lienPaiement),
      };
    }
    if (bloc.type === 'service') {
      const service = etat.services.find((s) => s.id === bloc.refId);
      if (!service) return null;
      return {
        titre: bloc.titre || service.titre,
        sous: bloc.sousTitre || service.description || `Seance de ${service.dureeMin} minutes`,
        prix: `${formatPrix(service.prix, etat.devise)} · ${service.dureeMin} min`,
        lien: profil.email ? `mailto:${profil.email}` : normaliserUrl(service.lienPaiement),
      };
    }
    if (bloc.type === 'email') {
      const destinataire = bloc.url.trim() || profil.email.trim();
      if (!destinataire) return null;
      return {
        titre: bloc.titre,
        sous: bloc.sousTitre || 'Envoie-moi un email et je t ajoute a la liste.',
        prix: '',
        lien: `mailto:${destinataire}`,
      };
    }
    const url = normaliserUrl(bloc.url);
    if (!url) return null;
    return { titre: bloc.titre, sous: bloc.sousTitre, prix: '', lien: url };
  }

  const socials = [
    ['Instagram', profil.instagram],
    ['TikTok', profil.tiktok],
    ['YouTube', profil.youtube],
  ].filter(([, url]) => Boolean(url.trim()));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: T.fond }}
      contentContainerStyle={{ padding: 20, paddingBottom: 48, alignItems: 'center' }}>
      <View style={[st.avatar, { backgroundColor: profil.couleur }]}>
        <Text style={{ fontSize: 38 }}>{profil.emoji || '✨'}</Text>
      </View>
      <Text style={st.nom}>{profil.nom}</Text>
      <Text style={st.pseudo}>{profil.pseudo}</Text>
      <Text style={st.bio}>{profil.bio}</Text>

      {socials.length > 0 ? (
        <View style={st.socials}>
          {socials.map(([nom, url]) => (
            <Pressable
              key={nom}
              onPress={() => Linking.openURL(normaliserUrl(url))}
              style={[st.social, { borderColor: T.bord }]}>
              <Text style={{ color: profil.couleur, fontSize: 13 }}>{nom}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {actifs.length === 0 ? (
        <Text style={st.bio}>Aucun bloc actif : ajoute-en dans l onglet Boutique.</Text>
      ) : (
        actifs.map((bloc) => {
          const contenu = contenuBloc(bloc);
          if (!contenu) return null;
          return (
            <Pressable
              key={bloc.id}
              onPress={() => contenu.lien && Linking.openURL(contenu.lien)}
              style={[st.bloc, { borderLeftColor: profil.couleur }]}>
              <Text style={st.blocTitre}>{contenu.titre}</Text>
              {contenu.sous ? <Text style={st.blocSous}>{contenu.sous}</Text> : null}
              {contenu.prix ? (
                <Text style={[st.blocPrix, { color: profil.couleur }]}>{contenu.prix}</Text>
              ) : null}
            </Pressable>
          );
        })
      )}

      <Text style={st.pied}>
        Apercu fidele de la page qui sera exportee. Les liens fonctionnent deja.
      </Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  nom: { fontSize: 22, fontWeight: '700', color: T.texte },
  pseudo: { fontSize: 14, color: T.texteDoux, marginTop: 2 },
  bio: { fontSize: 15, color: T.texteDoux, textAlign: 'center', marginTop: 10, lineHeight: 21 },
  socials: { flexDirection: 'row', gap: 10, marginTop: 16, flexWrap: 'wrap', justifyContent: 'center' },
  social: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: T.carte,
  },
  bloc: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: T.carte,
    borderWidth: 1,
    borderColor: T.bord,
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
  },
  blocTitre: { fontSize: 16, fontWeight: '600', color: T.texte },
  blocSous: { fontSize: 14, color: T.texteDoux, marginTop: 4, lineHeight: 19 },
  blocPrix: { fontSize: 15, fontWeight: '700', marginTop: 10 },
  pied: { fontSize: 12, color: T.texteDoux, marginTop: 28, textAlign: 'center', lineHeight: 18 },
});
