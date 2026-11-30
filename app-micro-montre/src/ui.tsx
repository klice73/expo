import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { T } from './theme';

export function Carte({
  children,
  ton = 'neutre',
  style,
}: {
  children: React.ReactNode;
  ton?: 'neutre' | 'succes' | 'alerte';
  style?: ViewStyle;
}) {
  const fond = ton === 'succes' ? T.accentDoux : ton === 'alerte' ? T.alerteDoux : T.carte;
  const bord = ton === 'succes' ? T.accent : ton === 'alerte' ? T.alerte : T.bord;
  return <View style={[s.carte, { backgroundColor: fond, borderColor: bord }, style]}>{children}</View>;
}

export function Titre({ children }: { children: React.ReactNode }) {
  return <Text style={s.titre}>{children}</Text>;
}

export function Texte({ children, doux }: { children: React.ReactNode; doux?: boolean }) {
  return <Text style={[s.texte, doux && { color: T.texteDoux }]}>{children}</Text>;
}

export function Bouton({
  titre,
  onPress,
  variante = 'principal',
  petit,
  desactive,
}: {
  titre: string;
  onPress: () => void;
  variante?: 'principal' | 'secondaire' | 'danger' | 'arret';
  petit?: boolean;
  desactive?: boolean;
}) {
  const fonds: Record<string, string> = {
    principal: T.accent,
    secondaire: T.accentDoux,
    danger: '#FDECEA',
    arret: T.danger,
  };
  const couleurs: Record<string, string> = {
    principal: '#FFFFFF',
    secondaire: T.accent,
    danger: T.danger,
    arret: '#FFFFFF',
  };
  return (
    <Pressable
      onPress={desactive ? undefined : onPress}
      style={({ pressed }) => [
        s.bouton,
        { backgroundColor: fonds[variante], opacity: desactive ? 0.4 : pressed ? 0.75 : 1 },
        petit && { paddingVertical: 8, paddingHorizontal: 12 },
      ]}>
      <Text style={[s.boutonTexte, { color: couleurs[variante] }, petit && { fontSize: 13 }]}>
        {titre}
      </Text>
    </Pressable>
  );
}

export function CaseACocher({
  coche,
  onChange,
  libelle,
}: {
  coche: boolean;
  onChange: (v: boolean) => void;
  libelle: string;
}) {
  return (
    <Pressable onPress={() => onChange(!coche)} style={s.ligneCase}>
      <View style={[s.case_, coche && { backgroundColor: T.accent, borderColor: T.accent }]}>
        {coche ? <Text style={s.coche}>✓</Text> : null}
      </View>
      <Text style={s.libelleCase}>{libelle}</Text>
    </Pressable>
  );
}

export function Choix<T extends string>({
  valeur,
  onChange,
  options,
}: {
  valeur: T;
  onChange: (v: T) => void;
  options: { valeur: T; titre: string; detail: string }[];
}) {
  return (
    <View style={{ gap: 8 }}>
      {options.map((option) => {
        const actif = option.valeur === valeur;
        return (
          <Pressable
            key={option.valeur}
            onPress={() => onChange(option.valeur)}
            style={[s.option, actif && { borderColor: T.accent, backgroundColor: T.accentDoux }]}>
            <View style={[s.pastille, actif && { borderColor: T.accent }]}>
              {actif ? <View style={s.pastillePleine} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.optionTitre, actif && { color: T.accent }]}>{option.titre}</Text>
              <Text style={s.optionDetail}>{option.detail}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Barre de niveau : remplissage proportionnel au signal, rouge quand ca sature. */
export function BarreNiveau({ niveau, ecrete }: { niveau: number; ecrete: boolean }) {
  const largeur = `${Math.round(Math.min(1, Math.max(0, niveau)) * 100)}%` as const;
  return (
    <View style={s.piste}>
      <View
        style={[
          s.remplissage,
          { width: largeur, backgroundColor: ecrete ? T.danger : T.accent },
        ]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  carte: {
    borderRadius: T.rayon,
    borderWidth: 1,
    padding: 14,
    marginTop: 12,
  },
  titre: { fontSize: 16, fontWeight: '700', color: T.texte, marginBottom: 4 },
  texte: { fontSize: 14, color: T.texte, lineHeight: 20 },
  bouton: {
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boutonTexte: { fontSize: 15, fontWeight: '600' },
  ligneCase: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  case_: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: T.bord,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  coche: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  libelleCase: { flex: 1, fontSize: 15, color: T.texte, lineHeight: 20 },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderColor: T.bord,
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#FFFFFF',
  },
  pastille: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: T.bord,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  pastillePleine: { width: 11, height: 11, borderRadius: 6, backgroundColor: T.accent },
  optionTitre: { fontSize: 15, fontWeight: '600', color: T.texte },
  optionDetail: { fontSize: 13, color: T.texteDoux, marginTop: 3, lineHeight: 18 },
  piste: {
    height: 14,
    borderRadius: 7,
    backgroundColor: '#E6EAE8',
    overflow: 'hidden',
  },
  remplissage: { height: '100%', borderRadius: 7 },
});
