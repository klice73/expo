import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { ETAT_INITIAL, EtatApp } from './types';

const CLE = 'ma-boutique:etat:v1';

type Contexte = {
  etat: EtatApp;
  pret: boolean;
  maj: (transformation: (precedent: EtatApp) => EtatApp) => void;
  reinitialiser: () => void;
};

const ContexteBoutique = createContext<Contexte | null>(null);

/** Fusionne l'etat enregistre avec l'etat initial pour survivre a l'ajout de nouveaux champs. */
function fusionner(brut: unknown): EtatApp {
  if (!brut || typeof brut !== 'object') return ETAT_INITIAL;
  const enregistre = brut as Partial<EtatApp>;
  return {
    ...ETAT_INITIAL,
    ...enregistre,
    profil: { ...ETAT_INITIAL.profil, ...(enregistre.profil ?? {}) },
    blocs: enregistre.blocs ?? [],
    produits: enregistre.produits ?? [],
    services: enregistre.services ?? [],
    creneaux: enregistre.creneaux ?? [],
    contacts: enregistre.contacts ?? [],
    ventes: enregistre.ventes ?? [],
  };
}

export function FournisseurBoutique({ children }: { children: React.ReactNode }) {
  const [etat, setEtat] = useState<EtatApp>(ETAT_INITIAL);
  const [pret, setPret] = useState(false);
  const chargement = useRef(true);

  useEffect(() => {
    let annule = false;
    AsyncStorage.getItem(CLE)
      .then((valeur) => {
        if (annule) return;
        if (valeur) {
          try {
            setEtat(fusionner(JSON.parse(valeur)));
          } catch {
            setEtat(ETAT_INITIAL);
          }
        }
      })
      .finally(() => {
        if (annule) return;
        chargement.current = false;
        setPret(true);
      });
    return () => {
      annule = true;
    };
  }, []);

  useEffect(() => {
    if (chargement.current) return;
    AsyncStorage.setItem(CLE, JSON.stringify(etat)).catch(() => {
      // Ecriture impossible : l'etat reste en memoire pour la session en cours.
    });
  }, [etat]);

  const valeur = useMemo<Contexte>(
    () => ({
      etat,
      pret,
      maj: (transformation) => setEtat((precedent) => transformation(precedent)),
      reinitialiser: () => setEtat(ETAT_INITIAL),
    }),
    [etat, pret]
  );

  return <ContexteBoutique.Provider value={valeur}>{children}</ContexteBoutique.Provider>;
}

export function useBoutique(): Contexte {
  const contexte = useContext(ContexteBoutique);
  if (!contexte) throw new Error('useBoutique doit etre utilise dans FournisseurBoutique');
  return contexte;
}
