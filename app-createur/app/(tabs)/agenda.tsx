import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ecrireEtPartager } from '../../src/lib/fichiers';
import { creerIcs } from '../../src/lib/ics';
import { nouvelId } from '../../src/lib/id';
import { useBoutique } from '../../src/store';
import { T, formatPrix } from '../../src/theme';
import { Creneau, Service } from '../../src/types';
import { Bouton, Carte, Champ, Ecran, Etiquette, TitreSection, Vide } from '../../src/ui';

/** Transforme "20/09/2026" + "14:30" en date ISO locale, ou null si la saisie est invalide. */
export function versIso(jour: string, heure: string): string | null {
  const mJour = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(jour.trim());
  const mHeure = /^(\d{1,2})[:h](\d{2})$/.exec(heure.trim());
  if (!mJour || !mHeure) return null;
  const [, j, mo, a] = mJour;
  const [, h, mi] = mHeure;
  const date = new Date(Number(a), Number(mo) - 1, Number(j), Number(h), Number(mi));
  if (Number.isNaN(date.getTime())) return null;
  if (date.getMonth() !== Number(mo) - 1 || date.getDate() !== Number(j)) return null;
  return date.toISOString();
}

function afficherDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function EcranAgenda() {
  const { etat, maj } = useBoutique();

  const [servOuvert, setServOuvert] = useState(false);
  const [sTitre, setSTitre] = useState('');
  const [sDescription, setSDescription] = useState('');
  const [sDuree, setSDuree] = useState('30');
  const [sPrix, setSPrix] = useState('');
  const [sLien, setSLien] = useState('');

  const [crenOuvert, setCrenOuvert] = useState(false);
  const [cService, setCService] = useState('');
  const [cJour, setCJour] = useState('');
  const [cHeure, setCHeure] = useState('');

  const [edition, setEdition] = useState<{ id: string; nom: string; email: string } | null>(null);

  const creneauxTries = useMemo(
    () => [...etat.creneaux].sort((a, b) => a.debut.localeCompare(b.debut)),
    [etat.creneaux]
  );

  function ajouterService() {
    if (!sTitre.trim()) {
      Alert.alert('Titre manquant', 'Nomme ta prestation.');
      return;
    }
    const service: Service = {
      id: nouvelId('serv'),
      titre: sTitre.trim(),
      description: sDescription.trim(),
      dureeMin: Math.max(5, Number(sDuree) || 30),
      prix: Number(sPrix.replace(',', '.')) || 0,
      lienPaiement: sLien.trim(),
    };
    maj((p) => ({ ...p, services: [...p.services, service] }));
    setSTitre('');
    setSDescription('');
    setSDuree('30');
    setSPrix('');
    setSLien('');
    setServOuvert(false);
  }

  function ajouterCreneau() {
    if (!cService) {
      Alert.alert('Prestation manquante', 'Choisis la prestation concernee.');
      return;
    }
    const iso = versIso(cJour, cHeure);
    if (!iso) {
      Alert.alert('Date invalide', 'Format attendu : 20/09/2026 et 14:30.');
      return;
    }
    const creneau: Creneau = {
      id: nouvelId('cren'),
      serviceId: cService,
      debut: iso,
      statut: 'libre',
      clientNom: '',
      clientEmail: '',
      note: '',
    };
    maj((p) => ({ ...p, creneaux: [...p.creneaux, creneau] }));
    setCJour('');
    setCHeure('');
    setCrenOuvert(false);
  }

  function appliquerReservation(creneau: Creneau, nom: string, email: string) {
    maj((p) => {
      const contactExiste = email
        ? p.contacts.some((c) => c.email.toLowerCase() === email.toLowerCase())
        : true;
      return {
        ...p,
        creneaux: p.creneaux.map((c) =>
          c.id === creneau.id
            ? { ...c, statut: 'reserve' as const, clientNom: nom.trim(), clientEmail: email.trim() }
            : c
        ),
        contacts: contactExiste
          ? p.contacts
          : [
              ...p.contacts,
              {
                id: nouvelId('cont'),
                nom: nom.trim(),
                email: email.trim(),
                source: 'Reservation',
                ajouteLe: new Date().toISOString(),
              },
            ],
      };
    });
    setEdition(null);
  }

  function changerStatut(creneau: Creneau, statut: Creneau['statut']) {
    maj((p) => ({
      ...p,
      creneaux: p.creneaux.map((c) => (c.id === creneau.id ? { ...c, statut } : c)),
    }));
  }

  function supprimerCreneau(id: string) {
    maj((p) => ({ ...p, creneaux: p.creneaux.filter((c) => c.id !== id) }));
  }

  async function exporterIcs(creneau: Creneau) {
    const service = etat.services.find((s) => s.id === creneau.serviceId);
    await ecrireEtPartager(
      `rdv-${creneau.id}.ics`,
      creerIcs(creneau, service),
      'text/calendar',
      'Ajouter a un agenda'
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: T.fond }} edges={['top']}>
      <Ecran
        titre="Agenda"
        sousTitre="Tes prestations et tes creneaux. Chaque rendez-vous s exporte en fichier .ics lisible par Google Agenda ou Outlook.">
        <TitreSection
          action={
            <Bouton
              titre={servOuvert ? 'Fermer' : '+ Prestation'}
              variante="secondaire"
              petit
              onPress={() => setServOuvert((o) => !o)}
            />
          }>
          Prestations
        </TitreSection>

        {servOuvert ? (
          <Carte>
            <Champ label="Nom de la prestation" valeur={sTitre} onChange={setSTitre} placeholder="Appel decouverte" />
            <Champ label="Description" valeur={sDescription} onChange={setSDescription} multiligne />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Champ label="Duree (min)" valeur={sDuree} onChange={setSDuree} clavier="numeric" />
              </View>
              <View style={{ flex: 1 }}>
                <Champ label={`Prix (${etat.devise})`} valeur={sPrix} onChange={setSPrix} clavier="numeric" />
              </View>
            </View>
            <Champ
              label="Lien de paiement (optionnel)"
              valeur={sLien}
              onChange={setSLien}
              clavier="url"
              aide="Sinon, la page publique propose au visiteur de t ecrire pour convenir d un creneau."
            />
            <Bouton titre="Ajouter la prestation" onPress={ajouterService} />
          </Carte>
        ) : null}

        {etat.services.length === 0 ? (
          <Vide texte="Aucune prestation. Cree par exemple un appel decouverte de 30 minutes." />
        ) : (
          etat.services.map((service) => (
            <Carte key={service.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={st.titre}>{service.titre}</Text>
                <Text style={st.prix}>{formatPrix(service.prix, etat.devise)}</Text>
              </View>
              <Text style={st.sous}>
                {service.dureeMin} min{service.description ? ` · ${service.description}` : ''}
              </Text>
              <View style={{ marginTop: 10 }}>
                <Bouton
                  titre="Supprimer la prestation"
                  variante="danger"
                  petit
                  onPress={() =>
                    maj((p) => ({
                      ...p,
                      services: p.services.filter((s) => s.id !== service.id),
                      creneaux: p.creneaux.filter((c) => c.serviceId !== service.id),
                      blocs: p.blocs.filter((b) => !(b.type === 'service' && b.refId === service.id)),
                    }))
                  }
                />
              </View>
            </Carte>
          ))
        )}

        <TitreSection
          action={
            <Bouton
              titre={crenOuvert ? 'Fermer' : '+ Creneau'}
              variante="secondaire"
              petit
              onPress={() => setCrenOuvert((o) => !o)}
            />
          }>
          Creneaux
        </TitreSection>

        {crenOuvert ? (
          <Carte>
            <Text style={st.label}>Prestation</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {etat.services.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => setCService(s.id)}
                  style={[st.puce, cService === s.id && st.puceActive]}>
                  <Text style={[st.puceTexte, cService === s.id && st.puceTexteActive]}>{s.titre}</Text>
                </Pressable>
              ))}
              {etat.services.length === 0 ? (
                <Text style={st.sous}>Cree d abord une prestation.</Text>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Champ label="Jour" valeur={cJour} onChange={setCJour} placeholder="20/09/2026" />
              </View>
              <View style={{ flex: 1 }}>
                <Champ label="Heure" valeur={cHeure} onChange={setCHeure} placeholder="14:30" />
              </View>
            </View>
            <Bouton titre="Ajouter le creneau" onPress={ajouterCreneau} />
          </Carte>
        ) : null}

        {creneauxTries.length === 0 ? (
          <Vide texte="Aucun creneau. Ajoute tes disponibilites : tu pourras marquer chaque creneau comme reserve et l envoyer dans un agenda." />
        ) : (
          creneauxTries.map((creneau) => {
            const service = etat.services.find((s) => s.id === creneau.serviceId);
            const enEdition = edition?.id === creneau.id;
            return (
              <Carte key={creneau.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Etiquette>{creneau.statut}</Etiquette>
                  <Text style={st.sous}>{service?.dureeMin ?? 30} min</Text>
                </View>
                <Text style={st.titre}>{afficherDate(creneau.debut)}</Text>
                <Text style={st.sous}>{service?.titre ?? 'Prestation supprimee'}</Text>
                {creneau.clientNom ? (
                  <Text style={st.sous}>
                    {creneau.clientNom}
                    {creneau.clientEmail ? ` · ${creneau.clientEmail}` : ''}
                  </Text>
                ) : null}

                {enEdition ? (
                  <View style={{ marginTop: 10 }}>
                    <Champ
                      label="Nom du client"
                      valeur={edition.nom}
                      onChange={(v) => setEdition({ ...edition, nom: v })}
                    />
                    <Champ
                      label="Email du client"
                      valeur={edition.email}
                      onChange={(v) => setEdition({ ...edition, email: v })}
                      clavier="email-address"
                      aide="Il sera ajoute automatiquement a tes contacts."
                    />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Bouton
                          titre="Confirmer"
                          petit
                          onPress={() => appliquerReservation(creneau, edition.nom, edition.email)}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Bouton titre="Annuler" variante="secondaire" petit onPress={() => setEdition(null)} />
                      </View>
                    </View>
                  </View>
                ) : (
                  <View style={{ gap: 8, marginTop: 12 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Bouton
                          titre={creneau.statut === 'libre' ? 'Marquer reserve' : 'Modifier le client'}
                          variante="secondaire"
                          petit
                          onPress={() =>
                            setEdition({
                              id: creneau.id,
                              nom: creneau.clientNom,
                              email: creneau.clientEmail,
                            })
                          }
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Bouton titre="Exporter .ics" variante="secondaire" petit onPress={() => exporterIcs(creneau)} />
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Bouton
                          titre="Termine"
                          variante="secondaire"
                          petit
                          onPress={() => changerStatut(creneau, 'termine')}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Bouton titre="Supprimer" variante="danger" petit onPress={() => supprimerCreneau(creneau.id)} />
                      </View>
                    </View>
                  </View>
                )}
              </Carte>
            );
          })
        )}
      </Ecran>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  titre: { fontSize: 17, fontWeight: '700', color: T.texte, marginTop: 6 },
  sous: { fontSize: 13, color: T.texteDoux, marginTop: 4, lineHeight: 19 },
  prix: { fontSize: 16, fontWeight: '700', color: T.accent },
  label: { fontSize: 13, fontWeight: '600', color: T.texteDoux, marginBottom: 6 },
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
});
