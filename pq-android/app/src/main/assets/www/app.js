/* Pensées Quotidiennes — Powered by Frère Amour de Marie, fdp */
'use strict';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const CLE = 'pq_etat_v1';
const COULEURS = ['#33415f', '#7a2e3a', '#4b7f36', '#a2603f', '#5c3f8a', '#2e6e80', '#8a5a30', '#50545f'];
const MODELES = [
  { id: 'verre', nom: 'Verre' },
  { id: 'plein', nom: 'Plein écran' },
  { id: 'bandeau', nom: 'Bandeau' },
  { id: 'dore', nom: 'Cadre doré' },
  { id: 'clair', nom: 'Carte claire' },
  { id: 'minimal', nom: 'Minimal' },
];

let BASE = [];
let etat = {};
let indexCourant = 0;
let ajout = { fond: 'bg/01.jpg', couleur: COULEURS[0], photo: null, edition: null };
const cacheImg = new Map();

/* ---------------- Utilitaires ---------------- */
function aujourdhui() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function dateFr(iso) {
  const [a, m, j] = iso.split('-');
  return j + '/' + m + '/' + a;
}
function charger() {
  try { etat = JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { etat = {}; }
  etat.partages = etat.partages || {};
  etat.miennes = etat.miennes || [];
  etat.modele = etat.modele || 'verre';
  etat.format = etat.format || 'carre';
  if (etat.avecTexte === undefined) etat.avecTexte = true;
}
function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { toast("Mémoire pleine : supprime quelques photos personnelles."); }
}
function toutes() { return BASE.concat(etat.miennes); }
function parId(id) { return toutes().find((q) => String(q.id) === String(id)); }
function estPartagee(id) { return (etat.partages[id] || []).length > 0; }
function partageAujourdhui() {
  const t = aujourdhui();
  return Object.values(etat.partages).some((l) => l.includes(t));
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('visible');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('visible'), 2600);
}
function fondDe(q) {
  if (q.photo) { try { return localStorage.getItem('pq_img_' + q.id) || 'bg/01.jpg'; } catch (e) { return 'bg/01.jpg'; } }
  return q.fond || 'bg/01.jpg';
}
function image(src) {
  if (cacheImg.has(src)) return cacheImg.get(src);
  const p = new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  });
  cacheImg.set(src, p);
  return p;
}

/* ---------------- Pensée du jour ---------------- */
function choisirPenseeDuJour() {
  const t = aujourdhui();
  const liste = toutes();
  if (etat.jour && etat.jour.date === t && parId(etat.jour.id)) return;
  let depart = 0;
  if (etat.jour && parId(etat.jour.id)) depart = liste.findIndex((q) => String(q.id) === String(etat.jour.id)) + 1;
  let choix = null;
  for (let k = 0; k < liste.length; k++) {
    const q = liste[(depart + k) % liste.length];
    if (!estPartagee(q.id)) { choix = q; break; }
  }
  if (!choix) choix = liste[depart % liste.length];
  etat.jour = { date: t, id: choix.id };
  sauver();
}

/* ---------------- Rendu des affiches ---------------- */
function couvrir(ctx, im, x, y, w, h) {
  if (!im) { ctx.fillStyle = '#222'; ctx.fillRect(x, y, w, h); return; }
  const r = Math.max(w / im.width, h / im.height);
  const iw = im.width * r, ih = im.height * r;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
}
function rectArrondi(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function couper(ctx, texte, largeur) {
  const mots = texte.split(/\s+/); const lignes = []; let l = '';
  for (const m of mots) {
    const essai = l ? l + ' ' + m : m;
    if (ctx.measureText(essai).width > largeur && l) { lignes.push(l); l = m; } else l = essai;
  }
  if (l) lignes.push(l);
  return lignes;
}
function equilibrer(ctx, texte, largeur) {
  // lignes de longueurs proches (pour les titres)
  let lignes = couper(ctx, texte, largeur);
  if (lignes.length < 2) return lignes;
  let lo = largeur * 0.4, hi = largeur;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (couper(ctx, texte, mid).length > lignes.length) lo = mid; else hi = mid;
  }
  return couper(ctx, texte, hi + 1);
}

