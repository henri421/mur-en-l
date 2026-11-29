/**
 * Stabilite generale du mur en L (lot G1b) : cercle de glissement de Bishop simplifie, moteur
 * sol-ec7, passant sous le mur ou autour. Le voile et la semelle sont des zones de beton qui ne
 * se cisaillent pas (c = 10 000 kPa) : un cercle qui les traverse n'est jamais critique.
 *
 * Repere : x depuis l'arete du patin vers le remblai, y = 0 a la sous-face de la semelle.
 * Le voile est pris rectangulaire d'epaisseur eBas (fruit neglige, du cote du poids). Pas de nappe.
 * Combinaisons : celles des talus (EN 1997-1:2004 §11, tableaux A.3, A.4, A.14 ; EN 1997-3:2025 §4.6.3).
 */
import {
  analyserCercle,
  rechercherCercleCritique,
  type Cercle,
  type CombinaisonStabilite,
  type CoucheTalus,
  type DonneesBishop,
  type Point,
} from 'sol-ec7';
import type { DonneesMur } from './mur';

const RAD = Math.PI / 180;

export interface ResultatStabiliteMur {
  nom: string;
  cercle: Cercle;
  F: number;
  taux: number;
  conforme: boolean;
}

/** Modele de Bishop du mur pour une combinaison. */
export function donneesBishopMur(d: DonneesMur, cb: CombinaisonStabilite): DonneesBishop {
  const { h, eBas, es, patin, talon } = d.geometrie;
  const Htot = h + es;
  const X = 3 * Htot;
  const B = patin + eBas + talon;
  const p = d.fondation.portance;
  const D = p.mode === 'annexeD' ? p.D : es;
  const tanBeta = Math.tan((d.remblai.beta ?? 0) * RAD);
  const xDos = patin + eBas;

  const bruts: Point[] = [{ x: -X, y: D }];
  if (D < es) bruts.push({ x: 0, y: D }, { x: 0, y: es });
  bruts.push(
    { x: patin, y: Math.max(D, es) },
    { x: patin, y: es + h },
    { x: xDos, y: es + h },
    { x: B + X, y: es + h + (B + X - xDos) * tanBeta },
  );
  // x strictement croissants : un point a la meme abscisse que le precedent est decale de 1 cm.
  const profil: Point[] = [];
  for (const pt of bruts) {
    const prec = profil[profil.length - 1];
    if (prec && Math.abs(pt.x - prec.x) < 1e-9 && Math.abs(pt.y - prec.y) < 1e-9) continue;
    profil.push(prec && pt.x <= prec.x ? { x: prec.x + 0.01, y: pt.y } : pt);
  }

  const remblai: CoucheTalus = { nom: 'remblai', base: 0, gamma: d.remblai.gamma, gammaSat: d.remblai.gamma, drainage: 'draine', phi: d.remblai.phi * RAD, c: 0 };
  const gammaF = p.mode === 'annexeD' ? p.gamma : d.remblai.gamma;
  const fondation: CoucheTalus = {
    nom: 'fondation', base: -X, gamma: gammaF, gammaSat: gammaF, drainage: 'draine',
    phi: d.fondation.phi * RAD, c: p.mode === 'annexeD' ? p.c : 0,
  };
  const beton: CoucheTalus = { nom: 'béton', base: 0, gamma: d.gammaBeton, gammaSat: d.gammaBeton, drainage: 'draine', phi: 45 * RAD, c: 10000 };

  return {
    profil,
    couches: [remblai, fondation],
    // Ordre : la premiere zone qui contient le point l'emporte.
    zones: [
      { xMin: patin, xMax: xDos, yMin: es, couche: beton },
      { xMin: xDos, xMax: B, yMin: es, couche: remblai },
      { xMin: 0, xMax: patin, yMin: es, couche: fondation },
      { xMin: 0, xMax: B, yMin: 0, couche: beton },
      { xMin: -X, xMax: 0, yMin: 0, couche: fondation },
    ],
    piezo: null,
    gammaW: 9.81,
    bandes: [
      ...(d.remblai.q > 0 ? [{ x0: xDos, x1: B + X, q: d.remblai.q, nature: 'Q' as const }] : []),
      ...(d.remblai.charges ?? []).map((c) => ({ x0: xDos + c.distance, x1: xDos + c.distance + c.largeur, q: c.q, nature: c.nature })),
    ],
    combinaison: cb,
    nbTranches: 100,
  };
}

/** F et taux d'une combinaison : cercle impose (refus s'il est invalide) ou cercle critique recherche. */
export function stabiliteCombinaison(d: DonneesMur, cb: CombinaisonStabilite, cercle: Cercle | null): ResultatStabiliteMur {
  const donnees = donneesBishopMur(d, cb);
  if (cercle !== null) {
    const r = analyserCercle(donnees, cercle);
    if (!r.valide) {
      throw new Error(`Le cercle imposé (x_c = ${cercle.xc} m, y_c = ${cercle.yc} m, R = ${cercle.R} m) est refusé pour la combinaison ${cb.nom} : ${r.motif}.`);
    }
    return { nom: cb.nom, cercle, F: r.F, taux: r.taux, conforme: r.taux <= 1 };
  }
  // Cercle sortant devant l'arete du patin (x <= 0), donc sous le mur : sans cette contrainte, un remblai
  // sans cohesion sous un talus donne un glissement superficiel (F -> tan φ / tan β), qui releve de la
  // stabilite du talus et non de celle du mur (meme regle que le mur poids).
  const t = rechercherCercleCritique(donnees, { xGaucheMax: 0 });
  if (t === null) throw new Error(`Aucun cercle de glissement valide pour la combinaison ${cb.nom} : la recherche n'aboutit pas.`);
  return { nom: cb.nom, cercle: t.cercle, F: t.resultat.F, taux: t.resultat.taux, conforme: t.resultat.taux <= 1 };
}
