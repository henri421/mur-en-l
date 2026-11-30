// Etape 14.1, T4 : armature requise As_req, dichotomie sur le M_Rd des sections.
import { describe, expect, it } from 'vitest';
import { createConcrete, createSteel, ec2Recommended, rectangularSection, verifyUniaxial } from 'beton-ec2';
import { profilRecommande } from '../src/profil';
import { verifierMur, type DonneesMur, type VerifSection } from '../src/mur';

const profil = profilRecommande();
function mur(a: Partial<DonneesMur['armatures']> = {}, remblai: DonneesMur['remblai'] = { gamma: 18, phi: 30, q: 10 }): DonneesMur {
  return {
    geometrie: { h: 3.0, eHaut: 0.3, eBas: 0.3, es: 0.4, patin: 0.7, talon: 1.6 },
    gammaBeton: 25,
    remblai,
    fondation: { phi: 30, deltaSurPhi: 1, portance: { mode: 'annexeD', phi: 30, c: 0, gamma: 19, D: 0.8 } },
    armatures: { fck: 30, fyk: 500, a: 50, voileArriere: 1340.41, voileAvant: 0, semelleHaut: 1340.41, semelleBas: 1340.41, ...a },
    approche: 'DA1',
  };
}

/** M_Rd d'une section de 1 m recalcule avec le moteur, comme verifierSection (N = 0 pour la semelle). */
function mrd(d: DonneesMur, hauteurM: number, tendue: number, opposee: number, As: number): number {
  const norme = ec2Recommended();
  const beton = createConcrete(d.armatures.fck, norme);
  const acier = createSteel(d.armatures.fyk, 200000, norme);
  const h = hauteurM * 1000;
  const a = d.armatures.a;
  void tendue;
  const barres = [
    { depthFromTop: h - a, area: As, steel: acier },
    { depthFromTop: a, area: opposee, steel: acier },
  ].filter((b) => b.area > 0);
  const s = rectangularSection({ width: 1000, height: h, concrete: beton, rebars: barres });
  return Math.abs(verifyUniaxial(s, { N: 0, M: 0 }, norme).M_Rd);
}

const cas: [string, DonneesMur][] = [
  ['reference', mur()],
  ['faible armature', mur({ semelleHaut: 300, semelleBas: 300 })],
  ['sans surcharge', mur({}, { gamma: 18, phi: 30, q: 0 })],
  ['bandes', mur({}, { gamma: 18, phi: 30, q: 5, charges: [{ nature: 'Q', q: 20, distance: 0.4, largeur: 0.8 }] })],
];

describe('As_req', () => {
  for (const [nom, d] of cas) {
    const r = verifierMur(d, profil);
    for (const c of r.combinaisons) {
      for (const el of ['patin', 'talon'] as const) {
        const s: VerifSection = c[el];
        it(`${nom} ${c.nom} ${el} : M_Rd(As_req) = M_Ed sans nappe opposee, et As_req <= As => taux <= 1`, () => {
          expect(s.As_req).not.toBeNull();
          // A_s,req se calcule sans la nappe opposee (armature simple) : voir armatureRequise.
          const m = mrd(d, d.geometrie.es, 0, 0, s.As_req as number);
          expect(s.As_req as number).toBeGreaterThan(0);
          expect(Math.abs(m - s.M_Ed) / s.M_Ed).toBeLessThan(1e-3);
          if ((s.As_req as number) <= s.As + 1e-6) expect(s.tauxFlexion).toBeLessThanOrEqual(1 + 1e-9);
          // ordre de grandeur : z <= d, donc As_req >= M_Ed / (f_yd d)
          const dUtile = d.geometrie.es * 1000 - d.armatures.a;
          expect(s.As_req as number).toBeGreaterThan((s.M_Ed * 1e6) / ((d.armatures.fyk / 1.15) * dUtile));
        });
      }
    }
  }

  it('As_req croit avec M_Ed (surcharge croissante)', () => {
    const req = [0, 10, 30].map((q) => verifierMur(mur({}, { gamma: 18, phi: 30, q }), profil).combinaisons[0].voile);
    expect(req[0].M_Ed).toBeLessThan(req[1].M_Ed);
    expect(req[1].M_Ed).toBeLessThan(req[2].M_Ed);
    expect(req[0].As_req!).toBeLessThan(req[1].As_req!);
    expect(req[1].As_req!).toBeLessThan(req[2].As_req!);
  });

  it('section trop mince : Infinity', () => {
    const d = mur();
    d.geometrie.eHaut = 0.15;
    d.geometrie.eBas = 0.15;
    d.remblai = { gamma: 18, phi: 30, q: 150 };
    d.geometrie.talon = 3.5;
    d.geometrie.patin = 1.5;
    d.geometrie.es = 0.6;
    d.geometrie.h = 4;
    expect(verifierMur(d, profil).combinaisons[0].voile.As_req).toBe(Infinity);
  });
});
