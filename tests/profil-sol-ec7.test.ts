// Les coefficients partiels de la 1re generation viennent de sol-ec7 (fiche V0, moteur par domaine).
import { describe, expect, it } from 'vitest';
import { combinaisons1g, profil1g, profil2g } from 'sol-ec7';
import { combinaisons, profilRecommande, type Approche } from '../src/profil';
import { profil2eRecommande } from '../src/profil2e';

const sansCu = <T extends object>(j: T): Omit<T, 'gCu'> => {
  const { gCu: _cu, ...reste } = j as T & { gCu?: unknown };
  return reste;
};

describe('profil de la 1re generation : valeurs de sol-ec7', () => {
  it('memes jeux EQU, A, M et R, valeurs et sources', () => {
    const p = profilRecommande();
    const s = profil1g();
    expect(p.EQU).toEqual({ actions: s.EQU.actions, sol: sansCu(s.EQU.sol) });
    for (const k of ['A1', 'A2', 'R1', 'R2', 'R3'] as const) expect(p[k]).toEqual(s[k]);
    for (const k of ['M1', 'M2'] as const) expect(p[k]).toEqual(sansCu(s[k]));
  });

  for (const a of ['DA1', 'DA2', 'DA3'] as Approche[]) {
    it(`${a} : memes combinaisons que combinaisons1g`, () => {
      const m = combinaisons(a, profilRecommande());
      const s = combinaisons1g(a, profil1g());
      expect(m.map((c) => ({ ...c, sol: c.sol }))).toEqual(s.map((c) => ({ ...c, sol: sansCu(c.sol) })));
    });
  }
});

describe('profil de la 2e generation : memes valeurs que sol-ec7', () => {
  // Les sources different pour gamma_R;N et gamma_R;T (EN 1997-3:2025 tableau 7.2 ici, 5.2 dans
  // sol-ec7) : question normative ouverte, consignee dans la fiche V0. Seules les valeurs sont liees.
  const valeurs = (o: unknown): unknown =>
    o !== null && typeof o === 'object'
      ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'source' && k !== 'nom' && k !== 'date').map(([k, v]) => [k, valeurs(v)]))
      : o;
  it('k_F, k_M, k_R et coefficients (sans gamma_cu)', () => {
    const { gCuM2: _cu, ...s } = profil2g();
    expect(valeurs(profil2eRecommande())).toEqual(valeurs(s));
  });
});
