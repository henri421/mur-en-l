// Terre-plein irregulier du mur poids : coins d'essai (sol-ec7), retour a Coulomb pour un terre-plein plan.
import { describe, expect, it } from 'vitest';
import { contourTrapeze, donneesBishopPoids, profilRecommande, verifierMurPoids, type DonneesMurPoids } from '../src';
import { combinaisonsStabilite1g, profil1g } from 'sol-ec7';

const T20 = Math.tan((20 * Math.PI) / 180);
const ecole = (remblai: Partial<DonneesMurPoids['remblai']> = {}): DonneesMurPoids => ({
  contour: contourTrapeze({ B: 2.5, H: 6, bTete: 1, hSocle: 1.5, debordAvant: 0, debordArriere: 0, dxDos: 0 }),
  gammaMur: 24,
  remblai: { gamma: 19, phi: 35, delta: 25, beta: 20, q: 0, ...remblai },
  fondation: { phi: 35, deltaSurPhi: 25 / 35, portance: { mode: 'annexeD', phi: 35, c: 0, gamma: 19, D: 1.5 } },
  joints: { fAdm: 8, tanPhi: 0.7 },
  approche: 'DA1',
});
const P = (d: DonneesMurPoids) => verifierMurPoids(d, profilRecommande()).poussee;

describe('G2 : terre-plein irrégulier', () => {
  it('talus plan donné par ses points : même poussée que Coulomb (110,6 kN/m), à H/3', () => {
    const p = P(ecole({ beta: 0, terrain: [{ x: 62.5, z: 6 + 60 * T20 }] }));
    const c = P(ecole());
    expect(p.P_G).toBeCloseTo(c.P_G, 0);
    expect(Math.abs(p.P_G - 110.61) / 110.61).toBeLessThan(0.01);
    expect(p.pointG.z).toBeCloseTo(2, 1);
  });

  it('terre-plein horizontal avec surcharge : K q H de Coulomb à H/2', () => {
    const p = P(ecole({ beta: 0, q: 10, terrain: [{ x: 10, z: 6 }] }));
    const c = P(ecole({ beta: 0, q: 10 }));
    expect(p.P_G).toBeCloseTo(c.P_G, 0);
    expect(p.P_Q).toBeCloseTo(c.P_Q, 0);
    expect(p.pointQ.z).toBeCloseTo(3, 1);
  });

  it('talus court puis plateau : entre le terre-plein horizontal et le talus infini', () => {
    const p = P(ecole({ beta: 0, terrain: [{ x: 4.5, z: 6 + 2 * T20 }, { x: 30, z: 6 + 2 * T20 }] })).P_G;
    expect(p).toBeGreaterThan(P(ecole({ beta: 0 })).P_G);
    expect(p).toBeLessThan(P(ecole()).P_G);
  });

  it('joints, renversement et stabilité générale sans NaN ; le profil de Bishop suit le terre-plein', () => {
    const d = { ...ecole({ beta: 0, q: 5, terrain: [{ x: 4.5, z: 7 }, { x: 12, z: 7 }] }), stabilite: { cercle: null } };
    const r = verifierMurPoids(d, profilRecommande());
    for (const j of r.joints) expect(Number.isFinite(j.N) && Number.isFinite(j.T)).toBe(true);
    expect(Number.isFinite(r.renversement.taux)).toBe(true);
    expect(r.stabilite!.every((s) => Number.isFinite(s.F))).toBe(true);
    expect(r.avertissements.some((a) => a.includes("coins d'essai"))).toBe(true);
    const b = donneesBishopPoids(d, combinaisonsStabilite1g('DA1', profil1g())[0]);
    expect(b.profil).toContainEqual({ x: 4.5, y: 7 });
    expect(b.profil[b.profil.length - 1].y).toBe(7);
  }, 20000);

  it('refus nommés', () => {
    expect(() => P(ecole({ terrain: [{ x: 10, z: 6 }] }))).toThrow(/pente β doit être nulle/);
    expect(() => P(ecole({ beta: 0, terrain: [{ x: 2, z: 6 }] }))).toThrow(/derrière l'angle arrière/);
    expect(() => P(ecole({ beta: 0, terrain: [{ x: 5, z: -1 }] }))).toThrow(/au-dessus de la base/);
  });
});

describe('G2 : terre-plein irrégulier, dos en retrait (écran vertical au talon)', () => {
  const gradin = (remblai: Partial<DonneesMurPoids['remblai']>): DonneesMurPoids => ({
    ...ecole(remblai),
    contour: contourTrapeze({ B: 3, H: 6, bTete: 1, hSocle: 1, debordAvant: 0, debordArriere: 0.6, dxDos: 0 }),
  });
  it('terre-plein plan donné par ses points : même résultat que la pente β', () => {
    const t = verifierMurPoids(gradin({ beta: 0, terrain: [{ x: 62.4, z: 6 + 60 * T20 }] }), profilRecommande());
    const c = verifierMurPoids(gradin({}), profilRecommande());
    expect(t.geometrie.hEcran).toBeCloseTo(c.geometrie.hEcran, 9);
    expect(t.geometrie.aireSol).toBeCloseTo(c.geometrie.aireSol, 9);
    expect(Math.abs(t.poussee.P_G - c.poussee.P_G) / c.poussee.P_G).toBeLessThan(0.01);
  });
  it('point au-dessus du dos : il borne le sol compté comme poids', () => {
    const g = verifierMurPoids(gradin({ beta: 0, terrain: [{ x: 2.7, z: 7 }, { x: 20, z: 7 }] }), profilRecommande()).geometrie;
    expect(g.hEcran).toBeCloseTo(7, 9);
    expect(g.polygoneSol).toContainEqual({ x: 2.7, z: 7 });
  });
});
