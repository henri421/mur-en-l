/**
 * Stabilite generale du mur poids : cercle de Bishop simplifie (moteur sol-ec7) passant sous le
 * mur ou autour, comme pour le mur en L (lot G1b).
 *
 * Repere du mur poids : x depuis le pied vers le remblai, y = 0 a la base. Profil : terrain devant a
 * la cote D, face avant et tete du mur, puis terre-plein de pente beta. Le corps du mur est decoupe
 * en bandes horizontales de beton qui ne se cisaillent pas (c = 10 000 kPa) ; a chaque niveau, le
 * sol de devant (sol d'assise) et le remblai l'encadrent, si bien que la forme du mur est respectee
 * a la bande pres. Pas de nappe.
 */
import { analyserCercle, rechercherCercleCritique, type Cercle, type CombinaisonStabilite, type CoucheTalus, type DonneesBishop, type Point, type ZoneMateriau } from 'sol-ec7';
import { analyserContour, coupesHorizontales, type DonneesMurPoids, type DonneesMurPoids2e } from './poids';
import type { ResultatStabiliteMur } from './stabilite';

const RAD = Math.PI / 180;
const NB_BANDES = 24;

/** Modele de Bishop du mur poids pour une combinaison. */
export function donneesBishopPoids(d: DonneesMurPoids | DonneesMurPoids2e, cb: CombinaisonStabilite): DonneesBishop {
  const g = analyserContour(d.contour, d.remblai.beta, d.remblai.terrain);
  const H = g.H;
  const X = 3 * H;
  const p = d.fondation.portance;
  const D = Math.min(p.mode === 'annexeD' ? p.D : 0, H);
  const tanBeta = Math.tan(d.remblai.beta * RAD);
  const avant = (z: number): number => coupesHorizontales(d.contour, Math.min(Math.max(z, 1e-6), H - 1e-6))[0];
  const arriere = (z: number): number => {
    const xs = coupesHorizontales(d.contour, Math.min(Math.max(z, 1e-6), H - 1e-6));
    return xs[xs.length - 1];
  };

  // Profil : terrain devant, face avant au-dessus de D (sommets du contour), tete, terre-plein.
  const k = d.contour.findIndex((q) => q.x === g.tete.x && q.z === g.tete.z);
  const face = d.contour.slice(k + 1).filter((q) => q.z > D + 1e-9).reverse();
  const bruts: Point[] = [{ x: -X, y: D }, { x: avant(D), y: D }, ...face.map((q) => ({ x: q.x, y: q.z })), { x: g.tete.x, y: H }];
  const terrain = d.remblai.terrain ?? [];
  if (terrain.length > 0) {
    for (const q of terrain) bruts.push({ x: q.x, y: q.z });
    const fin = terrain[terrain.length - 1];
    bruts.push({ x: Math.max(g.B + X, fin.x + H), y: fin.z });
  } else bruts.push({ x: g.B + X, y: H + (g.B + X - g.tete.x) * tanBeta });
  const profil: Point[] = [];
  for (const pt of bruts) {
    const prec = profil[profil.length - 1];
    if (prec && Math.abs(pt.x - prec.x) < 1e-9 && Math.abs(pt.y - prec.y) < 1e-9) continue;
    profil.push(prec && pt.x <= prec.x ? { x: prec.x + 0.01, y: pt.y } : pt);
  }

  const xF = profil[profil.length - 1].x;
  const remblai: CoucheTalus = { nom: 'remblai', base: 0, gamma: d.remblai.gamma, gammaSat: d.remblai.gamma, drainage: 'draine', phi: d.remblai.phi * RAD, c: 0 };
  const gammaF = p.mode === 'annexeD' ? p.gamma : d.remblai.gamma;
  const fondation: CoucheTalus = { nom: 'fondation', base: -X, gamma: gammaF, gammaSat: gammaF, drainage: 'draine', phi: d.fondation.phi * RAD, c: p.mode === 'annexeD' ? p.c : 0 };
  const beton: CoucheTalus = { nom: 'béton', base: 0, gamma: d.gammaMur, gammaSat: d.gammaMur, drainage: 'draine', phi: 45 * RAD, c: 10000 };

  // Bandes du haut vers le bas : la premiere zone qui contient le point l'emporte.
  const zones: ZoneMateriau[] = [];
  for (let i = NB_BANDES - 1; i >= 0; i -= 1) {
    const z0 = (H * i) / NB_BANDES;
    const zm = (H * (i + 0.5)) / NB_BANDES;
    const xa = avant(zm);
    const xb = arriere(zm);
    if (xa > -X) zones.push({ xMin: -X, xMax: xa, yMin: z0, couche: fondation });
    zones.push({ xMin: xa, xMax: xb, yMin: z0, couche: beton });
    if (xb < xF) zones.push({ xMin: xb, xMax: xF, yMin: z0, couche: remblai });
  }
  return {
    profil,
    couches: [remblai, fondation],
    zones,
    piezo: null,
    gammaW: 9.81,
    bandes: d.remblai.q > 0 ? [{ x0: g.tete.x, x1: xF, q: d.remblai.q, nature: 'Q' }] : [],
    combinaison: cb,
    nbTranches: 100,
  };
}

/** F et taux d'une combinaison : cercle impose (refus s'il est invalide) ou cercle critique recherche. */
export function stabilitePoidsCombinaison(d: DonneesMurPoids | DonneesMurPoids2e, cb: CombinaisonStabilite, cercle: Cercle | null): ResultatStabiliteMur {
  const donnees = donneesBishopPoids(d, cb);
  if (cercle !== null) {
    const r = analyserCercle(donnees, cercle);
    if (!r.valide) throw new Error(`Le cercle imposé (x_c = ${cercle.xc} m, y_c = ${cercle.yc} m, R = ${cercle.R} m) est refusé pour la combinaison ${cb.nom} : ${r.motif}.`);
    return { nom: cb.nom, cercle, F: r.F, taux: r.taux, conforme: r.taux <= 1 };
  }
  // Le cercle doit sortir devant le pied (x <= 0) : il passe alors sous le mur, le béton n'étant pas cisaillé.
  // Sans cette contrainte, un sol sans cohésion sous un talus donne un glissement superficiel du remblai
  // (F -> tan φ / tan β), qui relève de la stabilité du talus et non de celle du mur.
  const t = rechercherCercleCritique(donnees, { xGaucheMax: 0 });
  if (t === null) throw new Error(`Aucun cercle de glissement valide pour la combinaison ${cb.nom} : la recherche n'aboutit pas.`);
  return { nom: cb.nom, cercle: t.cercle, F: t.resultat.F, taux: t.resultat.taux, conforme: t.resultat.taux <= 1 };
}
