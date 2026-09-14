import { formatPrix } from '../theme';
import { EtatApp, Bloc } from '../types';

function html(texte: string): string {
  return String(texte ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Complete une URL saisie sans protocole pour qu elle reste cliquable. */
export function normaliserUrl(url: string): string {
  const propre = (url ?? '').trim();
  if (!propre) return '';
  if (/^(https?:|mailto:|tel:)/i.test(propre)) return propre;
  return `https://${propre}`;
}

function carteBloc(bloc: Bloc, etat: EtatApp): string {
  if (bloc.type === 'lien') {
    const url = normaliserUrl(bloc.url);
    if (!url) return '';
    return `<a class="bloc" href="${html(url)}" target="_blank" rel="noopener">
      <span class="bloc-titre">${html(bloc.titre)}</span>
      ${bloc.sousTitre ? `<span class="bloc-sous">${html(bloc.sousTitre)}</span>` : ''}
    </a>`;
  }

  if (bloc.type === 'produit') {
    const produit = etat.produits.find((p) => p.id === bloc.refId);
    if (!produit || !produit.actif) return '';
    const lien = normaliserUrl(produit.lienPaiement);
    const contenu = `<span class="bloc-titre">${html(bloc.titre || produit.titre)}</span>
      ${produit.description ? `<span class="bloc-sous">${html(produit.description)}</span>` : ''}
      <span class="prix">${html(formatPrix(produit.prix, etat.devise))}</span>`;
    return lien
      ? `<a class="bloc produit" href="${html(lien)}" target="_blank" rel="noopener">${contenu}</a>`
      : `<div class="bloc produit">${contenu}<span class="bloc-sous">Paiement bientot disponible</span></div>`;
  }

  if (bloc.type === 'service') {
    const service = etat.services.find((s) => s.id === bloc.refId);
    if (!service) return '';
    const sujet = encodeURIComponent(`Reservation : ${service.titre}`);
    const corps = encodeURIComponent(
      `Bonjour,\n\nJe souhaite reserver "${service.titre}" (${service.dureeMin} min).\n\nMes disponibilites :\n- \n- \n\nMerci !`
    );
    const mail = etat.profil.email.trim();
    const lien = mail
      ? `mailto:${mail}?subject=${sujet}&body=${corps}`
      : normaliserUrl(service.lienPaiement);
    const contenu = `<span class="bloc-titre">${html(bloc.titre || service.titre)}</span>
      <span class="bloc-sous">${html(service.description || `Seance de ${service.dureeMin} minutes`)}</span>
      <span class="prix">${html(formatPrix(service.prix, etat.devise))} · ${service.dureeMin} min</span>`;
    return lien
      ? `<a class="bloc service" href="${html(lien)}" target="_blank" rel="noopener">${contenu}</a>`
      : `<div class="bloc service">${contenu}</div>`;
  }

  // Capture d email sans serveur : le visiteur envoie un message depuis son app mail.
  const destinataire = (bloc.url.trim() || etat.profil.email.trim())
    .replace(/^mailto:/i, '')
    .trim();
  if (!destinataire) return '';
  const sujetInscription = encodeURIComponent('Je m inscris a ta liste');
  return `<a class="bloc email" href="mailto:${html(destinataire)}?subject=${sujetInscription}" >
    <span class="bloc-titre">${html(bloc.titre)}</span>
    <span class="bloc-sous">${html(bloc.sousTitre || 'Envoie-moi un email et je t ajoute a la liste.')}</span>
  </a>`;
}

function lienSocial(url: string, libelle: string): string {
  const propre = normaliserUrl(url);
  if (!propre) return '';
  return `<a class="social" href="${html(propre)}" target="_blank" rel="noopener">${html(libelle)}</a>`;
}

/**
 * Genere une page HTML autonome (aucun script externe, aucune dependance reseau).
 * Elle s heberge gratuitement sur GitHub Pages, Netlify Drop, Cloudflare Pages, etc.
 */
export function genererPageBoutique(etat: EtatApp): string {
  const { profil } = etat;
  const blocs = etat.blocs
    .filter((b) => b.actif)
    .map((b) => carteBloc(b, etat))
    .filter(Boolean)
    .join('\n');

  const socials = [
    lienSocial(profil.instagram, 'Instagram'),
    lienSocial(profil.tiktok, 'TikTok'),
    lienSocial(profil.youtube, 'YouTube'),
  ]
    .filter(Boolean)
    .join('');

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(profil.nom)}</title>
<meta name="description" content="${html(profil.bio)}">
<style>
  :root {
    color-scheme: light dark;
    --accent: ${html(profil.couleur)};
    --fond: #f6f5f1;
    --carte: #ffffff;
    --bord: #e3e0d8;
    --texte: #1c1b18;
    --doux: #6e6a60;
  }
  @media (prefers-color-scheme: dark) {
    :root { --fond: #14140f; --carte: #1e1e18; --bord: #33332a; --texte: #f2f1ea; --doux: #a8a496; }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 32px 18px 56px;
    background: var(--fond);
    color: var(--texte);
    font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    display: flex;
    justify-content: center;
  }
  main { width: 100%; max-width: 520px; }
  .avatar {
    width: 84px; height: 84px; border-radius: 50%;
    background: var(--accent); color: #fff;
    display: flex; align-items: center; justify-content: center;
    font-size: 40px; margin: 0 auto 14px;
  }
  h1 { font-size: 22px; text-align: center; margin: 0 0 2px; }
  .pseudo { text-align: center; color: var(--doux); font-size: 14px; margin: 0 0 10px; }
  .bio { text-align: center; color: var(--doux); font-size: 15px; line-height: 1.5; margin: 0 0 20px; }
  .socials { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-bottom: 26px; }
  .social {
    font-size: 13px; text-decoration: none; color: var(--accent);
    border: 1px solid var(--bord); border-radius: 999px; padding: 6px 14px; background: var(--carte);
  }
  .bloc {
    display: block; text-decoration: none; color: inherit;
    background: var(--carte); border: 1px solid var(--bord); border-left: 4px solid var(--accent);
    border-radius: 14px; padding: 16px; margin-bottom: 12px;
  }
  .bloc:hover { border-color: var(--accent); }
  .bloc-titre { display: block; font-weight: 650; font-size: 16px; }
  .bloc-sous { display: block; color: var(--doux); font-size: 14px; line-height: 1.45; margin-top: 4px; }
  .prix { display: inline-block; margin-top: 10px; font-weight: 650; color: var(--accent); font-size: 15px; }
  footer { text-align: center; color: var(--doux); font-size: 12px; margin-top: 32px; line-height: 1.6; }
</style>
</head>
<body>
<main>
  <div class="avatar">${html(profil.emoji || '✨')}</div>
  <h1>${html(profil.nom)}</h1>
  <p class="pseudo">${html(profil.pseudo)}</p>
  <p class="bio">${html(profil.bio)}</p>
  ${socials ? `<div class="socials">${socials}</div>` : ''}
  ${blocs || '<p class="bio">Aucun bloc actif pour le moment.</p>'}
  <footer>Page generee hors ligne par l application Ma Boutique.<br>Aucun frais de plateforme, aucun abonnement.</footer>
</main>
</body>
</html>`;
}
