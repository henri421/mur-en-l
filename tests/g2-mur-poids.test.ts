/**
 * Lot G2 : mur poids. Cas d'ecole (mur poids sous un talus de 20°, coefficients globaux), poussee
 * de Coulomb contre les coins d'essai de sol-ec7, joints calcules a la main, dos a gradin.
 */
import { describe, expect, it } from 'vitest';
import { coinCritique, kCoulomb } from 'sol-ec7';
import {
  analyserContour,
  contourTrapeze,
  facteursGlobauxPoids,
  portanceDrainee,
  profil2eRecommande,
  profilRecommande,
  verifierJoints,
  verifierMurPoids,
  verifierMurPoids2e,
  type DonneesMurPoids,
} from '../src';

const RAD = Math.PI / 180;

/** Cas d'ecole : base 2,5 m, socle 1,5 m, fut de 4,5 m, tete de 1 m, dos vertical, talus 20°. */
const ecole = (): DonneesMurPoids => ({
  contour: contourTrapeze({ B: 2.5, H: 6, bTete: 1, hSocle: 1.5, debordAvant: 0, debordArriere: 0, dxDos: 0 }),
  gammaMur: 24,
  remblai: { gamma: 19, phi: 35, delta: 25, beta: 20, q: 0 },
  fondation: { phi: 35, deltaSurPhi: 25 / 35, portance: { mode: 'annexeD', phi: 35, c: 0, gamma: 19, D: 1.5 } },
  joints: { fAdm: 8, tanPhi: 0.7 },
  approche: 'DA1',
});

