import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ecrireEtPartager, versCsv } from '../../src/lib/fichiers';
import { nouvelId } from '../../src/lib/id';
import { useBoutique } from '../../src/store';
import { T, formatPrix } from '../../src/theme';
import { Bouton, Carte, Champ, Ecran, Stat, TitreSection, Vide } from '../../src/ui';

const JOUR_MS = 24 * 60 * 60 * 1000;

export default function EcranSuivi() {
  const { etat, maj, reinitialiser } = useBoutique();
  const [libelle, setLibelle] = useState('');
  const [montant, setMontant] = useState('');
  const [clientEmail, setClientEmail] = useState('');

  const stats = useMemo(() => {
    const total = etat.ventes.reduce((somme, v) => somme + v.montant, 0);
    const limite = Date.now() - 30 * JOUR_MS;
    const trenteJours = etat.ventes
      .filter((v) => new Date(v.date).getTime() >= limite)
      .reduce((somme, v) => somme + v.montant, 0);
    const parLibelle = new Map<string, number>();
    for (const vente of etat.ventes) {
      parLibelle.set(vente.libelle, (parLibelle.get(vente.libelle) ?? 0) + vente.montant);
    }
    const top = [...parLibelle.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { total, trenteJours, top };
  }, [etat.ventes]);

  const ventesTriees = useMemo(
    () => [...etat.ventes].sort((a, b) => b.date.localeCompare(a.date)),
    [etat.ventes]
  );

  function enregistrerVente() {
    const valeur = Number(montant.replace(',', '.'));
    if (!libelle.trim()) {
      Alert.alert('Libelle manquant', 'Indique ce qui a ete vendu.');
      return;
    }
    if (!Number.isFinite(valeur) || valeur <= 0) {
      Alert.alert('Montant invalide', 'Saisis un montant superieur a zero.');
      return;
    }
    maj((p) => ({
      ...p,
      ventes: [
        ...p.ventes,
        {
          id: nouvelId('vente'),
          libelle: libelle.trim(),
          montant: valeur,
          date: new Date().toISOString(),
          clientEmail: clientEmail.trim(),
        },
      ],
    }));
    setLibelle('');
    setMontant('');
    setClientEmail('');
  }

  async function exporterVentes() {
    if (etat.ventes.length === 0) {
      Alert.alert('Aucune vente', 'Enregistre au moins une vente avant d exporter.');
      return;
    }
    const csv = versCsv(
      ['Date', 'Libelle', 'Montant', 'Devise', 'Client'],
      ventesTriees.map((v) => [
        new Date(v.date).toLocaleDateString('fr-FR'),
        v.libelle,
        v.montant.toFixed(2).replace('.', ','),
        etat.devise,
        v.clientEmail,
      ])
    );
    await ecrireEtPartager('ventes.csv', csv, 'text/csv', 'Exporter les ventes');
  }

  function toutEffacer() {
    Alert.alert(
      'Tout effacer ?',
      'Profil, produits, prestations, creneaux, contacts et ventes seront supprimes definitivement.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Effacer', style: 'destructive', onPress: reinitialiser },
      ]
    );
  }

  const creneauxReserves = etat.creneaux.filter((c) => c.statut === 'reserve').length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: T.fond }} edges={['top']}>
      <Ecran
        titre="Suivi"
        sousTitre="Ton chiffre d affaires et ton activite, calcules a partir de ce que tu enregistres ici.">
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <Stat valeur={formatPrix(stats.total, etat.devise)} label="Chiffre d affaires total" />
          <Stat valeur={formatPrix(stats.trenteJours, etat.devise)} label="30 derniers jours" />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Stat valeur={String(etat.contacts.length)} label="Contacts" />
          <Stat valeur={String(etat.produits.filter((p) => p.actif).length)} label="Produits en vente" />
          <Stat valeur={String(creneauxReserves)} label="RDV reserves" />
        </View>

        <TitreSection>Enregistrer une vente</TitreSection>
        <Carte>
          {etat.produits.length + etat.services.length > 0 ? (
            <>
              <Text style={st.label}>Remplir depuis une offre</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {[...etat.produits, ...etat.services].map((offre) => (
                  <Pressable
                    key={offre.id}
                    onPress={() => {
                      setLibelle(offre.titre);
                      setMontant(String(offre.prix).replace('.', ','));
                    }}
                    style={st.puce}>
                    <Text style={st.puceTexte}>{offre.titre}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
          <Champ label="Libelle" valeur={libelle} onChange={setLibelle} placeholder="Guide PDF" />
          <Champ
            label={`Montant encaisse (${etat.devise})`}
            valeur={montant}
            onChange={setMontant}
            clavier="numeric"
            placeholder="19,90"
          />
          <Champ
            label="Email du client (optionnel)"
            valeur={clientEmail}
            onChange={setClientEmail}
            clavier="email-address"
          />
          <Bouton titre="Enregistrer la vente" onPress={enregistrerVente} />
        </Carte>

        {stats.top.length > 0 ? (
          <>
            <TitreSection>Meilleures offres</TitreSection>
            <Carte>
              {stats.top.map(([nom, somme]) => (
                <View key={nom} style={st.ligneTop}>
                  <Text style={st.topNom} numberOfLines={1}>
                    {nom}
                  </Text>
                  <Text style={st.topMontant}>{formatPrix(somme, etat.devise)}</Text>
                </View>
              ))}
            </Carte>
          </>
        ) : null}

        <TitreSection
          action={<Bouton titre="Exporter CSV" variante="secondaire" petit onPress={exporterVentes} />}>
          Historique
        </TitreSection>
        {ventesTriees.length === 0 ? (
          <Vide texte="Aucune vente enregistree. Note chaque encaissement ici pour suivre ton chiffre d affaires reel." />
        ) : (
          ventesTriees.slice(0, 30).map((vente) => (
            <Carte key={vente.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={st.titre}>{vente.libelle}</Text>
                  <Text style={st.sous}>
                    {new Date(vente.date).toLocaleDateString('fr-FR')}
                    {vente.clientEmail ? ` · ${vente.clientEmail}` : ''}
                  </Text>
                </View>
                <Text style={st.montant}>{formatPrix(vente.montant, etat.devise)}</Text>
              </View>
              <View style={{ marginTop: 10 }}>
                <Bouton
                  titre="Supprimer"
                  variante="danger"
                  petit
                  onPress={() => maj((p) => ({ ...p, ventes: p.ventes.filter((v) => v.id !== vente.id) }))}
                />
              </View>
            </Carte>
          ))
        )}

        <TitreSection>Donnees</TitreSection>
        <Carte>
          <Text style={st.sous}>
            Toutes tes donnees sont stockees sur cet appareil uniquement. Rien n est envoye sur un
            serveur. Pense a exporter tes CSV regulierement pour en garder une copie.
          </Text>
          <View style={{ marginTop: 12 }}>
            <Bouton titre="Tout effacer" variante="danger" onPress={toutEffacer} />
          </View>
        </Carte>
      </Ecran>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  titre: { fontSize: 16, fontWeight: '600', color: T.texte },
  sous: { fontSize: 13, color: T.texteDoux, marginTop: 4, lineHeight: 19 },
  montant: { fontSize: 16, fontWeight: '700', color: T.accent },
  label: { fontSize: 13, fontWeight: '600', color: T.texteDoux, marginBottom: 6 },
  puce: {
    borderWidth: 1,
    borderColor: T.bord,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#FFFFFF',
  },
  puceTexte: { fontSize: 13, color: T.texteDoux },
  ligneTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    gap: 12,
  },
  topNom: { flex: 1, fontSize: 14, color: T.texte },
  topMontant: { fontSize: 14, fontWeight: '600', color: T.accent },
});
