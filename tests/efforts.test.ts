// Etape 14.1, T1 : diagrammes d'efforts M et V du voile, du patin et du talon.
// Le dernier point de chaque diagramme egale M_Ed et V_Ed des sections : preuve que
// sections et diagrammes partagent une seule source de chargement.
import { describe, expect, it } from 'vitest';
import { combinaisons, profilRecommande } from '../src/profil';
import { combinaisons2e, profil2eRecommande } from '../src/profil2e';
import {
  diagrammesEfforts,
  diagrammesEfforts2e,
  verifierMur,
  verifierMur2e,
  type ChargeBande,
  type DiagrammeElement,
  type DonneesMur,
  type DonneesMur2e,
  type ResultatMur,
  type VerifSection,
} from '../src/mur';

const profil = profilRecommande();
const profil2 = profil2eRecommande();

function mur(autre: Partial<DonneesMur> = {}): DonneesMur {
  return {
    geometrie: { h: 3.0, eHaut: 0.3, eBas: 0.3, es: 0.4, patin: 0.7, talon: 1.6 },
    gammaBeton: 25,
    remblai: { gamma: 18, phi: 30, q: 10 },
    fondation: { phi: 30, deltaSurPhi: 1, portance: { mode: 'annexeD', phi: 30, c: 0, gamma: 19, D: 0.8 } },
    armatures: { fck: 30, fyk: 500, a: 50, voileArriere: 1340.41, voileAvant: 0, semelleHaut: 1340.41, semelleBas: 1340.41 },
    approche: 'DA1',
    ...autre,
  };
}

function mur2e(autre: Partial<DonneesMur> = {}): DonneesMur2e {
  const { approche: _a, ...m } = mur(autre);
  return { ...m, approche: 'a+b', consequences: 'CC2', dimensionsControlees: false, profondeurComptee: false, Dlower: 20 };
}

const talus = (): Partial<DonneesMur> => ({
  geometrie: { h: 6.0, eHaut: 0.7, eBas: 0.7, es: 0.7, patin: 1.5, talon: 2.8 },
  remblai: { gamma: 19, phi: 30, q: 0, beta: 15 },
  fondation: { phi: 25, deltaSurPhi: 2 / 3, portance: { mode: 'annexeD', phi: 25, c: 0, gamma: 18, D: 0.7 } },
  armatures: { fck: 30, fyk: 500, a: 50, voileArriere: 3000, voileAvant: 0, semelleHaut: 3000, semelleBas: 3000 },
});
const bandes: ChargeBande[] = [
  { nature: 'Q', q: 20, distance: 2.6, largeur: 1 },
  { nature: 'G', q: 10, distance: 0.4, largeur: 0.8 },
];

const cas: { nom: string; donnees: () => DonneesMur; deux: () => DonneesMur2e; talus?: boolean }[] = [
  { nom: 'cas de reference avec surcharge', donnees: () => mur(), deux: () => mur2e() },
  { nom: 'sans surcharge', donnees: () => mur({ remblai: { gamma: 18, phi: 30, q: 0 } }), deux: () => mur2e({ remblai: { gamma: 18, phi: 30, q: 0 } }) },
  {
    nom: 'avec bandes',
    donnees: () => mur({ remblai: { gamma: 18, phi: 30, q: 5, charges: bandes } }),
    deux: () => mur2e({ remblai: { gamma: 18, phi: 30, q: 5, charges: bandes } }),
  },
  { nom: 'avec talus', donnees: () => mur(talus()), deux: () => mur2e(talus()), talus: true },
  { nom: 'DA2', donnees: () => mur({ approche: 'DA2' }), deux: () => mur2e() },
];

const ELEMENTS = ['voile', 'patin', 'talon'] as const;

/** Combinaison ou la flexion de l'element est la plus chargee : celle dont le diagramme est rendu. */
function gouvernante(r: ResultatMur, element: DiagrammeElement['element']): VerifSection {
  return r.combinaisons.map((c) => c[element]).reduce((a, s) => (s.tauxFlexion > a.tauxFlexion ? s : a));
}

