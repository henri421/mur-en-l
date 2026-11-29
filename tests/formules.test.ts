/**
 * Classeur Excel (fiche 11.3, T5 et T6), mode mixte : le classeur dit la meme chose que le noyau pour
 * les deux types de mur et les deux generations, respecte le gabarit commun, reprend le tranchant du
 * moteur beton commun sans le recrire, et se traduit en anglais.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classeurDeCalcul,
  constatsAffichage,
  definirLangue,
  ecartsDeConcordance,
  verifierGabaritXlsx,
  versClasseur,
  type ClasseurCalcul,
  type GroupeXlsx,
} from 'aedificium-ui';
import { classeurMurEnLDuCalcul, classeurMurPoidsDuCalcul, fichierExcel } from '../app/src/excel';
import { lireSaisiePoids, saisieParDefaut, verifierPoids, type Saisie } from '../app/src/form';
import type { ResultatMurClasseur } from '../src/index';
import { avecBandes, calculer, SAISIES } from './app/_commun';

const INFOS = { titre: 'Mur de soutènement', projet: 'Essai', element: 'Mur M1', date: '2026-11-29' };

// La recherche du cercle de Bishop peut depasser les 5 s par defaut sur une machine chargee.
vi.setConfig({ testTimeout: 60_000 });

afterEach(() => definirLangue('fr'));

const poidsSaisie = (extra: Partial<Saisie> = {}): Saisie => ({
  ...saisieParDefaut(), typeMur: 'poids', phi: '35', deltaDos: '25', beta: '20', q: '0', phiBase: '35', deltaSurPhi: String(25 / 35), gammaBase: '19', D: '1,5', gamma: '19', ...extra,
});

function calculerPoids(s: Saisie) {
  const l = lireSaisiePoids(s);
  if (!l.ok) throw new Error(l.message);
  return { calcul: l.calcul, r: verifierPoids(l.calcul) };
}

const CAS_L: [string, Saisie][] = [
  ...SAISIES,
  ['barres absentes sur le voile', { ...saisieParDefaut(), voileArriere: { diametre: '0', espacement: '150' } }],
  ['non conforme : armatures faibles', { ...saisieParDefaut(), voileArriere: { diametre: '8', espacement: '300' }, semelleBas: { diametre: '8', espacement: '300' } }],
  ['stabilité, recherche du cercle', { ...saisieParDefaut(), stabilite: true, modeCercle: 'recherche' }],
  ['stabilité, cercle imposé, 2e', { ...saisieParDefaut(), generation: '2e', stabilite: true, modeCercle: 'impose', xc: '1', yc: '4', R: '5' }],
  ['méthode classique', { ...saisieParDefaut(), methodeClassique: true }],
  ['talus incliné', { ...saisieParDefaut(), beta: '15', q: '0' }],
  ['butée devant le patin', { ...saisieParDefaut(), butee: '50' }],
  ['bandes, qRd, 2e', avecBandes({ generation: '2e', modePortance: 'saisie' })],
];

const CAS_POIDS: [string, Saisie][] = [
  ['cas d’école', poidsSaisie()],
  ['2e génération', poidsSaisie({ generation: '2e' })],
  ['2e dimensions contrôlées', poidsSaisie({ generation: '2e', dimensionsControlees: true, profondeurComptee: true })],
  ['gradin et surcharge', poidsSaisie({ pHSocle: '1', pDebordArriere: '0,6', pDebordAvant: '0,2', q: '10', beta: '10' })],
  ['qRd', poidsSaisie({ modePortance: 'saisie', qRd: '300' })],
  ['butée', poidsSaisie({ butee: '50' })],
  ['méthode classique', poidsSaisie({ methodeClassique: true })],
  ['non conforme : mur étroit', poidsSaisie({ pB: '1,2', pBTete: '0,5', pHSocle: '0' })],
  ['stabilité, recherche du cercle', poidsSaisie({ stabilite: true, modeCercle: 'recherche' })],
  ['terre-plein irrégulier', poidsSaisie({ beta: '0', terrainPoids: '2 0,5 ; 5 1,5' })],
];

const L = (s: Saisie) => {
  const { calcul, r } = calculer(s);
  return { c: classeurMurEnLDuCalcul(calcul, r, INFOS), r, calcul };
};
const P = (s: Saisie) => {
  const { calcul, r } = calculerPoids(s);
  return { c: classeurMurPoidsDuCalcul(calcul, r, INFOS), r, calcul };
};

function controles(c: ClasseurCalcul): void {
  expect(ecartsDeConcordance(c)).toEqual([]);
  expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
}

describe('mur en L : concordance avec le noyau et gabarit', () => {
  for (const [nom, s] of CAS_L) {
    it(nom, () => {
      const { c, r } = L(s);
      controles(c);
      // Les verifications du renversement et de l'excentricite reprennent le noyau.
      const renv = c.verifications.find((v) => v.nom === 'Renversement');
      expect(renv?.valeurSollicitation).toBe(r.renversement.pivot.M_dst_d);
      expect(renv?.valeurResistance).toBe(r.renversement.pivot.M_stb_d);
      const exc = c.verifications.find((v) => v.nom === 'Excentricité');
      expect(exc?.valeurSollicitation).toBe(Math.abs(r.excentricite.e));
      // Glissement et portance de chaque combinaison : valeurs du noyau.
      r.combinaisons.forEach((k) => {
        const g = c.verifications.find((v) => v.nom === `Glissement · ${k.nom}`);
        expect(g?.valeurSollicitation).toBe(k.glissement.H_d);
        expect(g?.valeurResistance).toBe(k.glissement.R_d);
      });
    });
  }

  it('au moins un cas non conforme, un cas conforme, et chaque branche de portance et de génération', () => {
    const taux = (s: Saisie): number[] => L(s).c.verifications.map((v) => v.valeurSollicitation / v.valeurResistance);
    expect(Math.max(...taux(CAS_L.find(([n]) => n.startsWith('non conforme'))![1]))).toBeGreaterThan(1);
    expect(Math.max(...taux(saisieParDefaut()))).toBeLessThanOrEqual(1);
    const ressources = (s: Saisie): string[] => L(s).c.calcul.flatMap((g) => g.lignes.map((l) => l.nom));
    expect(ressources({ ...saisieParDefaut(), modePortance: 'saisie' })).toContain('k1_R_dp');
    const formuleRdp = (s: Saisie): string | undefined => L(s).c.calcul.flatMap((g) => g.lignes).find((l) => l.nom === 'k1_R_dp')?.formule;
    expect(formuleRdp({ ...saisieParDefaut(), modePortance: 'saisie' })).toBe('k1_B_ef*q_Rd');
    expect(formuleRdp(saisieParDefaut())).toBeUndefined();
    expect(L({ ...saisieParDefaut(), generation: '2e' }).c.calcul.flatMap((g) => g.lignes).find((l) => l.nom === 'k1_B_calc')?.formule).toBe('B_base-0.1');
  });

  it('valeurs figees egales aux resultats du noyau', () => {
    const { c, r } = L(saisieParDefaut());
    const lignes = new Map(c.calcul.flatMap((g) => g.lignes).map((l) => [l.nom, l]));
    r.combinaisons.forEach((k, i) => {
      const p = `k${i + 1}_`;
      expect(lignes.get(`${p}H_d`)?.valeur).toBe(k.glissement.H_d);
      expect(lignes.get(`${p}N_d`)?.valeur).toBe(k.glissement.N_d);
      expect(lignes.get(`${p}H_d`)?.formule).toBeUndefined();
      expect(lignes.get(`${p}voile_M_Rd`)?.valeur).toBe(k.voile.M_Rd);
      expect(lignes.get(`${p}patin_M_Ed`)?.valeur).toBe(k.patin.M_Ed);
      expect(lignes.get(`${p}talon_As`)?.valeur).toBe(k.talon.As);
    });
    expect(lignes.get('W_voile')?.valeur).toBe(r.poids.voile);
    expect(lignes.get('W_voile')?.formule).toBeDefined();
  });

  it('stabilité générale et méthode classique : valeur figée du noyau, puis verdict en formule', () => {
    const { c, r } = L({ ...saisieParDefaut(), stabilite: true, methodeClassique: true });
    const lignes = new Map(c.calcul.flatMap((g) => g.lignes).map((l) => [l.nom, l]));
    r.stabilite!.forEach((s, i) => {
      expect(lignes.get(`s${i + 1}_F`)?.valeur).toBe(s.F);
      expect(lignes.get(`s${i + 1}_F`)?.formule).toBeUndefined();
      expect(lignes.get(`s${i + 1}_R_cercle`)?.valeur).toBe(s.cercle.R);
    });
    for (const f of (r as ResultatMurClasseur).global!) expect(lignes.get(`F_${f.nom}`)?.valeur).toBe(f.F);
    expect(c.verifications.some((v) => v.nom.startsWith('Stabilité générale'))).toBe(true);
    expect(c.verifications.some((v) => v.nom.startsWith('Coefficient global'))).toBe(true);
  });
});

describe('mur en L : le tranchant vient du moteur commun, sans être recrit', () => {
  for (const [nom, s] of [['1re génération', saisieParDefaut()], ['2e génération', { ...saisieParDefaut(), generation: '2e' as const }], ['bandes', avecBandes()]] as [string, Saisie][]) {
    it(nom, () => {
      const { calcul, r } = calculer(s);
      definirLangue('fr');
      const c = classeurMurEnLDuCalcul(calcul, r, INFOS);
      for (const [cle, titre] of [['voile', 'Voile'], ['patin', 'Patin'], ['talon', 'Talon']] as const) {
        let pire = r.combinaisons[0][cle];
        for (const k of r.combinaisons) if (k[cle].tauxTranchant > pire.tauxTranchant) pire = k[cle];
        const chemin = pire.cheminTranchant;
        if (!chemin) continue;
        const liees: Record<string, string> = { f_ck: 'f_ck' };
        if (chemin.donnees.some((d) => d.nom === 'f_yk')) liees.f_yk = 'f_yk';
        const attendu = versClasseur(chemin, { titre: `Tranchant · ${titre} · ${pire.casTranchant}`, prefixe: `vrdc_${cle}_`, liees });
        const groupe = c.calcul.find((g) => g.titre === attendu.calcul.titre);
        expect(groupe, `groupe de ${titre}`).toBeDefined();
        expect((groupe as GroupeXlsx<unknown>).lignes).toEqual(attendu.calcul.lignes);
        expect(c.donnees.find((g) => g.titre === attendu.donnees.titre)?.lignes).toEqual(attendu.donnees.lignes);
        expect(c.verifications).toContainEqual(attendu.verification);
        // la valeur de V_Rd,c du classeur est celle du noyau
        expect(attendu.verification.valeurResistance).toBe(pire.V_Rd_c);
      }
    });
  }
});

describe('mur poids : concordance avec le noyau et gabarit', () => {
  for (const [nom, s] of CAS_POIDS) {
    it(nom, () => {
      const { c, r } = P(s);
      controles(c);
      const renv = c.verifications.find((v) => v.nom === 'Renversement');
      expect(renv?.valeurSollicitation).toBe(r.renversement.M_dst_d);
      expect(renv?.valeurResistance).toBe(r.renversement.M_stb_d);
      r.combinaisons.forEach((k) => {
        const g = c.verifications.find((v) => v.nom === `Glissement · ${k.nom}`);
        expect(g?.valeurSollicitation).toBe(k.glissement.H_d);
        expect(g?.valeurResistance).toBe(k.glissement.R_d);
      });
      if (r.interne) {
        expect(c.verifications.some((v) => v.nom.startsWith('Joint, glissement'))).toBe(true);
        expect(c.verifications.some((v) => v.nom.startsWith('Joint'))).toBe(true);
      }
    });
  }

  it('un cas non conforme et un cas conforme', () => {
    const taux = (s: Saisie): number => Math.max(...P(s).c.verifications.map((v) => v.valeurSollicitation / v.valeurResistance));
    expect(taux(poidsSaisie({ pB: '1,2', pBTete: '0,5', pHSocle: '0' }))).toBeGreaterThan(1);
    expect(taux(poidsSaisie())).toBeLessThanOrEqual(1.5);
  });

  it('valeurs figees egales aux resultats du noyau, poids en formules', () => {
    const { c, r } = P(poidsSaisie());
    const lignes = new Map(c.calcul.flatMap((g) => g.lignes).map((l) => [l.nom, l]));
    expect(lignes.get('W_mur')?.valeur).toBe(r.poids.mur);
    expect(lignes.get('W_mur')?.formule).toBe('gamma_m*A_mur');
    expect(lignes.get('K_a')?.valeur).toBe(r.poussee.K);
    expect(lignes.get('K_a')?.formule).toBeUndefined();
    expect(lignes.get('k1_H_d')?.valeur).toBe(r.combinaisons[0].glissement.H_d);
    expect(lignes.get('jt_e')?.valeur).toBe(r.interne!.traction.e);
  });

  it('résistance de portance nulle (résultante hors de la base) : vérification présente, taux infini', () => {
    for (const extra of [{}, { modePortance: 'saisie' as const, qRd: '300' }]) {
      const { c, r } = P(poidsSaisie({ pB: '0,8', pBTete: '0,3', pHSocle: '0', pH: '8', q: '50', ...extra }));
      expect(r.combinaisons.some((k) => k.portance.R_d === 0)).toBe(true);
      controles(c);
      const v = c.verifications.find((x) => x.nom.startsWith('Portance') && x.valeurResistance === 0);
      expect(v).toBeDefined();
      expect(v!.valeurSollicitation).toBeGreaterThan(0);
    }
  });

  it('résistance de portance en formule seulement en q_Rd', () => {
    const f = (s: Saisie): string | undefined => P(s).c.calcul.flatMap((g) => g.lignes).find((l) => l.nom === 'k1_R_dp')?.formule;
    expect(f(poidsSaisie({ modePortance: 'saisie', qRd: '300' }))).toBe('k1_B_ef*q_Rd');
    expect(f(poidsSaisie())).toBeUndefined();
  });
});

/** Tous les textes d'un classeur : groupes, grandeurs, valeurs de texte, noms de verification, clauses. */
function textesDe(c: ClasseurCalcul): string[] {
  return [
    ...c.donnees.flatMap((g) => [g.titre, ...g.lignes.flatMap((l) => [l.grandeur, ...(typeof l.valeur === 'string' ? [l.valeur] : []), ...(l.source ? [l.source] : [])])]),
    ...c.calcul.flatMap((g) => [g.titre, ...g.lignes.flatMap((l) => [l.grandeur, ...(l.clause ? [l.clause] : [])])]),
    ...c.verifications.flatMap((v) => [v.nom, ...(v.clause ? [v.clause] : [])]),
  ];
}