/* mise en page générique du bloc de texte */
function blocTexte(ctx, q, boite, st, s) {
  const titre = q.titre || '';
  const citation = '« ' + q.texte + ' »';
  const auteur = q.auteur ? '— ' + q.auteur : '';
  const source = q.source || '';
  let T = st.titre * s, Q = st.citation * s;
  let lt, lq, h;
  const gap = 30 * s;
  for (let essai = 0; essai < 40; essai++) {
    ctx.font = `${st.policeTitre.replace('{t}', T)}`;
    lt = titre ? equilibrer(ctx, titre, boite.w) : [];
    const largeTitre = lt.some((l) => ctx.measureText(l).width > boite.w);
    ctx.font = `${st.policeCitation.replace('{t}', Q)}`;
    lq = couper(ctx, citation, boite.w - (st.bandeau ? 28 * s : 0));
    h = lt.length * T * 1.04 + (lt.length ? gap : 0) + lq.length * Q * 1.42 + (auteur ? gap * 0.8 + 26 * s : 0) + (source ? 26 * s : 0);
    if (h <= boite.h && lt.length <= 3 && !largeTitre) break;
    if (lt.length > 2 || largeTitre || T > Q * 2.1) T *= 0.93; else Q *= 0.95; if (h > boite.h) { T *= 0.97; Q *= 0.97; }
  }
  let y = boite.y + (st.basVertical ? boite.h - h : (boite.h - h) / 2);
  const cx = st.aligne === 'gauche' ? boite.x : boite.x + boite.w / 2;
  ctx.textAlign = st.aligne === 'gauche' ? 'left' : 'center';
  ctx.textBaseline = 'top';
  // titre
  ctx.font = st.policeTitre.replace('{t}', T);
  ctx.fillStyle = st.couleurTitre;
  if (st.ombre) { ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 18 * s; ctx.shadowOffsetY = 6 * s; }
  for (const l of lt) { ctx.fillText(l, cx, y); y += T * 1.04; }
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  if (lt.length) y += gap;
  // citation
  ctx.font = st.policeCitation.replace('{t}', Q);
  for (const l of lq) {
    const lw = ctx.measureText(l).width;
    if (st.bandeau) {
      ctx.fillStyle = st.bandeau;
      const bx = st.aligne === 'gauche' ? cx - 14 * s : cx - lw / 2 - 14 * s;
      ctx.fillRect(bx, y + Q * 0.06, lw + 28 * s, Q * 1.34);
    }
    ctx.fillStyle = st.couleurCitation;
    ctx.fillText(l, cx, y + Q * 0.12);
    y += Q * 1.42;
  }
  if (auteur) {
    y += gap * 0.8;
    ctx.font = `500 ${24 * s}px Poppins`;
    ctx.fillStyle = st.couleurAuteur;
    if (st.ombre) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 8 * s; }
    ctx.fillText(auteur, cx, y); y += 30 * s;
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  }
  if (source) {
    ctx.font = `500 ${18 * s}px Poppins`;
    ctx.fillStyle = st.couleurSource;
    ctx.fillText(source, cx, y);
  }
}

