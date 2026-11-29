import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import MicroMontre, { type EtatEntrees } from '../modules/micro-montre';
import { T } from '../src/theme';
import { Bouton, Carte, Texte, Titre } from '../src/ui';

export default function EcranDiagnostic() {
  const [etat, setEtat] = useState<EtatEntrees | null>(null);
  const [erreur, setErreur] = useState('');

  const charger = useCallback(async () => {
    if (!MicroMontre) {
      setErreur('Module natif indisponible : compile l application.');
      return;
    }
    try {
      setEtat(await MicroMontre.listerEntrees());
      setErreur('');
    } catch (e) {
      setErreur(String(e));
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  return (
    <ScrollView style={{ backgroundColor: T.fond }} contentContainerStyle={st.contenu}>
      <Texte doux>
        Liste brute des entrees audio vues par Android sur ce telephone. C est la reponse la plus
        fiable a la question « la montre expose-t-elle un micro ? ».
      </Texte>

      {erreur ? (
        <Carte ton="alerte">
          <Texte>{erreur}</Texte>
        </Carte>
      ) : null}

      {etat ? (
        <>
          <Carte ton={etat.microBluetoothDisponible ? 'succes' : 'alerte'}>
            <Titre>
              {etat.microBluetoothDisponible ? 'Micro Bluetooth present' : 'Pas de micro Bluetooth'}
            </Titre>
            <Texte>
              Liaison audio hors appel prise en charge par le telephone :{' '}
              {etat.scoPrisEnCharge ? 'oui' : 'non'}
            </Texte>
          </Carte>

          {etat.entrees.map((entree, index) => (
            <Carte key={`${entree.nom}-${index}`}>
              <View style={st.ligne}>
                <Text style={st.nom}>{entree.nom || 'Sans nom'}</Text>
                {entree.bluetooth ? <Text style={st.badge}>micro montre</Text> : null}
              </View>
              <Text style={st.type}>{entree.type}</Text>
            </Carte>
          ))}
        </>
      ) : null}

      <View style={{ marginTop: 16 }}>
        <Bouton titre="Recharger" variante="secondaire" onPress={charger} />
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  contenu: { padding: 16, paddingBottom: 48 },
  ligne: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  nom: { flex: 1, fontSize: 15, fontWeight: '600', color: T.texte },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    color: T.accent,
    backgroundColor: T.accentDoux,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  type: { fontSize: 13, color: T.texteDoux, marginTop: 4 },
});
