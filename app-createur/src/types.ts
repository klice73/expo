export type Profil = {
  nom: string;
  pseudo: string;
  email: string;
  bio: string;
  emoji: string;
  couleur: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  /** Adresse publique une fois la page hebergee (renseignee par l utilisateur). */
  urlPublique: string;
};

export type TypeBloc = 'lien' | 'produit' | 'service' | 'email';

export type Bloc = {
  id: string;
  type: TypeBloc;
  titre: string;
  sousTitre: string;
  /** Pour type = 'lien' */
  url: string;
  /** Pour type = 'produit' | 'service' */
  refId: string;
  actif: boolean;
};

export type Produit = {
  id: string;
  titre: string;
  description: string;
  prix: number;
  /** Lien de paiement gratuit a creer : PayPal.me, Stripe Payment Link, Ko-fi... */
  lienPaiement: string;
  /** Lien de telechargement : Google Drive, Dropbox, Framadrop... */
  lienLivraison: string;
  actif: boolean;
};

export type Service = {
  id: string;
  titre: string;
  description: string;
  dureeMin: number;
  prix: number;
  lienPaiement: string;
};

export type StatutReservation = 'libre' | 'reserve' | 'termine' | 'annule';

export type Creneau = {
  id: string;
  serviceId: string;
  /** ISO 8601 local, ex : 2026-09-20T14:30 */
  debut: string;
  statut: StatutReservation;
  clientNom: string;
  clientEmail: string;
  note: string;
};

export type Contact = {
  id: string;
  nom: string;
  email: string;
  source: string;
  ajouteLe: string;
};

export type Vente = {
  id: string;
  libelle: string;
  montant: number;
  date: string;
  clientEmail: string;
};

export type EtatApp = {
  profil: Profil;
  blocs: Bloc[];
  produits: Produit[];
  services: Service[];
  creneaux: Creneau[];
  contacts: Contact[];
  ventes: Vente[];
  devise: string;
};

export const ETAT_INITIAL: EtatApp = {
  devise: 'EUR',
  profil: {
    nom: 'Mon nom',
    pseudo: '@monpseudo',
    email: '',
    bio: 'Decris ton activite en une phrase.',
    emoji: '🌿',
    couleur: '#2F6F4E',
    instagram: '',
    tiktok: '',
    youtube: '',
    urlPublique: '',
  },
  blocs: [],
  produits: [],
  services: [],
  creneaux: [],
  contacts: [],
  ventes: [],
};
