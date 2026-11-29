// Lot G2 : mur poids dans l'interface (type de mur, saisie, verdicts, coupe, note, anglais).
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { blocsEnTexte, constatsAffichage, definirLangue, noteDeCalculHtml, resultatsEnCsv, texteVisible } from 'aedificium-ui';
import { lireSaisiePoids, relire, saisieParDefaut, serialiser, verifierPoids, type Saisie } from '../../app/src/form';
import { blocEntreesPoids, blocsResultatPoids, coupePoids, notePoids, verdictsPoidsHtml } from '../../app/src/vuePoids';
import { STYLES_TRACE } from '../../app/src/export';
import { facteursGlobauxPoids, verifierMurPoids, profilRecommande } from '../../src/index';

const poids = (extra: Partial<Saisie> = {}): Saisie => ({ ...saisieParDefaut(), typeMur: 'poids', phi: '35', deltaDos: '25', beta: '20', q: '0', phiBase: '35', deltaSurPhi: String(25 / 35), gammaBase: '19', D: '1,5', gamma: '19', ...extra });
const calculer = (s: Saisie) => {
  const l = lireSaisiePoids(s);
  if (!l.ok) throw new Error(l.message);
  return { calcul: l.calcul, r: verifierPoids(l.calcul) };
};
const CART = { projet: '', element: '', date: '2026-11-28' };
const SAISIES: [string, Saisie][] = [
  ['cas d’école', poids()],
  ['2e génération', poids({ generation: '2e' })],
  ['gradin et surcharge', poids({ pHSocle: '1', pDebordArriere: '0,6', pDebordAvant: '0,2', q: '10', beta: '10' })],
  ['méthode classique', poids({ methodeClassique: true })],
];

afterEach(() => definirLangue('fr'));

describe('G2 : saisie du mur poids', () => {
  it('mur en L par défaut ; champs du mur poids relus, ancien fichier sans eux', () => {
    const d = saisieParDefaut();
    expect(d.typeMur).toBe('L');
    const s = poids({ pB: '3', FminJoint: '2' });
    expect(relire(serialiser(s))).toEqual(s);
    const ancien = JSON.parse(serialiser(saisieParDefaut()));
    for (const k of ['typeMur', 'pB', 'pH', 'pBTete', 'pHSocle', 'pDebordAvant', 'pDebordArriere', 'pDxDos', 'gammaMur', 'deltaDos', 'fAdm', 'tanPhiJoint', 'FminJoint']) delete ancien[k];
    expect(relire(JSON.stringify(ancien))).toEqual(saisieParDefaut());
  });

  it('lecture : même calcul que le noyau, refus nommé sans exception', () => {
    const { calcul, r } = calculer(poids());
    expect(calcul.generation).toBe('1re');
    expect(r).toMatchObject(verifierMurPoids(calcul.donnees as Parameters<typeof verifierMurPoids>[0], profilRecommande()));
    expect(r.global).toBe(null);
    for (const [champ, v] of [['pB', 'x'], ['fAdm', ''], ['pHSocle', '7'], ['pBTete', '5']] as const) {
      const l = lireSaisiePoids(poids({ [champ]: v }));
      expect(l.ok).toBe(false);
    }
  });

  it('méthode classique : facteurs globaux du mur poids', () => {
    const { calcul, r } = calculer(poids({ methodeClassique: true }));
    expect(r.global).toEqual(facteursGlobauxPoids(calcul.donnees, calcul.global!));
    expect(r.global!.find((f) => f.nom === 'renversement')!.F).toBeCloseTo(2.63, 2);
  });
});

describe('G2 : rendu', () => {
  it.each(SAISIES)('%s : cartes externes et internes, coupe sans NaN, CSV et note', (_n, s) => {
    const { calcul, r } = calculer(s);
    const h = verdictsPoidsHtml(r);
    for (const v of ['renversement', 'glissement', 'portance', 'excentricite', 'jointTraction', 'jointCompression', 'jointGlissement']) expect(h).toContain(`data-verification="${v}"`);
    expect(h.includes('data-groupe="global"')).toBe(s.methodeClassique);
    const svg = coupePoids(calcul, r);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).not.toMatch(/NaN|Infinity/);
    expect(svg).toContain('class="voile"');
    expect(svg).toContain('class="ecran"');
    const csv = resultatsEnCsv(blocsEnTexte([blocEntreesPoids(calcul), ...blocsResultatPoids(r)]));
    expect(csv.split('\n').length).toBeGreaterThan(30);
    const note = notePoids(calcul, r, CART);
    expect(note.verifications.length).toBe(2 + 2 * r.combinaisons.length + 3 + (r.global?.length ?? 0));
    expect(noteDeCalculHtml(note, STYLES_TRACE)).toContain('<svg');
  });

  it.each(SAISIES)('%s : aucun reste de français en anglais', (_n, s) => {
    definirLangue('en');
    const { calcul, r } = calculer(s);
    const html = verdictsPoidsHtml(r) + noteDeCalculHtml(notePoids(calcul, r, CART), STYLES_TRACE);
    expect(constatsAffichage(texteVisible(html), { langue: 'en' })).toEqual([]);
  });

  it('erreur du noyau traduite en anglais', () => {
    definirLangue('en');
    const l = lireSaisiePoids(poids({ pBTete: '5' }));
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.message).not.toMatch(/dépasse|tête/);
  });
});

