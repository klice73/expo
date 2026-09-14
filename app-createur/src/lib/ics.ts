import { Creneau, Service } from '../types';

function horodatageIcs(dateLocale: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `${dateLocale.getUTCFullYear()}${p(dateLocale.getUTCMonth() + 1)}${p(dateLocale.getUTCDate())}` +
    `T${p(dateLocale.getUTCHours())}${p(dateLocale.getUTCMinutes())}00Z`
  );
}

function echapper(texte: string): string {
  return texte.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/**
 * Genere un fichier .ics standard (RFC 5545) : il s ouvre dans Google Agenda,
 * Outlook ou l agenda du telephone, sans aucun service payant.
 */
export function creerIcs(creneau: Creneau, service: Service | undefined): string {
  const debut = new Date(creneau.debut);
  const duree = service?.dureeMin ?? 30;
  const fin = new Date(debut.getTime() + duree * 60000);
  const titre = service?.titre ?? 'Rendez-vous';
  const description = [
    service?.description ?? '',
    creneau.clientNom ? `Client : ${creneau.clientNom}` : '',
    creneau.clientEmail ? `Email : ${creneau.clientEmail}` : '',
    creneau.note ? `Note : ${creneau.note}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ma Boutique//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${creneau.id}@ma-boutique`,
    `DTSTAMP:${horodatageIcs(new Date())}`,
    `DTSTART:${horodatageIcs(debut)}`,
    `DTEND:${horodatageIcs(fin)}`,
    `SUMMARY:${echapper(titre)}`,
    description ? `DESCRIPTION:${echapper(description)}` : 'DESCRIPTION:',
    creneau.clientEmail ? `ATTENDEE;CN=${echapper(creneau.clientNom || 'Client')}:mailto:${creneau.clientEmail}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}
