/**
 * La saisie, en chaines, et sa conversion en donnees du noyau. PUR.
 *
 * UNE SEULE saisie pour les deux generations : basculer de l'une a l'autre ne
 * change que la generation, jamais les valeurs saisies. Les champs propres a
 * une generation (approche en 1re, consequences et D_lower en 2e) sont
 * conserves quand l'autre est active, simplement ignores.
 */

import { langueCourante, lireAnnexe, lireNombre, type AnnexeNationale } from 'aedificium-ui';
import { normeEc2De, profilMurDe } from './annexe';
import {
  contourTrapeze,
  diagrammesEfforts,
  diagrammesEfforts2e,
  facteursGlobaux,
  facteursGlobauxPoids,
  profil2eRecommande,
  verifierMur,
  verifierMur2e,
  verifierMurPoids,
  verifierMurPoids2e,
} from '../../src/index';
import type { DiagrammeElement, DonneesMurPoids, DonneesMurPoids2e, FacteurGlobal, ResultatMur, ResultatMurPoids, SeuilsGlobaux } from '../../src/index';
import { phrase, textes } from './textes';

export type Generation = '1re' | '2e';
export type Approche1 = 'DA1' | 'DA2' | 'DA3';
export type Approche2 = 'a+b' | 'c' | 'd';
export type ClasseConsequences = 'CC1' | 'CC2' | 'CC3';
export type ModePortance = 'annexeD' | 'saisie';
export type ModeCercle = 'recherche' | 'impose';

/** Armature saisie en barres : diametre et espacement, convertis par `aireParMetre`. */
export interface ArmatureSaisie {
  diametre: string;
  espacement: string;
  /** Saisie au choix : barres (defaut, diametre et espacement) ou aire directe. Absent : barres. */
  mode?: 'barres' | 'aire';
  /** Aire par metre saisie directement (mm2/m), lue seulement en mode `aire`. */
  aire?: string;
}

/** Diametres courants des barres (mm) ; 0 : nappe absente. */
export const DIAMETRES_COURANTS: readonly number[] = [6, 8, 10, 12, 14, 16, 20, 25, 32, 40];

/** Une charge repartie de largeur finie, telle que saisie. */
export interface BandeSaisie {
  nature: 'G' | 'Q';
  q: string;
  distance: string;
  largeur: string;
}

export type TypeMur = 'L' | 'poids';

export interface Saisie {
  generation: Generation;
  /** Mur en L (beton arme) ou mur poids (lot G2). */
  typeMur: TypeMur;
  /** Mur poids : forme parametree (m), poids volumique (kN/m3), frottement sur le dos (degres). */
  pB: string;
  pH: string;
  pBTete: string;
  pHSocle: string;
  pDebordAvant: string;
  pDebordArriere: string;
  pDxDos: string;
  gammaMur: string;
  deltaDos: string;
  /** Joints : contrainte admissible (MPa), tan phi, seuil de glissement. */
  fAdm: string;
  tanPhiJoint: string;
  FminJoint: string;
  /** Terre-plein irregulier du mur poids : « dx z ; dx z », derriere l'angle arriere de la tete ; vide si plan. */
  terrainPoids: string;
  /** Coefficients globaux facultatifs, methode classique (lot G4). */
  methodeClassique: boolean;
  FminRenversement: string;
  FminGlissement: string;
  FminPortance: string;
  approche1: Approche1;
  /** Annexe nationale de la 1re generation (lot E). */
  annexe: AnnexeNationale;
  approche2: Approche2;
  consequences: ClasseConsequences;
  dimensionsControlees: boolean;
  profondeurComptee: boolean;
  Dlower: string;
  h: string;
  eHaut: string;
  eBas: string;
  es: string;
  patin: string;
  talon: string;
  gammaBeton: string;
  gamma: string;
  phi: string;
  q: string;
  /** Part de K_a en %, le reste en K_0. */
  partKa: string;
  /** Inclinaison du talus (degres), 0 pour un terre-plein horizontal. */
  beta: string;
  bandes: BandeSaisie[];
  phiBase: string;
  deltaSurPhi: string;
  modePortance: ModePortance;
  qRd: string;
  c: string;
  gammaBase: string;
  D: string;
  /** Part de la butee de Rankine devant le patin (%), 0 pour l'ignorer. */
  butee: string;
  /** Stabilite generale par cercle de Bishop. */
  stabilite: boolean;
  modeCercle: ModeCercle;
  xc: string;
  yc: string;
  R: string;
  fck: string;
  fyk: string;
  a: string;
  voileArriere: ArmatureSaisie;
  voileAvant: ArmatureSaisie;
  semelleHaut: ArmatureSaisie;
  semelleBas: ArmatureSaisie;
}