async function dessiner(q, modele, W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const s = W / 1080;
  const im = await image(fondDe(q));
  const band = (q.couleur || '#33415f') + 'e0';
  const P = { policeTitre: '400 {t}px Anton', policeCitation: 'italic 500 {t}px Lora' };

  if (modele === 'verre') {
    couvrir(ctx, im, 0, 0, W, H);
    const m = 110 * s, cw = W - 2 * m, ch = H - 2 * m;
    ctx.save(); rectArrondi(ctx, m, m, cw, ch, 40 * s); ctx.clip();
    ctx.filter = `blur(${18 * s}px) brightness(0.8) saturate(1.1)`;
    couvrir(ctx, im, -10 * s, -10 * s, W + 20 * s, H + 20 * s);
    ctx.filter = 'none';
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(m, m, cw, ch);
    ctx.restore();
    ctx.save(); rectArrondi(ctx, m, m, cw, ch, 40 * s);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2 * s; ctx.stroke(); ctx.restore();
    blocTexte(ctx, q, { x: m + 60 * s, y: m + 56 * s, w: cw - 120 * s, h: ch - 112 * s },
      { ...P, titre: 112, citation: 40, bandeau: band, couleurTitre: '#fff', couleurCitation: '#fff', couleurAuteur: '#fff', couleurSource: 'rgba(255,255,255,.85)', ombre: true }, s);
  } else if (modele === 'plein') {
    ctx.filter = 'brightness(0.78)'; couvrir(ctx, im, 0, 0, W, H); ctx.filter = 'none';
    const g = ctx.createLinearGradient(0, H * 0.25, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.78)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f3c46b'; ctx.fillRect(90 * s, H - 90 * s - 6 * s, 90 * s, 6 * s);
    blocTexte(ctx, q, { x: 90 * s, y: 120 * s, w: W - 180 * s, h: H - 260 * s },
      { ...P, titre: 120, citation: 42, bandeau: null, aligne: 'gauche', basVertical: true, couleurTitre: '#fff', couleurCitation: '#fff', couleurAuteur: '#f3c46b', couleurSource: 'rgba(255,255,255,.8)', ombre: true }, s);
  } else if (modele === 'bandeau') {
    couvrir(ctx, im, 0, 0, W, H);
    const bh = H > W ? H * 0.5 : H * 0.62, by = (H - bh) / 2;
    ctx.fillStyle = 'rgba(250,247,240,0.94)'; ctx.fillRect(0, by, W, bh);
    ctx.fillStyle = q.couleur || '#33415f'; ctx.fillRect(0, by, W, 10 * s); ctx.fillRect(0, by + bh - 10 * s, W, 10 * s);
    blocTexte(ctx, q, { x: 100 * s, y: by + 50 * s, w: W - 200 * s, h: bh - 100 * s },
      { ...P, titre: 100, citation: 40, bandeau: null, couleurTitre: q.couleur || '#33415f', couleurCitation: '#2a2622', couleurAuteur: '#4a4440', couleurSource: '#6a645e' }, s);
  } else if (modele === 'dore') {
    ctx.filter = 'brightness(0.42) saturate(0.9)'; couvrir(ctx, im, 0, 0, W, H); ctx.filter = 'none';
    ctx.strokeStyle = '#d9b25e'; ctx.lineWidth = 3 * s; ctx.strokeRect(60 * s, 60 * s, W - 120 * s, H - 120 * s);
    ctx.lineWidth = 1.5 * s; ctx.strokeRect(76 * s, 76 * s, W - 152 * s, H - 152 * s);
    ctx.fillStyle = '#d9b25e';
    for (const [x, y] of [[60, 60], [W / s - 60, 60], [60, H / s - 60], [W / s - 60, H / s - 60]]) {
      ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(Math.PI / 4); ctx.fillRect(-9 * s, -9 * s, 18 * s, 18 * s); ctx.restore();
    }
    blocTexte(ctx, q, { x: 150 * s, y: 150 * s, w: W - 300 * s, h: H - 300 * s },
      { policeTitre: 'italic 600 {t}px Lora', policeCitation: 'italic 400 {t}px Lora', titre: 96, citation: 40, bandeau: null, couleurTitre: '#f3cf7a', couleurCitation: '#f6f0e4', couleurAuteur: '#d9b25e', couleurSource: 'rgba(246,240,228,.75)', ombre: true }, s);
  } else if (modele === 'clair') {
    const ih = H > W ? H * 0.45 : H * 0.42;
    ctx.fillStyle = '#faf6ee'; ctx.fillRect(0, 0, W, H);
    couvrir(ctx, im, 0, 0, W, ih);
    ctx.fillStyle = q.couleur || '#33415f'; ctx.fillRect(0, ih, W, 8 * s);
    blocTexte(ctx, q, { x: 90 * s, y: ih + 50 * s, w: W - 180 * s, h: H - ih - 100 * s },
      { policeTitre: '400 {t}px Anton', policeCitation: 'italic 500 {t}px Lora', titre: 92, citation: 38, bandeau: null, couleurTitre: q.couleur || '#33415f', couleurCitation: '#2a2622', couleurAuteur: '#4a4440', couleurSource: '#7a746e' }, s);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, q.couleur || '#33415f'); g.addColorStop(1, '#0d0b1e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.font = `italic 700 ${560 * s}px Lora`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('«', 40 * s, -60 * s);
    blocTexte(ctx, q, { x: 110 * s, y: 130 * s, w: W - 220 * s, h: H - 260 * s },
      { ...P, titre: 110, citation: 42, bandeau: null, couleurTitre: '#fff', couleurCitation: '#f4f1ea', couleurAuteur: '#f3c46b', couleurSource: 'rgba(255,255,255,.7)' }, s);
  }
  return c;
}

