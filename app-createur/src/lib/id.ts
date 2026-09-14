/** Identifiant local simple : suffisant pour des donnees stockees sur l'appareil. */
export function nouvelId(prefixe: string): string {
  const alea = Math.random().toString(36).slice(2, 8);
  return `${prefixe}_${Date.now().toString(36)}${alea}`;
}
