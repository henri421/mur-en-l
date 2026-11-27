// Lot G1a : remblai incline (Rankine, poussee parallele au talus sur l'ecran virtuel) et butee
// facultative devant le patin. Attendus calcules a la main (mur en L classique : voile 6,0 m,
// semelle 5,0 x 0,7 m, talus 15°). A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { kaRankine, kaRankineIncline, phiCalcul } from '../src/sol';
import { profilRecommande } from '../src/profil';
import { profil2eRecommande } from '../src/profil2e';
import { verifierMur, verifierMur2e, type DonneesMur } from '../src/mur';
import { facteursGlobaux } from '../src/global';

const RAD = Math.PI / 180;
function mur(beta: number | undefined, butee: number | undefined): DonneesMur {
  return {
    geometrie: { h: 6.0, eHaut: 0.7, eBas: 0.7, es: 0.7, patin: 1.5, talon: 2.8 },
    gammaBeton: 25,
    remblai: { gamma: 19, phi: 30, q: 0, ...(beta === undefined ? {} : { beta }) },
    fondation: { phi: 25, deltaSurPhi: 2 / 3, portance: { mode: 'annexeD', phi: 25, c: 0, gamma: 18, D: 0.7 }, ...(butee === undefined ? {} : { butee }) },
    armatures: { fck: 30, fyk: 500, a: 50, voileArriere: 3000, voileAvant: 0, semelleHaut: 3000, semelleBas: 3000 },
    approche: 'DA1',
  };
}
const F = (d: DonneesMur, nom: string) => facteursGlobaux(d).find((f) => f.nom === nom)!.F;

// Calcul a la main : K' = 0,38611 ; ecran virtuel H' = 6,7 + 2,8 tan 15° = 7,4503 m ;
// Pa = ½ K' γ H'² cos β = 196,660 (parallele au talus), Ph = 189,959, Pv = 50,899 en x = B = 5,0 ;
// coin de talus sur le talon W4 = ½ 2,8² tan 15° 19 = 19,957 en x = 4,0667 ;
// butee Pp = ½ Kp(25°) 18 0,7² = 10,866 a 0,7/3 ; δ = 2/3 25°.
const Ph = 189.9592404854289;
const Pv = 50.8994250829001;
const Pp = 10.865855496557048;
const sommeW = 87.5 + 105 + 319.2 + 19.956855852270017;
const Mstb = 87.5 * 2.5 + 105 * 1.85 + 319.2 * 3.6 + 19.956855852270017 * (1.5 + 0.7 + (2 / 3) * 2.8) + Pv * 5;
const Mdst = (Ph * 7.450257738807144) / 3;

describe('G1a : coefficient de Rankine pour un remblai incline', () => {
  it('K = cos β (cos β − √(cos²β − cos²φ)) / (cos β + √(…)) / cos β : 0,38611 pour φ 30°, β 15° ; β = 0 redonne Rankine', () => {
    expect(kaRankineIncline(30 * RAD, 15 * RAD)).toBeCloseTo(0.3861061, 6);
    expect(kaRankineIncline(phiCalcul(32, 1), 0)).toBeCloseTo(kaRankine(phiCalcul(32, 1)), 12);
  });
});

describe('G1a : facteurs globaux du mur a talus', () => {
  it('avec butee complete : renversement 4,028 ; glissement 0,975', () => {
    expect(F(mur(15, 1), 'renversement')).toBeCloseTo((Mstb + (Pp * 0.7) / 3) / Mdst, 3);
    expect(F(mur(15, 1), 'glissement')).toBeCloseTo(((sommeW + Pv) * Math.tan((50 / 3) * RAD) + Pp) / Ph, 3);
  });
  it('sans butee : renversement et glissement sans Pp ; butee absente = 0', () => {
    expect(F(mur(15, 0), 'renversement')).toBeCloseTo(Mstb / Mdst, 3);
    expect(F(mur(15, 0), 'glissement')).toBeCloseTo(((sommeW + Pv) * Math.tan((50 / 3) * RAD)) / Ph, 3);
    expect(F(mur(15, undefined), 'glissement')).toBeCloseTo(F(mur(15, 0), 'glissement'), 12);
  });
});

describe('G1a : compatibilite et refus', () => {
  it('β absent ou nul, butee absente ou nulle : resultat identique a l outil actuel', () => {
    const p = profilRecommande();
    expect(verifierMur(mur(0, 0), p)).toEqual(verifierMur(mur(undefined, undefined), p));
  });
  it('le talus augmente la poussee de calcul, en 1re et en 2e generation', () => {
    const p = profilRecommande();
    expect(verifierMur(mur(15, 0), p).combinaisons[0].glissement.H_d).toBeGreaterThan(verifierMur(mur(0, 0), p).combinaisons[0].glissement.H_d);
    const deux = (beta: number) => verifierMur2e({ ...mur(beta, 0), approche: 'a+b', consequences: 'CC2', dimensionsControlees: false, profondeurComptee: false, Dlower: 20 }, profil2eRecommande());
    expect(deux(15).combinaisons[0].glissement.H_d).toBeGreaterThan(deux(0).combinaisons[0].glissement.H_d);
  });
  it('refus : β negatif ou >= φ, talus avec charges en bande ou part de Ka < 1, butee hors de [0 ; 1] ou sans annexe D', () => {
    const p = profilRecommande();
    const refuse = (d: DonneesMur) => expect(() => verifierMur(d, p)).toThrow();
    refuse(mur(-5, 0));
    refuse(mur(30, 0));
    refuse({ ...mur(15, 0), remblai: { ...mur(15, 0).remblai, charges: [{ nature: 'Q', q: 10, distance: 1, largeur: 1 }] } });
    refuse({ ...mur(15, 0), remblai: { ...mur(15, 0).remblai, partKa: 0.5 } });
    refuse(mur(0, 1.5));
    refuse({ ...mur(0, 0.5), fondation: { phi: 25, deltaSurPhi: 2 / 3, portance: { mode: 'saisie', qRd: 300 }, butee: 0.5 } });
  });
});