export function saisieParDefaut(): Saisie {
  return {
    generation: '1re',
    typeMur: 'L',
    pB: '2,5',
    pH: '6',
    pBTete: '1',
    pHSocle: '1,5',
    pDebordAvant: '0',
    pDebordArriere: '0',
    pDxDos: '0',
    gammaMur: '24',
    deltaDos: '20',
    fAdm: '8',
    tanPhiJoint: '0,7',
    FminJoint: '1,5',
    terrainPoids: '',
    methodeClassique: false,
    FminRenversement: '2',
    FminGlissement: '1,5',
    FminPortance: '2',
    approche1: 'DA1',
    annexe: 'recommande',
    approche2: 'a+b',
    consequences: 'CC2',
    dimensionsControlees: false,
    profondeurComptee: false,
    Dlower: '20',
    h: '3',
    eHaut: '0,3',
    eBas: '0,3',
    es: '0,4',
    patin: '0,7',
    talon: '1,6',
    gammaBeton: '25',
    gamma: '18',
    phi: '30',
    q: '10',
    partKa: '100',
    beta: '0',
    bandes: [],
    phiBase: '30',
    deltaSurPhi: '1',
    modePortance: 'annexeD',
    qRd: '250',
    c: '0',
    gammaBase: '19',
    D: '0,8',
    butee: '0',
    stabilite: false,
    modeCercle: 'recherche',
    xc: '',
    yc: '',
    R: '',
    fck: '30',
    fyk: '500',
    a: '50',
    voileArriere: { diametre: '16', espacement: '150' },
    voileAvant: { diametre: '0', espacement: '150' },
    semelleHaut: { diametre: '16', espacement: '150' },
    semelleBas: { diametre: '16', espacement: '150' },
  };
}

type Donnees1re = Parameters<typeof verifierMur>[0];
type Donnees2e = Parameters<typeof verifierMur2e>[0];

/** La saisie en barres, pour l'affichage : le noyau ne connait que les aires. */
export type Barres = Record<'voileArriere' | 'voileAvant' | 'semelleHaut' | 'semelleBas', ArmatureSaisie>;

export type Calcul =
  | { generation: '1re'; donnees: Donnees1re; barres: Barres; annexe: AnnexeNationale; global: SeuilsGlobaux | null }
  | { generation: '2e'; donnees: Donnees2e; barres: Barres; global: SeuilsGlobaux | null };

export type Lecture = { ok: true; calcul: Calcul } | { ok: false; message: string };

/** Resultat du noyau, avec les facteurs globaux quand la methode classique est active. */
export type Resultat = ResultatMur & { global: FacteurGlobal[] | null };

/** Ce que le rendu accepte : un resultat du noyau, avec ou sans facteurs globaux. */
export type ResultatAffiche = ResultatMur & { global?: FacteurGlobal[] | null };

/** Longueur d'acier par metre : pi d2 / 4 x 1000 / e. */
export function aireParMetre(diametre: number, espacement: number): number {
  return (Math.PI * diametre * diametre * 1000) / (4 * espacement);
}

class Refus extends Error {}

