export const T = {
  fond: '#F6F5F1',
  carte: '#FFFFFF',
  bord: '#E3E0D8',
  texte: '#1C1B18',
  texteDoux: '#6E6A60',
  accent: '#2F6F4E',
  accentDoux: '#E8F1EB',
  danger: '#B3261E',
  rayon: 14,
  espace: 16,
};

export const COULEURS_BOUTIQUE = [
  '#2F6F4E',
  '#1F4E79',
  '#8A3B3B',
  '#5B4B8A',
  '#B5651D',
  '#1C1B18',
];

export function formatPrix(montant: number, devise: string): string {
  const symbole = devise === 'EUR' ? '€' : devise === 'USD' ? '$' : devise === 'CAD' ? '$ CA' : devise;
  const valeur = Number.isFinite(montant) ? montant : 0;
  return `${valeur.toFixed(2).replace('.', ',')} ${symbole}`;
}
