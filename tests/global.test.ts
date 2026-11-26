// Lot G4 : coefficients de securite globaux, methode classique. Attendus calcules a la main
// (Rankine, Ka = 1/3) sur le mur de reference de mur.test.ts. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { facteursGlobaux, profilUnitaire, SEUILS_CLASSIQUES } from '../src/global';
import type { DonneesMur } from '../src/mur';

function mur(): DonneesMur {
  return {
    geometrie: { h: 3.0, eHaut: 0.3, eBas: 0.3, es: 0.4, patin: 0.7, talon: 1.6 },
    gammaBeton: 25,
    remblai: { gamma: 18, phi: 30, q: 10 },
    fondation: { phi: 30, deltaSurPhi: 1, portance: { mode: 'annexeD', phi: 30, c: 0, gamma: 19, D: 0.8 } },
    armatures: { fck: 30, fyk: 500, a: 50, voileArriere: 1340.41, voileAvant: 0, semelleHaut: 1340.41, semelleBas: 1340.41 },
    approche: 'DA2',
  };
}
const F = (nom: string, d = mur()) => facteursGlobaux(d).find((f) => f.nom === nom)!;

describe('G4 : facteurs globaux du mur en L', () => {
  it('profil unitaire : tous les coefficients a 1', () => {
    const valeurs = JSON.stringify(profilUnitaire()).match(/"valeur":[0-9.]+/g)!;
    expect(valeurs.length).toBeGreaterThan(10);
    expect(new Set(valeurs)).toEqual(new Set(['"valeur":1', '"valeur":0']));
  });
  it('renversement : M_stb / M_dst = 208,445 / 58,571 (surcharge non comptee sur le talon)', () => {
    expect(F('renversement').F).toBeCloseTo(208.445 / 58.571, 3);
  });
  it('glissement : V tan φ / H = 134,9 x tan 30° / 46,013', () => {
    expect(F('glissement').F).toBeCloseTo((134.9 * Math.tan(Math.PI / 6)) / 46.013, 3);
  });
  it('portance : F > 1 et taux = Fmin / F ; omise si la portance est saisie en q_Rd', () => {
    const p = F('portance');
    expect(p.F).toBeGreaterThan(1);
    expect(p.taux).toBeCloseTo(2 / p.F, 12);
    const d = mur();
    d.fondation.portance = { mode: 'saisie', qRd: 300 };
    expect(facteursGlobaux(d).map((f) => f.nom)).toEqual(['renversement', 'glissement']);
  });
  it('seuils : valeurs usuelles 2 / 1,5 / 2, verdicts, refus d un seuil nul', () => {
    expect(SEUILS_CLASSIQUES).toEqual({ renversement: 2, glissement: 1.5, portance: 2 });
    const g = facteursGlobaux(mur(), { renversement: 2, glissement: 1.8, portance: 2 });
    expect(g.find((f) => f.nom === 'renversement')!.conforme).toBe(true);
    expect(g.find((f) => f.nom === 'glissement')!.conforme).toBe(false);
    expect(() => facteursGlobaux(mur(), { renversement: 0, glissement: 1.5, portance: 2 })).toThrow();
  });
});