/** Libelle de champ dans la langue courante. */
function champ(fr: string, en: string): string {
  return langueCourante() === 'en' ? en : fr;
}

/** Lit un nombre, ou refuse en nommant le champ. */
function nb(brut: string, libelle: string): number {
  const v = lireNombre(brut);
  if (v === null) throw new Refus(textes().messages.nombreAttendu(libelle, brut));
  return v;
}

function aireDe(a: ArmatureSaisie, libelle: string): number {
  if (a.mode === 'aire') {
    const nomAire = `${libelle}${champ('.aire', '.area')}`;
    const aire = nb(a.aire ?? '', nomAire);
    if (aire < 0) throw new Refus(textes().messages.positifAttendu(nomAire, a.aire ?? ''));
    return aire;
  }
  const nomDiametre = `${libelle}${champ('.diametre', '.diameter')}`;
  const nomEspacement = `${libelle}${champ('.espacement', '.spacing')}`;
  const diametre = nb(a.diametre, nomDiametre);
  if (diametre === 0) return 0;
  if (!DIAMETRES_COURANTS.includes(diametre)) throw new Refus(textes().messages.diametreCourant(nomDiametre, a.diametre));
  const espacement = nb(a.espacement, nomEspacement);
  if (espacement <= 0) throw new Refus(textes().messages.positifAttendu(nomEspacement, a.espacement));
  return aireParMetre(diametre, espacement);
}

/** Les trois seuils globaux, lus seulement si la methode classique est active. */
function seuilsGlobauxOu(s: Saisie): SeuilsGlobaux | null {
  if (!s.methodeClassique) return null;
  const seuil = (brut: string, libelle: string): number => {
    const v = nb(brut, libelle);
    if (v <= 0) throw new Refus(textes().messages.positifAttendu(libelle, brut));
    return v;
  };
  return {
    renversement: seuil(s.FminRenversement, champ('F requis, renversement', 'Required F, overturning')),
    glissement: seuil(s.FminGlissement, champ('F requis, glissement', 'Required F, sliding')),
    portance: seuil(s.FminPortance, champ('F requis, portance', 'Required F, bearing')),
  };
}

