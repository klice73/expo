export const T = {
  fond: '#F4F6F5',
  carte: '#FFFFFF',
  bord: '#DCE2DF',
  texte: '#17201C',
  texteDoux: '#636E68',
  accent: '#0F7B63',
  accentDoux: '#E4F1ED',
  alerte: '#A8570B',
  alerteDoux: '#FDF0DF',
  danger: '#B3261E',
  rayon: 14,
};

export function formatDuree(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const secondes = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secondes).padStart(2, '0')}`;
}

export function formatTaille(octets: number): string {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(0)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}
