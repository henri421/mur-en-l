/**
 * Coupe du ferraillage : les quatre nappes saisies (voile cote remblai, voile
 * cote avant, semelle haut, semelle bas), a la distance `a` des parements, avec
 * leur aire par metre. La nappe tendue du cas gouvernant en flexion de chaque
 * element est en trait epais. PUR.
 *
 * Schema par face : quatre traits droits, chacun dans son element seul, sans
 * continuite voile-semelle ni detail de noeud ou d'ancrage.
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

  // Quatre traits droits, sans noeud : chaque face dans son element seul, a `a` du parement.
  const yHaut = y(0) + aPx;
  const yBasSemelle = y(yHautSemelle + g.es);
  const xAr = x(xRear) - aPx;
  morceaux.push(ligne('voileArriere', tendue('voileArriere'), xAr, yHaut, xAr, y(yHautSemelle)));
  morceaux.push(ligne('voileAvant', tendue('voileAvant'), x(xFrontHaut) + aPx, yHaut, x(xFrontBas) + aPx, y(yHautSemelle)));
  const yH = y(yHautSemelle) + aPx;
  const yB = yBasSemelle - aPx;
  const xG = x(0) + aPx;
  const xD = x(B) - aPx;
  morceaux.push(ligne('semelleHaut', tendueSemelle('semelleHaut', pa) || tendueSemelle('semelleHaut', ta), xG, yH, xD, yH));
  morceaux.push(ligne('semelleBas', tendueSemelle('semelleBas', pa) || tendueSemelle('semelleBas', ta), xG, yB, xD, yB));

  // Etiquettes : armature saisie, puis armature minimale de l'element.
  const asMin = (s: VerifSection | null): string => `${t.aireMin} = ${nb(s?.As_min ?? 0, 0)} mm²/m`;
  // Armature requise : seulement sur la face tendue (le maximum si patin et talon la partagent).
  const req = (cle: Nappe): number | null => {
    const sections: [VerifSection | null, string][] =
      cle === 'voileArriere' ? [[vo, 'arriere']] : cle === 'voileAvant' ? [[vo, 'avant']] : cle === 'semelleHaut' ? [[pa, 'haut'], [ta, 'haut']] : [[pa, 'bas'], [ta, 'bas']];
    const v = sections.filter(([s, face]) => s !== null && s.faceTendue === face && s.As_req !== null).map(([s]) => s!.As_req as number);
    return v.length ? Math.max(...v) : null;
  };
  const etiquette = (xt: number, yt: number, cle: Nappe, nom: string, s: VerifSection | null, ancre: 'start' | 'end'): string => {
    const ar = req(cle);
    const ligneReq = ar === null ? '' : `<text class="etiquette" x="${attr(xt)}" y="${attr(yt + 26)}" text-anchor="${ancre}">${tx(`${t.aireReq} = ${Number.isFinite(ar) ? nb(ar, 0) : "∞"} mm²/m`)}</text>`;
    return (
    `<text class="etiquette" x="${attr(xt)}" y="${attr(yt)}" text-anchor="${ancre}">${tx(nom)}</text>` +
    `<text class="etiquette" x="${attr(xt)}" y="${attr(yt + 13)}" text-anchor="${ancre}">${tx(libelleNappe(calcul, cle))}</text>` +
    ligneReq +
    `<text class="legende" x="${attr(xt)}" y="${attr(yt + (ar === null ? 26 : 39))}" text-anchor="${ancre}">${tx(asMin(s))}</text>`
    );
  };
  morceaux.push(
    etiquette(x(0) - 8, y(g.h * 0.3), 'voileAvant', t.nappe.voileAvant, vo, 'end'),
    etiquette(x(B) + 8, y(g.h * 0.3), 'voileArriere', t.nappe.voileArriere, vo, 'start'),
    etiquette(x(0) - 8, y(yHautSemelle) + 4, 'semelleHaut', t.nappe.semelleHaut, pa, 'end'),
    etiquette(x(B) + 8, yBasSemelle - 41, 'semelleBas', t.nappe.semelleBas, pa, 'start'),
  );

  // Legende : les faces tendues du cas gouvernant, par element.
  const f = t.faces;
  const parties: string[] = [];
  if (vo) parties.push(`${t.voile} ${vo.faceTendue === 'arriere' ? f.arriere : f.avant}`);
  if (pa) parties.push(`${t.patin} ${f[pa.faceTendue]}`);
  if (ta) parties.push(`${t.talon} ${f[ta.faceTendue]}`);
  const legendeTendue = `${t.tendue} : ${parties.join(' · ')}`;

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
    `<text class="legende" x="${attr(x(0) + 38)}" y="${attr(hauteur - 10)}">${tx(legendeTendue)}</text>`,
    `</svg>`,
  );
  return morceaux.join('');
}
