/**
 * Coefficients de securite globaux, methode classique (hors Eurocode), lot G4.
 *
 * Le mur est recalcule avec le profil de 1re generation dont tous les coefficients
 * partiels valent 1 : chaque taux devient moteur / resistant en valeurs caracteristiques,
 * et F = 1 / taux. Renversement autour de l'arete du patin (M_stb / M_dst), glissement
 * sur la base (R / H), portance sur B' (B' q_u / V, cas le plus charge). La portance
 * saisie en q_Rd (valeur de calcul) n'a pas de F global : elle est omise.
 */
import { ec2Recommended } from 'beton-ec2';
import { profilRecommande, type ProfilMur } from './profil';
import { combinaisonsStabilite1g, profil1g, type CombinaisonStabilite } from 'sol-ec7';
import { verifierMur, type DonneesMur, type DonneesMur2e } from './mur';
import { stabiliteCombinaison } from './stabilite';
import { verifierMurPoids, type DonneesMurPoids, type DonneesMurPoids2e } from './poids';
import { stabilitePoidsCombinaison } from './stabilitePoids';

export type NomGlobal = 'renversement' | 'glissement' | 'portance' | 'stabilite';

export interface FacteurGlobal {
  nom: NomGlobal;
  F: number;
  Fmin: number;
  /** Fmin / F : au-dela de 1, le seuil n'est pas atteint. */
  taux: number;
  conforme: boolean;
}

/** Seuils des trois verifications de base ; celui de la stabilite generale est facultatif (1,5 par defaut). */
export type SeuilsGlobaux = Record<'renversement' | 'glissement' | 'portance', number> & { stabilite?: number };

/** Seuils usuels de la methode classique pour un mur en L. */
export const SEUILS_CLASSIQUES: SeuilsGlobaux = { renversement: 2, glissement: 1.5, portance: 2 };

const unitaire = (o: unknown): unknown =>
  Array.isArray(o)
    ? o.map(unitaire)
    : o !== null && typeof o === 'object'
      ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'valeur' && typeof v === 'number' ? (v === 0 ? 0 : 1) : unitaire(v)]))
      : o;

/** Profil de 1re generation a coefficients partiels unitaires ; un coefficient nul (action variable favorable) reste nul. */
export function profilUnitaire(): ProfilMur {
  const un = (o: unknown): unknown =>
    Array.isArray(o)
      ? o.map(un)
      : o !== null && typeof o === 'object'
        ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'valeur' && typeof v === 'number' ? (v === 0 ? 0 : 1) : un(v)]))
        : o;
  return { ...(un(profilRecommande()) as ProfilMur), nom: 'coefficients unitaires (méthode classique)' };
}

export function facteursGlobaux(d: DonneesMur | DonneesMur2e, seuils: SeuilsGlobaux = SEUILS_CLASSIQUES): FacteurGlobal[] {
  const seuilStabilite = seuils.stabilite ?? 1.5;
  if (d.stabilite && !(seuilStabilite > 0)) throw new Error(`Le seuil global de la stabilité générale doit être strictement positif ; valeur saisie : ${seuilStabilite}.`);
  for (const nom of ['renversement', 'glissement', 'portance'] as const) {
    if (!(seuils[nom] > 0)) throw new Error(`Le seuil global du ${nom} doit être strictement positif ; valeur saisie : ${seuils[nom]}.`);
  }
  const r = verifierMur({ ...d, approche: 'DA1' } as DonneesMur, profilUnitaire(), ec2Recommended());
  const max = (f: (c: (typeof r.combinaisons)[number]) => number): number => Math.max(...r.combinaisons.map(f));
  const brut: [NomGlobal, number][] = [
    ['renversement', r.renversement.taux],
    ['glissement', max((c) => c.glissement.taux)],
  ];
  if (d.fondation.portance.mode === 'annexeD') brut.push(['portance', max((c) => c.portance.taux)]);
  const facteurs: FacteurGlobal[] = brut.map(([nom, t]) => {
    const F = t > 0 ? 1 / t : Infinity;
    const taux = seuils[nom as 'renversement'] / F;
    return { nom, F, Fmin: seuils[nom as 'renversement'], taux, conforme: taux <= 1 };
  });
  if (d.stabilite) {
    // Stabilite generale : combinaison DA1 a coefficients unitaires (un coefficient nul reste nul).
    const cb = unitaire(combinaisonsStabilite1g('DA1', profil1g())[0]) as CombinaisonStabilite;
    const F = stabiliteCombinaison({ ...d, approche: 'DA1' } as DonneesMur, cb, d.stabilite.cercle).F;
    facteurs.push({ nom: 'stabilite', F, Fmin: seuilStabilite, taux: seuilStabilite / F, conforme: seuilStabilite / F <= 1 });
  }
  return facteurs;
}

/**
 * Coefficients globaux du mur poids (lot G2) : meme principe, profil unitaire. Renversement
 * M_stb / M_dst autour du pied, glissement R / H, portance B' q_u / V (cas le plus charge).
 */
export function facteursGlobauxPoids(d: DonneesMurPoids | DonneesMurPoids2e, seuils: SeuilsGlobaux = SEUILS_CLASSIQUES): FacteurGlobal[] {
  for (const nom of ['renversement', 'glissement', 'portance'] as const) {
    if (!(seuils[nom] > 0)) throw new Error(`Le seuil global du ${nom} doit être strictement positif ; valeur saisie : ${seuils[nom]}.`);
  }
  const { stabilite: _s, ...sansStabilite } = d;
  void _s;
  const r = verifierMurPoids({ ...sansStabilite, approche: 'DA1' } as DonneesMurPoids, profilUnitaire());
  const max = (f: (c: (typeof r.combinaisons)[number]) => number): number => Math.max(...r.combinaisons.map(f));
  const brut: [NomGlobal, number][] = [
    ['renversement', r.renversement.taux],
    ['glissement', max((c) => c.glissement.taux)],
  ];
  if (d.fondation.portance.mode === 'annexeD') brut.push(['portance', max((c) => c.portance.taux)]);
  const facteurs = brut.map(([nom, t]): FacteurGlobal => {
    const F = t > 0 ? 1 / t : Infinity;
    const taux = seuils[nom as 'renversement'] / F;
    return { nom, F, Fmin: seuils[nom as 'renversement'], taux, conforme: taux <= 1 };
  });
  if (d.stabilite) {
    const seuil = seuils.stabilite ?? 1.5;
    const cb = unitaire(combinaisonsStabilite1g('DA1', profil1g())[0]) as CombinaisonStabilite;
    const F = stabilitePoidsCombinaison(d, cb, d.stabilite.cercle).F;
    facteurs.push({ nom: 'stabilite', F, Fmin: seuil, taux: seuil / F, conforme: seuil / F <= 1 });
  }
  return facteurs;
}