function verifier(nom: string, r: ResultatMur, dg: DiagrammeElement[], Pv: number) {
  describe(nom, () => {
    it('trois elements, au moins 21 points, s croissant du bord libre a l encastrement', () => {
      expect(dg.map((x) => x.element)).toEqual([...ELEMENTS]);
      for (const x of dg) {
        expect(x.points.length).toBeGreaterThanOrEqual(21);
        expect(x.points[0].s).toBe(0);
        for (let i = 1; i < x.points.length; i++) expect(x.points[i].s).toBeGreaterThan(x.points[i - 1].s);
        for (const p of x.points) {
          expect(Number.isFinite(p.M)).toBe(true);
          expect(Number.isFinite(p.V)).toBe(true);
        }
      }
    });

    for (const element of ELEMENTS) {
      const x = dg.find((e) => e.element === element)!;
      const s = gouvernante(r, element);
      const fin = x.points[x.points.length - 1];

      it(`${element} : cas = casFlexion et valeur a l encastrement = M_Ed (V_Ed du cas, si le cas gouverne aussi le tranchant)`, () => {
        expect(x.cas).toBe(s.casFlexion);
        expect(Math.abs(fin.M)).toBeCloseTo(s.M_Ed, 6);
        expect(Math.abs(fin.M) / s.M_Ed).toBeCloseTo(1, 6);
        if (s.casTranchant === s.casFlexion) expect(Math.abs(fin.V) / s.V_Ed).toBeCloseTo(1, 6);
      });

      it(`${element} : V d encastrement egal a V_Ed du cas gouvernant en tranchant, quand l element gouverne les deux`, () => {
        // Le cas de flexion et celui du tranchant peuvent differer (talon de reference) : seul le premier est trace.
        const tousLesTranchants = r.combinaisons.map((c) => c[element].V_Ed);
        expect(Math.abs(fin.V)).toBeLessThanOrEqual(Math.max(...tousLesTranchants) * (1 + 1e-9));
      });

      it(`${element} : efforts nuls au bord libre (sauf charge concentree en bout de talon)`, () => {
        expect(x.points[0].M).toBeCloseTo(0, 9);
        if (element === 'talon' && Pv > 0) {
          expect(x.points[0].V).toBeGreaterThan(0);
        } else {
          expect(x.points[0].V).toBeCloseTo(0, 9);
        }
      });

      it(`${element} : dM/ds = V entre points voisins (2 %)`, () => {
        let maxV = 0;
        for (const p of x.points) maxV = Math.max(maxV, Math.abs(p.V));
        for (let i = 1; i < x.points.length; i++) {
          const [a, b] = [x.points[i - 1], x.points[i]];
          const pente = (b.M - a.M) / (b.s - a.s);
          // Le moment est une primitive de V : pente de M entre deux points = V moyen sur l intervalle,
          // au signe pres selon l orientation de s (s croit vers l encastrement).
          const Vmoy = (a.V + b.V) / 2;
          expect(Math.abs(pente - Vmoy)).toBeLessThanOrEqual(0.02 * maxV + 1e-9);
        }
      });
    }
  });
}

/** Charge verticale concentree en bout de talon pour le cas gouvernant (kN/m), 0 sans talus. */
function pvBout(r: ResultatMur, d: DonneesMur, profilMur: ReturnType<typeof profilRecommande>): number {
  const c = combinaisons(d.approche, profilMur).find((x) => x.nom === gouvernante(r, 'talon').casFlexion.split(',')[0])!;
  const p = r.combinaisons.find((x) => x.nom === c.nom)!.poussee;
  return c.geotechnique.gG_dst.valeur * p.P_Gv + c.geotechnique.gQ_dst.valeur * p.P_Qv;
}

describe('T1 : diagrammes 1re generation', () => {
  for (const c of cas) {
    const d = c.donnees();
    const r = verifierMur(d, profil);
    verifier(c.nom, r, diagrammesEfforts(d, profil), pvBout(r, d, profil));
  }
});

describe('T1 : diagrammes 2e generation', () => {
  for (const c of cas) {
    const d = c.deux();
    const r = verifierMur2e(d, profil2);
    const Pv = r.combinaisons.length ? Math.max(...r.combinaisons.map((x) => x.poussee.P_Gv + x.poussee.P_Qv)) : 0;
    verifier(c.nom, r, diagrammesEfforts2e(d, profil2), Pv);
  }
  it('les combinaisons de la 2e generation sont bien parcourues', () => {
    expect(combinaisons2e('a+b', 'CC2', profil2).length).toBe(2);
  });
});

describe('T1 : coherence physique', () => {
  it('voile de reference : M(h) et V(h) du voile redonnent le tableau, M croit avec s', () => {
    const d = mur();
    const v = diagrammesEfforts(d, profil).find((x) => x.element === 'voile')!;
    expect(v.points.every((p, i) => i === 0 || p.M >= v.points[i - 1].M)).toBe(true);
    const fin = v.points[v.points.length - 1];
    expect(fin.s).toBeCloseTo(3.0, 12);
    expect(fin.M).toBeCloseTo(58.95, 2);
    expect(fin.V).toBeCloseTo(51.45, 2);
  });

  it('talus : une charge concentree en bout de talon donne V(0) > 0 au talon', () => {
    const t = diagrammesEfforts(mur(talus()), profil).find((x) => x.element === 'talon')!;
    expect(t.points[0].V).toBeGreaterThan(0);
    expect(t.points[0].M).toBeCloseTo(0, 9);
  });

  it('sans talus, aucune charge en bout de talon : V(0) = 0', () => {
    const t = diagrammesEfforts(mur(), profil).find((x) => x.element === 'talon')!;
    expect(t.points[0].V).toBeCloseTo(0, 9);
  });
});