/** Convertit la saisie ; refuse en nommant le premier champ illisible. */
export function lireSaisie(s: Saisie): Lecture {
  try {
    const generation: Generation = s.generation === '2e' ? '2e' : '1re';

    const geometrie = {
      h: nb(s.h, 'h'),
      eHaut: nb(s.eHaut, 'e_haut'),
      eBas: nb(s.eBas, 'e_bas'),
      es: nb(s.es, 'e_s'),
      patin: nb(s.patin, champ('patin', 'toe')),
      talon: nb(s.talon, champ('talon', 'heel')),
    };
    const gammaBeton = nb(s.gammaBeton, champ('γ_béton', 'γ_concrete'));

    const gamma = nb(s.gamma, 'γ');
    const phi = nb(s.phi, "φ'_k");
    const q = nb(s.q, 'q');
    const partKa = nb(s.partKa, 'K_a') / 100;
    const beta = nb(s.beta, champ('inclinaison du talus β', 'slope inclination β'));
    const butee = nb(s.butee, champ('butée devant le patin', 'passive resistance in front of the toe'));
    if (butee < 0 || butee > 100) throw new Refus(textes().messages.pourcentageAttendu(champ('butée devant le patin', 'passive resistance in front of the toe'), s.butee));
    const charges = s.bandes.map((b, i) => {
      const nom = champ(`bande ${i + 1}`, `strip ${i + 1}`);
      return {
        nature: b.nature,
        q: nb(b.q, `${nom}, q`),
        distance: nb(b.distance, `${nom}, distance`),
        largeur: nb(b.largeur, `${nom}, ${champ('largeur', 'width')}`),
      };
    });

    const phiBase = nb(s.phiBase, champ("φ'_k du sol d'assise", "φ'_k of the bearing soil"));
    const deltaSurPhi = nb(s.deltaSurPhi, "δ_k / φ'_k");
    const portance =
      s.modePortance === 'saisie'
        ? { mode: 'saisie' as const, qRd: nb(s.qRd, 'q_Rd') }
        : {
            mode: 'annexeD' as const,
            phi: phiBase,
            c: nb(s.c, "c'_k"),
            gamma: nb(s.gammaBase, champ("γ du sol d'assise", 'γ of the bearing soil')),
            D: nb(s.D, 'D'),
          };
    const fondation = {
      phi: phiBase,
      deltaSurPhi,
      portance,
      ...(butee !== 0 ? { butee: butee / 100 } : {}),
    };

    const stabilite = lireStabilite(s);

    const armatures = {
      fck: nb(s.fck, 'f_ck'),
      fyk: nb(s.fyk, 'f_yk'),
      a: nb(s.a, 'a'),
      voileArriere: aireDe(s.voileArriere, champ('voileArriere', 'wallBack')),
      voileAvant: aireDe(s.voileAvant, champ('voileAvant', 'wallFront')),
      semelleHaut: aireDe(s.semelleHaut, champ('semelleHaut', 'baseTop')),
      semelleBas: aireDe(s.semelleBas, champ('semelleBas', 'baseBottom')),
    };

    const barres: Barres = { voileArriere: s.voileArriere, voileAvant: s.voileAvant, semelleHaut: s.semelleHaut, semelleBas: s.semelleBas };

    const communes = {
      geometrie,
      gammaBeton,
      remblai: { gamma, phi, q, partKa, charges, ...(beta !== 0 ? { beta } : {}) },
      fondation,
      armatures,
      ...(stabilite === null ? {} : { stabilite }),
    };

    const global = seuilsGlobauxOu(s);

    if (generation === '1re') {
      return {
        ok: true,
        calcul: {
          generation: '1re',
          donnees: { ...communes, approche: s.approche1 as Donnees1re['approche'] },
          barres,
          annexe: lireAnnexe(s.annexe),
          global,
        },
      };
    }

    return {
      ok: true,
      calcul: {
        generation: '2e',
        barres,
        global,
        donnees: {
          ...communes,
          approche: s.approche2 as Donnees2e['approche'],
          consequences: s.consequences as Donnees2e['consequences'],
          dimensionsControlees: s.dimensionsControlees,
          profondeurComptee: s.profondeurComptee,
          Dlower: nb(s.Dlower, 'D_lower'),
        },
      },
    };
  } catch (e) {
    if (e instanceof Refus) return { ok: false, message: e.message };
    throw e;
  }
}

export function verifier(calcul: Calcul): Resultat {
  const r =
    calcul.generation === '1re'
      ? verifierMur(calcul.donnees, profilMurDe(calcul.annexe), normeEc2De(calcul.annexe))
      : verifierMur2e(calcul.donnees, profil2eRecommande());
  return {
    ...r,
    global: calcul.global === null ? null : facteursGlobaux(calcul.donnees, calcul.global),
  };
}

/**
 * Diagrammes de M et V du voile, du patin et du talon, avec les memes donnees, le meme
 * profil et la meme norme que `verifier` : leur dernier point redonne les efforts des sections.
 */
export function diagrammesDuCalcul(calcul: Calcul): DiagrammeElement[] {
  return calcul.generation === '1re'
    ? diagrammesEfforts(calcul.donnees, profilMurDe(calcul.annexe), normeEc2De(calcul.annexe))
    : diagrammesEfforts2e(calcul.donnees, profil2eRecommande());
}

// ---------------------------------------------------------------- mur poids (lot G2)

export type CalculPoids =
  | { generation: '1re'; donnees: DonneesMurPoids; annexe: AnnexeNationale; global: SeuilsGlobaux | null }
  | { generation: '2e'; donnees: DonneesMurPoids2e; global: SeuilsGlobaux | null };

export type LecturePoids = { ok: true; calcul: CalculPoids } | { ok: false; message: string };

