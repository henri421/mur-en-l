/**
 * Coefficients partiels du mur en L : jeux A, M et R de l'EN 1997-1:2004,
 * annexe A, et leur assemblage en approches de calcul (§2.4.7.3.4).
 *
 * Valeurs RECOMMANDEES, que l'annexe nationale peut modifier. Chaque valeur
 * porte sa source ; une valeur sans source bloque le calcul.
 *
 * Grandeurs sans dimension.
 */

import type { ValeurSourcee } from 'equilibre-statique';
import { profil1g, type JeuSol as JeuSolEc7 } from 'sol-ec7';

export type { ValeurSourcee };

/** Jeu d'actions : permanentes et variable, defavorables et favorables. */
export interface JeuActions {
  gG_dst: ValeurSourcee;
  gG_stb: ValeurSourcee;
  gQ_dst: ValeurSourcee;
  /** Une action variable favorable n'est pas prise : 0. */
  gQ_stb: ValeurSourcee;
}

/** Jeu de materiaux : tan phi' et c' sont divises par ces coefficients. */
export interface JeuSol {
  gPhi: ValeurSourcee;
  gC: ValeurSourcee;
}

/** Jeu de resistances de la fondation superficielle (tableau A.5). */
export interface JeuResistance {
  gRv: ValeurSourcee;
  gRh: ValeurSourcee;
}

export interface ProfilMur {
  nom: string;
  date: string;
  /** Renversement : tableaux A.1 et A.2. */
  EQU: { actions: JeuActions; sol: JeuSol };
  A1: JeuActions;
  A2: JeuActions;
  M1: JeuSol;
  M2: JeuSol;
  R1: JeuResistance;
  R2: JeuResistance;
  R3: JeuResistance;
}

export type Approche = 'DA1' | 'DA2' | 'DA3';

/** Une combinaison a verifier, coefficients resolus. */
export interface Combinaison {
  nom: string;
  /** Terres et surcharge du remblai, transmises par le sol. */
  geotechnique: JeuActions;
  /** Poids du beton. Differe du precedent en DA3 seulement. */
  structure: JeuActions;
  sol: JeuSol;
  resistance: JeuResistance;
}

/** Jeu de materiaux sans gamma_cu : le mur ne traite pas de sol en conditions non drainees. */
function sol(j: JeuSolEc7): JeuSol {
  return { gPhi: j.gPhi, gC: j.gC };
}

/**
 * Valeurs recommandees de l'EN 1997-1:2004, annexe A, prises dans le moteur geotechnique commun
 * (sol-ec7, `profil1g`) : une seule source pour les jeux EQU, A, M et R de la suite.
 */
export function profilRecommande(): ProfilMur {
  const p = profil1g();
  return {
    nom: p.nom,
    date: p.date,
    EQU: { actions: p.EQU.actions, sol: sol(p.EQU.sol) },
    A1: p.A1,
    A2: p.A2,
    M1: sol(p.M1),
    M2: sol(p.M2),
    R1: p.R1,
    R2: p.R2,
    R3: p.R3,
  };
}

/** Leve en nommant la premiere valeur non numerique ou sans source. */
export function verifierProfil(p: ProfilMur): void {
  const jeux: [string, object][] = [
    ['EQU actions', p.EQU.actions], ['EQU sol', p.EQU.sol],
    ['A1', p.A1], ['A2', p.A2], ['M1', p.M1], ['M2', p.M2], ['R1', p.R1], ['R2', p.R2], ['R3', p.R3],
  ];
  for (const [nom, j] of jeux) {
    for (const [cle, v] of Object.entries(j) as [string, ValeurSourcee][]) {
      if (!Number.isFinite(v.valeur) || v.valeur < 0) throw new Error(`Profil : ${cle} (${nom}) n'est pas un nombre positif.`);
      if (v.source.trim() === '') throw new Error(`Profil : ${cle} (${nom}) n'a pas de source ; une valeur sans provenance bloque le calcul.`);
    }
  }
}

/**
 * Les combinaisons d'une approche, EN 1997-1 §2.4.7.3.4.
 *
 * DA3 : A1 sur les actions de structure (poids du beton) et A2 sur les actions
 * geotechniques (terres, et surcharge du remblai, qui agit a travers le sol).
 */
export function combinaisons(approche: Approche, p: ProfilMur): Combinaison[] {
  if (approche === 'DA1') {
    return [
      { nom: 'DA1-1', geotechnique: p.A1, structure: p.A1, sol: p.M1, resistance: p.R1 },
      { nom: 'DA1-2', geotechnique: p.A2, structure: p.A2, sol: p.M2, resistance: p.R1 },
    ];
  }
  if (approche === 'DA2') return [{ nom: 'DA2', geotechnique: p.A1, structure: p.A1, sol: p.M1, resistance: p.R2 }];
  return [{ nom: 'DA3', geotechnique: p.A2, structure: p.A1, sol: p.M2, resistance: p.R3 }];
}
