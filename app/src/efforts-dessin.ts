/**
 * Diagrammes des efforts internes du voile, du patin et du talon : moment M et
 * effort tranchant V, du bord libre a l'encastrement, pour le cas gouvernant en
 * flexion de chaque element. PUR : tout est calcule au moment du rendu.
 *
 * Aucun `NaN` ni `Infinity` ne doit atteindre un attribut : tout passe par
 * `attr`, et tout texte de SVG par `tx`.
 */

import { nombreAffiche } from 'aedificium-ui';
import type { DiagrammeElement, PointEffort } from '../../src/mur';
import { attr, tx } from './dessin';
import { phrase, textes } from './textes';

const LARGEUR = 640;
const LONGUEUR_VOILE = 130;
const LONGUEUR_CONSOLE = 180;
const AMPLITUDE_VOILE = 80;
const AMPLITUDE_CONSOLE = 34;

type Cle = 'M' | 'V';
type Face = 'arriere' | 'avant' | 'haut' | 'bas';

/** Repere d'un diagramme : origine au bord libre, axe vers l'encastrement, normale du sens positif. */
interface Repere {
  x0: number;
  y0: number;
  axe: [number, number];
  normale: [number, number];
  longueur: number;
  amplitude: number;
}

/** Valeur absolue affichee, avec les decimales du tableau des sections. */
const valeur = (v: number): string => nombreAffiche(Number.isFinite(v) ? Math.abs(v) : 0, 1);

/** Face tendue d'apres le signe du moment a l'encastrement, comme `verifierMur`. */
export function faceTendueDe(element: DiagrammeElement['element'], M: number): Face {
  if (element === 'voile') return M >= 0 ? 'arriere' : 'avant';
  if (element === 'patin') return M >= 0 ? 'bas' : 'haut';
  return M >= 0 ? 'haut' : 'bas';
}

function repereDe(element: DiagrammeElement['element'], rang: number, y: number): Repere {
  const xCentre = rang === 0 ? 150 : 450;
  if (element === 'voile') {
    return { x0: xCentre, y0: y + 56, axe: [0, 1], normale: [1, 0], longueur: LONGUEUR_VOILE, amplitude: AMPLITUDE_VOILE };
  }
  const x0 = rang === 0 ? 100 : 370;
  const yAxe = y + 100;
  return element === 'patin'
    ? { x0, y0: yAxe, axe: [1, 0], normale: [0, 1], longueur: LONGUEUR_CONSOLE, amplitude: AMPLITUDE_CONSOLE }
    : { x0: x0 + LONGUEUR_CONSOLE, y0: yAxe, axe: [-1, 0], normale: [0, -1], longueur: LONGUEUR_CONSOLE, amplitude: AMPLITUDE_CONSOLE };
}

