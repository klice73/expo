import React, { useMemo, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ecrireEtPartager, versCsv } from '../../src/lib/fichiers';
import { nouvelId } from '../../src/lib/id';
import { useBoutique } from '../../src/store';
import { T } from '../../src/theme';
import { Bouton, Carte, Champ, Ecran, Etiquette, TitreSection, Vide } from '../../src/ui';

const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EcranContacts() {
  const { etat, maj } = useBoutique();
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('');
  const [recherche, setRecherche] = useState('');

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    const liste = [...etat.contacts].sort((a, b) => b.ajouteLe.localeCompare(a.ajouteLe));
    if (!q) return liste;
    return liste.filter(
      (c) => c.nom.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
    );
  }, [etat.contacts, recherche]);

  function ajouter() {
    if (!EMAIL_VALIDE.test(email.trim())) {
      Alert.alert('Email invalide', 'Saisis une adresse du type prenom@exemple.com.');
      return;
    }
    if (etat.contacts.some((c) => c.email.toLowerCase() === email.trim().toLowerCase())) {
      Alert.alert('Deja enregistre', 'Ce contact figure deja dans ta liste.');
      return;
    }
    maj((p) => ({
      ...p,
      contacts: [
        ...p.contacts,
        {
          id: nouvelId('cont'),
          nom: nom.trim(),
          email: email.trim(),
          source: source.trim() || 'Ajout manuel',
          ajouteLe: new Date().toISOString(),
        },
      ],
    }));
    setNom('');
    setEmail('');
    setSource('');
  }

  function supprimer(id: string) {
    maj((p) => ({ ...p, contacts: p.contacts.filter((c) => c.id !== id) }));
  }

  async function exporterCsv() {
    if (etat.contacts.length === 0) {
      Alert.alert('Liste vide', 'Ajoute au moins un contact avant d exporter.');
      return;
    }
    const csv = versCsv(
      ['Nom', 'Email', 'Source', 'Ajoute le'],
      etat.contacts.map((c) => [c.nom, c.email, c.source, new Date(c.ajouteLe).toLocaleDateString('fr-FR')])
    );
    await ecrireEtPartager('contacts.csv', csv, 'text/csv', 'Exporter les contacts');
  }

  async function ecrireATous() {
    const adresses = filtres.map((c) => c.email).filter(Boolean);
    if (adresses.length === 0) {
      Alert.alert('Aucun destinataire', 'La liste affichee est vide.');
      return;
    }
    const url = `mailto:?bcc=${encodeURIComponent(adresses.join(','))}`;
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
        titre="Contacts"
        sousTitre="Ta liste email t appartient : elle reste sur le telephone et s exporte en CSV quand tu veux.">
        <TitreSection>Ajouter un contact</TitreSection>
        <Carte>
          <Champ label="Nom" valeur={nom} onChange={setNom} placeholder="Camille" />
          <Champ
            label="Email"
            valeur={email}
            onChange={setEmail}
            placeholder="camille@exemple.com"
            clavier="email-address"
          />
          <Champ label="Source" valeur={source} onChange={setSource} placeholder="Instagram, salon, bouche a oreille..." />
          <Bouton titre="Ajouter" onPress={ajouter} />
        </Carte>

        <TitreSection>Liste ({etat.contacts.length})</TitreSection>
        <Carte>
          <Champ label="Rechercher" valeur={recherche} onChange={setRecherche} placeholder="nom ou email" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Bouton titre="Ecrire a la liste" variante="secondaire" petit onPress={ecrireATous} />
            </View>
            <View style={{ flex: 1 }}>
              <Bouton titre="Exporter en CSV" variante="secondaire" petit onPress={exporterCsv} />
            </View>
          </View>
          <Text style={st.aide}>
            L envoi groupe ouvre ton application mail avec les adresses en copie cachee. Au-dela de
            quelques dizaines de destinataires, passe par le CSV et un outil d emailing.
          </Text>
        </Carte>

        {filtres.length === 0 ? (
          <Vide texte="Aucun contact pour l instant. Les personnes qui reservent un creneau sont ajoutees automatiquement." />
        ) : (
          filtres.map((contact) => (
            <Carte key={contact.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={st.titre}>{contact.nom || contact.email}</Text>
                  <Text style={st.sous}>{contact.email}</Text>
                  <View style={{ marginTop: 8 }}>
                    <Etiquette>{contact.source}</Etiquette>
                  </View>
                </View>
                <Bouton titre="✕" variante="danger" petit onPress={() => supprimer(contact.id)} />
              </View>
            </Carte>
          ))
        )}
      </Ecran>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  titre: { fontSize: 16, fontWeight: '600', color: T.texte },
  sous: { fontSize: 13, color: T.texteDoux, marginTop: 2 },
  aide: { fontSize: 12, color: T.texteDoux, marginTop: 10, lineHeight: 17 },
});