export type ResultatPoids = ResultatMurPoids & { global: FacteurGlobal[] | null };

/** Stabilité générale demandée : cercle imposé ou recherche ; null sinon. */
function lireStabilite(s: Saisie): { cercle: { xc: number; yc: number; R: number } | null } | null {
  if (s.stabilite !== true) return null;
  return s.modeCercle === 'impose' ? { cercle: { xc: nb(s.xc, 'x_c'), yc: nb(s.yc, 'y_c'), R: nb(s.R, 'R') } } : { cercle: null };
}

/**
 * Terre-plein irregulier : « dx z ; dx z » (m), dx en arriere de l'angle arriere de la tete, z au-dessus
 * de la tete ; rendu en points du repere du mur. Vide : terre-plein plan.
 */
export function lireTerrainPoids(brut: string, tete: { x: number; z: number }): { x: number; z: number }[] {
  const libelle = champ('terre-plein irrégulier', 'irregular backfill');
  return brut
    .split(';')
    .map((t) => t.trim())
    .filter((t) => t !== '')
    .map((t) => {
      const v = t.split(/\s+/);
      if (v.length !== 2) throw new Refus(textes().messages.nombreAttendu(libelle, t));
      return { x: tete.x + nb(v[0], libelle), z: tete.z + nb(v[1], libelle) };
    });
}

/** Convertit la saisie du mur poids ; refuse en nommant le premier champ illisible. */
export function lireSaisiePoids(s: Saisie): LecturePoids {
  try {
    const forme = {
      B: nb(s.pB, 'B'),
      H: nb(s.pH, 'H'),
      bTete: nb(s.pBTete, 'b_tête'),
      hSocle: nb(s.pHSocle, 'h_socle'),
      debordAvant: nb(s.pDebordAvant, champ('débord avant', 'front offset')),
      debordArriere: nb(s.pDebordArriere, champ('débord arrière', 'back offset')),
      dxDos: nb(s.pDxDos, champ('déport du dos', 'back offset at the top')),
    };
    let contour;
    try {
      contour = contourTrapeze(forme);
    } catch (e) {
      throw new Refus(phrase(e instanceof Error ? e.message : String(e)));
    }
    const butee = nb(s.butee, champ('butée devant le pied', 'passive resistance in front of the toe'));
    if (butee < 0 || butee > 100) throw new Refus(textes().messages.pourcentageAttendu(champ('butée devant le pied', 'passive resistance in front of the toe'), s.butee));
    const phiBase = nb(s.phiBase, champ("φ'_k du sol d'assise", "φ'_k of the bearing soil"));
    const portance =
      s.modePortance === 'saisie'
        ? { mode: 'saisie' as const, qRd: nb(s.qRd, 'q_Rd') }
        : {
            mode: 'annexeD' as const,
            phi: phiBase,
            c: nb(s.c, "c'_k"),
            gamma: nb(s.gammaBase, champ("γ du sol d'assise", 'γ of the bearing soil')),
            D: nb(s.D, 'D'),
          };
    const stabilitePoids = lireStabilite(s);
    const H = Math.max(...contour.map((q) => q.z));
    const tete = contour.filter((q) => Math.abs(q.z - H) < 1e-9).reduce((a, q) => (q.x > a.x ? q : a));
    const terrain = lireTerrainPoids(s.terrainPoids, tete);
    const communes = {
      contour,
      gammaMur: nb(s.gammaMur, champ('γ_mur', 'γ_wall')),
      remblai: {
        gamma: nb(s.gamma, 'γ'),
        phi: nb(s.phi, "φ'_k"),
        delta: nb(s.deltaDos, champ('δ sur le dos', 'δ on the back')),
        beta: terrain.length > 0 ? 0 : nb(s.beta, champ('inclinaison du talus β', 'slope inclination β')),
        q: nb(s.q, 'q'),
        ...(terrain.length > 0 ? { terrain } : {}),
      },
      fondation: { phi: phiBase, deltaSurPhi: nb(s.deltaSurPhi, "δ_k / φ'_k"), portance, ...(butee !== 0 ? { butee: butee / 100 } : {}) },
      joints: {
        fAdm: nb(s.fAdm, champ('contrainte admissible des joints', 'allowable joint stress')),
        tanPhi: nb(s.tanPhiJoint, champ('tan φ des joints', 'tan φ of the joints')),
        Fmin: nb(s.FminJoint, champ('F requis, glissement des joints', 'Required F, joint sliding')),
      },
      ...(stabilitePoids === null ? {} : { stabilite: stabilitePoids }),
    };
    const global = seuilsGlobauxOu(s);
    if (s.generation !== '2e') {
      return { ok: true, calcul: { generation: '1re', donnees: { ...communes, approche: s.approche1 }, annexe: lireAnnexe(s.annexe), global } };
    }
    return {
      ok: true,
      calcul: {
        generation: '2e',
        global,
        donnees: { ...communes, approche: s.approche2, consequences: s.consequences, dimensionsControlees: s.dimensionsControlees, profondeurComptee: s.profondeurComptee },
      },
    };
  } catch (e) {
    if (e instanceof Refus) return { ok: false, message: e.message };
    throw e;
  }
}

