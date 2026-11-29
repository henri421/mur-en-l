/**
 * Description du calcul pour le classeur Excel commun (fiche 11.3, T5 et T6) : les saisies, les
 * formules en syntaxe Excel avec noms definis, et les valeurs du noyau a mettre en cache. La mise en
 * page est celle d'aedificium-ui (`classeurDeCalcul`) ; ce module ne fournit que des donnees.
 *
 * Mode MIXTE. Le classeur suit la note de calcul de chaque cas (mur en L ou mur poids, 1re ou 2e
 * generation) :
 *  - formules la ou le calcul est ferme : poids, sommes des moments, resistance au glissement,
 *    excentricite et largeur efficace de la portance (saisie en q_Rd), armature tendue ;
 *  - valeur figee (sans formule) pour ce que le noyau obtient par une recherche ou un calcul que le
 *    classeur ne refait pas : coefficients de poussee et poussees, efforts de calcul de chaque cas,
 *    resistances de portance (annexe D), moments resistants des sections (equilibre de section),
 *    cercle de Bishop et son coefficient F, coefficients globaux de la methode classique ;
 *  - le tranchant sans armatures d'ame (mur en L) vient du moteur beton commun : les groupes du
 *    chemin de calcul de la section gouvernante passent tels quels par `versClasseur`.
 *
 * Une verification dont une valeur n'est pas finie n'a pas de ligne
 * de verdict ; le calcul reste ecrit. Une resistance nulle est admise (taux infini, non conforme).
 *
 * Unites : m, kN/m, kN.m/m, kPa, MPa ; armatures en mm2/m, distance aux armatures en mm.
 * Les libelles sont en francais ; l'app les traduit (`phrase`), les groupes et les noms de
 * verification s'ecrivent « partie · partie » pour que chaque partie se traduise seule.
 */

import { versClasseur } from 'aedificium-ui';
import type { CartoucheXlsx, ClasseurCalcul, GroupeXlsx, LigneCalculXlsx, LigneDonneeXlsx, VerificationXlsx } from 'aedificium-ui';
import type { FacteurGlobal } from './global';
import type { DonneesMur, DonneesMur2e, ResultatMur, VerifSection } from './mur';
import type { DonneesMurPoids, DonneesMurPoids2e, JointPoids, ResultatMurPoids } from './poids';
import type { ResultatStabiliteMur } from './stabilite';

/** Resultat avec, facultatives, les coefficients globaux de la methode classique. */
export type ResultatMurClasseur = ResultatMur & { global?: FacteurGlobal[] | null };
export type ResultatMurPoidsClasseur = ResultatMurPoids & { global?: FacteurGlobal[] | null };

const DELTA_B_2E = 0.1;

/** Plus petit nombre de decimales (0 a 3) qui ecrit la valeur sans la deformer. */
function decimalesDe(v: number): number {
  for (let d = 0; d < 3; d++) if (Math.abs(Number(v.toFixed(d)) - v) < 1e-9) return d;
  return 3;
}

const donnee = (grandeur: string, symbole: string, nom: string, valeur: number, unite: string, decimales?: number): LigneDonneeXlsx => ({
  grandeur, symbole, nom, valeur, unite, decimales: decimales ?? decimalesDe(valeur),
});
const texte = (grandeur: string, valeur: string): LigneDonneeXlsx => ({ grandeur, symbole: '', valeur, unite: '' });
/** Ligne a formule. */
const calc = (grandeur: string, symbole: string, nom: string, formule: string, valeur: number, unite: string, decimales = 3): LigneCalculXlsx => ({
  grandeur, symbole, nom, formule, valeur, unite, decimales,
});
/** Valeur figee du noyau : pas de formule. */
const fige = (grandeur: string, symbole: string, nom: string, valeur: number, unite: string, decimales = 3): LigneCalculXlsx => ({
  grandeur, symbole, nom, valeur, unite, decimales,
});

const ouiNon = (b: boolean): string => (b ? 'oui' : 'non');
const aff2 = (v: number): string => v.toFixed(2).replace('.', ',');

