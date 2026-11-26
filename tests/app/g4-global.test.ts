// Lot G4 : affichage facultatif des coefficients globaux (methode classique). A ne pas modifier.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier } from '../../app/src/form';
import { verdictsHtml } from '../../app/src/vue';
import { noteDuCalcul } from '../../app/src/note';
import { facteursGlobaux } from '../../src/global';

const avec = (extra: Record<string, unknown> = {}) => ({ ...saisieParDefaut(), methodeClassique: true, ...extra });
const calculer = (s: ReturnType<typeof saisieParDefaut>) => {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  return { calcul: l.calcul, r: verifier(l.calcul) };
};
const CART = { projet: '', element: '', date: '2026-11-26' };

describe('G4 : methode classique dans mur-en-l', () => {
  it('saisie : desactivee par defaut, seuils 2 / 1,5 / 2, relue ; ancien fichier sans les champs', () => {
    const d = saisieParDefaut();
    expect(d.methodeClassique).toBe(false);
    expect([d.FminRenversement, d.FminGlissement, d.FminPortance]).toEqual(['2', '1,5', '2']);
    const s = avec({ FminGlissement: '1,8' });
    expect(relire(serialiser(s))).toEqual(s);
    const ancien = JSON.parse(serialiser(saisieParDefaut()));
    for (const k of ['methodeClassique', 'FminRenversement', 'FminGlissement', 'FminPortance']) delete ancien[k];
    expect(relire(JSON.stringify(ancien))).toEqual(saisieParDefaut());
  });
  it('lecture : seuils lus seulement si active ; refus d un seuil illisible ou <= 0', () => {
    expect(calculer(saisieParDefaut()).calcul.global).toBe(null);
    expect(calculer(avec({ FminGlissement: '1,8' })).calcul.global).toEqual({ renversement: 2, glissement: 1.8, portance: 2 });
    for (const v of ['x', '0', '-2']) expect(lireSaisie(avec({ FminPortance: v })).ok).toBe(false);
    expect(lireSaisie({ ...saisieParDefaut(), FminPortance: 'x' }).ok).toBe(true);
  });
  it('resultat : global = facteursGlobaux(donnees, seuils), null si desactive', () => {
    expect(calculer(saisieParDefaut()).r.global).toBe(null);
    const { calcul, r } = calculer(avec());
    expect(r.global).toEqual(facteursGlobaux(calcul.donnees, calcul.global!));
  });
  it('vue : un groupe data-groupe="global" avec une carte par facteur, absent si desactive', () => {
    expect(verdictsHtml(calculer(saisieParDefaut()).r)).not.toContain('data-groupe="global"');
    const { r } = calculer(avec({ FminGlissement: '50' }));
    const h = verdictsHtml(r);
    expect(h).toContain('data-groupe="global"');
    for (const g of r.global!) expect(h).toContain(`data-verification="global-${g.nom}"`);
    expect(h).toMatch(/class="verdict depasse" data-verification="global-glissement"/);
  });
  it('note : une verification par facteur global, en plus des autres', () => {
    const sans = calculer(saisieParDefaut());
    const { calcul, r } = calculer(avec());
    const n0 = noteDuCalcul(sans.calcul, sans.r, CART).verifications;
    const n1 = noteDuCalcul(calcul, r, CART).verifications;
    expect(n1.length).toBe(n0.length + r.global!.length);
    const ajout = n1.slice(n0.length);
    ajout.forEach((v, i) => {
      expect(v.nom.toLowerCase()).toContain('global');
      expect(v.taux).toBeCloseTo(r.global![i].taux, 12);
      expect(v.ok).toBe(r.global![i].conforme);
    });
  });
  it('pages : case et trois seuils en francais et en anglais', () => {
    for (const p of ['app/index.html', 'app/en/index.html']) {
      const h = readFileSync(p, 'utf8');
      for (const c of ['methodeClassique', 'FminRenversement', 'FminGlissement', 'FminPortance']) expect(h).toContain(`data-champ="${c}"`);
    }
  });
});