export function verifierPoids(calcul: CalculPoids): ResultatPoids {
  const r =
    calcul.generation === '1re'
      ? verifierMurPoids(calcul.donnees, profilMurDe(calcul.annexe))
      : verifierMurPoids2e(calcul.donnees, profil2eRecommande());
  return { ...r, global: calcul.global === null ? null : facteursGlobauxPoids(calcul.donnees, calcul.global) };
}

const FORMAT = 'mur-en-l/1';

export function serialiser(s: Saisie): string {
  return JSON.stringify({ format: FORMAT, ...s }, null, 2);
}

function texteOu(valeur: unknown, defaut: string): string {
  return typeof valeur === 'string' ? valeur : defaut;
}

function choixOu<T extends string>(valeur: unknown, autorisees: readonly T[], defaut: T): T {
  return typeof valeur === 'string' && (autorisees as readonly string[]).includes(valeur)
    ? (valeur as T)
    : defaut;
}

function armatureOu(valeur: unknown, defaut: ArmatureSaisie): ArmatureSaisie {
  if (typeof valeur !== 'object' || valeur === null) return { ...defaut };
  const o = valeur as Record<string, unknown>;
  return {
    diametre: texteOu(o.diametre, defaut.diametre),
    espacement: texteOu(o.espacement, defaut.espacement),
    ...(o.mode === 'aire' || o.mode === 'barres' ? { mode: o.mode } : {}),
    ...(typeof o.aire === 'string' ? { aire: o.aire } : {}),
  };
}

