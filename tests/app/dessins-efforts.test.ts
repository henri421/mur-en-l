/** Etape 14.1, T2 : figures des efforts internes et du ferraillage, page, note. */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { constatsAffichage, definirLangue, nombreAffiche, noteDeCalculHtml, texteVisible } from 'aedificium-ui';
import { diagrammesDuCalcul, saisieParDefaut } from '../../app/src/form';
import { effortsSvg } from '../../app/src/efforts-dessin';
import { ferraillageSvg } from '../../app/src/ferraillage-dessin';
import { noteDuCalcul } from '../../app/src/note';
import { STYLES_TRACE } from '../../app/src/export';
import { textes } from '../../app/src/textes';
import { calculer, lire, SAISIES } from './_commun';

const CART = { projet: 'Quay', element: '', date: '2026-11-30' };
const compter = (s: string, motif: RegExp): number => (s.match(motif) ?? []).length;

describe('figures : toutes les formes de resultat', () => {
  for (const [nom, s] of SAISIES) {
    it(`${nom} : sans NaN, trois diagrammes, quatre nappes, valeurs du tableau`, () => {
      const { calcul, r } = calculer(s);
      const dg = diagrammesDuCalcul(calcul);
      const e = effortsSvg(dg);
      const f = ferraillageSvg(calcul, r);
      for (const svg of [e, f]) {
        expect(svg).toContain('<svg');
        expect(svg).not.toContain('NaN');
        expect(svg).not.toContain('Infinity');
        expect(constatsAffichage(texteVisible(svg))).toEqual([]);
      }

      // Trois diagrammes M et trois V (le patin de longueur nulle n'a rien a montrer).
      const attendus = (['voile', 'patin', 'talon'] as const).filter((el) => dg.find((x) => x.element === el)!.points.length >= 2);
      expect(attendus.length).toBe(calcul.donnees.geometrie.patin > 0 ? 3 : 2);
      expect(compter(e, /<polygon class="diagramme"/g)).toBe(attendus.length);
      expect(compter(e, /<polygon class="diagramme-v"/g)).toBe(attendus.length);
      for (const el of attendus) expect(e).toContain(`class="effort-${el}"`);

      // Valeurs d'encastrement : celles du tableau des sections (flexion), pour le cas gouvernant.
      const texte = texteVisible(e);
      for (const el of attendus) {
        const d = dg.find((x) => x.element === el)!;
        const s0 = r.combinaisons.map((c) => c[el]).reduce((a, x) => (x.tauxFlexion > a.tauxFlexion ? x : a));
        expect(d.cas).toBe(s0.casFlexion);
        expect(texte).toContain(`MEd = ${nombreAffiche(s0.M_Ed, 1)}`);
        if (s0.casTranchant === s0.casFlexion) expect(texte).toContain(`VEd = ${nombreAffiche(s0.V_Ed, 1)}`);
      }

      // Quatre nappes (a l'etat vide, en pointilles) et leurs aires.
      for (const n of ['voileArriere', 'voileAvant', 'semelleHaut', 'semelleBas'] as const) expect(f).toContain(`data-nappe="${n}"`);
      expect(compter(texteVisible(f), /(As = |HA[0-9]+ e = )/g)).toBe(4);
      const vf = texteVisible(f);
      for (const [cle, aire] of Object.entries(calcul.donnees.armatures)) {
        if (cle === 'a' || cle === 'fck' || cle === 'fyk' || aire <= 0) continue;
        expect(vf).toContain(`${nombreAffiche(aire, 0)} mm²/m`);
      }
      expect(vf).toContain(`${nombreAffiche(calcul.donnees.armatures.a, 0)} mm`);
    });
  }

  it('une nappe tendue est mise en valeur', () => {
    const { calcul, r } = calculer(saisieParDefaut());
    expect(ferraillageSvg(calcul, r)).toContain('nappe-tendue');
  });
});

describe('note de calcul', () => {
  it('contient les deux figures, en 1re et en 2e generation', () => {
    for (const s of [saisieParDefaut(), { ...saisieParDefaut(), generation: '2e' as const }]) {
      const { calcul, r } = calculer(s);
      const note = noteDuCalcul(calcul, r, CART);
      const figures = (note.sections.calculs ?? []).filter((e) => e.type === 'figure');
      expect(figures).toHaveLength(2);
      const svgs = figures.map((x) => (x.type === 'figure' ? x.svg : ''));
      expect(svgs[0]).toBe(effortsSvg(diagrammesDuCalcul(calcul)));
      expect(svgs[1]).toBe(ferraillageSvg(calcul, r));
      expect(noteDeCalculHtml(note, STYLES_TRACE)).toContain('nappe-tendue');
    }
  });
});