describe('G2 : pages', () => {
  const lire = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
  it.each(['../../app/index.html', '../../app/en/index.html'])('%s : sélecteur de type et champs du mur poids', (p) => {
    const h = lire(p);
    expect(h).toContain('data-champ="typeMur"');
    expect(h).toContain('value="poids"');
    for (const c of ['pB', 'pH', 'pBTete', 'pHSocle', 'pDebordAvant', 'pDebordArriere', 'pDxDos', 'gammaMur', 'terrainPoids', 'deltaDos', 'fAdm', 'tanPhiJoint', 'FminJoint']) expect(h).toContain(`data-champ="${c}"`);
    expect(h).toContain('data-type-mur="L"');
    expect(h).toContain('data-type-mur="poids"');
  });
  it('main.ts bascule les champs et branche le mur poids', () => {
    const m = lire('../../app/src/main.ts');
    expect(m).toContain('[data-type-mur]');
    expect(m).toContain('verifierPoids');
    expect(m).toContain('coupePoids');
    expect(m).toContain('notePoids');
  });
});

describe('G2 : stabilité générale du mur poids dans l’interface', () => {
  it('saisie lue, cartes, cercle dessiné, note, anglais sans reste', () => {
    for (const langue of ['fr', 'en'] as const) {
      definirLangue(langue);
      const { calcul, r } = calculer(poids({ stabilite: true }));
      expect(calcul.donnees.stabilite).toEqual({ cercle: null });
      const h = verdictsPoidsHtml(r);
      expect(h).toContain('data-groupe="stabilite"');
      expect(coupePoids(calcul, r)).toContain('class="cercle-glissement"');
      const note = notePoids(calcul, r, CART);
      expect(note.verifications.length).toBe(2 + 3 * r.combinaisons.length + 3);
      if (langue === 'en') expect(constatsAffichage(texteVisible(h + noteDeCalculHtml(note, STYLES_TRACE)), { langue: 'en' })).toEqual([]);
    }
  }, 20000);
  it('cercle imposé relu', () => {
    const k = calculer(poids({ stabilite: true })).r.stabilite![0].cercle;
    const f = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
    const { calcul, r } = calculer(poids({ stabilite: true, modeCercle: 'impose', xc: f(k.xc), yc: f(k.yc), R: f(k.R) }));
    expect(calcul.donnees.stabilite!.cercle!.R).toBeCloseTo(k.R, 2);
    expect(Number.isFinite(r.stabilite![0].F)).toBe(true);
  });
});

describe('G2 : terre-plein irrégulier dans l’interface', () => {
  it('points relus par rapport à la tête, β remplacé, coupe et note, anglais sans reste', () => {
    for (const langue of ['fr', 'en'] as const) {
      definirLangue(langue);
      const { calcul, r } = calculer(poids({ terrainPoids: '2 0,7 ; 9 0,7', q: '5' }));
      expect(calcul.donnees.remblai.terrain).toEqual([{ x: 4.5, z: 6.7 }, { x: 11.5, z: 6.7 }]);
      expect(calcul.donnees.remblai.beta).toBe(0);
      const svg = coupePoids(calcul, r);
      expect(svg).not.toMatch(/NaN|Infinity/);
      const html = verdictsPoidsHtml(r) + noteDeCalculHtml(notePoids(calcul, r, CART), STYLES_TRACE);
      if (langue === 'en') expect(constatsAffichage(texteVisible(html), { langue: 'en' })).toEqual([]);
    }
  });
  it('saisie illisible : refus nommé', () => {
    const l = lireSaisiePoids(poids({ terrainPoids: '2 ; 3 1' }));
    expect(l.ok).toBe(false);
    expect(() => calculer(poids({ terrainPoids: '-1 0' }))).toThrow(/derrière l'angle arrière/);
  });
});
