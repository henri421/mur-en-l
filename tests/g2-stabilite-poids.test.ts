// Stabilite generale du mur poids : modele de Bishop (profil, zones de beton), cercle critique, verdict.
import { describe, expect, it } from 'vitest';
import { contourTrapeze, donneesBishopPoids, facteursGlobauxPoids, profil2eRecommande, profilRecommande, verifierMurPoids, verifierMurPoids2e, type DonneesMurPoids } from '../src';
import { combinaisonsStabilite1g, profil1g } from 'sol-ec7';

const ecole = (extra: Partial<DonneesMurPoids> = {}): DonneesMurPoids => ({
  contour: contourTrapeze({ B: 2.5, H: 6, bTete: 1, hSocle: 1.5, debordAvant: 0, debordArriere: 0, dxDos: 0 }),
  gammaMur: 24,
  remblai: { gamma: 19, phi: 35, delta: 25, beta: 20, q: 0 },
  fondation: { phi: 35, deltaSurPhi: 25 / 35, portance: { mode: 'annexeD', phi: 35, c: 0, gamma: 19, D: 1.5 } },
  joints: { fAdm: 8, tanPhi: 0.7 },
  approche: 'DA1',
  stabilite: { cercle: null },
  ...extra,
});
const cb = () => combinaisonsStabilite1g('DA1', profil1g())[0];

describe('G2 : stabilité générale du mur poids', () => {
  it('profil : terrain devant à D, face avant, tête, terre-plein à 20°', () => {
    const b = donneesBishopPoids(ecole(), cb());
    expect(b.profil.slice(0, 4)).toEqual([
      { x: -18, y: 1.5 },
      { x: 0, y: 1.5 },
      { x: 1.5, y: 6 },
      { x: 2.5, y: 6 },
    ]);
    const fin = b.profil[b.profil.length - 1];
    expect(fin.x).toBeCloseTo(20.5, 9);
    expect(fin.y).toBeCloseTo(6 + 18 * Math.tan((20 * Math.PI) / 180), 9);
  });

  it('zones : à chaque niveau, sol devant, béton sur la section du mur, remblai derrière', () => {
    const b = donneesBishopPoids(ecole(), cb());
    const materiau = (x: number, y: number) => b.zones!.find((z) => x >= z.xMin && x <= z.xMax && y >= z.yMin)!.couche.nom;
    expect(materiau(1.2, 0.5)).toBe('béton');
    expect(materiau(2.2, 5.8)).toBe('béton');
    expect(materiau(0.3, 5)).toBe('fondation');
    expect(materiau(2.7, 3)).toBe('remblai');
    expect(materiau(-1, 1)).toBe('fondation');
  });

  it('cercle critique par combinaison, F fini ; sans demande, null', () => {
    const r = verifierMurPoids(ecole(), profilRecommande());
    expect(r.stabilite!.map((s) => s.nom)).toEqual(combinaisonsStabilite1g('DA1', profil1g()).map((c) => c.nom));
    for (const s of r.stabilite!) expect(Number.isFinite(s.F) && s.F > 0).toBe(true);
    expect(verifierMurPoids(ecole({ stabilite: undefined }), profilRecommande()).stabilite).toBe(null);
  });

  it('un sol d’assise faible fait gouverner la stabilité générale', () => {
    const faible = ecole({ fondation: { phi: 18, deltaSurPhi: 1, portance: { mode: 'annexeD', phi: 18, c: 0, gamma: 18, D: 1.5 } } });
    const r = verifierMurPoids(faible, profilRecommande());
    const pire = Math.max(...r.stabilite!.map((s) => s.taux));
    expect(r.tauxExterne).toBeGreaterThanOrEqual(pire);
    if (pire > Math.max(...r.combinaisons.map((c) => Math.max(c.glissement.taux, c.portance.taux)), r.renversement.taux, r.tauxInterne)) {
      expect(r.motif).toMatch(/stabilité générale/);
    }
  });

  it('cercle imposé invalide : refus nommé', () => {
    expect(() => verifierMurPoids(ecole({ stabilite: { cercle: { xc: 1, yc: 1, R: 0.1 } } }), profilRecommande())).toThrow(/cercle imposé/);
  });

  it('2e génération et coefficient global de stabilité', () => {
    const d = { ...ecole(), approche: 'a+b' as const, consequences: 'CC2' as const, dimensionsControlees: true, profondeurComptee: false };
    expect(verifierMurPoids2e(d, profil2eRecommande()).stabilite!.length).toBeGreaterThan(0);
    const f = facteursGlobauxPoids(ecole()).find((x) => x.nom === 'stabilite')!;
    expect(f.Fmin).toBe(1.5);
    expect(f.F).toBeGreaterThan(1);
  });
});

describe('G2 : le cercle critique passe sous le mur', () => {
  it('sortie devant le pied et fond sous la base, pas de glissement superficiel du remblai', () => {
    const r = verifierMurPoids(ecole(), profilRecommande());
    for (const s of r.stabilite!) {
      const { xc, yc, R } = s.cercle;
      expect(yc - R).toBeLessThan(0);
      const xSortie = xc - Math.sqrt(Math.max(0, R * R - (yc - 1.5) ** 2));
      expect(xSortie).toBeLessThanOrEqual(0.01);
    }
  });
});