/** Clauses de reference (libelles courts deja presents dans l'app). */
function clauses(g2: boolean, poids: boolean) {
  return {
    renversement: g2 ? 'EN 1997-1:2024 §8.1.3.1' : 'EN 1997-1 §2.4.7.2, EQU',
    glissement: g2 ? 'EN 1997-3 §5.6.4' : 'EN 1997-1 §6.5.3',
    portance: g2 ? (poids ? 'EN 1997-3 §5.6.3, B.4' : 'annexe B.4') : poids ? 'EN 1997-1 §6.5.2, D' : 'annexe D',
    excentricite: g2 ? (poids ? 'EN 1997-3 tab. 5.3' : 'tableau 5.3') : poids ? 'EN 1997-1 §6.5.4' : '§6.5.4',
    stabilite: g2 ? 'EN 1997-3 §4.6.3' : 'Bishop simplifié · EN 1997-1 §11.5.1',
    flexion: g2 ? '§8.1' : '§6.1',
    armatureMin: g2 ? '(12.1)' : '§9.2.1.1',
    joints: 'méthode classique, contraintes admissibles',
  };
}

const NOMS_GLOBAL: Record<FacteurGlobal['nom'], string> = {
  renversement: 'renversement',
  glissement: 'glissement',
  portance: 'portance',
  stabilite: 'stabilité générale',
};

/** Accumulateur des groupes et verifications ; une verification invalide est omise. */
class Classeur {
  donnees: GroupeXlsx<LigneDonneeXlsx>[] = [];
  calcul: GroupeXlsx<LigneCalculXlsx>[] = [];
  verifications: VerificationXlsx[] = [];

  groupeDonnees(titre: string, lignes: LigneDonneeXlsx[]): void {
    if (lignes.length > 0) this.donnees.push({ titre, lignes });
  }

  groupeCalcul(titre: string, lignes: LigneCalculXlsx[]): void {
    if (lignes.length > 0) this.calcul.push({ titre, lignes });
  }

  verif(nom: string, sollicitation: string, resistance: string, unite: string, vS: number, vR: number, clause: string, decimales?: number): void {
    if (!Number.isFinite(vS) || !Number.isFinite(vR)) return;
    this.verifications.push({ nom, sollicitation, resistance, unite, valeurSollicitation: vS, valeurResistance: vR, clause, decimales });
  }

  rendre(cartouche: CartoucheXlsx): ClasseurCalcul {
    return { cartouche, donnees: this.donnees, calcul: this.calcul, verifications: this.verifications };
  }
}

/** Renversement : un moment par action (valeur figee du moteur), les sommes en formules. */
function renversement(c: Classeur, clause: string, lignes: readonly { origine: string; role: string; Md: number }[], dst: number, stb: number): void {
  const noms = lignes.map((_, i) => `Md_${i + 1}`);
  const lg = lignes.map((l, i) => fige(`Moment · ${l.origine}`, 'M_d', noms[i], l.Md, 'kN·m', 2));
  const somme = (role: string): string => noms.filter((_, i) => lignes[i].role === role).join('+');
  const fDst = somme('destabilisant');
  const fStb = somme('stabilisant');
  if (fDst === '' || fStb === '') return;
  lg.push(calc('Moment déstabilisant de calcul', 'M_dst,d', 'M_dst_d', fDst, dst, 'kN·m', 2));
  lg.push(calc('Moment stabilisant de calcul', 'M_stb,d', 'M_stb_d', fStb, stb, 'kN·m', 2));
  c.groupeCalcul('Renversement', lg);
  c.verif('Renversement', 'M_dst_d', 'M_stb_d', 'kN·m', dst, stb, clause, 2);
}

/** Excentricite de la resultante caracteristique : valeurs du noyau, verdict en formule. */
function excentricite(c: Classeur, clause: string, e: number, limite: number): void {
  c.groupeCalcul('Excentricité', [
    fige('Excentricité de la résultante caractéristique', 'e', 'e_res', e, 'm'),
    fige('Limite d’excentricité', 'e_lim', 'e_lim', limite, 'm'),
  ]);
  c.verif('Excentricité', 'ABS(e_res)', 'e_lim', 'm', Math.abs(e), limite, clause);
}