function dimensions(petit) {
  const W = petit ? 360 : 1080;
  return etat.format === 'story' ? [W, Math.round(W * 16 / 9)] : [W, W];
}

/* ---------------- Écran Aujourd'hui ---------------- */
let jetonRendu = 0;
async function afficherJour() {
  const liste = toutes();
  if (indexCourant < 0) indexCourant = liste.length - 1;
  if (indexCourant >= liste.length) indexCourant = 0;
  const q = liste[indexCourant];
  const jeton = ++jetonRendu;

  const st = $('#statutJour');
  if (partageAujourdhui()) { st.className = 'statut fait'; st.innerHTML = '✓ Tu as déjà partagé une pensée aujourd’hui'; }
  else { st.className = 'statut afaire'; st.innerHTML = '☀ Pensée du jour à partager'; }

  const info = $('#infoPensee');
  const n = String(q.id).startsWith('c') ? 'Ma citation' : 'Pensée n° ' + q.id;
  const dates = etat.partages[q.id] || [];
  let txt = n;
  if (dates.length) txt += ` · <span class="vu">✓ partagée le ${dateFr(dates[dates.length - 1])}</span>`;
  else txt += ' · pas encore partagée';
  if (etat.jour && String(etat.jour.id) !== String(q.id)) txt += ` · <a href="#" id="lienJour" style="color:#f3c46b">revenir à celle du jour</a>`;
  else txt = '☀ ' + txt;
  info.innerHTML = txt;
  const lien = $('#lienJour');
  if (lien) lien.onclick = (e) => { e.preventDefault(); allerAuJour(); };

  $('#cadreApercu').classList.toggle('story', etat.format === 'story');
  $$('.format').forEach((b) => b.classList.toggle('actif', b.dataset.format === etat.format));
  $('#chkTexte').checked = !!etat.avecTexte;

  const [W, H] = dimensions(false);
  const c = await dessiner(q, etat.modele, Math.round(W / 1.5), Math.round(H / 1.5));
  if (jeton !== jetonRendu) return;
  $('#apercu').src = c.toDataURL('image/jpeg', 0.9);

  const total = liste.length, faites = liste.filter((x) => estPartagee(x.id)).length;
  $('#progression').innerHTML = `${faites} / ${total} pensées déjà partagées<div class="barre"><div style="width:${(100 * faites / total).toFixed(1)}%"></div></div>`;
  afficherModeles(q, jeton);
}
async function afficherModeles(q, jeton) {
  const zone = $('#listeModeles');
  if (!zone.children.length) {
    MODELES.forEach((m) => {
      const b = document.createElement('button');
      b.className = 'modele'; b.dataset.modele = m.id;
      b.innerHTML = `<img alt=""><span>${m.nom}</span>`;
      b.onclick = () => { etat.modele = m.id; sauver(); afficherJour(); };
      zone.appendChild(b);
    });
  }
  $$('.modele').forEach((b) => b.classList.toggle('actif', b.dataset.modele === etat.modele));
  for (const m of MODELES) {
    const c = await dessiner(q, m.id, 216, 216);
    if (jeton !== jetonRendu) return;
    zone.querySelector(`[data-modele="${m.id}"] img`).src = c.toDataURL('image/jpeg', 0.8);
  }
}
function allerAuJour() {
  choisirPenseeDuJour();
  indexCourant = Math.max(0, toutes().findIndex((q) => String(q.id) === String(etat.jour.id)));
  afficherJour();
}