describe('classeur en anglais', () => {
  const cas: [string, () => { c: ClasseurCalcul }][] = [
    ['mur en L 1re, stabilité, méthode classique, bandes', () => {
      const s = { ...avecBandes(), stabilite: true, methodeClassique: true };
      return { c: L(s).c };
    }],
    ['mur en L 2e', () => ({ c: L({ ...saisieParDefaut(), generation: '2e' }).c })],
    ['mur poids 1re, joints, méthode classique', () => ({ c: P(poidsSaisie({ methodeClassique: true })).c })],
    ['mur poids 2e', () => ({ c: P(poidsSaisie({ generation: '2e' })).c })],
  ];
  for (const [nom, faire] of cas) {
    it(nom, () => {
      definirLangue('fr');
      const fr = faire().c;
      definirLangue('en');
      const en = faire().c;
      controles(en);
      const tFr = textesDe(fr);
      const tEn = textesDe(en);
      expect(tEn.length).toBe(tFr.length);
      // aucun titre ni libelle n'est reste en francais : chaque texte differe de son homologue francais
      // (sauf les valeurs neutres, comme DA1 ou une classe de consequences)
      const restes = tEn.filter((t, i) => t === tFr[i] && /[A-Za-zÀ-ÿ]{4,}/.test(t) && !/^(DA\d|CC\d|\(.\)|\d|variable$|Moment$|Sections · |Coefficient C_Rd|F ≥ Fmin)/.test(t));
      expect(restes).toEqual([]);
      // « Coefficient C_Rd,c » est le libelle du moteur beton commun (symbole C_Rd,c), pas un texte du classeur
      expect(constatsAffichage(tEn.filter((t) => !t.includes('C_Rd')).join(' | '), { langue: 'en' })).toEqual([]);
      // en anglais, la structure du classeur est celle du francais
      expect(en.calcul.map((g) => g.lignes.map((l) => l.nom))).toEqual(fr.calcul.map((g) => g.lignes.map((l) => l.nom)));
    });
  }
});

describe('fichier', () => {
  it('nom sans espace ni accent, octets valides', () => {
    const { c } = L(saisieParDefaut());
    const f = fichierExcel(c, 'L', '1re');
    expect(f.nom).toMatch(/^mur-en-l_Mur-M1_L-1re_2026-11-29\.xlsx$/);
    expect(verifierGabaritXlsx(f.octets)).toEqual([]);
  });
});