/** Stabilite generale : cercle et F du noyau (recherche), coefficient partiel et verdict en formule. */
function stabiliteGenerale(c: Classeur, clause: string, stabilite: readonly ResultatStabiliteMur[] | null): void {
  (stabilite ?? []).forEach((s, i) => {
    const p = `s${i + 1}_`;
    c.groupeCalcul(`Stabilité générale · ${s.nom}`, [
      fige('Abscisse du centre du cercle', 'x_c', `${p}x_c`, s.cercle.xc, 'm', 2),
      fige('Ordonnée du centre du cercle', 'y_c', `${p}y_c`, s.cercle.yc, 'm', 2),
      fige('Rayon du cercle', 'R', `${p}R_cercle`, s.cercle.R, 'm', 2),
      fige('Coefficient de sécurité de Bishop', 'F', `${p}F`, s.F, '-', 3),
      fige('Coefficient partiel de la combinaison', 'γ_R;e', `${p}gamma_Re`, s.taux * s.F, '-', 3),
    ]);
    c.verif(`Stabilité générale · ${s.nom}`, `${p}gamma_Re`, `${p}F`, '-', s.taux * s.F, s.F, clause);
  });
}

/** Methode classique : seuils saisis (donnees), F du noyau en valeur figee, verdict en formule. */
function methodeClassique(c: Classeur, global: readonly FacteurGlobal[] | null | undefined): void {
  if (!global || global.length === 0) return;
  c.groupeDonnees('Méthode classique', global.map((f) => donnee(`Coefficient global requis · ${NOMS_GLOBAL[f.nom]}`, 'F_min', `Fmin_${f.nom}`, f.Fmin, '-', 2)));
  const valides = global.filter((f) => Number.isFinite(f.F));
  c.groupeCalcul('Méthode classique', valides.map((f) => fige(`Coefficient global · ${NOMS_GLOBAL[f.nom]}`, 'F', `F_${f.nom}`, f.F, '-', 3)));
  for (const f of valides) c.verif(`Coefficient global · ${NOMS_GLOBAL[f.nom]}`, `Fmin_${f.nom}`, `F_${f.nom}`, '-', f.Fmin, f.F, 'F ≥ Fmin', 3);
}

/** Glissement et portance d'une combinaison (communs aux deux types de mur). */
interface BaseCombinaison {
  nom: string;
  phi_d: number;
  mu_d: number;
  H_d: number;
  N_d: number;
  R_d: number;
  portance: { V: number; M: number; e: number; Bp: number; R_d: number };
}

function baseCombinaison(
  c: Classeur,
  i: number,
  k: BaseCombinaison,
  g2: boolean,
  qRd: boolean,
  B: number,
  largeurCalcul: number,
  clauseG: string,
  clauseP: string,
): void {
  const p = `k${i + 1}_`;
  const Pp_d = k.R_d - Math.max(0, k.mu_d * k.N_d);
  const lignes: LigneCalculXlsx[] = [
    fige('Angle de frottement de calcul du remblai', 'φ_d', `${p}phi_d`, k.phi_d, '°', 2),
    fige('Coefficient de frottement de calcul de la base', 'μ_d', `${p}mu_d`, k.mu_d, '-', 3),
    fige('Effort horizontal de calcul', 'H_d', `${p}H_d`, k.H_d, 'kN', 2),
    fige('Effort normal de calcul', 'N_d', `${p}N_d`, k.N_d, 'kN', 2),
    fige('Butée de calcul devant la base', 'P_p,d', `${p}Pp_d`, Pp_d, 'kN', 2),
    calc('Résistance de calcul au glissement', 'R_d', `${p}R_d`, `MAX(0,${p}mu_d*${p}N_d)+${p}Pp_d`, k.R_d, 'kN', 2),
    fige('Effort vertical sur la base', 'V', `${p}V`, k.portance.V, 'kN', 2),
    fige('Moment autour du milieu de la base', 'M', `${p}M`, k.portance.M, 'kN·m', 2),
    calc('Excentricité sur la base', 'e', `${p}e`, `${p}M/${p}V`, k.portance.e, 'm', 3),
  ];
  const calculable = k.portance.V > 0 && Number.isFinite(k.portance.e);
  if (!calculable) {
    // Pas d'effort vertical : ni excentricite ni largeur efficace n'ont de sens.
    lignes.splice(lignes.length - 1, 1);
  } else {
    lignes.push(
      calc('Largeur de calcul de la base', 'B_calc', `${p}B_calc`, g2 && largeurCalcul !== B ? `B_base-${DELTA_B_2E}` : 'B_base', largeurCalcul, 'm', 3),
      calc('Largeur efficace', "B'", `${p}B_ef`, `MAX(0,${p}B_calc-2*ABS(${p}e))`, k.portance.Bp, 'm', 3),
      qRd
        ? calc('Résistance de calcul de la portance', 'R_d', `${p}R_dp`, `${p}B_ef*q_Rd`, k.portance.R_d, 'kN', 2)
        : fige('Résistance de calcul de la portance', 'R_d', `${p}R_dp`, k.portance.R_d, 'kN', 2),
    );
  }
  c.groupeCalcul(`Glissement et portance · ${k.nom}`, lignes);
  c.verif(`Glissement · ${k.nom}`, `${p}H_d`, `${p}R_d`, 'kN', k.H_d, k.R_d, clauseG);
  if (calculable) c.verif(`Portance · ${k.nom}`, `${p}V`, `${p}R_dp`, 'kN', k.portance.V, k.portance.R_d, clauseP);
}

