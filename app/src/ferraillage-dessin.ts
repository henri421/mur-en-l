/**
 * Coupe du ferraillage : les quatre nappes saisies (voile cote remblai, voile
 * cote avant, semelle haut, semelle bas), a la distance `a` des parements, avec
 * leur aire par metre. La nappe tendue du cas gouvernant en flexion de chaque
 * element est en trait epais. PUR.
 *
 * Les armatures restent saisies en mm2/m : la coupe montre les nappes et des
 * retours d'ancrage schematiques au pied du voile, sans longueur calculee.
 */

import type { ResultatMur, VerifSection } from '../../src/mur';
import { attr, nb, tx } from './dessin';
import { textes } from './textes';

const LARGEUR = 640;
const MM_PAR_M = 1000;

type Nappe = 'voileArriere' | 'voileAvant' | 'semelleHaut' | 'semelleBas';

/** Les donnees du calcul utiles a la coupe ; structurel, comme `Calcul` de `dessin.ts`. */
export type CalculFerraillage = {
  donnees: {
    geometrie: { h: number; eHaut: number; eBas: number; es: number; patin: number; talon: number };
    armatures: Record<Nappe, number> & { a: number };
  };
  barres?: Partial<Record<Nappe, { diametre: string; espacement: string; mode?: 'barres' | 'aire' }>>;
};

/** Section la plus sollicitee en flexion parmi les combinaisons. */
function gouvernante(r: ResultatMur, cle: 'voile' | 'patin' | 'talon'): VerifSection | null {
  let pire: VerifSection | null = null;
  for (const c of r.combinaisons) if (!pire || c[cle].tauxFlexion > pire.tauxFlexion) pire = c[cle];
  return pire;
}

/** Libelle d'une nappe : aire par metre, et barres saisies si elles existent. */
function libelleNappe(calcul: CalculFerraillage, cle: Nappe): string {
  const t = textes().ferraillage;
  const aire = calcul.donnees.armatures[cle];
  const valeur = Number.isFinite(aire) && aire > 0 ? `${nb(aire, 0)} mm²/m` : t.aucune;
  const b = calcul.barres?.[cle];
  if (b && b.mode !== 'aire' && aire > 0) return `HA${b.diametre} e = ${b.espacement} (${valeur})`;
  return `${t.aire} = ${valeur}`;
}

/**
 * La coupe du mur et de ses quatre nappes. `r` donne les faces tendues. Chaine
 * vide si la geometrie est inexploitable.
 */