describe("G2 : cas d'école du mur poids", () => {
  it('contour, poids et centre de gravité', () => {
    const g = analyserContour(ecole().contour, 20);
    expect(ecole().contour).toEqual([
      { x: 0, z: 0 },
      { x: 2.5, z: 0 },
      { x: 2.5, z: 1.5 },
      { x: 2.5, z: 6 },
      { x: 1.5, z: 6 },
      { x: 0, z: 1.5 },
    ]);
    expect(g.aire).toBeCloseTo(3.75 + 4.5 + 3.375, 9);
    // Moments des trois blocs autour du pied : 90 x 1,25 + 108 x 2 + 81 x 1 (kN.m/m).
    expect(24 * g.aire * g.xG).toBeCloseTo(90 * 1.25 + 108 * 2 + 81 * 1, 6);
    expect(g.lambda).toBe(0);
    expect(g.hEcran).toBe(6);
    expect(g.aireSol).toBe(0);
  });

  it('poussée de Coulomb : K = 0,323, P = 110,6, composantes 100,2 et 46,7 kN/m', () => {
    const r = verifierMurPoids(ecole(), profilRecommande());
    expect(r.poussee.K).toBeCloseTo(0.323, 3);
    expect(r.poussee.P_G).toBeCloseTo(110.6, 1);
    expect(r.poussee.P_Gh).toBeCloseTo(100.2, 1);
    expect(r.poussee.P_Gv).toBeCloseTo(46.7, 1);
    expect(r.poids.mur).toBeCloseTo(279, 9);
  });

  it('coefficients globaux : renversement 2,63 et glissement 1,52 comme l’énoncé', () => {
    const f = Object.fromEntries(facteursGlobauxPoids(ecole()).map((x) => [x.nom, x.F]));
    expect(f.renversement).toBeCloseTo(2.63, 2);
    expect(f.glissement).toBeCloseTo(1.52, 2);
  });

  it('portance globale : annexe D sur B′ = B − 2e, e = 0,25 m', () => {
    const P = 0.5 * kCoulomb({ phi: 35 * RAD, delta: 25 * RAD, beta: 20 * RAD, lambda: 0 }) * 19 * 36;
    const Ph = P * Math.cos(25 * RAD);
    const Pv = P * Math.sin(25 * RAD);
    const V = 279 + Pv;
    const M = 108 * (1.25 - 2) + 81 * (1.25 - 1) + Pv * (1.25 - 2.5) + Ph * 2;
    const e = M / V;
    expect(e).toBeCloseTo(0.25, 2);
    const Bp = 2.5 - 2 * e;
    const sol = portanceDrainee({ Bp, V, H: Ph, phi: 35 * RAD, c: 0, gamma: 19, q: 19 * 1.5 });
    const f = facteursGlobauxPoids(ecole()).find((x) => x.nom === 'portance')!;
    expect(f.F).toBeCloseTo((Bp * sol.q_u) / V, 6);
  });

  it('renversement EQU en 1re génération : moments de calcul à la main', () => {
    const p = profilRecommande();
    const gPhi = p.EQU.sol.gPhi.valeur;
    const phi = Math.atan(Math.tan(35 * RAD) / gPhi);
    const delta = Math.atan(Math.tan(25 * RAD) / gPhi);
    const P = 0.5 * kCoulomb({ phi, delta, beta: 20 * RAD, lambda: 0 }) * 19 * 36;
    const gG = p.EQU.actions.gG_dst.valeur;
    const Mdst = gG * P * Math.cos(delta) * 2;
    const Mstb = p.EQU.actions.gG_stb.valeur * (90 * 1.25 + 108 * 2 + 81) + gG * P * Math.sin(delta) * 2.5;
    const r = verifierMurPoids(ecole(), p);
    expect(r.renversement.M_dst_d).toBeCloseTo(Mdst, 6);
    expect(r.renversement.M_stb_d).toBeCloseTo(Mstb, 6);
    expect(r.renversement.taux).toBeCloseTo(Mdst / Mstb, 9);
  });

  it('glissement DA1-2 : (W + P_v,d) tan δ_d / P_h,d', () => {
    const p = profilRecommande();
    const r = verifierMurPoids(ecole(), p);
    const c = r.combinaisons.find((x) => x.nom === 'DA1-2')!;
    const gPhi = 1.25;
    const phi = Math.atan(Math.tan(35 * RAD) / gPhi);
    const delta = Math.atan(Math.tan(25 * RAD) / gPhi);
    const P = 0.5 * kCoulomb({ phi, delta, beta: 20 * RAD, lambda: 0 }) * 19 * 36;
    const mu = Math.tan(25 * RAD) / gPhi;
    expect(c.glissement.H_d).toBeCloseTo(P * Math.cos(delta), 6);
    expect(c.glissement.N_d).toBeCloseTo(279 + P * Math.sin(delta), 6);
    expect(c.glissement.taux).toBeCloseTo((P * Math.cos(delta)) / (mu * (279 + P * Math.sin(delta))), 6);
  });

  it('joint au sommet du socle (z = 1,5 m) : efforts à la main', () => {
    const j = verifierJoints(ecole()).find((x) => Math.abs(x.z - 1.5) < 1e-9)!;
    expect(j.b).toBeCloseTo(2.5, 6);
    const P = 0.5 * kCoulomb({ phi: 35 * RAD, delta: 25 * RAD, beta: 20 * RAD, lambda: 0 }) * 19 * 4.5 ** 2;
    const Ph = P * Math.cos(25 * RAD);
    const Pv = P * Math.sin(25 * RAD);
    const N = 108 + 81 + Pv;
    const M = 108 * (1.25 - 2) + 81 * (1.25 - 1) + Pv * (1.25 - 2.5) + Ph * 1.5;
    expect(j.N).toBeCloseTo(N, 3);
    expect(j.T).toBeCloseTo(Ph, 3);
    expect(j.e).toBeCloseTo(M / N, 3);
    expect(j.sigmaMax).toBeCloseTo(((N / 2.5) * (1 + (6 * Math.abs(M / N)) / 2.5)) / 1000, 4);
    expect(j.Fglissement).toBeCloseTo((N * 0.7) / Ph, 3);
  });

  it('les joints vont du bas vers le haut, sans la base, et le verdict nomme le pire critère', () => {
    const r = verifierMurPoids(ecole(), profilRecommande());
    expect(r.joints.length).toBeGreaterThanOrEqual(19);
    expect(r.joints.every((j) => j.z > 0 && j.z < 6)).toBe(true);
    for (let i = 1; i < r.joints.length; i += 1) expect(r.joints[i].z).toBeGreaterThan(r.joints[i - 1].z);
    expect(r.interne).not.toBeNull();
    expect(r.tauxInterne).toBeGreaterThan(0);
    expect(r.motif).toMatch(/taux maximal/);
    expect(r.avertissements.some((a) => /Joints/.test(a))).toBe(true);
  });
});