/** Un diagramme, M ou V, dans son repere : surface, courbe, axe et valeurs cotees. */
function trace(points: PointEffort[], cle: Cle, r: Repere): string {
  const S = points[points.length - 1].s;
  const vmax = Math.max(...points.map((p) => Math.abs(p[cle])), 1e-9);
  const pos = (s: number, v: number): [number, number] => {
    const u = S > 0 ? (r.longueur * s) / S : 0;
    const w = (r.amplitude * v) / vmax;
    return [r.x0 + r.axe[0] * u + r.normale[0] * w, r.y0 + r.axe[1] * u + r.normale[1] * w];
  };
  const p = (s: number, v: number): string => {
    const [x, y] = pos(s, v);
    return `${attr(x)},${attr(y)}`;
  };
  const classe = cle === 'M' ? 'diagramme' : 'diagramme-v';
  const courbe = points.map((q) => p(q.s, q[cle])).join(' ');
  const fin = points[points.length - 1];
  const surface = `${p(0, 0)} ${courbe} ${p(S, 0)}`;

  const morceaux: string[] = [
    `<polygon class="${classe}" points="${surface}"/>`,
    `<line class="axe-effort" x1="${attr(r.x0)}" y1="${attr(r.y0)}" x2="${attr(pos(S, 0)[0])}" y2="${attr(pos(S, 0)[1])}"/>`,
    `<line class="rappel" x1="${attr(pos(S, 0)[0])}" y1="${attr(pos(S, 0)[1])}" x2="${attr(pos(S, fin[cle])[0])}" y2="${attr(pos(S, fin[cle])[1])}"/>`,
  ];

  // Texte d'une valeur : du cote ou le diagramme s'ecarte de l'axe, sans sortir de la figure.
  const etiquette = (s: number, v: number, texte: string): string => {
    const [x, y] = pos(s, v);
    const sens = v >= 0 ? 1 : -1;
    const dx = r.normale[0] * sens * 8;
    const dy = r.normale[1] * sens * (sens > 0 ? 14 : 6) + (r.normale[1] === 0 ? 4 : 0);
    const ancre = r.normale[0] === 0 ? 'middle' : sens > 0 ? 'start' : 'end';
    return `<text class="etiquette" x="${attr(x + dx)}" y="${attr(y + dy)}" text-anchor="${ancre}">${tx(texte)}</text>`;
  };
  const symbole = cle === 'M' ? 'M_Ed' : 'V_Ed';
  {
    const [xe, ye] = pos(S, fin[cle]);
    const horizontal = r.axe[1] === 0;
    const sens = fin[cle] >= 0 ? 1 : -1;
    const x = horizontal ? xe + r.axe[0] * 8 : xe + sens * 8;
    const ancre = horizontal ? (r.axe[0] > 0 ? 'start' : 'end') : sens > 0 ? 'start' : 'end';
    morceaux.push(`<text class="etiquette" x="${attr(x)}" y="${attr(ye + 4)}" text-anchor="${ancre}">${tx(`${symbole} = ${valeur(fin[cle])}`)}</text>`);
  }

  // Maximum interieur, seulement s'il depasse la valeur d'encastrement.
  let imax = 0;
  points.forEach((q, i) => {
    if (Math.abs(q[cle]) > Math.abs(points[imax][cle])) imax = i;
  });
  const pmax = points[imax];
  if (Math.abs(pmax[cle]) > Math.abs(fin[cle]) * (1 + 1e-6) + 1e-9) {
    morceaux.push(etiquette(pmax.s, pmax[cle], `${textes().efforts.maximum} ${valeur(pmax[cle])}`));
  }
  morceaux.push(`<polyline class="courbe-effort" points="${courbe}"/>`);
  // Extremites : bord libre, puis encastrement (sous le graphe pour les consoles).
  const t = textes().efforts;
  if (cle === 'M') {
    const [xl, yl] = pos(0, 0);
    const [xe, ye] = pos(S, 0);
    if (r.axe[0] === 0) {
      morceaux.push(
        `<text class="legende" x="${attr(xl - 6)}" y="${attr(yl + 4)}" text-anchor="end">${tx(t.libre)}</text>`,
        `<text class="legende" x="${attr(xe - 6)}" y="${attr(ye + 4)}" text-anchor="end">${tx(t.encastrement)}</text>`,
      );
    } else {
      const yb = r.y0 + 46;
      const sens = r.axe[0] > 0;
      morceaux.push(
        `<text class="legende" x="${attr(xl)}" y="${attr(yb)}" text-anchor="${sens ? 'start' : 'end'}">${tx(t.libre)}</text>`,
        `<text class="legende" x="${attr(xe)}" y="${attr(yb)}" text-anchor="${sens ? 'end' : 'start'}">${tx(t.encastrement)}</text>`,
      );
    }
  }
  return morceaux.join('');
}

/**
 * Les diagrammes de M et V des trois elements : le voile (vertical) puis le
 * patin et le talon (horizontaux), M a gauche et V a droite. Chaine vide si
 * aucun diagramme n'est fourni.
 */
export function effortsSvg(diagrammes: readonly DiagrammeElement[]): string {
  const t = textes().efforts;
  const ordre = (['voile', 'patin', 'talon'] as const)
    .map((e) => diagrammes.find((d) => d.element === e))
    .filter((d): d is DiagrammeElement => d !== undefined && d.points.length >= 2);
  if (ordre.length === 0) return '';

  const hauteurs = { voile: 215, patin: 165, talon: 165 };
  const morceaux: string[] = [];
  let y = 0;
  for (const d of ordre) {
    const h = hauteurs[d.element];
    const fin = d.points[d.points.length - 1];
    morceaux.push(
      `<g class="effort-${d.element}">`,
      `<text class="pivot-nom" x="8" y="${attr(y + 16)}">${tx(`${t[d.element]} · ${phrase(d.cas)}`)}</text>`,
      `<text class="legende" x="${d.element === 'voile' ? 150 : 190}" y="${attr(y + 32)}" text-anchor="middle">${tx(t.moment)}</text>`,
      `<text class="legende" x="${d.element === 'voile' ? 450 : 460}" y="${attr(y + 32)}" text-anchor="middle">${tx(t.tranchant)}</text>`,
      trace(d.points, 'M', repereDe(d.element, 0, y)),
      trace(d.points, 'V', repereDe(d.element, 1, y)),
      `<text class="legende" x="8" y="${attr(y + h - 6)}">${tx(t.tendue[faceTendueDe(d.element, fin.M)])}</text>`,
      `</g>`,
    );
    y += h + 8;
    if (d.element !== 'talon') morceaux.push(`<line class="separateur" x1="0" y1="${attr(y - 4)}" x2="${LARGEUR}" y2="${attr(y - 4)}"/>`);
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGEUR} ${attr(y)}" role="img" aria-label="${tx(t.titre)}">` +
    morceaux.join('') +
    `</svg>`
  );
}
