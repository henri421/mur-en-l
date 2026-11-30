/** Etape 14.1, T3 : saisie des armatures au choix, aire en mm2/m ou diametre et espacement. */

import { describe, expect, it } from 'vitest';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { lire } from './_commun';

const aire = (a: string) => ({ diametre: '0', espacement: '150', mode: 'aire' as const, aire: a });

describe('saisie des armatures au choix', () => {
  it('HA12 e = 150 donne 753,98 mm2/m', () => {
    const s: Saisie = { ...saisieParDefaut(), voileArriere: { diametre: '12', espacement: '150' } };
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.donnees.armatures.voileArriere).toBeCloseTo(753.98, 2);
  });

  it('l aire saisie donne le meme resultat que les barres equivalentes', () => {
    const base = saisieParDefaut();
    const a = (Math.PI * 16 * 16 * 1000) / (4 * 150);
    const parAire: Saisie = { ...base, voileArriere: aire(String(a)), semelleHaut: aire(String(a)), semelleBas: aire(String(a)) };
    const l1 = lireSaisie(base);
    const l2 = lireSaisie(parAire);
    if (!l1.ok || !l2.ok) throw new Error('lecture');
    expect(l2.calcul.donnees.armatures).toEqual(l1.calcul.donnees.armatures);
    expect(verifier(l2.calcul).combinaisons.map((c) => [c.voile.M_Rd, c.patin.M_Rd, c.talon.tauxFlexion])).toEqual(
      verifier(l1.calcul).combinaisons.map((c) => [c.voile.M_Rd, c.patin.M_Rd, c.talon.tauxFlexion]),
    );
  });

  it('refus : diametre hors liste, espacement nul, aire illisible ou negative', () => {
    const refus = (s: Saisie) => {
      const l = lireSaisie(s);
      expect(l.ok).toBe(false);
      return l.ok ? '' : l.message;
    };
    expect(refus({ ...saisieParDefaut(), voileArriere: { diametre: '17', espacement: '150' } })).toMatch(/diam/);
    expect(refus({ ...saisieParDefaut(), voileArriere: { diametre: '12', espacement: '0' } })).toMatch(/espacement/);
    expect(refus({ ...saisieParDefaut(), voileArriere: aire('abc') })).toMatch(/aire/);
    expect(refus({ ...saisieParDefaut(), voileArriere: aire('-5') })).toMatch(/aire/);
  });

  it('aller-retour dans les deux modes ; un ancien fichier se relit', () => {
    const s: Saisie = { ...saisieParDefaut(), voileAvant: aire('754') };
    const r = relire(serialiser(s));
    expect(r.voileAvant).toEqual(s.voileAvant);
    expect(r.voileArriere).toEqual(saisieParDefaut().voileArriere);
    const ancien = JSON.parse(serialiser(saisieParDefaut())) as Record<string, unknown>;
    expect(relire(JSON.stringify(ancien))).toEqual(saisieParDefaut());
  });

  it('les pages francaise et anglaise ont le meme selecteur par nappe', () => {
    for (const p of ['../../app/index.html', '../../app/en/index.html']) {
      const page = lire(p);
      for (const n of ['voileArriere', 'voileAvant', 'semelleHaut', 'semelleBas']) {
        expect(page).toContain(`data-champ="${n}.mode"`);
        expect(page).toContain(`data-champ="${n}.aire"`);
      }
    }
  });
});
