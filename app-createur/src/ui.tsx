import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';

import { T } from './theme';

export function Ecran({
  titre,
  sousTitre,
  children,
}: {
  titre: string;
  sousTitre?: string;
  children: React.ReactNode;
}) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: T.fond }}
      contentContainerStyle={{ padding: T.espace, paddingBottom: 48 }}
      keyboardShouldPersistTaps="handled">
      <Text style={s.titrePage}>{titre}</Text>
      {sousTitre ? <Text style={s.sousTitrePage}>{sousTitre}</Text> : null}
      {children}
    </ScrollView>
  );
}

export function Carte({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.carte, style]}>{children}</View>;
}

export function TitreSection({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <View style={s.ligneTitre}>
      <Text style={s.titreSection}>{children}</Text>
      {action}
    </View>
  );
}

export function Champ({
  label,
  valeur,
  onChange,
  placeholder,
  multiligne,
  clavier,
  aide,
}: {
  label: string;
  valeur: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiligne?: boolean;
  clavier?: 'default' | 'numeric' | 'email-address' | 'url';
  aide?: string;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={[s.saisie, multiligne && { height: 90, textAlignVertical: 'top' }]}
        value={valeur}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#A5A096"
        multiline={multiligne}
        keyboardType={clavier ?? 'default'}
        autoCapitalize={clavier === 'email-address' || clavier === 'url' ? 'none' : 'sentences'}
      />
      {aide ? <Text style={s.aide}>{aide}</Text> : null}
    </View>
  );
}

export function Bouton({
  titre,
  onPress,
  variante = 'principal',
  petit,
}: {
  titre: string;
  onPress: () => void;
  variante?: 'principal' | 'secondaire' | 'danger';
  petit?: boolean;
}) {
  const fond =
    variante === 'principal' ? T.accent : variante === 'danger' ? '#FDECEA' : T.accentDoux;
  const couleurTexte =
    variante === 'principal' ? '#FFFFFF' : variante === 'danger' ? T.danger : T.accent;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.bouton,
        { backgroundColor: fond, opacity: pressed ? 0.75 : 1 },
        petit && { paddingVertical: 8, paddingHorizontal: 12 },
      ]}>
      <Text style={[s.boutonTexte, { color: couleurTexte }, petit && { fontSize: 13 }]}>
        {titre}
      </Text>
    </Pressable>
  );
}

export function Etiquette({ children, couleur }: { children: string; couleur?: string }) {
  return (
    <View style={[s.etiquette, couleur ? { backgroundColor: couleur } : null]}>
      <Text style={s.etiquetteTexte}>{children}</Text>
    </View>
  );
}

export function Vide({ texte }: { texte: string }) {
  return (
    <Carte>
      <Text style={{ color: T.texteDoux, lineHeight: 20 }}>{texte}</Text>
    </Carte>
  );
}

export function Stat({ valeur, label }: { valeur: string; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValeur}>{valeur}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  titrePage: { fontSize: 26, fontWeight: '700', color: T.texte },
  sousTitrePage: { fontSize: 14, color: T.texteDoux, marginTop: 4, marginBottom: 8, lineHeight: 20 },
  carte: {
    backgroundColor: T.carte,
    borderRadius: T.rayon,
    borderWidth: 1,
    borderColor: T.bord,
    padding: 14,
    marginTop: 12,
  },
  ligneTitre: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
  },
  titreSection: { fontSize: 17, fontWeight: '700', color: T.texte },
  label: { fontSize: 13, fontWeight: '600', color: T.texteDoux, marginBottom: 6 },
  saisie: {
    borderWidth: 1,
    borderColor: T.bord,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: T.texte,
    backgroundColor: '#FFFFFF',
  },
  aide: { fontSize: 12, color: T.texteDoux, marginTop: 4, lineHeight: 16 },
  bouton: {
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boutonTexte: { fontSize: 15, fontWeight: '600' },
  etiquette: {
    backgroundColor: T.accentDoux,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  etiquetteTexte: { fontSize: 12, color: T.accent, fontWeight: '600' },
  stat: {
    flex: 1,
    backgroundColor: T.carte,
    borderWidth: 1,
    borderColor: T.bord,
    borderRadius: T.rayon,
    padding: 12,
  },
  statValeur: { fontSize: 20, fontWeight: '700', color: T.texte },
  statLabel: { fontSize: 12, color: T.texteDoux, marginTop: 2 },
});