// ---------------------------------------------------------------- mur en L

const FACE_TENDUE: Record<VerifSection['faceTendue'], string> = {
  arriere: 'A_s_voile_arr',
  avant: 'A_s_voile_av',
  haut: 'A_s_sem_haut',
  bas: 'A_s_sem_bas',
};

const SECTIONS_L = [['voile', 'Voile'], ['patin', 'Patin'], ['talon', 'Talon']] as const;

/** Section gouvernante pour le tranchant : la premiere de plus fort taux, comme la note. */
function sectionGouvernante(r: ResultatMur, cle: 'voile' | 'patin' | 'talon'): { index: number; section: VerifSection } | null {
  let pire: { index: number; section: VerifSection } | null = null;
  for (let index = 0; index < r.combinaisons.length; index++) {
    const section = r.combinaisons[index][cle];
    if (pire === null || section.tauxTranchant > pire.section.tauxTranchant) pire = { index, section };
  }
  return pire;
}

/**
 * Le classeur du mur en L : donnees, calcul et verifications (1re ou 2e generation).
 */
export function classeurMurEnL(d: DonneesMur | DonneesMur2e, r: ResultatMurClasseur, cartouche: CartoucheXlsx): ClasseurCalcul {
  const c = new Classeur();
  const g2 = 'consequences' in d;
  const cl = clauses(g2, false);
  const geo = d.geometrie;
  const rem = d.remblai;
  const fon = d.fondation;
  const arm = d.armatures;
  const beta = rem.beta ?? 0;
  const APPROCHES_2E = { 'a+b': '(a) + (b)', c: '(c)', d: '(d)' } as const;

  c.groupeDonnees('Géométrie', [
    donnee('Hauteur du voile', 'h', 'h', geo.h, 'm'),
    donnee('Épaisseur du voile en tête', 'e_haut', 'e_haut', geo.eHaut, 'm'),
    donnee('Épaisseur du voile à la base', 'e_bas', 'e_bas', geo.eBas, 'm'),
    donnee('Épaisseur de la semelle', 'e_s', 'e_s', geo.es, 'm'),
    donnee('Longueur du patin', 'patin', 'patin', geo.patin, 'm'),
    donnee('Longueur du talon', 'talon', 'talon', geo.talon, 'm'),
  ]);
  const portanceDonnees: LigneDonneeXlsx[] =
    fon.portance.mode === 'annexeD'
      ? [
          donnee('Cohésion du sol d’assise', "c'", 'c_b', fon.portance.c, 'kPa', 1),
          donnee('Poids volumique du sol d’assise', 'γ_b', 'gamma_b', fon.portance.gamma, 'kN/m³', 2),
          donnee('Hauteur de terre devant le patin', 'D', 'D_b', fon.portance.D, 'm'),
        ]
      : [donnee('Résistance de calcul du terrain', 'q_Rd', 'q_Rd', fon.portance.qRd, 'kPa', 1)];
  c.groupeDonnees('Matériaux', [
    donnee('Poids volumique du béton', 'γ_c', 'gamma_c', d.gammaBeton, 'kN/m³', 2),
    donnee('Poids volumique du remblai', 'γ', 'gamma_r', rem.gamma, 'kN/m³', 2),
    donnee('Angle de frottement du remblai', "φ'_k", 'phi_r', rem.phi, '°', 1),
    donnee('Angle de frottement du sol d’assise', "φ'_k,b", 'phi_b', fon.phi, '°', 1),
    donnee(g2 ? 'Coefficient d’interface de la base' : 'Rapport δ/φ’ de la base', 'δ/φ', 'delta_phi', fon.deltaSurPhi, '-', 3),
    ...portanceDonnees,
    ...((fon.butee ?? 0) > 0 ? [donnee('Part de la butée devant le patin', 'butée', 'butee', (fon.butee ?? 0) * 100, '%', 0)] : []),
    donnee('Résistance caractéristique du béton', 'f_ck', 'f_ck', arm.fck, 'MPa', 1),
    donnee('Limite d’élasticité des armatures', 'f_yk', 'f_yk', arm.fyk, 'MPa', 1),
    donnee('Distance de l’axe des barres au parement', 'a', 'a_axe', arm.a, 'mm', 0),
    donnee('Armature du voile, côté remblai', 'A_s1', 'A_s_voile_arr', arm.voileArriere, 'mm²/m', 0),
    donnee('Armature du voile, côté avant', 'A_s2', 'A_s_voile_av', arm.voileAvant, 'mm²/m', 0),
    donnee('Armature de la semelle, nappe supérieure', 'A_s3', 'A_s_sem_haut', arm.semelleHaut, 'mm²/m', 0),
    donnee('Armature de la semelle, nappe inférieure', 'A_s4', 'A_s_sem_bas', arm.semelleBas, 'mm²/m', 0),
    ...(g2 ? [donnee('Plus grande dimension des granulats', 'D_lower', 'D_lower', (d as DonneesMur2e).Dlower, 'mm', 0)] : []),
  ]);
  c.groupeDonnees('Hypothèses', [
    texte('Génération', g2 ? '2e' : '1re'),
    texte('Approche de calcul', g2 ? APPROCHES_2E[(d as DonneesMur2e).approche] : (d as DonneesMur).approche),
    ...(g2
      ? [
          texte('Classe de conséquences', (d as DonneesMur2e).consequences),
          texte('Dimensions contrôlées', ouiNon((d as DonneesMur2e).dimensionsControlees)),
          texte('Profondeur comptée', ouiNon((d as DonneesMur2e).profondeurComptee)),
        ]
      : []),
    ...(d.stabilite ? [texte('Cercle de glissement', d.stabilite.cercle === null ? 'recherché' : 'imposé')] : []),
  ]);
  const bandes: LigneDonneeXlsx[] = [];
  (rem.charges ?? []).forEach((b, i) => {
    const n = i + 1;
    bandes.push(
      texte(`Nature de la bande ${n}`, b.nature === 'G' ? 'permanente' : 'variable'),
      donnee(`Intensité de la bande ${n}`, `q_${n}`, `bande${n}_q`, b.q, 'kPa', 1),
      donnee(`Distance de la bande ${n} au voile`, `d_${n}`, `bande${n}_dist`, b.distance, 'm', 2),
      donnee(`Largeur de la bande ${n}`, `l_${n}`, `bande${n}_larg`, b.largeur, 'm', 2),
    );
  });
  c.groupeDonnees('Charges', [
    donnee('Surcharge uniforme sur le remblai', 'q', 'q', rem.q, 'kPa', 1),
    donnee('Part de la poussée active dans le coefficient de pression', 'K_a', 'part_ka', (rem.partKa ?? 1) * 100, '%', 0),
    donnee('Inclinaison du talus', 'β', 'beta', beta, '°', 1),
    ...bandes,
  ]);

  // Poids propres et terres : calcul ferme.
  const coin = 0.5 * rem.gamma * geo.talon * geo.talon * Math.tan((beta * Math.PI) / 180);
  c.groupeCalcul('Poids', [
    calc('Largeur de la base', 'B', 'B_base', 'patin+e_bas+talon', r.B, 'm'),
    calc('Poids du voile', 'W_voile', 'W_voile', 'gamma_c*h*(e_haut+e_bas)/2', r.poids.voile, 'kN', 2),
    calc('Poids de la semelle', 'W_semelle', 'W_semelle', 'gamma_c*B_base*e_s', r.poids.semelle, 'kN', 2),
    calc('Poids des terres sur le talon', 'W_terres', 'W_terres', 'gamma_r*talon*h', r.poids.terresTalon, 'kN', 2),
    calc('Surcharge sur le talon', 'W_q', 'W_surcharge', 'q*talon', r.poids.surchargeTalon, 'kN', 2),
    calc('Coin de terre sur le talon', 'W_coin', 'W_coin', '0.5*gamma_r*talon*talon*TAN(RADIANS(beta))', coin, 'kN', 2),
  ]);

  renversement(c, g2 ? `${cl.renversement}, ${r.renversement.cas ?? ''}`.trim() : cl.renversement, r.renversement.pivot.lignes.map((l) => ({ origine: l.elementaire.origine, role: l.role, Md: l.Md })), r.renversement.pivot.M_dst_d, r.renversement.pivot.M_stb_d);
  excentricite(c, cl.excentricite, r.excentricite.e, r.excentricite.limite);

  const gouvernantes = Object.fromEntries(SECTIONS_L.map(([cle]) => [cle, sectionGouvernante(r, cle)])) as Record<'voile' | 'patin' | 'talon', { index: number; section: VerifSection } | null>;
  const qRd = fon.portance.mode === 'saisie';
  const largeurCalcul = g2 && !(d as DonneesMur2e).dimensionsControlees ? r.B - DELTA_B_2E : r.B;

  r.combinaisons.forEach((k, i) => {
    baseCombinaison(c, i, {
      nom: k.nom, phi_d: k.phi_d, mu_d: k.mu_d, H_d: k.glissement.H_d, N_d: k.glissement.N_d, R_d: k.glissement.R_d,
      portance: { V: k.portance.V, M: k.portance.M, e: k.portance.e, Bp: k.portance.Bp, R_d: k.portance.R_d },
    }, g2, qRd, r.B, largeurCalcul, cl.glissement, cl.portance);

    const p = `k${i + 1}_`;
    const lignes: LigneCalculXlsx[] = [];
    for (const [cle, titre] of SECTIONS_L) {
      const s = k[cle];
      const q = `${p}${cle}_`;
      lignes.push(
        fige(`Moment de calcul · ${titre}`, 'M_Ed', `${q}M_Ed`, s.M_Ed, 'kN·m', 2),
        fige(`Moment résistant · ${titre}`, 'M_Rd', `${q}M_Rd`, s.M_Rd, 'kN·m', 2),
        fige(`Armature minimale · ${titre}`, 'A_s,min', `${q}As_min`, s.As_min, 'mm²/m', 0),
        calc(`Armature tendue · ${titre}`, 'A_s', `${q}As`, FACE_TENDUE[s.faceTendue], s.As, 'mm²/m', 0),
      );
      if (gouvernantes[cle]?.index !== i) {
        lignes.push(
          fige(`Effort tranchant de calcul · ${titre}`, 'V_Ed', `${q}V_Ed`, s.V_Ed, 'kN', 2),
          fige(`Résistance au tranchant · ${titre}`, 'V_Rd,c', `${q}V_Rdc`, s.V_Rd_c, 'kN', 2),
        );
      }
    }
    c.groupeCalcul(`Sections · ${k.nom}`, lignes);
    for (const [cle, titre] of SECTIONS_L) {
      const s = k[cle];
      const q = `${p}${cle}_`;
      c.verif(`${k.nom} · ${titre} · Flexion`, `${q}M_Ed`, `${q}M_Rd`, 'kN·m', s.M_Ed, s.M_Rd, cl.flexion, 2);
      c.verif(`${k.nom} · ${titre} · Armature minimale`, `${q}As_min`, `${q}As`, 'mm²/m', s.As_min, s.As, cl.armatureMin, 0);
    }
  });

  // Tranchant sans armatures d'ame : groupes du moteur commun, section gouvernante comme la note.
  for (const [cle, titre] of SECTIONS_L) {
    const g = gouvernantes[cle];
    const chemin = g?.section.cheminTranchant;
    if (!g || !chemin) continue;
    const noms = new Set(chemin.donnees.map((x) => x.nom));
    const liees: Record<string, string> = {};
    if (noms.has('f_ck')) liees.f_ck = 'f_ck';
    if (noms.has('f_yk')) liees.f_yk = 'f_yk';
    const v = versClasseur(chemin, { titre: `Tranchant · ${titre} · ${g.section.casTranchant}`, prefixe: `vrdc_${cle}_`, liees });
    c.donnees.push(v.donnees);
    c.calcul.push(v.calcul);
    c.verifications.push(v.verification);
  }

  stabiliteGenerale(c, cl.stabilite, r.stabilite);
  methodeClassique(c, r.global);
  return c.rendre(cartouche);
}