export function ferraillageSvg(calcul: CalculFerraillage, r: ResultatMur): string {
  const t = textes().ferraillage;
  const g = calcul.donnees.geometrie;
  const A = calcul.donnees.armatures;
  const B = g.patin + g.eBas + g.talon;
  const Ht = g.h + g.es;
  if (![B, Ht, A.a].every((v) => Number.isFinite(v) && v > 0)) return '';

  const margeG = 190;
  const margeD = 190;
  const margeHaut = 40;
  const margeBas = 56;
  const echelle = Math.min((LARGEUR - margeG - margeD) / B, 340 / Ht);
  const x = (m: number): number => margeG + m * echelle;
  const y = (m: number): number => margeHaut + m * echelle;
  const hauteur = margeHaut + Ht * echelle + margeBas;
  const a = A.a / MM_PAR_M;
  // La distance a est tres petite devant la coupe : traits pleins, jamais en dessous de 3 px.
  const aPx = Math.max(a * echelle, 3);

  const xRear = g.patin + g.eBas;
  const xFrontBas = g.patin;
  const xFrontHaut = g.patin + g.eBas - g.eHaut;
  const yHautSemelle = g.h;

  const vo = gouvernante(r, 'voile');
  const pa = gouvernante(r, 'patin');
  const ta = gouvernante(r, 'talon');
  const tendue = (n: Nappe): boolean => {
    if (n === 'voileArriere') return vo?.faceTendue === 'arriere';
    if (n === 'voileAvant') return vo?.faceTendue === 'avant';
    return false;
  };
  const tendueSemelle = (n: 'semelleHaut' | 'semelleBas', s: VerifSection | null): boolean =>
    s !== null && s.faceTendue === (n === 'semelleHaut' ? 'haut' : 'bas');

  const classeNappe = (n: Nappe, tend: boolean): string =>
    `nappe${tend ? ' nappe-tendue' : ''}${A[n] > 0 ? '' : ' nappe-vide'}`;
  const ligne = (n: Nappe, tend: boolean, x1: number, y1: number, x2: number, y2: number): string =>
    `<line class="${classeNappe(n, tend)}" data-nappe="${n}" x1="${attr(x1)}" y1="${attr(y1)}" x2="${attr(x2)}" y2="${attr(y2)}"/>`;

  const morceaux: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGEUR} ${attr(hauteur)}" role="img" aria-label="${tx(t.titre)}">`,
    // Beton : voile a fruit (parement arriere vertical) sur la semelle.
    `<polygon class="semelle" points="${[
      [0, yHautSemelle + g.es],
      [0, yHautSemelle],
      [xFrontBas, yHautSemelle],
      [xFrontHaut, 0],
      [xRear, 0],
      [xRear, yHautSemelle],
      [B, yHautSemelle],
      [B, yHautSemelle + g.es],
    ]
      .map(([u, v]) => `${attr(x(u))},${attr(y(v))}`)
      .join(' ')}"/>`,
  ];

  // Voile, cote remblai : verticale a `a` du parement arriere, retour vers le patin dans la semelle.
  const xAr = x(xRear) - aPx;
  const yHaut = y(0) + aPx;
  const yBasSemelle = y(yHautSemelle + g.es);
  const yRetour = yBasSemelle - aPx - 5;
  const xRetourAr = Math.max(x(0) + aPx, xAr - 0.4 * echelle);
  morceaux.push(ligne('voileArriere', tendue('voileArriere'), xAr, yHaut, xAr, yRetour));
  morceaux.push(ligne('voileArriere', tendue('voileArriere'), xAr, yRetour, xRetourAr, yRetour));

  // Voile, cote avant : parallele au parement avant incline, retour vers le talon.
  const xAvHaut = x(xFrontHaut) + aPx;
  const xAvBas = x(xFrontBas) + aPx;
  const yRetourAv = yRetour - 5;
  const xRetourAv = Math.min(x(B) - aPx, xAvBas + 0.4 * echelle);
  morceaux.push(ligne('voileAvant', tendue('voileAvant'), xAvHaut, yHaut, xAvBas, y(yHautSemelle)));
  morceaux.push(ligne('voileAvant', tendue('voileAvant'), xAvBas, y(yHautSemelle), xAvBas, yRetourAv));
  morceaux.push(ligne('voileAvant', tendue('voileAvant'), xAvBas, yRetourAv, xRetourAv, yRetourAv));

  // Semelle : trois troncons par nappe, le patin et le talon portant chacun sa face tendue.
  const yH = y(yHautSemelle) + aPx;
  const yB = yBasSemelle - aPx;
  const xG = x(0) + aPx;
  const xD = x(B) - aPx;
  for (const [n, yy] of [['semelleHaut', yH], ['semelleBas', yB]] as const) {
    morceaux.push(ligne(n, tendueSemelle(n, pa), xG, yy, x(xFrontBas), yy));
    morceaux.push(ligne(n, false, x(xFrontBas), yy, x(xRear), yy));
    morceaux.push(ligne(n, tendueSemelle(n, ta), x(xRear), yy, xD, yy));
  }

  // Aires : a gauche le voile cote avant et la nappe haute, a droite le voile cote remblai et la nappe basse.
  const etiquette = (xt: number, yt: number, cle: Nappe, nom: string, ancre: 'start' | 'end'): string =>
    `<text class="etiquette" x="${attr(xt)}" y="${attr(yt)}" text-anchor="${ancre}">${tx(nom)}</text>` +
    `<text class="etiquette" x="${attr(xt)}" y="${attr(yt + 13)}" text-anchor="${ancre}">${tx(libelleNappe(calcul, cle))}</text>`;
  morceaux.push(
    etiquette(x(0) - 8, y(g.h * 0.3), 'voileAvant', t.nappe.voileAvant, 'end'),
    etiquette(x(B) + 8, y(g.h * 0.3), 'voileArriere', t.nappe.voileArriere, 'start'),
    etiquette(x(0) - 8, y(yHautSemelle) + 4, 'semelleHaut', t.nappe.semelleHaut, 'end'),
    etiquette(x(B) + 8, y(yHautSemelle + g.es) - 8, 'semelleBas', t.nappe.semelleBas, 'start'),
  );

  // Cote de a, sur le parement arriere en tete du voile.
  const yCote = y(0) - 10;
  morceaux.push(
    `<g class="cote">`,
    `<line x1="${attr(xAr)}" y1="${attr(yCote)}" x2="${attr(x(xRear))}" y2="${attr(yCote)}"/>`,
    `<line x1="${attr(xAr)}" y1="${attr(yCote)}" x2="${attr(xAr)}" y2="${attr(y(0))}"/>`,
    `<line x1="${attr(x(xRear))}" y1="${attr(yCote)}" x2="${attr(x(xRear))}" y2="${attr(y(0))}"/>`,
    `<text x="${attr(x(xRear) + 8)}" y="${attr(yCote + 4)}" stroke="none">${tx(`${t.cote} = ${nb(A.a, 0)} mm`)}</text>`,
    `</g>`,
    `<line class="nappe nappe-tendue" x1="${attr(x(0))}" y1="${attr(hauteur - 14)}" x2="${attr(x(0) + 30)}" y2="${attr(hauteur - 14)}"/>`,
    `<text class="legende" x="${attr(x(0) + 38)}" y="${attr(hauteur - 10)}">${tx(t.tendue)}</text>`,
    `</svg>`,
  );
  return morceaux.join('');
}