describe('G2 : poussée de Coulomb contre les coins d’essai', () => {
  it('écran incliné vers le remblai, talus et surcharge : P_G et P_Q égaux aux coins', () => {
    // Dos incline : tete deportee de 0,4 m vers le remblai.
    const contour = [
      { x: 0, z: 0 },
      { x: 2, z: 0 },
      { x: 2.4, z: 5 },
      { x: 1.6, z: 5 },
    ];
    const d: DonneesMurPoids = { ...ecole(), contour, remblai: { gamma: 18, phi: 32, delta: 20, beta: 15, q: 10 } };
    const r = verifierMurPoids(d, profilRecommande());
    const lambda = Math.atan(0.4 / 5);
    expect(r.geometrie.lambda).toBeCloseTo(lambda, 12);
    const tete = { x: 0.4, y: 5 };
    const loin = 200;
    const terrain = [tete, { x: tete.x + loin, y: 5 + loin * Math.tan(15 * RAD) }];
    const base = { H: 5, lambda, terrain, gamma: 18, phi: 32 * RAD, c: 0, delta: 20 * RAD, mode: 'actif' as const };
    const sans = coinCritique(base);
    const avec = coinCritique({ ...base, bandes: [{ x0: tete.x, x1: tete.x + loin, q: 10 }] });
    expect(r.poussee.P_G).toBeCloseTo(sans.P, 1);
    expect(r.poussee.P_Q).toBeCloseTo(avec.P - sans.P, 1);
    expect(r.poussee.P_Gh).toBeCloseTo(sans.Ph, 1);
    expect(r.poussee.P_Gv).toBeCloseTo(sans.Pv, 1);
  });
});

describe('G2 : dos à gradin', () => {
  it('écran vertical au talon, sol sur le gradin et sous le talus, surcharge sur le dos', () => {
    // Socle 2,5 x 1 m, fut de 1,2 m en tete, dos en retrait de 0,8 m.
    const contour = contourTrapeze({ B: 2.5, H: 5, bTete: 1.2, hSocle: 1, debordAvant: 0.3, debordArriere: 0.8, dxDos: 0 });
    const g = analyserContour(contour, 10);
    expect(g.lambda).toBe(0);
    const hE = 5 + 0.8 * Math.tan(10 * RAD);
    expect(g.hEcran).toBeCloseTo(hE, 12);
    // Sol : rectangle 0,8 x 4 m sur le gradin plus le triangle sous le talus.
    expect(g.aireSol).toBeCloseTo(0.8 * 4 + 0.5 * 0.8 * (hE - 5), 9);
    expect(g.largeurSurcharge).toBeCloseTo(0.8, 12);
    const d: DonneesMurPoids = { ...ecole(), contour, remblai: { gamma: 19, phi: 30, delta: 10, beta: 10, q: 5 } };
    const r = verifierMurPoids(d, profilRecommande());
    expect(r.poids.sol).toBeCloseTo(19 * g.aireSol, 9);
    expect(r.poussee.P_G).toBeCloseTo(0.5 * kCoulomb({ phi: 30 * RAD, delta: 10 * RAD, beta: 10 * RAD, lambda: 0 }) * 19 * hE * hE, 9);
    expect(r.avertissements.some((a) => /écran fictif vertical/.test(a))).toBe(true);
    expect(r.combinaisons[0].cas.some((c) => /surcharge sur le dos/.test(c.nom))).toBe(true);
    // Joint juste au-dessus du gradin : largeur du fut seul.
    const j = r.joints.find((x) => Math.abs(x.z - 1) < 1e-9)!;
    expect(j.b).toBeCloseTo(1.4, 6);
  });
});

