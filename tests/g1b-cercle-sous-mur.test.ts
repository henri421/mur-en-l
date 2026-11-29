// Mur en L sous un talus sans cohesion : le cercle critique sort devant le patin et passe sous le mur,
// au lieu d'un glissement superficiel du remblai (F -> tan φ / tan β).
import { describe, expect, it } from 'vitest';
import { profilRecommande } from '../src/profil';
import { verifierMur, type DonneesMur } from '../src/mur';

const d: DonneesMur = {
  geometrie: { h: 4.0, eHaut: 0.7, eBas: 0.7, es: 0.7, patin: 1.5, talon: 2.8 },
  gammaBeton: 25,
  remblai: { gamma: 19, phi: 35, q: 0, beta: 25 },
  fondation: { phi: 35, deltaSurPhi: 2 / 3, portance: { mode: 'annexeD', phi: 35, c: 0, gamma: 18, D: 0.7 } },
  armatures: { fck: 30, fyk: 500, a: 50, voileArriere: 3000, voileAvant: 0, semelleHaut: 3000, semelleBas: 3000 },
  approche: 'DA1',
  stabilite: { cercle: null },
};

describe('G1b : cercle critique du mur en L sous le mur', () => {
  it('sortie devant le patin, fond sous la semelle', () => {
    const r = verifierMur(d, profilRecommande());
    for (const s of r.stabilite!) {
      const { xc, yc, R } = s.cercle;
      expect(yc - R).toBeLessThan(0);
      expect(xc - Math.sqrt(Math.max(0, R * R - (yc - 0.7) ** 2))).toBeLessThanOrEqual(0.01);
    }
  }, 20000);
});
