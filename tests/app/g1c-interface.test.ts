// Lot G1c : saisie et affichage du talus, de la butee et de la stabilite generale. A ne pas modifier.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { verdictsHtml } from '../../app/src/vue';
import { noteDuCalcul } from '../../app/src/note';
import { coupe, vuesDisponibles } from '../../app/src/dessin';

const CART = { projet: '', element: '', date: '2026-11-27' };
const lire = (s: Saisie) => {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  return l.calcul;
};
const avecStabilite = (): Saisie => ({ ...saisieParDefaut(), stabilite: true });

describe('G1c : saisie', () => {
  it('valeurs par defaut, relecture, ancien fichier', () => {
    const d = saisieParDefaut();
    expect([d.beta, d.butee, d.stabilite, d.modeCercle, d.xc, d.yc, d.R]).toEqual(['0', '0', false, 'recherche', '', '', '']);
    const s: Saisie = { ...d, beta: '15', butee: '50', stabilite: true, modeCercle: 'impose', xc: '-1', yc: '10', R: '11,5' };
    expect(relire(serialiser(s))).toEqual(s);
    const ancien = JSON.parse(serialiser(d));
    for (const k of ['beta', 'butee', 'stabilite', 'modeCercle', 'xc', 'yc', 'R']) delete ancien[k];
    expect(relire(JSON.stringify(ancien))).toEqual(d);
  });
  it('donnees : rien de nouveau par defaut ; beta en degres, butee en %, stabilite recherchee ou imposee', () => {
    const c0 = lire(saisieParDefaut());
    expect('beta' in c0.donnees.remblai).toBe(false);
    expect('butee' in c0.donnees.fondation).toBe(false);
    expect('stabilite' in c0.donnees).toBe(false);
    const c = lire({ ...saisieParDefaut(), beta: '15', butee: '50' });
    expect(c.donnees.remblai.beta).toBe(15);
    expect(c.donnees.fondation.butee).toBe(0.5);
    expect(lire(avecStabilite()).donnees.stabilite).toEqual({ cercle: null });
    const imp = lire({ ...avecStabilite(), modeCercle: 'impose', xc: '-1', yc: '10', R: '11,5' });
    expect(imp.donnees.stabilite).toEqual({ cercle: { xc: -1, yc: 10, R: 11.5 } });
  });
  it('refus : butee > 100 %, beta illisible, cercle impose incomplet', () => {
    for (const s of [{ butee: '150' }, { beta: 'x' }, { stabilite: true, modeCercle: 'impose' as const, xc: '1', yc: '10', R: 'x' }]) {
      expect(lireSaisie({ ...saisieParDefaut(), ...s }).ok).toBe(false);
    }
  });
});

describe('G1c : affichage', () => {
  const calcul = lire(avecStabilite());
  const r = verifier(calcul);
  it('verdicts : un groupe stabilite avec une carte par combinaison, absent sans la case', () => {
    const h = verdictsHtml(r);
    expect(h).toContain('data-groupe="stabilite"');
    expect(h.match(/data-verification="stabilite"/g)).toHaveLength(r.stabilite!.length);
    const c0 = lire(saisieParDefaut());
    expect(verdictsHtml(verifier(c0))).not.toContain('data-groupe="stabilite"');
  });
  it('note : une verification par combinaison de stabilite', () => {
    const c0 = lire(saisieParDefaut());
    const n0 = noteDuCalcul(c0, verifier(c0), CART).verifications;
    const n1 = noteDuCalcul(calcul, r, CART).verifications;
    expect(n1.length).toBe(n0.length + r.stabilite!.length);
    expect(n1.filter((v) => v.nom.includes('Stabilité générale'))).toHaveLength(r.stabilite!.length);
  });
  it('coupe : talus incline et cercle de glissement dessines, sans NaN', () => {
    const ct = lire({ ...avecStabilite(), beta: '15' });
    const rt = verifier(ct);
    const svg = coupe(ct, rt, vuesDisponibles(rt)[0], { cotes: true, bras: true });
    expect(svg).toContain('class="cercle-glissement"');
    expect(svg).toContain('class="talus"');
    expect(svg).not.toMatch(/NaN|Infinity/);
    const svg0 = coupe(lire(saisieParDefaut()), verifier(lire(saisieParDefaut())), vuesDisponibles(verifier(lire(saisieParDefaut())))[0], { cotes: true, bras: true });
    expect(svg0).not.toContain('class="cercle-glissement"');
  });
  it('methode classique : facteur global de stabilite quand la case est cochee', () => {
    const rg = verifier(lire({ ...avecStabilite(), methodeClassique: true }));
    expect(rg.global!.map((g) => g.nom)).toContain('stabilite');
  });
  it('pages : nouveaux champs, perimetre mis a jour', () => {
    for (const p of ['app/index.html', 'app/en/index.html']) {
      const h = readFileSync(p, 'utf8');
      for (const c of ['beta', 'butee', 'stabilite', 'modeCercle', 'xc', 'yc', 'R']) expect(h).toContain(`data-champ="${c}"`);
    }
    const fr = readFileSync('app/index.html', 'utf8');
    expect(fr).not.toContain('la stabilité générale du site');
    expect(fr).not.toContain('le talus incliné');
  });
});
