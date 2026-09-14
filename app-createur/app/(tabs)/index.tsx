import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { nouvelId } from '../../src/lib/id';
import { useBoutique } from '../../src/store';
import { COULEURS_BOUTIQUE, T } from '../../src/theme';
import { Bloc, TypeBloc } from '../../src/types';
import { Bouton, Carte, Champ, Ecran, Etiquette, TitreSection, Vide } from '../../src/ui';

const LIBELLES: Record<TypeBloc, string> = {
  lien: '🔗 Lien',
  produit: '📦 Produit',
  service: '📅 Reservation',
  email: '✉️ Liste email',
};

export default function EcranBoutique() {
  const { etat, maj } = useBoutique();
  const router = useRouter();
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [type, setType] = useState<TypeBloc>('lien');
  const [titre, setTitre] = useState('');
  const [sousTitre, setSousTitre] = useState('');
  const [url, setUrl] = useState('');
  const [refId, setRefId] = useState('');

  const majProfil = (champ: keyof typeof etat.profil, valeur: string) =>
    maj((p) => ({ ...p, profil: { ...p.profil, [champ]: valeur } }));

  function reinitialiserFormulaire() {
    setTitre('');
    setSousTitre('');
    setUrl('');
    setRefId('');
    setFormulaireOuvert(false);
  }

  function ajouterBloc() {
    if (!titre.trim()) {
      Alert.alert('Titre manquant', 'Donne un titre a ce bloc.');
      return;
    }
    if (type === 'lien' && !url.trim()) {
      Alert.alert('Lien manquant', 'Indique l adresse vers laquelle ce bloc doit pointer.');
      return;
    }
    if ((type === 'produit' || type === 'service') && !refId) {
      Alert.alert(
        'Rien a relier',
        type === 'produit'
          ? 'Cree d abord un produit dans l onglet Produits.'
          : 'Cree d abord une prestation dans l onglet Agenda.'
      );
      return;
    }
    const bloc: Bloc = {
      id: nouvelId('bloc'),
      type,
      titre: titre.trim(),
      sousTitre: sousTitre.trim(),
      url: url.trim(),
      refId,
      actif: true,
    };
    maj((p) => ({ ...p, blocs: [...p.blocs, bloc] }));
    reinitialiserFormulaire();
  }

  function deplacer(index: number, sens: -1 | 1) {
    const cible = index + sens;
    maj((p) => {
      if (cible < 0 || cible >= p.blocs.length) return p;
      const copie = [...p.blocs];
      [copie[index], copie[cible]] = [copie[cible], copie[index]];
      return { ...p, blocs: copie };
    });
  }

  function supprimer(id: string) {
    Alert.alert('Supprimer ce bloc ?', 'Cette action est definitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => maj((p) => ({ ...p, blocs: p.blocs.filter((b) => b.id !== id) })),
      },
    ]);
  }

  const references = type === 'produit' ? etat.produits : type === 'service' ? etat.services : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: T.fond }} edges={['top']}>
      <Ecran
        titre="Ma boutique"
        sousTitre="Ta page de vente, construite ici et hebergeable gratuitement.">
        <TitreSection>Profil</TitreSection>
        <Carte>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ width: 90 }}>
              <Champ label="Emoji" valeur={etat.profil.emoji} onChange={(v) => majProfil('emoji', v)} />
            </View>
            <View style={{ flex: 1 }}>
              <Champ label="Nom affiche" valeur={etat.profil.nom} onChange={(v) => majProfil('nom', v)} />
            </View>
          </View>
          <Champ
            label="Pseudo"
            valeur={etat.profil.pseudo}
            onChange={(v) => majProfil('pseudo', v)}
            placeholder="@monpseudo"
          />
          <Champ
            label="Email de contact"
            valeur={etat.profil.email}
            onChange={(v) => majProfil('email', v)}
            placeholder="moi@exemple.com"
            clavier="email-address"
            aide="Sert aux demandes de reservation et aux inscriptions a ta liste."
          />
          <Champ
            label="Bio"
            valeur={etat.profil.bio}
            onChange={(v) => majProfil('bio', v)}
            multiligne
          />
          <Text style={st.label}>Couleur de la page</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            {COULEURS_BOUTIQUE.map((c) => (
              <Pressable
                key={c}
                onPress={() => majProfil('couleur', c)}
                style={[
                  st.pastille,
                  { backgroundColor: c },
                  etat.profil.couleur === c && st.pastilleActive,
                ]}
              />
            ))}
          </View>
          <Champ
            label="Instagram"
            valeur={etat.profil.instagram}
            onChange={(v) => majProfil('instagram', v)}
            placeholder="instagram.com/monpseudo"
            clavier="url"
          />
          <Champ
            label="TikTok"
            valeur={etat.profil.tiktok}
            onChange={(v) => majProfil('tiktok', v)}
            placeholder="tiktok.com/@monpseudo"
            clavier="url"
          />
          <Champ
            label="YouTube"
            valeur={etat.profil.youtube}
            onChange={(v) => majProfil('youtube', v)}
            placeholder="youtube.com/@monpseudo"
            clavier="url"
          />
        </Carte>

        <TitreSection
          action={
            <Bouton
              titre={formulaireOuvert ? 'Fermer' : '+ Ajouter'}
              variante="secondaire"
              petit
              onPress={() => setFormulaireOuvert((o) => !o)}
            />
          }>
          Blocs de la page
        </TitreSection>

        {formulaireOuvert ? (
          <Carte>
            <Text style={st.label}>Type de bloc</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {(Object.keys(LIBELLES) as TypeBloc[]).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => {
                    setType(t);
                    setRefId('');
                  }}
                  style={[st.puce, type === t && st.puceActive]}>
                  <Text style={[st.puceTexte, type === t && st.puceTexteActive]}>{LIBELLES[t]}</Text>
                </Pressable>
              ))}
            </View>

            <Champ label="Titre du bouton" valeur={titre} onChange={setTitre} placeholder="Mon guide PDF" />
            <Champ label="Sous-titre (optionnel)" valeur={sousTitre} onChange={setSousTitre} />

            {type === 'lien' ? (
              <Champ
                label="Adresse"
                valeur={url}
                onChange={setUrl}
                placeholder="exemple.com/ma-page"
                clavier="url"
              />
            ) : null}

            {type === 'email' ? (
              <Champ
                label="Email de reception (optionnel)"
                valeur={url}
                onChange={setUrl}
                placeholder={etat.profil.email || 'moi@exemple.com'}
                clavier="email-address"
                aide="Vide = ton email de contact. Les visiteurs t ecrivent, tu les ajoutes dans Contacts."
              />
            ) : null}

            {type === 'produit' || type === 'service' ? (
              <View style={{ marginBottom: 12 }}>
                <Text style={st.label}>
                  {type === 'produit' ? 'Produit a relier' : 'Prestation a relier'}
                </Text>
                {references.length === 0 ? (
                  <Text style={st.aide}>
                    {type === 'produit'
                      ? 'Aucun produit : cree-le dans l onglet Produits.'
                      : 'Aucune prestation : cree-la dans l onglet Agenda.'}
                  </Text>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {references.map((r) => (
                      <Pressable
                        key={r.id}
                        onPress={() => {
                          setRefId(r.id);
                          if (!titre.trim()) setTitre(r.titre);
                        }}
                        style={[st.puce, refId === r.id && st.puceActive]}>
                        <Text style={[st.puceTexte, refId === r.id && st.puceTexteActive]}>
                          {r.titre}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            ) : null}

            <Bouton titre="Ajouter le bloc" onPress={ajouterBloc} />
          </Carte>
        ) : null}

        {etat.blocs.length === 0 ? (
          <Vide texte="Aucun bloc pour l instant. Ajoute un lien, un produit, une prestation ou un bloc d inscription email : ils formeront ta page publique." />
        ) : (
          etat.blocs.map((bloc, index) => (
            <Carte key={bloc.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Etiquette>{LIBELLES[bloc.type]}</Etiquette>
                  <Text style={st.blocTitre}>{bloc.titre}</Text>
                  {bloc.sousTitre ? <Text style={st.blocSous}>{bloc.sousTitre}</Text> : null}
                  {bloc.url ? <Text style={st.blocSous}>{bloc.url}</Text> : null}
                </View>
                <Pressable onPress={() => maj((p) => ({
                  ...p,
                  blocs: p.blocs.map((b) => (b.id === bloc.id ? { ...b, actif: !b.actif } : b)),
                }))}>
                  <Text style={{ fontSize: 22 }}>{bloc.actif ? '👁️' : '🚫'}</Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <View style={{ flex: 1 }}>
                  <Bouton titre="↑" variante="secondaire" petit onPress={() => deplacer(index, -1)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Bouton titre="↓" variante="secondaire" petit onPress={() => deplacer(index, 1)} />
                </View>
                <View style={{ flex: 2 }}>
                  <Bouton titre="Supprimer" variante="danger" petit onPress={() => supprimer(bloc.id)} />
                </View>
              </View>
            </Carte>
          ))
        )}

        <TitreSection>Mise en ligne</TitreSection>
        <Carte>
          <Text style={st.aide}>
            Ta page est generee sur le telephone, sans abonnement ni frais de plateforme. Tu peux la
            voir avant de l exporter, puis l heberger gratuitement.
          </Text>
          <View style={{ gap: 10, marginTop: 12 }}>
            <Bouton titre="Voir l apercu" variante="secondaire" onPress={() => router.push('/apercu')} />
            <Bouton titre="Exporter et publier" onPress={() => router.push('/publier')} />
          </View>
        </Carte>
      </Ecran>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: T.texteDoux, marginBottom: 6 },
  aide: { fontSize: 13, color: T.texteDoux, lineHeight: 19 },
  pastille: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: 'transparent' },
  pastilleActive: { borderColor: T.texte },
  puce: {
    borderWidth: 1,
    borderColor: T.bord,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#FFFFFF',
  },
  puceActive: { backgroundColor: T.accentDoux, borderColor: T.accent },
  puceTexte: { fontSize: 13, color: T.texteDoux },
  puceTexteActive: { color: T.accent, fontWeight: '600' },
  blocTitre: { fontSize: 16, fontWeight: '600', color: T.texte, marginTop: 6 },
  blocSous: { fontSize: 13, color: T.texteDoux, marginTop: 2 },
});
