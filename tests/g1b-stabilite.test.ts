// Lot G1b : stabilite generale du mur en L (cercle de glissement de Bishop, moteur sol-ec7).
// Modele attendu ecrit en dur ci-dessous pour le mur de G1a. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { analyserCercle, combinaisonsStabilite1g, profil1g, type CombinaisonStabilite, type DonneesBishop } from 'sol-ec7';
import { profilRecommande } from '../src/profil';
import { verifierMur, type DonneesMur } from '../src/mur';
import { facteursGlobaux } from '../src/global';

const RAD = Math.PI / 180;
function mur(stabilite: DonneesMur['stabilite']): DonneesMur {
  return {
    geometrie: { h: 6.0, eHaut: 0.7, eBas: 0.7, es: 0.7, patin: 1.5, talon: 2.8 },
    gammaBeton: 25,
    remblai: { gamma: 19, phi: 30, q: 10, beta: 15 },
    fondation: { phi: 25, deltaSurPhi: 2 / 3, portance: { mode: 'annexeD', phi: 25, c: 0, gamma: 18, D: 0.7 } },
    armatures: { fck: 30, fyk: 500, a: 50, voileArriere: 3000, voileAvant: 0, semelleHaut: 3000, semelleBas: 3000 },
    approche: 'DA1',
    ...(stabilite === undefined ? {} : { stabilite }),
  };
}

// Modele de Bishop attendu (PLAN-lot-G1b.md), ecrit a la main pour ce mur :
// X = 3 (h + es) = 20,1 ; base de la semelle y = 0 ; patin de x = 0 a 1,5 ; voile de 1,5 a 2,2 ; talon jusqu'a B = 5.
const beton = { nom: 'béton', base: 0, gamma: 25, gammaSat: 25, drainage: 'draine' as const, phi: 45 * RAD, c: 10000 };
const remblai = { nom: 'remblai', base: 0, gamma: 19, gammaSat: 19, drainage: 'draine' as const, phi: 30 * RAD, c: 0 };
const fondation = { nom: 'fondation', base: -20.1, gamma: 18, gammaSat: 18, drainage: 'draine' as const, phi: 25 * RAD, c: 0 };
function modele(cb: CombinaisonStabilite): DonneesBishop {
  const yCrete = 6.7;
  return {
    profil: [
      { x: -20.1, y: 0.7 },
      { x: 1.5, y: 0.7 },
      { x: 1.51, y: yCrete },
      { x: 2.2, y: yCrete },
      { x: 25.1, y: yCrete + (25.1 - 2.2) * Math.tan(15 * RAD) },
    ],
    couches: [remblai, fondation],
    zones: [
      { xMin: 1.5, xMax: 2.2, yMin: 0.7, couche: beton },
      { xMin: 2.2, xMax: 5, yMin: 0.7, couche: remblai },
      { xMin: 0, xMax: 1.5, yMin: 0.7, couche: fondation },
      { xMin: 0, xMax: 5, yMin: 0, couche: beton },
      { xMin: -20.1, xMax: 0, yMin: 0, couche: fondation },
    ],
    piezo: null,
    gammaW: 9.81,
    bandes: [{ x0: 2.2, x1: 25.1, q: 10, nature: 'Q' }],
    combinaison: cb,
    nbTranches: 100,
  };
}
const cercle = { xc: -1, yc: 10, R: 11.5 };

describe('G1b : stabilite generale du mur en L', () => {
  it('sans la donnee stabilite : non calculee (null), resultats inchanges par ailleurs', () => {
    const p = profilRecommande();
    const a = verifierMur(mur(undefined), p);
    expect(a.stabilite).toBe(null);
    const b = verifierMur(mur({ cercle }), p);
    expect({ ...b, stabilite: null }).toEqual(a);
  });
  it('cercle impose : F de chaque combinaison egal a celui du modele ecrit a la main', () => {
    const r = verifierMur(mur({ cercle }), profilRecommande());
    const cbs = combinaisonsStabilite1g('DA1', profil1g());
    expect(r.stabilite!.map((s) => s.nom)).toEqual(cbs.map((c) => c.nom));
    cbs.forEach((cb, i) => {
      const attendu = analyserCercle(modele(cb), cercle);
      if (!attendu.valide) throw new Error(attendu.motif);
      expect(r.stabilite![i].F).toBeCloseTo(attendu.F, 6);
      expect(r.stabilite![i].taux).toBeCloseTo(attendu.taux, 6);
      expect(r.stabilite![i].conforme).toBe(attendu.taux <= 1);
      expect(r.stabilite![i].cercle).toEqual(cercle);
    });
  });
  it('recherche : un cercle qui passe sous la semelle, F au plus celui du cercle impose', () => {
    const r = verifierMur(mur({ cercle: null }), profilRecommande());
    const impose = verifierMur(mur({ cercle }), profilRecommande());
    r.stabilite!.forEach((s, i) => {
      expect(s.cercle.yc - s.cercle.R).toBeLessThan(0);
      expect(s.F).toBeLessThanOrEqual(impose.stabilite![i].F + 1e-9);
    });
  });
  it('facteur global de stabilite : F caracteristique (coefficients a 1), seuil 1,5, seulement si la stabilite est demandee', () => {
    expect(facteursGlobaux(mur(undefined)).map((f) => f.nom)).toEqual(['renversement', 'glissement', 'portance']);
    const g = facteursGlobaux(mur({ cercle })).find((f) => f.nom === 'stabilite')!;
    const un = (o: unknown): unknown => Array.isArray(o) ? o.map(un) : o !== null && typeof o === 'object'
      ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'valeur' && typeof v === 'number' ? (v === 0 ? 0 : 1) : un(v)])) : o;
    const cbUnitaire = un(combinaisonsStabilite1g('DA1', profil1g())[0]) as CombinaisonStabilite;
    const attendu = analyserCercle(modele(cbUnitaire), cercle);
    if (!attendu.valide) throw new Error(attendu.motif);
    expect(g.F).toBeCloseTo(attendu.F, 6);
    expect(g.Fmin).toBe(1.5);
  });
});