/** Relit un document enregistre ; les champs absents prennent leur valeur par defaut. */
export function relire(contenu: string): Saisie {
  const brut = JSON.parse(contenu) as Record<string, unknown>;
  if (brut.format !== FORMAT) throw new Error(textes().messages.format(JSON.stringify(brut.format), FORMAT));

  const d = saisieParDefaut();
  const nature = (v: unknown): v is 'G' | 'Q' => v === 'G' || v === 'Q';

  const bandes: BandeSaisie[] = Array.isArray(brut.bandes)
    ? brut.bandes.flatMap((valeur) => {
        if (typeof valeur !== 'object' || valeur === null) return [];
        const o = valeur as Record<string, unknown>;
        if (!nature(o.nature)) return [];
        if (typeof o.q !== 'string' || typeof o.distance !== 'string' || typeof o.largeur !== 'string') return [];
        return [{ nature: o.nature, q: o.q, distance: o.distance, largeur: o.largeur }];
      })
    : d.bandes;

  return {
    generation: choixOu(brut.generation, ['1re', '2e'] as const, d.generation),
    typeMur: choixOu(brut.typeMur, ['L', 'poids'] as const, d.typeMur),
    pB: texteOu(brut.pB, d.pB),
    pH: texteOu(brut.pH, d.pH),
    pBTete: texteOu(brut.pBTete, d.pBTete),
    pHSocle: texteOu(brut.pHSocle, d.pHSocle),
    pDebordAvant: texteOu(brut.pDebordAvant, d.pDebordAvant),
    pDebordArriere: texteOu(brut.pDebordArriere, d.pDebordArriere),
    pDxDos: texteOu(brut.pDxDos, d.pDxDos),
    gammaMur: texteOu(brut.gammaMur, d.gammaMur),
    deltaDos: texteOu(brut.deltaDos, d.deltaDos),
    fAdm: texteOu(brut.fAdm, d.fAdm),
    tanPhiJoint: texteOu(brut.tanPhiJoint, d.tanPhiJoint),
    FminJoint: texteOu(brut.FminJoint, d.FminJoint),
    terrainPoids: texteOu(brut.terrainPoids, d.terrainPoids),
    methodeClassique: brut.methodeClassique === true,
    FminRenversement: texteOu(brut.FminRenversement, d.FminRenversement),
    FminGlissement: texteOu(brut.FminGlissement, d.FminGlissement),
    FminPortance: texteOu(brut.FminPortance, d.FminPortance),
    approche1: choixOu(brut.approche1, ['DA1', 'DA2', 'DA3'] as const, d.approche1),
    annexe: lireAnnexe(brut.annexe),
    approche2: choixOu(brut.approche2, ['a+b', 'c', 'd'] as const, d.approche2),
    consequences: choixOu(brut.consequences, ['CC1', 'CC2', 'CC3'] as const, d.consequences),
    dimensionsControlees: brut.dimensionsControlees === true,
    profondeurComptee: brut.profondeurComptee === true,
    Dlower: texteOu(brut.Dlower, d.Dlower),
    h: texteOu(brut.h, d.h),
    eHaut: texteOu(brut.eHaut, d.eHaut),
    eBas: texteOu(brut.eBas, d.eBas),
    es: texteOu(brut.es, d.es),
    patin: texteOu(brut.patin, d.patin),
    talon: texteOu(brut.talon, d.talon),
    gammaBeton: texteOu(brut.gammaBeton, d.gammaBeton),
    gamma: texteOu(brut.gamma, d.gamma),
    phi: texteOu(brut.phi, d.phi),
    q: texteOu(brut.q, d.q),
    partKa: texteOu(brut.partKa, d.partKa),
    beta: texteOu(brut.beta, d.beta),
    bandes,
    phiBase: texteOu(brut.phiBase, d.phiBase),
    deltaSurPhi: texteOu(brut.deltaSurPhi, d.deltaSurPhi),
    modePortance: choixOu(brut.modePortance, ['annexeD', 'saisie'] as const, d.modePortance),
    qRd: texteOu(brut.qRd, d.qRd),
    c: texteOu(brut.c, d.c),
    gammaBase: texteOu(brut.gammaBase, d.gammaBase),
    D: texteOu(brut.D, d.D),
    butee: texteOu(brut.butee, d.butee),
    stabilite: brut.stabilite === true,
    modeCercle: choixOu(brut.modeCercle, ['recherche', 'impose'] as const, d.modeCercle),
    xc: texteOu(brut.xc, d.xc),
    yc: texteOu(brut.yc, d.yc),
    R: texteOu(brut.R, d.R),
    fck: texteOu(brut.fck, d.fck),
    fyk: texteOu(brut.fyk, d.fyk),
    a: texteOu(brut.a, d.a),
    voileArriere: armatureOu(brut.voileArriere, d.voileArriere),
    voileAvant: armatureOu(brut.voileAvant, d.voileAvant),
    semelleHaut: armatureOu(brut.semelleHaut, d.semelleHaut),
    semelleBas: armatureOu(brut.semelleBas, d.semelleBas),
  };
}
