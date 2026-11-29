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

describe('profil de la 2e generation : valeurs de sol-ec7', () => {
  it('memes k_F, k_M, k_R et coefficients, valeurs et sources (sans gamma_cu)', () => {
    const { gCuM2: _cu, ...attendu } = profil2g();
    expect(profil2eRecommande()).toEqual(attendu);
  });
  it('gamma_R;N et gamma_R;T citent le tableau 5.2 de l EN 1997-3:2025', () => {
    expect(profil2eRecommande().gRN.source).toMatch(/EN 1997-3:2025, tableau 5\.2/);
    expect(profil2eRecommande().gRT.source).toMatch(/EN 1997-3:2025, tableau 5\.2/);
  });
});