describe('page', () => {
  it('les deux zones existent dans les pages francaise et anglaise', () => {
    for (const p of ['../../app/index.html', '../../app/en/index.html']) {
      const page = lire(p);
      expect(page).toContain('data-role="efforts"');
      expect(page).toContain('data-role="ferraillage"');
    }
  });
});

describe('anglais', () => {
  beforeEach(() => definirLangue('en'));
  afterEach(() => definirLangue('fr'));

  for (const [nom, s] of SAISIES) {
    it(`${nom} : figures et note sans reste de francais`, () => {
      const { calcul, r } = calculer(s);
      const html = effortsSvg(diagrammesDuCalcul(calcul)) + ferraillageSvg(calcul, r) + noteDeCalculHtml(noteDuCalcul(calcul, r, CART), STYLES_TRACE);
      expect(constatsAffichage(texteVisible(html), { langue: 'en' })).toEqual([]);
    });
  }

  it('titres et faces tendues en anglais', () => {
    const { calcul, r } = calculer(saisieParDefaut());
    const t = textes();
    const e = texteVisible(effortsSvg(diagrammesDuCalcul(calcul)));
    expect(e).toContain('Toe');
    expect(e).toContain('Heel');
    expect(e).toContain(t.efforts.moment);
    expect(e).toMatch(/tension face/);
    expect(texteVisible(ferraillageSvg(calcul, r))).toContain('backfill side');
  });
});

// Mise en page : aucun texte hors de la figure, aucun recoupement (largeur ~6,2 par caractere, hauteur ~11).
function boites(svg: string): { x1: number; x2: number; y1: number; y2: number; t: string }[] {
  const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!.map(Number) as unknown as [string, number, number];
  void w;
  void h;
  return [...svg.matchAll(/<text\b[^>]*>(.*?)<\/text>/g)].map((m) => {
    const x = Number(/\sx="([^"]*)"/.exec(m[0])![1]);
    const y = Number(/\sy="([^"]*)"/.exec(m[0])![1]);
    const ancre = /text-anchor="([^"]*)"/.exec(m[0])?.[1] ?? 'start';
    const t = texteVisible(m[1]).replace(/[\s|]+/g, '');
    const l = t.length * 6.2;
    const x1 = ancre === 'middle' ? x - l / 2 : ancre === 'end' ? x - l : x;
    return { x1, x2: x1 + l, y1: y - 9, y2: y + 2, t };
  });
}

describe('mise en page des figures', () => {
  for (const [nom, s] of SAISIES) {
    it(`${nom} : textes dans le viewBox, sans recoupement`, () => {
      const { calcul, r } = calculer(s);
      for (const svg of [effortsSvg(diagrammesDuCalcul(calcul)), ferraillageSvg(calcul, r)]) {
        const [W, H] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!.slice(1).map(Number);
        const b = boites(svg);
        for (const x of b) {
          expect(x.x1, x.t).toBeGreaterThanOrEqual(0);
          expect(x.x2, x.t).toBeLessThanOrEqual(W);
          expect(x.y1, x.t).toBeGreaterThanOrEqual(0);
          expect(x.y2, x.t).toBeLessThanOrEqual(H);
        }
        const conflits: string[] = [];
        for (let i = 0; i < b.length; i++) {
          for (let j = i + 1; j < b.length; j++) {
            const [p, q] = [b[i], b[j]];
            if (p.x1 < q.x2 && q.x1 < p.x2 && p.y1 < q.y2 && q.y1 < p.y2) conflits.push(`${p.t} / ${q.t}`);
          }
        }
        expect(conflits).toEqual([]);
      }
    });
  }
});

describe('coupe du ferraillage : schema par face', () => {
  for (const [nom, s] of SAISIES) {
    it(`${nom} : quatre traits droits, aucune polyligne, A_s et A_s,min`, () => {
      const { calcul, r } = calculer(s);
      const f = ferraillageSvg(calcul, r);
      expect(compter(f, /<line class="nappe[^"]*" data-nappe=/g)).toBe(4);
      expect(f).not.toContain('<polyline');
      expect(f).not.toMatch(/<path/);
      const v = texteVisible(f);
      expect(compter(v, /As,min = /g)).toBe(4);
      expect(compter(v, /(As = |HA[0-9]+ e = )/g)).toBe(4);
      for (const c of r.combinaisons) expect(v).toContain(`As,min = ${nombreAffiche(c.voile.As_min, 0)} mm²/m`);
    });
  }
});