async function partager() {
  const q = toutes()[indexCourant];
  const [W, H] = dimensions(false);
  const c = await dessiner(q, etat.modele, W, H);
  const dataUrl = c.toDataURL('image/png');
  const texte = etat.avecTexte ? `« ${q.texte} »\n— ${q.auteur || ''}${q.source ? ', ' + q.source : ''}` : '';
  const nom = 'pensee_' + q.id + '.png';
  let ok = false;
  try {
    if (window.AndroidPQ && window.AndroidPQ.partager) {
      window.AndroidPQ.partager(dataUrl.split(',')[1], texte, nom); ok = true;
    } else {
      const blob = await (await fetch(dataUrl)).blob();
      const fichier = new File([blob], nom, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
        await navigator.share(texte ? { files: [fichier], text: texte } : { files: [fichier] }); ok = true;
      } else {
        const a = document.createElement('a'); a.href = dataUrl; a.download = nom; a.click();
        if (texte && navigator.clipboard) navigator.clipboard.writeText(texte).catch(() => {});
        ok = true; toast('Image téléchargée' + (texte ? ' et texte copié' : ''));
      }
    }
  } catch (e) { if (e && e.name === 'AbortError') return; toast('Le partage n’a pas pu s’ouvrir.'); return; }
  if (ok) {
    const t = aujourdhui();
    etat.partages[q.id] = (etat.partages[q.id] || []).filter((d) => d !== t).concat(t);
    sauver();
    setTimeout(() => { toast('✓ Partage noté pour aujourd’hui'); afficherJour(); }, 600);
  }
}

/* ---------------- Bibliothèque ---------------- */
let filtre = 'toutes';
function afficherBiblio() {
  const mot = $('#recherche').value.trim().toLowerCase();
  const grille = $('#grille');
  const liste = toutes().filter((q) => {
    if (filtre === 'nonpartagees' && estPartagee(q.id)) return false;
    if (filtre === 'partagees' && !estPartagee(q.id)) return false;
    if (filtre === 'miennes' && !String(q.id).startsWith('c')) return false;
    if (mot) return (q.titre + ' ' + q.texte + ' ' + q.auteur + ' ' + (q.source || '')).toLowerCase().includes(mot);
    return true;
  });
  grille.innerHTML = '';
  if (!liste.length) {
    grille.innerHTML = `<div class="vide">${filtre === 'miennes' ? 'Tu n’as pas encore ajouté de citation.<br>Touche « Ajouter » en bas.' : 'Aucune pensée ici.'}</div>`;
    return;
  }
  for (const q of liste) {
    const b = document.createElement('button');
    b.className = 'vignette';
    const fond = fondDe(q);
    b.style.backgroundImage = `url("${fond}")`;
    const num = String(q.id).startsWith('c') ? '★ Ma citation' : 'n° ' + q.id;
    b.innerHTML = `<span class="v-num">${num}</span>${estPartagee(q.id) ? '<span class="v-ok"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span>' : ''}<span class="v-titre"></span>`;
    b.querySelector('.v-titre').textContent = q.titre;
    const a = document.createElement('span'); a.className = 'v-auteur'; a.textContent = q.auteur || '';
    b.querySelector('.v-titre').appendChild(a);
    b.onclick = () => {
      indexCourant = toutes().findIndex((x) => String(x.id) === String(q.id));
      if (String(q.id).startsWith('c')) { ouvrirEdition(q); return; }
      allerEcran('jour'); afficherJour();
    };
    grille.appendChild(b);
  }
}