// ---------------------------------------------------------------- mur poids

/** Les trois joints les plus sollicites : traction, compression, glissement. */
function joints(c: Classeur, clause: string, r: ResultatMurPoids, fAdm: number, tanPhi: number, fmin: number): void {
  const i = r.interne;
  if (!i) return;
  const nom = (x: JointPoids): string => `z = ${aff2(x.z)} m`;
  const t = i.traction;
  c.groupeCalcul(`Joint, traction · ${nom(t)}`, [
    fige('Largeur du joint', 'b', 'jt_b', t.b, 'm'),
    fige('Excentricité de la résultante', 'e', 'jt_e', t.e, 'm'),
  ].filter((l) => Number.isFinite(l.valeur)));
  if (Number.isFinite(t.e)) c.verif(`Joint, traction · ${nom(t)}`, 'ABS(jt_e)', 'jt_b/6', 'm', Math.abs(t.e), t.b / 6, clause);

  const m = i.compression;
  c.groupeCalcul(`Joint, compression · ${nom(m)}`, [fige('Contrainte maximale de compression', 'σ_max', 'jc_sigma', m.sigmaMax, 'MPa')].filter((l) => Number.isFinite(l.valeur)));
  c.verif(`Joint, compression · ${nom(m)}`, 'jc_sigma', 'f_adm', 'MPa', m.sigmaMax, fAdm, clause);

  const s = i.glissement;
  c.groupeCalcul(`Joint, glissement · ${nom(s)}`, [
    fige('Effort normal dans le joint', 'N', 'jg_N', s.N, 'kN', 2),
    fige('Effort tangent dans le joint', 'T', 'jg_T', s.T, 'kN', 2),
  ]);
  c.verif(`Joint, glissement · ${nom(s)}`, 'jg_T*F_min_joint', 'jg_N*tan_phi_joint', 'kN', s.T * fmin, s.N * tanPhi, clause);
}