describe('G2 : contrôles des données', () => {
  it('refuse les contours invalides', () => {
    const base = ecole();
    const essai = (contour: { x: number; z: number }[]) => () => verifierMurPoids({ ...base, contour }, profilRecommande());
    expect(essai([{ x: 0, z: 0 }, { x: 2, z: 0 }])).toThrow(/trois sommets/);
    expect(essai([{ x: 0, z: 1 }, { x: 2, z: 0 }, { x: 1, z: 3 }])).toThrow(/pied/);
    expect(essai([{ x: 0, z: 0 }, { x: 0, z: 3 }, { x: 2, z: 3 }, { x: 2, z: 0 }])).toThrow(/talon/);
    expect(essai([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 0, z: 3 }, { x: 2, z: 3 }])).toThrow(/recoupe|trigonom/);
    expect(essai([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2.5, z: 1.5 }, { x: 2, z: 3 }, { x: 1, z: 3 }])).toThrow(/arrière du talon/);
    expect(() => verifierMurPoids({ ...base, remblai: { ...base.remblai, delta: 40 } }, profilRecommande())).toThrow(/frottement sol-mur/);
    expect(() => verifierMurPoids({ ...base, remblai: { ...base.remblai, beta: 36 } }, profilRecommande())).toThrow(/pente du terre-plein/);
    expect(() => verifierMurPoids({ ...base, joints: { fAdm: 0, tanPhi: 0.7 } }, profilRecommande())).toThrow(/contrainte admissible/);
  });

  it('refuse une forme paramétrée incohérente', () => {
    expect(() => contourTrapeze({ B: 2, H: 3, bTete: 1, hSocle: 0, debordAvant: 0.2, debordArriere: 0, dxDos: 0 })).toThrow(/socle/);
    expect(() => contourTrapeze({ B: 2, H: 3, bTete: 3, hSocle: 0, debordAvant: 0, debordArriere: 0, dxDos: 0 })).toThrow(/tête dépasse/);
  });
});

describe('G2 : approches et 2e génération', () => {
  it('DA2 et DA3 donnent des résultats finis', () => {
    for (const approche of ['DA2', 'DA3'] as const) {
      const r = verifierMurPoids({ ...ecole(), approche }, profilRecommande());
      expect(r.combinaisons.length).toBeGreaterThan(0);
      for (const c of r.combinaisons) {
        expect(Number.isFinite(c.glissement.taux)).toBe(true);
        expect(Number.isFinite(c.portance.taux)).toBe(true);
      }
    }
  });

  it('2e génération : VC2 et tableau 5.3', () => {
    const d = { ...ecole(), approche: 'a+b' as const, consequences: 'CC2' as const, dimensionsControlees: false, profondeurComptee: false };
    const r = verifierMurPoids2e(d, profil2eRecommande());
    expect(r.generation).toBe('2e');
    expect(['VC2(a)', 'VC2(b)']).toContain(r.renversement.cas);
    expect(r.excentricite.detail).toBeDefined();
    expect(r.combinaisons.map((c) => c.nom)).toEqual(['(a) VC4 + M1', '(b) VC3 + M2']);
    expect(r.avertissements.some((a) => /0,1 m/.test(a))).toBe(true);
    // Sans surcharge, excentricite G = excentricite G + Q, a la limite B/6 (e = 0,25 m, B/6 = 0,417 m).
    expect(r.excentricite.detail!.eG).toBeCloseTo(r.excentricite.detail!.eGQ, 12);
    expect(r.excentricite.detail!.tauxG).toBeCloseTo(Math.abs(r.excentricite.detail!.eG) / (2.5 / 6), 12);
  });
});