/* ---------------- Ajouter / modifier ---------------- */
function preparerAjout() {
  const zf = $('#listeFonds');
  if (!zf.children.length) {
    BASE.forEach((q) => {
      const b = document.createElement('button');
      b.className = 'fond'; b.style.backgroundImage = `url("${q.fond}")`; b.dataset.fond = q.fond;
      b.setAttribute('aria-label', 'Fond ' + q.id);
      b.onclick = () => { ajout.fond = q.fond; ajout.photo = null; majAjout(); };
      zf.appendChild(b);
    });
    const zc = $('#listeCouleurs');
    COULEURS.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'couleur'; b.style.background = c; b.dataset.couleur = c; b.setAttribute('aria-label', 'Couleur ' + c);
      b.onclick = () => { ajout.couleur = c; majAjout(); };
      zc.appendChild(b);
    });
  }
  majAjout();
}
function titreAuto(texte) {
  const mots = texte.replace(/[«»"“”.,;:!?]/g, '').split(/\s+/).filter(Boolean);
  if (!mots.length) return 'Ma pensée';
  const t = mots.slice(0, 3).join(' ');
  return t.charAt(0).toUpperCase() + t.slice(1) + (mots.length > 3 ? '…' : '');
}
function brouillon() {
  const texte = $('#fTexte').value.trim() || 'Écris ta citation ici, elle apparaîtra sur l’affiche.';
  return {
    id: ajout.edition ? ajout.edition.id : 'apercu',
    titre: $('#fTitre').value.trim() || titreAuto($('#fTexte').value.trim() || 'Ma pensée'),
    texte, auteur: $('#fAuteur').value.trim(), source: $('#fSource').value.trim(),
    couleur: ajout.couleur, fond: ajout.photo || ajout.fond,
  };
}
let jetonAjout = 0;
async function majAjout() {
  $$('.fond').forEach((b) => b.classList.toggle('actif', !ajout.photo && b.dataset.fond === ajout.fond));
  $$('.couleur').forEach((b) => b.classList.toggle('actif', b.dataset.couleur === ajout.couleur));
  const j = ++jetonAjout;
  const c = await dessiner(brouillon(), etat.modele, 540, 540);
  if (j === jetonAjout) $('#apercuAjout').src = c.toDataURL('image/jpeg', 0.85);
}
function viderAjout() {
  ajout = { fond: 'bg/01.jpg', couleur: COULEURS[0], photo: null, edition: null };
  ['#fTexte', '#fAuteur', '#fSource', '#fTitre'].forEach((s) => ($(s).value = ''));
  $('#titreAjout').textContent = 'Nouvelle citation';
  $('#btnSupprimer').hidden = true; $('#btnAnnulerAjout').hidden = true;
  $('#btnEnregistrer').textContent = 'Enregistrer';
}
function ouvrirEdition(q) {
  ajout = { fond: q.photo ? 'bg/01.jpg' : q.fond, couleur: q.couleur, photo: q.photo ? fondDe(q) : null, edition: q };
  $('#fTexte').value = q.texte; $('#fAuteur').value = q.auteur || ''; $('#fSource').value = q.source || ''; $('#fTitre').value = q.titreManuel ? q.titre : '';
  $('#titreAjout').textContent = 'Ma citation';
  $('#btnSupprimer').hidden = false; $('#btnAnnulerAjout').hidden = false;
  $('#btnEnregistrer').textContent = 'Enregistrer les changements';
  allerEcran('ajout'); preparerAjout();
}
function enregistrer() {
  const texte = $('#fTexte').value.trim();
  if (!texte) { toast('Écris d’abord la citation.'); $('#fTexte').focus(); return; }
  const b = brouillon();
  const id = ajout.edition ? ajout.edition.id : 'c' + Date.now();
  const q = { id, titre: b.titre, titreManuel: !!$('#fTitre').value.trim(), texte, auteur: b.auteur, source: b.source, couleur: ajout.couleur, fond: ajout.photo ? null : ajout.fond, photo: !!ajout.photo };
  if (ajout.photo) { try { localStorage.setItem('pq_img_' + id, ajout.photo); cacheImg.delete(ajout.photo); } catch (e) { toast('Photo trop lourde pour être gardée.'); return; } }
  else { try { localStorage.removeItem('pq_img_' + id); } catch (e) {} }
  const i = etat.miennes.findIndex((x) => x.id === id);
  if (i >= 0) etat.miennes[i] = q; else etat.miennes.push(q);
  sauver();
  toast(ajout.edition ? '✓ Citation modifiée' : '✓ Citation ajoutée à ta bibliothèque');
  viderAjout();
  indexCourant = toutes().findIndex((x) => x.id === id);
  allerEcran('jour'); afficherJour();
}
function supprimer() {
  if (!ajout.edition) return;
  if (!confirmer('Supprimer cette citation ?')) return;
  const id = ajout.edition.id;
  etat.miennes = etat.miennes.filter((x) => x.id !== id);
  delete etat.partages[id];
  try { localStorage.removeItem('pq_img_' + id); } catch (e) {}
  if (etat.jour && etat.jour.id === id) delete etat.jour;
  sauver(); viderAjout(); toast('Citation supprimée');
  allerEcran('biblio');
}
function confirmer(msg) { return window.confirm(msg); }
function lirePhoto(fichier) {
  const lecteur = new FileReader();
  lecteur.onload = () => {
    const im = new Image();
    im.onload = () => {
      const t = 1080, c = document.createElement('canvas'); c.width = t; c.height = t;
      const r = Math.max(t / im.width, t / im.height);
      c.getContext('2d').drawImage(im, (t - im.width * r) / 2, (t - im.height * r) / 2, im.width * r, im.height * r);
      ajout.photo = c.toDataURL('image/jpeg', 0.78);
      majAjout(); toast('Photo choisie');
    };
    im.src = lecteur.result;
  };
  lecteur.readAsDataURL(fichier);
}

/* ---------------- Navigation ---------------- */
let ecranActuel = 'jour';
function allerEcran(nom) {
  ecranActuel = nom;
  $$('.ecran').forEach((e) => e.classList.toggle('actif', e.id === 'ecran-' + nom));
  $$('.onglet').forEach((o) => o.classList.toggle('actif', o.dataset.ecran === nom));
  $('main').scrollTop = 0;
  if (nom === 'biblio') afficherBiblio();
  if (nom === 'ajout') preparerAjout();
  if (nom === 'jour') afficherJour();
}
window.retourAndroid = function () {
  if (!$('#voileMenu').hidden) { $('#voileMenu').hidden = true; return true; }
  if (ecranActuel !== 'jour') { if (ajout.edition) viderAjout(); allerEcran('jour'); return true; }
  return false;
};

/* ---------------- Écran d'accueil : lueurs ---------------- */
function lueurs() {
  const c = $('#lueurs'), ctx = c.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W, H;
  const redim = () => { W = c.width = innerWidth * dpr; H = c.height = innerHeight * dpr; };
  redim(); addEventListener('resize', redim);
  const teintes = ['243,196,107', '139,124,246', '255,140,170', '110,200,255', '255,236,190'];
  const orbes = Array.from({ length: 16 }, (_, i) => ({
    x: Math.random(), y: Math.random(), r: 0.12 + Math.random() * 0.22,
    vx: (Math.random() - 0.5) * 0.0016, vy: (Math.random() - 0.5) * 0.0016,
    t: teintes[i % teintes.length], ph: Math.random() * 6.28,
  }));
  const etincelles = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), v: 0.0006 + Math.random() * 0.0018, a: Math.random() * 6.28, s: 0.6 + Math.random() * 1.8 }));
  let vivant = true, t = 0;
  (function boucle() {
    if (!vivant) return;
    t += 0.016;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(8,6,26,0.35)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const o of orbes) {
      o.x += o.vx; o.y += o.vy;
      if (o.x < -0.2 || o.x > 1.2) o.vx *= -1;
      if (o.y < -0.2 || o.y > 1.2) o.vy *= -1;
      const r = o.r * Math.min(W, H) * (1 + 0.15 * Math.sin(t * 1.4 + o.ph));
      const g = ctx.createRadialGradient(o.x * W, o.y * H, 0, o.x * W, o.y * H, r);
      const a = 0.16 + 0.08 * Math.sin(t * 2 + o.ph);
      g.addColorStop(0, `rgba(${o.t},${a})`); g.addColorStop(1, `rgba(${o.t},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x * W, o.y * H, r, 0, 6.29); ctx.fill();
    }
    for (const e of etincelles) {
      e.y -= e.v; e.x += Math.sin(t + e.a) * 0.0006;
      if (e.y < -0.02) { e.y = 1.02; e.x = Math.random(); }
      const al = 0.5 + 0.5 * Math.sin(t * 3 + e.a);
      ctx.fillStyle = `rgba(255,240,200,${al})`;
      ctx.beginPath(); ctx.arc(e.x * W, e.y * H, e.s * dpr, 0, 6.29); ctx.fill();
    }
    requestAnimationFrame(boucle);
  })();
  return () => { vivant = false; };
}
function ecranAccueil(pret) {
  const arret = lueurs();
  const debut = performance.now(), duree = 3000;
  (function avance() {
    const p = Math.min(1, (performance.now() - debut) / duree);
    const e = 1 - Math.pow(1 - p, 2);
    $('#jauge').style.width = (e * 100).toFixed(1) + '%';
    $('#jaugePct').textContent = Math.round(e * 100) + ' %';
    if (p < 1) requestAnimationFrame(avance);
    else pret.then(() => { $('#splash').classList.add('parti'); setTimeout(() => { arret(); $('#splash').remove(); }, 700); });
  })();
}

/* ---------------- Démarrage ---------------- */
async function demarrer() {
  charger();
  const d = new Date();
  $('#dateJour').textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const pret = (async () => {
    BASE = await (await fetch('quotes.json')).json();
    await Promise.all([document.fonts.load('400 40px Anton'), document.fonts.load('italic 500 40px Lora'), document.fonts.load('italic 600 40px Lora'), document.fonts.load('500 20px Poppins')]).catch(() => {});
    allerAuJour();
    image(fondDe(toutes()[indexCourant]));
  })();
  ecranAccueil(pret);

  $$('.onglet').forEach((o) => (o.onclick = () => { if (o.dataset.ecran !== 'ajout' && ajout.edition) viderAjout(); allerEcran(o.dataset.ecran); }));
  $('#btnPrec').onclick = () => { indexCourant--; afficherJour(); };
  $('#btnSuiv').onclick = () => { indexCourant++; afficherJour(); };
  $('#btnPartager').onclick = partager;
  $('#chkTexte').onchange = (e) => { etat.avecTexte = e.target.checked; sauver(); toast(etat.avecTexte ? 'Le texte sera joint à l’image' : 'Image seule, sans texte'); };
  $$('.format').forEach((b) => (b.onclick = () => { etat.format = b.dataset.format; sauver(); afficherJour(); }));
  $('#statutJour').onclick = allerAuJour;
  $('#recherche').oninput = afficherBiblio;
  $$('.filtre').forEach((b) => (b.onclick = () => { filtre = b.dataset.filtre; $$('.filtre').forEach((x) => x.classList.toggle('actif', x === b)); afficherBiblio(); }));
  ['#fTexte', '#fAuteur', '#fSource', '#fTitre'].forEach((s) => ($(s).oninput = () => { clearTimeout(majAjout._t); majAjout._t = setTimeout(majAjout, 250); }));
  $('#btnPhoto').onclick = () => $('#fPhoto').click();
  $('#fPhoto').onchange = (e) => { if (e.target.files[0]) lirePhoto(e.target.files[0]); e.target.value = ''; };
  $('#btnEnregistrer').onclick = enregistrer;
  $('#btnSupprimer').onclick = supprimer;
  $('#btnAnnulerAjout').onclick = () => { viderAjout(); allerEcran('biblio'); };
  $('#btnMenu').onclick = () => { $('#feuilleMenu').hidden = false; $('#feuilleApropos').hidden = true; $('#voileMenu').hidden = false; };
  $('#btnFermerMenu').onclick = () => ($('#voileMenu').hidden = true);
  $('#voileMenu').onclick = (e) => { if (e.target.id === 'voileMenu') $('#voileMenu').hidden = true; };
  $('#btnReinit').onclick = () => {
    if (!confirmer('Effacer tout l’historique des partages ? Tes citations ajoutées sont conservées.')) return;
    etat.partages = {}; delete etat.jour; sauver(); $('#voileMenu').hidden = true; allerAuJour(); toast('Historique remis à zéro');
  };
  $('#btnApropos').onclick = () => {
    $('#nbPensees').textContent = toutes().length + ' pensées dans ta bibliothèque.';
    $('#feuilleMenu').hidden = true; $('#feuilleApropos').hidden = false;
  };
  $('#btnFermer2').onclick = () => { $('#voileMenu').hidden = true; $('#feuilleMenu').hidden = false; $('#feuilleApropos').hidden = true; };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && etat.jour && etat.jour.date !== aujourdhui()) allerAuJour(); });
}
demarrer();