/**
 * Le classeur du mur poids : donnees, calcul et verifications (1re ou 2e generation). Pas de
 * section en beton arme : la stabilite externe, les joints, la stabilite generale et la methode
 * classique seulement.
 */
export function classeurMurPoids(d: DonneesMurPoids | DonneesMurPoids2e, r: ResultatMurPoidsClasseur, cartouche: CartoucheXlsx): ClasseurCalcul {
  const c = new Classeur();
  const g2 = 'consequences' in d;
  const cl = clauses(g2, true);
  const rem = d.remblai;
  const fon = d.fondation;
  const B = d.contour[1].x;
  const H = Math.max(...d.contour.map((p) => p.z));
  const APPROCHES_2E = { 'a+b': '(a) + (b)', c: '(c)', d: '(d)' } as const;
  const sommets = d.contour.map((p) => `(${aff2(p.x)} ; ${aff2(p.z)})`).join(' ');

  c.groupeDonnees('Géométrie', [
    donnee('Largeur de la base', 'B', 'B_base', B, 'm', 2),
    donnee('Hauteur du mur', 'H', 'H_mur', H, 'm', 2),
    texte('Sommets du contour (x ; z)', sommets),
    ...(rem.terrain && rem.terrain.length > 0 ? [texte('Points du terre-plein (x ; z)', rem.terrain.map((p) => `(${aff2(p.x)} ; ${aff2(p.z)})`).join(' '))] : []),
  ]);
  const portanceDonnees: LigneDonneeXlsx[] =
    fon.portance.mode === 'annexeD'
      ? [
          donnee('Cohésion du sol d’assise', "c'", 'c_b', fon.portance.c, 'kPa', 1),
          donnee('Poids volumique du sol d’assise', 'γ_b', 'gamma_b', fon.portance.gamma, 'kN/m³', 2),
          donnee('Hauteur de terre devant le pied', 'D', 'D_b', fon.portance.D, 'm'),
        ]
      : [donnee('Résistance de calcul du terrain', 'q_Rd', 'q_Rd', fon.portance.qRd, 'kPa', 1)];
  c.groupeDonnees('Matériaux', [
    donnee('Poids volumique du mur', 'γ_m', 'gamma_m', d.gammaMur, 'kN/m³', 2),
    donnee('Poids volumique du remblai', 'γ', 'gamma_r', rem.gamma, 'kN/m³', 2),
    donnee('Angle de frottement du remblai', "φ'_k", 'phi_r', rem.phi, '°', 1),
    donnee('Frottement sur le dos', 'δ', 'delta_r', rem.delta, '°', 1),
    donnee('Angle de frottement du sol d’assise', "φ'_k,b", 'phi_b', fon.phi, '°', 1),
    donnee(g2 ? 'Coefficient d’interface de la base' : 'Rapport δ/φ’ de la base', 'δ/φ', 'delta_phi', fon.deltaSurPhi, '-', 3),
    ...portanceDonnees,
    ...((fon.butee ?? 0) > 0 ? [donnee('Part de la butée devant le pied', 'butée', 'butee', (fon.butee ?? 0) * 100, '%', 0)] : []),
    donnee('Contrainte admissible des joints', 'f_adm', 'f_adm', d.joints.fAdm, 'MPa', 1),
    donnee('Frottement des joints', 'tan φ_j', 'tan_phi_joint', d.joints.tanPhi, '-', 2),
    donnee('Seuil de glissement des joints', 'F_min', 'F_min_joint', d.joints.Fmin ?? 1.5, '-', 2),
  ]);
  c.groupeDonnees('Hypothèses', [
    texte('Génération', g2 ? '2e' : '1re'),
    texte('Approche de calcul', g2 ? APPROCHES_2E[(d as DonneesMurPoids2e).approche] : (d as DonneesMurPoids).approche),
    ...(g2
      ? [
          texte('Classe de conséquences', (d as DonneesMurPoids2e).consequences),
          texte('Dimensions contrôlées', ouiNon((d as DonneesMurPoids2e).dimensionsControlees)),
          texte('Profondeur comptée', ouiNon((d as DonneesMurPoids2e).profondeurComptee)),
        ]
      : []),
    ...(d.stabilite ? [texte('Cercle de glissement', d.stabilite.cercle === null ? 'recherché' : 'imposé')] : []),
  ]);
  c.groupeDonnees('Charges', [
    donnee('Pente du terre-plein', 'β', 'beta', rem.beta, '°', 1),
    donnee('Surcharge uniforme sur le terre-plein', 'q', 'q', rem.q, 'kPa', 1),
  ]);

  // Poids et poussee caracteristique : aires et coefficients du moteur, poids en formules.
  const p = r.poussee;
  c.groupeCalcul('Poids et poussée caractéristiques', [
    fige('Aire du mur', 'A_mur', 'A_mur', r.geometrie.aire, 'm²'),
    fige('Aire de terre sur le dos', 'A_sol', 'A_sol', r.geometrie.aireSol, 'm²'),
    calc('Poids du mur', 'W_mur', 'W_mur', 'gamma_m*A_mur', r.poids.mur, 'kN', 2),
    calc('Poids des terres sur le dos', 'W_sol', 'W_sol', 'gamma_r*A_sol', r.poids.sol, 'kN', 2),
    fige('Coefficient de poussée de Coulomb', 'K_a', 'K_a', p.K, '-', 4),
    fige('Poussée des terres', 'P_a', 'P_a', p.P_G, 'kN', 2),
    fige('Composante horizontale', 'P_a,h', 'P_a_h', p.P_Gh, 'kN', 2),
    fige('Composante verticale', 'P_a,v', 'P_a_v', p.P_Gv, 'kN', 2),
    fige('Poussée de la surcharge', 'P_q', 'P_q', p.P_Q, 'kN', 2),
  ]);

  renversement(c, g2 ? `${cl.renversement}, ${r.renversement.cas}` : cl.renversement, r.renversement.lignes.map((l) => ({ origine: l.origine, role: l.role, Md: l.Md })), r.renversement.M_dst_d, r.renversement.M_stb_d);
  excentricite(c, cl.excentricite, r.excentricite.e, r.excentricite.limite);

  const qRd = fon.portance.mode === 'saisie';
  const largeurCalcul = g2 && !(d as DonneesMurPoids2e).dimensionsControlees ? B - DELTA_B_2E : B;
  r.combinaisons.forEach((k, i) => {
    baseCombinaison(c, i, {
      nom: k.nom, phi_d: k.phi_d, mu_d: k.glissement.mu_d, H_d: k.glissement.H_d, N_d: k.glissement.N_d, R_d: k.glissement.R_d,
      portance: { V: k.portance.V, M: k.portance.M, e: k.portance.e, Bp: k.portance.Bp, R_d: k.portance.R_d },
    }, g2, qRd, B, largeurCalcul, cl.glissement, cl.portance);
  });

  joints(c, cl.joints, r, d.joints.fAdm, d.joints.tanPhi, d.joints.Fmin ?? 1.5);
  stabiliteGenerale(c, cl.stabilite, r.stabilite);
  methodeClassique(c, r.global);
  return c.rendre(cartouche);
}
