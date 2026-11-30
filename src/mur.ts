  const consoles = new Map<string, ChargeConsoles>();
/**
 * Mur de soutenement en L en beton arme, par metre de mur : stabilite externe
 * (EN 1997-1) et sections du voile et de la semelle (EN 1992-1-1).
 *
 * Unites : geometrie en m, poids volumiques en kN/m3, contraintes de sol en
 * kPa, efforts en kN/m et kN.m/m ; armatures en mm2/m, distances aux armatures
 * en mm, fck et fyk en MPa. Les sections sont calculees en mm par `section-uls`.
 *
 * Repere : x depuis l'arete du patin vers le talon, z vers le haut depuis la
 * base. Le parement arriere du voile est vertical ; un voile a fruit a son
 * parement avant incline.
 *
 * Choix de modelisation, declares :
 *  - poussee sur l'ecran virtuel au droit du talon, terres sur le talon comptees
 *    comme action stabilisante (EN 1997-1 §9.5.1) ;
 *  - remblai horizontal au niveau de la tete du voile, sans cohesion, sans nappe ;
 *  - coefficient de pression K = p K_a + (1 - p) K_0 (`coefficientPoussee`), p saisi ;
 *  - charges en bande projetees par diffusion avec phi' de calcul (`projectionBande`) :
 *    sur l'ecran virtuel pour la stabilite, sur le parement pour le voile. La part
 *    posee sur le talon pese sur lui sans pousser l'ecran virtuel ;
 *  - terres devant le patin ignorees dans l'equilibre : ni butee ni poids. Elles
 *    ne servent que par la contrainte q' de la portance ;
 *  - comme dans equilibre-statique, chaque poids est une action distincte. Les
 *    verticales sont prises favorables pendant que la poussee reste defavorable,
 *    selon le cas le plus severe ;
 *  - contrainte sous la semelle lineaire pour les sections, sans traction ;
 *  - sections au nu du voile, sans reduction a la distance d : c'est sur.
 *
 * L'outil constate : il ne dimensionne pas, et les armatures sont saisies.
 */

import {
  createConcrete,
  createSteel,
  ec2Recommended,
  fctmDepuisFck,
  minimumFlexuralArea2004,
  minimumFlexuralArea2023,
  rectangularSection,
  cheminTranchantSansCadres,
  cheminTranchantSansCadres2023,
  verifyUniaxial,
  type NormProfile,
  type Section,
  type VerificationMoteur,
} from 'beton-ec2';
import {
  profilRecommande as profilEquilibre,
  verifierEquilibre,
  type Charge,
  type DonneesEquilibre,
  type JeuEquilibre,
  type ProfilEquilibre,
  type Renversement,
} from 'equilibre-statique';
import { combinaisons, verifierProfil, type Approche, type Combinaison, type JeuActions, type ProfilMur } from './profil';
import { combinaisons2e, verifierProfil2e, type Approche2e, type ClasseConsequences, type Profil2e } from './profil2e';
import { combinaisonsStabilite1g, combinaisonsStabilite2g, kRankine, profil1g, profil2g, type Cercle } from 'sol-ec7';
import { stabiliteCombinaison, type ResultatStabiliteMur } from './stabilite';
import { coefficientPoussee, kaRankineIncline, phiCalcul, portanceDrainee, portanceDrainee2e, pousseeActive, type Poussee, type ResultatPortance } from './sol';

const RAD_PAR_DEG = Math.PI / 180;
const MM_PAR_M = 1000;
const LARGEUR_MM = 1000;
const E_S = 200000;

/** Coefficients de l'EN 1992-1-1:2023 (gamma_V est dans beton-ec2) : k_tc (5.1.6, mise en charge avant 90 jours), f_ck,ref. */
const K_TC_2023 = 0.85;
const FCK_REF_2023 = 40;
/** Ecart de largeur d'une semelle coulee en place, EN 1997-3:2025 5.6.3, NOTE 1 de (5.10) (m). */
const DELTA_B_2E = 0.1;

export interface GeometrieMur {
  /** Hauteur du voile au-dessus de la semelle (m). */
  h: number;
  /** Epaisseurs du voile en tete et a la base (m). */
  eHaut: number;
  eBas: number;
  /** Epaisseur de la semelle, longueurs du patin et du talon (m). */
  es: number;
  patin: number;
  talon: number;
}

export interface Remblai {
  gamma: number;
  /** phi' caracteristique (degres). */
  phi: number;
  /** Surcharge variable sur toute la surface du remblai (kPa). */
  q: number;
  /** Charges reparties de largeur finie, en plus de q. */
  charges?: ChargeBande[];
  /** Part de K_a dans le coefficient de pression, de 0 a 1, le reste en K_0. 1 par defaut. */
  partKa?: number;
  /** Inclinaison du talus au-dessus du mur (degres), 0 par defaut. */
  beta?: number;
}

/** Charge repartie sur une bande de la surface du remblai, parallele au mur. */
export interface ChargeBande {
  nature: 'G' | 'Q';
  /** Intensite (kPa). */
  q: number;
  /** Distance du parement arriere du voile au bord de la bande (m). */
  distance: number;
  /** Largeur de la bande (m). */
  largeur: number;
}

export type PortanceSaisie =
  | { mode: 'annexeD'; phi: number; c: number; gamma: number; /** Hauteur de terre devant le patin (m). */ D: number }
  | { mode: 'saisie'; /** Resistance de calcul du terrain, deja divisee par gamma_Rv (kPa). */ qRd: number };

export interface Fondation {
  /** phi' caracteristique du sol d'assise pour le glissement (degres). */
  phi: number;
  /**
   * 1re generation : delta_k / phi'_k a la base, 1 pour un beton coule en place,
   * EN 1997-1 §6.5.3(10). 2e generation : k_interface sur les tangentes, 1 pour une
   * base rugueuse et 2/3 sinon, EN 1997-3 §5.5.3.
   */
  deltaSurPhi: number;
  portance: PortanceSaisie;
  /** Part de la butee de Rankine comptee devant le patin, de 0 a 1, 0 par defaut. */
  butee?: number;
}

export interface Armatures {
  fck: number;
  fyk: number;
  /** Distance de l'axe des barres au parement (mm). */
  a: number;
  /** Voile : cote remblai et cote avant (mm2/m). */
  voileArriere: number;
  voileAvant: number;
  /** Semelle : nappes superieure et inferieure (mm2/m). */
  semelleHaut: number;
  semelleBas: number;
}

export interface DonneesMur {
  geometrie: GeometrieMur;
  /** Poids volumique du beton arme (kN/m3). */
  gammaBeton: number;
  remblai: Remblai;
  fondation: Fondation;
  armatures: Armatures;
  approche: Approche;
  /** Stabilite generale (lot G1b) : absente, non calculee ; cercle null, recherche du cercle critique. */
  stabilite?: { cercle: Cercle | null };
}

export interface DonneesMur2e extends Omit<DonneesMur, 'approche'> {
  approche: Approche2e;
  consequences: ClasseConsequences;
  /** Mesures de controle des dimensions : pas de reduction de B, EN 1997-3 §5.6.3. */
  dimensionsControlees: boolean;
  /** Facteur de profondeur d_q compte : terre devant le patin durable et au moins aussi resistante. */
  profondeurComptee: boolean;
  /** Plus grande dimension des granulats D_lower (mm), EN 1992-1-1:2023. */
  Dlower: number;
}

/** Un des quatre cas de charge d'une combinaison sur la base. */
export interface CasBase {
  nom: string;
  /** Verticales majorees (sup) ou non (inf). */
  verticales: 'sup' | 'inf';
  surchargeSurTalon: boolean;
  V: number;
  H: number;
  /** Moment autour du milieu de la base, positif vers le patin (kN.m/m). */
  M: number;
  /** Excentricite vers le patin (m), negative vers le talon. */
  e: number;
  /** Largeur efficace B' (m), nulle si la resultante sort de la base. */
  Bp: number;
  sol: ResultatPortance | null;
  /** Resistance de calcul (kN/m). */
  R_d: number;
  taux: number;
}

export interface VerifSection {
  section: 'voile' | 'patin' | 'talon';
  /** Cas gouvernants, distincts pour la flexion et le tranchant. */
  casFlexion: string;
  casTranchant: string;
  /** Face tendue du cas gouvernant en flexion. */
  faceTendue: 'arriere' | 'avant' | 'haut' | 'bas';
  M_Ed: number;
  M_Rd: number;
  tauxFlexion: number;
  V_Ed: number;
  V_Rd_c: number;
  tauxTranchant: number;
  /** Chemin de calcul de V_Rd,c rendu par le moteur béton commun (note), null sans armature. */
  cheminTranchant: VerificationMoteur | null;
  /** Armature minimale §9.2.1.1 (mm2/m), et armature tendue saisie. */
  As_min: number;
  /**
   * Armature tendue requise (mm2/m) : aire dont le M_Rd egale M_Ed, pour la face tendue et le cas
   * gouvernant en flexion, trouvee par dichotomie sur la fonction de M_Rd des sections. null si M_Ed <= 0 ;
   * Infinity si meme 20 % de la section de beton ne suffit pas (section trop mince).
   */
  As_req: number | null;
  As: number;
}

export interface ResultatCombinaison {
  nom: string;
  poussee: Poussee;
  /** Valeur de calcul de phi' du remblai (degres). */
  phi_d: number;
  mu_d: number;
  /** Poussees de calcul sur l'ecran virtuel : effort (kN/m) et hauteur depuis la base (m). */
  pousseesCalcul: { origine: string; nature: 'G' | 'Q'; F: number; z: number }[];
  glissement: { H_d: number; N_d: number; R_d: number; taux: number };
  cas: CasBase[];
  /** Cas de portance le plus sollicite. */
  portance: CasBase;
  voile: VerifSection;
  patin: VerifSection;
  talon: VerifSection;
}

export interface ResultatMur {
  generation: '1re' | '2e';
  B: number;
  /** Hauteur de l'ecran virtuel (m). */
  Ht: number;
  poids: { voile: number; semelle: number; terresTalon: number; surchargeTalon: number };
  /** Renversement autour de l'arete du patin. */
  renversement: {
    Ka: number;
    /** phi' de calcul de la verification (degres). */
    phi_d: number;
    poussee: Poussee;
    pivot: Renversement;
    taux: number;
    /** 2e generation : cas de verification retenu, VC2(a) ou VC2(b). */
    cas?: string;
  };
  /**
   * Position de la resultante caracteristique. 1re generation : constat §6.5.4.
   * 2e generation : limites du tableau 5.3 de l'EN 1997-3, dont la plus chargee
   * donne e, limite et taux, avec le detail des deux.
   */
  excentricite: {
    e: number;
    limite: number;
    taux: number;
    noyauCentral: boolean;
    detail?: { eG: number; tauxG: number; eGQ: number; tauxGQ: number };
  };
  combinaisons: ResultatCombinaison[];
  /** Taux le plus eleve par nature de constat. */
  tauxExterne: number;
  tauxSections: number;
  /** Stabilite generale par combinaison (lot G1b) ; null si elle n'est pas demandee. */
  stabilite: ResultatStabiliteMur[] | null;
  tauxDispositions: number;
  verdict: 'conforme' | 'non-conforme';
  motif: string;
  avertissements: string[];
}

function positif(v: number, nom: string, unite: string): number {
  if (!(Number.isFinite(v) && v > 0)) throw new Error(`${nom} doit être un nombre strictement positif (${unite}).`);
  return v;
}

function positifOuNul(v: number, nom: string, unite: string): number {
  if (!(Number.isFinite(v) && v >= 0)) throw new Error(`${nom} doit être un nombre positif ou nul (${unite}).`);
  return v;
}

function verifierDonnees(d: DonneesMur): void {
  const g = d.geometrie;
  positif(g.h, 'La hauteur du voile', 'm');
  positif(g.eHaut, "L'épaisseur du voile en tête", 'm');
  positif(g.eBas, "L'épaisseur du voile à la base", 'm');
  if (g.eBas < g.eHaut) throw new Error("L'épaisseur du voile à la base doit être au moins égale à celle en tête (m).");
  positif(g.es, "L'épaisseur de la semelle", 'm');
  positifOuNul(g.patin, 'La longueur du patin', 'm');
  positif(g.talon, 'La longueur du talon', 'm');
  positif(d.gammaBeton, 'Le poids volumique du béton', 'kN/m3');
  positif(d.remblai.gamma, 'Le poids volumique du remblai', 'kN/m3');
  positifOuNul(d.remblai.q, 'La surcharge', 'kPa');
  const partKa = d.remblai.partKa ?? 1;
  if (!(Number.isFinite(partKa) && partKa >= 0 && partKa <= 1)) throw new Error('La part de K_a doit être comprise entre 0 et 100 %.');
  const beta = d.remblai.beta ?? 0;
  if (!(Number.isFinite(beta) && beta >= 0)) throw new Error("L'inclinaison du talus doit être un nombre positif ou nul (°).");
  if (beta > 0 && !(beta < d.remblai.phi)) throw new Error("L'inclinaison du talus doit être inférieure à l'angle de frottement du remblai (°).");
  if (beta > 0 && (d.remblai.charges?.length ?? 0) > 0) throw new Error("Un talus incliné n'est pas admis avec des charges en bande : la projection par diffusion suppose un terre-plein horizontal (-).");
  if (beta > 0 && partKa !== 1) throw new Error("Un talus incliné suppose la poussée active de Rankine : la part de K_a doit valoir 1 (-).");
  for (const c of d.remblai.charges ?? []) {
    positifOuNul(c.q, "L'intensité d'une charge en bande", 'kPa');
    positifOuNul(c.distance, "La distance d'une charge en bande", 'm');
    positif(c.largeur, "La largeur d'une charge en bande", 'm');
  }
  positif(d.fondation.deltaSurPhi, 'Le rapport delta/phi', '-');
  const a = d.armatures;
  positif(a.fck, 'f_ck', 'MPa');
  positif(a.fyk, 'f_yk', 'MPa');
  positif(a.a, "La distance de l'axe des barres au parement", 'mm');
  positifOuNul(a.voileArriere, "L'armature du voile, côté remblai", 'mm2/m');
  positifOuNul(a.voileAvant, "L'armature du voile, côté avant", 'mm2/m');
  positifOuNul(a.semelleHaut, "L'armature supérieure de la semelle", 'mm2/m');
  positifOuNul(a.semelleBas, "L'armature inférieure de la semelle", 'mm2/m');
  if (d.fondation.portance.mode === 'saisie') positif(d.fondation.portance.qRd, 'La résistance q_Rd', 'kPa');
  else {
    positifOuNul(d.fondation.portance.c, 'La cohésion', 'kPa');
    positif(d.fondation.portance.gamma, 'Le poids volumique du sol de fondation', 'kN/m3');
    positifOuNul(d.fondation.portance.D, 'La hauteur de terre devant le patin', 'm');
  }
  const butee = d.fondation.butee ?? 0;
  if (!(Number.isFinite(butee) && butee >= 0 && butee <= 1)) throw new Error('La part de butée devant le patin doit être comprise entre 0 et 1 (-).');
  if (butee > 0 && d.fondation.portance.mode === 'saisie') throw new Error("Une butée devant le patin suppose le mode annexe D de la portance (poids volumique et hauteur de terre du sol de fondation) (-).");
}

/** Poids et position (depuis l'arete du patin) de chaque bloc. */
function blocs(d: DonneesMur) {
  const { h, eHaut, eBas, es, patin, talon } = d.geometrie;
  const B = patin + eBas + talon;
  const gc = d.gammaBeton;
  const beta = (d.remblai.beta ?? 0) * RAD_PAR_DEG;
  const tanBeta = Math.tan(beta);
  // Le voile a fruit : une bande d'epaisseur eHaut contre le parement arriere,
  // et un triangle devant elle.
  const voileRect = { F: gc * eHaut * h, x: patin + eBas - eHaut / 2, z: es + h / 2 };
  const voileTri = { F: (gc * (eBas - eHaut) * h) / 2, x: patin + (2 / 3) * (eBas - eHaut), z: es + h / 3 };
  const semelle = { F: gc * B * es, x: B / 2, z: es / 2 };
  const xTalon = patin + eBas + talon / 2;
  const terres = { F: d.remblai.gamma * talon * h, x: xTalon, z: es + h / 2 };
  const surcharge = { F: d.remblai.q * talon, x: xTalon, z: es + h };
  // Coin de terre entre le talus et le talon, centre a 2/3 de sa longueur.
  const coin = {
    F: 0.5 * d.remblai.gamma * talon * talon * tanBeta,
    x: patin + eBas + (2 / 3) * talon,
    z: es + h + (talon * tanBeta) / 3,
  };
  return { B, Ht: h + es, Hp: h + es + talon * tanBeta, voileRect, voileTri, semelle, terres, surcharge, coin };
}

/**
 * Projection d'une bande sur un ecran vertical, par diffusion : pression uniforme
 * K_a q entre les droites issues du bord proche a phi' et du bord eloigne a
 * 45 + phi'/2 de l'horizontale. Methode courante, que l'EN 1997 ne donne pas : les
 * deux generations ne traitent que la surcharge uniforme.
 *
 * `a` et `largeur` sont comptes depuis l'ecran (m), `H` est sa hauteur (m), phi en
 * radians. Rend les profondeurs depuis la surface, bornees a H, ou null si la
 * diffusion passe sous l'ecran.
 */
export function projectionBande(a: number, largeur: number, phi: number, H: number): { z1: number; z2: number } | null {
  const z1 = a * Math.tan(phi);
  const z2 = Math.min((a + largeur) * Math.tan(Math.PI / 4 + phi / 2), H);
  return z1 < H && z2 > z1 ? { z1, z2 } : null;
}

/** Part d'une bande qui passe derriere l'ecran virtuel, et sa poussee caracteristique. */
function pousseesBandes(d: DonneesMur, Ka: number, phi: number) {
  const Ht = d.geometrie.h + d.geometrie.es;
  const res: { indice: number; nature: 'G' | 'Q'; P: number; z: number }[] = [];
  (d.remblai.charges ?? []).forEach((c, indice) => {
    const loin = c.distance + c.largeur - d.geometrie.talon;
    if (loin <= 0) return;
    const a = Math.max(0, c.distance - d.geometrie.talon);
    const p = projectionBande(a, loin - a, phi, Ht);
    if (p) res.push({ indice, nature: c.nature, P: Ka * c.q * (p.z2 - p.z1), z: Ht - (p.z1 + p.z2) / 2 });
  });
  return res;
}

/** Part d'une bande posee sur le talon : resultante et abscisse depuis le patin. */
function bandesSurTalon(d: DonneesMur) {
  const { patin, eBas, talon } = d.geometrie;
  const res: { indice: number; nature: 'G' | 'Q'; F: number; x: number; q: number; x1: number; x2: number }[] = [];
  (d.remblai.charges ?? []).forEach((c, indice) => {
    const L = Math.min(c.distance + c.largeur, talon) - c.distance;
    if (L > 0) res.push({ indice, nature: c.nature, F: c.q * L, x: patin + eBas + c.distance + L / 2, q: c.q, x1: patin + eBas + c.distance, x2: patin + eBas + c.distance + L });
  });
  return res;
}

/** La methode de projection n'est pas celle d'une norme : tout resultat avec une bande le dit. */
const AVERTISSEMENT_BANDES = "Charges en bande : projection par diffusion, méthode usuelle absente de l'EN 1997.";

function jeuEquilibre(j: JeuActions): JeuEquilibre {
  return { gG_dst: j.gG_dst, gG_stb: j.gG_stb, gQ_dst: j.gQ_dst, gQ_stb: j.gQ_stb };
}

function profilPour(j: JeuActions): ProfilEquilibre {
  const jeu = jeuEquilibre(j);
  return { ...profilEquilibre(), equ: jeu, glissement: jeu, upl: jeu };
}

const CHARGE_VERTICALE_G = 'composante verticale de la poussée des terres';
const CHARGE_VERTICALE_Q = 'composante verticale de la poussée de la surcharge';
const CHARGE_COIN = 'coin de terre sur le talon';
const CHARGE_BUTEE = 'butée devant le patin';

/**
 * Butee de Rankine devant le patin : butee x ½ Kp gamma_f D², avec
 * Kp = tan²(45° + phi_f,d / 2) et phi_f,d = phiCalcul(phi du sol, gPhi du jeu).
 * Rend la valeur caracteristique (kN/m), nulle sans butee.
 */
function buteeDevantPatin(d: DonneesMur, gPhi: number): number {
  const part = d.fondation.butee ?? 0;
  const p = d.fondation.portance;
  if (part <= 0 || p.mode !== 'annexeD') return 0;
  const phiF = phiCalcul(p.phi, gPhi);
  const Kp = kRankine(phiF, 'passif');
  return part * 0.5 * Kp * p.gamma * p.D * p.D;
}

/**
 * Remplace le coefficient d'une ligne de renversement, en recalculant son moment
 * de calcul. Sert aux composantes verticales de la poussee, qui doivent suivre le
 * coefficient defavorable de leur composante horizontale au lieu du coefficient
 * favorable que le moteur applique a un effort vertical.
 */
/** Poussee sur l'ecran virtuel pour un phi' donne (radians) : Rankine, talus compris. */
function pousseeMur(d: DonneesMur, phi: number): Poussee {
  const beta = (d.remblai.beta ?? 0) * RAD_PAR_DEG;
  const K = beta > 0 ? kaRankineIncline(phi, beta) : coefficientPoussee(phi, d.remblai.partKa);
  return pousseeActive(blocs(d).Hp, d.remblai.gamma, K, d.remblai.q, beta);
}

function coefficienter(r: Renversement, origine: string, gamma: number): Renversement {
  if (!r.lignes.some((l) => l.elementaire.origine === origine)) return r;
  const lignes = r.lignes.map((l) => (l.elementaire.origine === origine ? { ...l, gamma, Md: gamma * Math.abs(l.M) } : l));
  const M_stb_d = lignes.filter((l) => l.role === 'stabilisant').reduce((s, l) => s + l.Md, 0);
  return { ...r, lignes, M_stb_d, taux: M_stb_d > 0 ? r.M_dst_d / M_stb_d : Infinity };
}

function pondereVerticaux(r: Renversement, gG: number, gQ: number): Renversement {
  return coefficienter(coefficienter(r, CHARGE_VERTICALE_G, gG), CHARGE_VERTICALE_Q, gQ);
}

/** Les actions du mur, au format du moteur d'equilibre. */
function donneesEquilibre(d: DonneesMur, p: Poussee, mu: number, phi: number, buteePp = 0): DonneesEquilibre {
  const b = blocs(d);
  const ponctuelle = (id: string, nature: 'G' | 'Q', x: number, z: number, Fx: number, Fz: number): Charge => ({ type: 'ponctuelle', id, nature, x, z, Fx, Fz });
  const charges: Charge[] = [
    ponctuelle('voile', 'G', b.voileRect.x, b.voileRect.z, 0, b.voileRect.F),
    ponctuelle('semelle', 'G', b.semelle.x, b.semelle.z, 0, b.semelle.F),
    ponctuelle('terres sur le talon', 'G', b.terres.x, b.terres.z, 0, b.terres.F),
    // Vers le patin, donc vers -x.
    ponctuelle('poussée des terres', 'G', b.B, p.H / 3, -p.P_G, 0),
  ];
  if (p.P_Gv > 0) charges.push(ponctuelle(CHARGE_VERTICALE_G, 'G', b.B, p.H / 3, 0, p.P_Gv));
  if (b.voileTri.F > 0) charges.push(ponctuelle('fruit du voile', 'G', b.voileTri.x, b.voileTri.z, 0, b.voileTri.F));
  if (b.surcharge.F > 0) {
    charges.push(ponctuelle('surcharge sur le talon', 'Q', b.surcharge.x, b.surcharge.z, 0, b.surcharge.F));
    charges.push(ponctuelle('poussée de la surcharge', 'Q', b.B, p.H / 2, -p.P_Q, 0));
    if (p.P_Qv > 0) charges.push(ponctuelle(CHARGE_VERTICALE_Q, 'Q', b.B, p.H / 2, 0, p.P_Qv));
  }
  if (b.coin.F > 0) charges.push(ponctuelle(CHARGE_COIN, 'G', b.coin.x, b.coin.z, 0, b.coin.F));
  if (buteePp > 0 && d.fondation.portance.mode === 'annexeD') charges.push(ponctuelle(CHARGE_BUTEE, 'G', 0, d.fondation.portance.D / 3, buteePp, 0));
  for (const c of bandesSurTalon(d)) charges.push(ponctuelle(`bande ${c.indice + 1} sur le talon`, c.nature, c.x, b.Ht, 0, c.F));
  for (const c of pousseesBandes(d, p.Ka, phi)) charges.push(ponctuelle(`poussée de la bande ${c.indice + 1}`, c.nature, b.B, c.z, -c.P, 0));
  return { segments: [], charges, base: { xg: 0, xd: b.B, z: 0 }, mu, profondeur: 1 };
}

/** Contrainte lineaire sous la base (kPa), sans traction, x depuis le patin. */
export function contrainteSol(V: number, e: number, B: number): (x: number) => number {
  if (Math.abs(e) <= B / 6) {
    const p0 = (V / B) * (1 + (6 * e) / B);
    const pB = (V / B) * (1 - (6 * e) / B);
    return (x) => p0 + ((pB - p0) * x) / B;
  }
  const L = 3 * (B / 2 - Math.abs(e));
  const pMax = (2 * V) / L;
  return e > 0
    ? (x) => Math.max(0, pMax * (1 - x / L))
    : (x) => Math.max(0, pMax * (1 - (B - x) / L));
}

/**
 * Effort et moment autour de `x0` d'une contrainte affine par morceaux sur
 * [a ; b], par trapezes : exact sur chaque morceau, le pli du diagramme
 * triangulaire etant traite en ajoutant son abscisse aux points de coupe.
 */
function integrerPression(p: (x: number) => number, a: number, b: number, x0: number, coupes: number[]): { F: number; M: number } {
  const points = [a, ...coupes.filter((c) => c > a && c < b), b].sort((u, v) => u - v);
  let F = 0;
  let M = 0;
  for (let i = 1; i < points.length; i++) {
    const [u, v] = [points[i - 1], points[i]];
    const [pu, pv] = [p(u), p(v)];
    const L = v - u;
    F += ((pu + pv) * L) / 2;
    // Moment du trapeze : pu et pv decoupes en deux triangles.
    M += (pu * L * (u + L / 3 - x0)) / 2 + (pv * L * (u + (2 * L) / 3 - x0)) / 2;
  }
  return { F, M };
}

interface ContexteSection {
  beton: ReturnType<typeof createConcrete>;
  acier: ReturnType<typeof createSteel>;
  norme: NormProfile;
  a: number;
  /** Renseigne en 2e generation seulement : D_lower (mm). */
  Dlower?: number;
}

/**
 * Regles propres a une generation pour la stabilite externe. Le reste du calcul,
 * cas de charge et efforts dans les sections, est commun.
 */
interface Regles {
  /** tan delta avant coefficient partiel. */
  tanDeltaK(d: DonneesMur): number;
  /** Largeur dont on retire 2e pour obtenir B' (m). */
  largeurPortance(B: number): number;
  portance(p: Extract<PortanceSaisie, { mode: 'annexeD' }>, c: Combinaison, Bp: number, V: number, H: number): ResultatPortance;
}

const REGLES_1RE: Regles = {
  tanDeltaK: (d) => Math.tan((d.fondation.deltaSurPhi * d.fondation.phi * Math.PI) / 180),
  largeurPortance: (B) => B,
  portance: (p, c, Bp, V, H) =>
    portanceDrainee({ Bp, V, H, phi: phiCalcul(p.phi, c.sol.gPhi.valeur), c: p.c / c.sol.gC.valeur, gamma: p.gamma, q: p.gamma * p.D }),
};

function regles2e(d: DonneesMur2e): Regles {
  return {
    tanDeltaK: (m) => m.fondation.deltaSurPhi * Math.tan((m.fondation.phi * Math.PI) / 180),
    largeurPortance: (B) => (d.dimensionsControlees ? B : B - DELTA_B_2E),
    portance: (p, c, Bp, V, H) =>
      portanceDrainee2e({
        Bp,
        V,
        H,
        phi: phiCalcul(p.phi, c.sol.gPhi.valeur),
        c: p.c / c.sol.gC.valeur,
        gamma: p.gamma,
        q: p.gamma * p.D,
        Df: d.profondeurComptee ? p.D : undefined,
      }),
  };
}

/** V_Rd,c de l'EN 1992-1-1:2023 (moteur beton-ec2), z = 0,9 d, effort normal neglige : c'est sur (kN/m). */
function cheminVRdc2023(fck: number, fyk: number, gammaS: number, As: number, d: number, Dlower: number, V_Ed: number): VerificationMoteur {
  return cheminTranchantSansCadres2023({ fck, fyk, gammaS, As, b: LARGEUR_MM, d, Dlower, V_Ed });
}

const valeurDe = (v: VerificationMoteur, nom: string): number => v.etapes.find((e) => e.nom === nom)!.valeur;

/** Section de 1 m : la compression de section-uls est en haut, As tendue en bas. */
function sectionMetre(c: ContexteSection, hauteur: number, tendue: number, opposee: number): Section {
  const barres = [
    { depthFromTop: hauteur - c.a, area: tendue, steel: c.acier },
    { depthFromTop: c.a, area: opposee, steel: c.acier },
  ].filter((b) => b.area > 0);
  return rectangularSection({ width: LARGEUR_MM, height: hauteur, concrete: c.beton, rebars: barres });
}

/** As,min de l'EN 1992-1-1 §9.2.1.1, eq. 9.1N (mm2/m). */
function armatureMinimale(c: ContexteSection, hauteur: number, fck: number, fyk: number): number {
  // 2e generation : M_cr / (f_yk z), EN 1992-1-1:2023 (12.1), z = 0,9 d.
  if (c.Dlower !== undefined) return minimumFlexuralArea2023(fck, fyk, LARGEUR_MM, hauteur, hauteur - c.a);
  return minimumFlexuralArea2004(fctmDepuisFck(fck), fyk, LARGEUR_MM, hauteur - c.a);
}

function verifierSection(
  c: ContexteSection,
  nom: VerifSection['section'],
  cas: string,
  faceTendue: VerifSection['faceTendue'],
  hauteur: number,
  As: number,
  As2: number,
  N: number,
  M: number,
  V: number,
  fck: number,
  fyk: number,
): VerifSection {
  const As_min = armatureMinimale(c, hauteur, fck, fyk);
  let M_Rd = 0;
  let V_Rd_c = 0;
  let cheminTranchant: VerificationMoteur | null = null;
  if (As > 0) {
    const s = sectionMetre(c, hauteur, As, As2);
    const r = verifyUniaxial(s, { N, M: 0 }, c.norme);
    if (!r.converged) throw new Error(`${nom} : équilibre de la section introuvable (beton-ec2).`);
    M_Rd = Math.abs(r.M_Rd);
    cheminTranchant = c.Dlower !== undefined
      ? cheminVRdc2023(fck, fyk, c.norme.gammaS, As, hauteur - c.a, c.Dlower, V)
      : cheminTranchantSansCadres(s, { V_Ed: V, N_Ed: N }, c.norme);
    V_Rd_c = valeurDe(cheminTranchant, 'V_Rd_c');
  }
  const taux = (Ed: number, Rd: number): number => (Ed <= 0 ? 0 : Rd > 0 ? Ed / Rd : Infinity);
  return { section: nom, casFlexion: cas, casTranchant: cas, faceTendue, M_Ed: M, M_Rd, tauxFlexion: taux(M, M_Rd), V_Ed: V, V_Rd_c, tauxTranchant: taux(V, V_Rd_c), cheminTranchant, As_min, As_req: null, As };
}

/** Aire maximale cherchee pour As_req : 20 % de la section de beton de 1 m (mm2/m). */
const FRACTION_AS_MAX = 0.2;

/**
 * Armature tendue requise : M_Rd(A) = M_Ed par dichotomie, avec la meme section (sectionMetre),
 * la meme armature opposee, le meme effort normal et les memes materiaux que verifierSection.
 */
function armatureRequise(c: ContexteSection, hauteur: number, opposee: number, N: number, M: number): number | null {
  if (!(M > 0)) return null;
  const mrd = (A: number): number => {
    const r = verifyUniaxial(sectionMetre(c, hauteur, A, opposee), { N, M: 0 }, c.norme);
    return r.converged ? Math.abs(r.M_Rd) : 0;
  };
  if (mrd(0) >= M) return 0;
  let hi = FRACTION_AS_MAX * LARGEUR_MM * hauteur;
  if (mrd(hi) < M) return Infinity;
  let lo = 0;
  for (let i = 0; i < 60 && hi - lo > 1e-6 * hi; i++) {
    const mid = (lo + hi) / 2;
    if (mrd(mid) >= M) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Renseigne As_req d'une section finale (voile, patin ou talon). */
function avecArmatureRequise(c: ContexteSection, s: VerifSection, hauteur: number, N: number, As: Armatures): VerifSection {
  const opposee =
    s.section === 'voile'
      ? s.faceTendue === 'arriere' ? As.voileAvant : As.voileArriere
      : s.faceTendue === 'haut' ? As.semelleBas : As.semelleHaut;
  // Sans la nappe opposee : avec une nappe tendue presque nulle, l'axe neutre remonte au-dessus
  // d'elle et elle travaillerait en traction a bras de levier minuscule (A_s,req sans sens).
  void opposee;
  return { ...s, As_req: armatureRequise(c, hauteur, 0, N, s.M_Ed) };
}

/**
 * Enveloppe de deux cas : flexion et tranchant gouvernent chacun de leur cote,
 * le cas le plus defavorable pour l'un ne l'etant pas forcement pour l'autre.
 */
function pireSection(a: VerifSection | null, b: VerifSection): VerifSection {
  if (!a) return b;
  const flexion = b.tauxFlexion > a.tauxFlexion ? b : a;
  const tranchant = b.tauxTranchant > a.tauxTranchant ? b : a;
  return {
    ...flexion,
    casTranchant: tranchant.casTranchant,
    V_Ed: tranchant.V_Ed,
    V_Rd_c: tranchant.V_Rd_c,
    tauxTranchant: tranchant.tauxTranchant,
    cheminTranchant: tranchant.cheminTranchant,
  };
}

/**
 * Chargement du voile, console depuis la tete : source unique des efforts au pied
 * (sections) et le long du voile (diagrammes). Une bande est une pression
 * uniforme k entre les profondeurs z1 et z2 (projection par diffusion).
 */
interface ChargeVoile {
  KaG: number;
  KaQ: number;
  bandes: { k: number; z1: number; z2: number }[];
}

/** Moment et effort tranchant du voile a la profondeur s sous la tete (kN.m/m, kN/m). */
function effortsVoile(ch: ChargeVoile, s: number): { M: number; V: number } {
  let M = (ch.KaG * s ** 3) / 6 + (ch.KaQ * s ** 2) / 2;
  let V = (ch.KaG * s ** 2) / 2 + ch.KaQ * s;
  for (const x of ch.bandes) {
    const zc = Math.min(s, x.z2);
    if (zc <= x.z1) continue;
    const F = x.k * (zc - x.z1);
    V += F;
    M += F * (s - (x.z1 + zc) / 2);
  }
  return { M, V };
}

/**
 * Chargement du patin et du talon pour un cas de base : consoles depuis leur bord
 * libre. Source unique des efforts a l'encastrement et le long des consoles.
 */
interface ChargeConsoles {
  B: number;
  xh: number;
  patin: number;
  talon: number;
  wC: number;
  wT: number;
  fs: number;
  /** Coin de terre : poids, abscisse du centre de gravite, et gamma tan(beta) (kN/m3). */
  coin: { F: number; x: number; k: number };
  surTalon: { f: number; F: number; x: number; q: number; x1: number; x2: number }[];
  /** Composantes verticales de la poussee de calcul, appliquees en bout de talon (kN/m). */
  Pv_d: number;
  pression: (x: number) => number;
  coupes: number[];
}

/** Patin a la distance s de son bord libre (m) : moment et effort tranchant (kN.m/m, kN/m). */
function effortsPatin(ch: ChargeConsoles, s: number): { M: number; V: number } {
  const rp = integrerPression(ch.pression, 0, s, s, ch.coupes);
  return { V: rp.F - ch.wC * s, M: -rp.M - (ch.wC * s * s) / 2 };
}

/**
 * Talon a la distance s de son bord libre (m) : poids et terres moins reaction du
 * sol, et la charge concentree Pv_d en bout. Les bandes et le coin de terre sont
 * integres sur la part situee au-dela de la section ; a l'encastrement, les
 * resultantes du calcul de stabilite sont reprises telles quelles.
 */
function effortsTalon(ch: ChargeConsoles, s: number): { M: number; V: number } {
  const complet = s >= ch.talon;
  const xs = complet ? ch.xh : ch.B - s;
  const rt = integrerPression(ch.pression, xs, ch.B, xs, ch.coupes);
  let Fbandes = 0;
  let Mbandes = 0;
  for (const x of ch.surTalon) {
    if (complet) {
      Fbandes += x.f * x.F;
      Mbandes += x.f * x.F * (x.x - xs);
    } else if (x.x2 > xs) {
      const a = Math.max(x.x1, xs);
      const F = x.q * (x.x2 - a);
      Fbandes += x.f * F;
      Mbandes += x.f * F * ((a + x.x2) / 2 - xs);
    }
  }
  let Fcoin: number;
  let Mcoin: number;
  if (complet) {
    Fcoin = ch.fs * ch.coin.F;
    Mcoin = ch.fs * ch.coin.F * (ch.coin.x - xs);
  } else {
    // Hauteur du coin proportionnelle a la distance y a la face du voile : k y.
    const y0 = ch.talon - s;
    const T = ch.talon;
    Fcoin = (ch.fs * ch.coin.k * (T * T - y0 * y0)) / 2;
    Mcoin = ch.fs * ch.coin.k * ((T ** 3 - y0 ** 3) / 3 - (y0 * (T * T - y0 * y0)) / 2);
  }
  return {
    V: ch.wT * s + Fbandes + Fcoin + ch.Pv_d - rt.F,
    M: (ch.wT * s * s) / 2 + Mbandes + Mcoin + ch.Pv_d * (ch.B - xs) - rt.M,
  };
}

/** Resultat d'une combinaison et chargements dont il tire ses sections. */
interface DetailCombinaison {
  resultat: ResultatCombinaison;
  voile: ChargeVoile;
  /** Chargement des consoles de chaque cas dont la resultante est dans la base, par nom de cas. */
  consoles: Map<string, ChargeConsoles>;
}

function calculerCombinaison(d: DonneesMur, c: Combinaison, ctx: ContexteSection, regles: Regles): ResultatCombinaison {
  return calculerDetail(d, c, ctx, regles).resultat;
}

function calculerDetail(d: DonneesMur, c: Combinaison, ctx: ContexteSection, regles: Regles): DetailCombinaison {
  const b = blocs(d);
  const { h, es, eBas, patin, talon } = d.geometrie;
  const gamma = d.remblai.gamma;
  const q = d.remblai.q;
  const beta = (d.remblai.beta ?? 0) * RAD_PAR_DEG;
  const phi_d = phiCalcul(d.remblai.phi, c.sol.gPhi.valeur);
  const Ka = beta > 0 ? kaRankineIncline(phi_d, beta) : coefficientPoussee(phi_d, d.remblai.partKa);
  const poussee = pousseeActive(b.Hp, gamma, Ka, q, beta);
  const KaVoile = beta > 0 ? Ka * Math.cos(beta) ** 2 : Ka;

  // Poussee de calcul : toujours defavorable.
  const gG = c.geotechnique.gG_dst.valeur;
  const gQ = c.geotechnique.gQ_dst.valeur;
  const facteur = (nature: 'G' | 'Q'): number => (nature === 'G' ? gG : gQ);
  // Butee : permanente favorable. Pp_d s'ajoute a la resistance au glissement.
  const buteePp = buteeDevantPatin(d, c.sol.gPhi.valeur);
  const Pp_d = c.geotechnique.gG_stb.valeur * buteePp;

  // Glissement : moteur d'equilibre, EN 1997-1 §6.5.3(8) ou EN 1997-3 (5.16).
  // delta_d divise comme phi'.
  const tanDeltaD = regles.tanDeltaK(d) / c.sol.gPhi.valeur;
  const mu_d = tanDeltaD / c.resistance.gRh.valeur;
  const eq = verifierEquilibre(donneesEquilibre(d, poussee, mu_d, phi_d), profilPour(c.geotechnique));
  // Le moteur prend les verticales favorables ; les composantes verticales de la
  // poussee suivent le coefficient defavorable de leur composante horizontale.
  let N_d =
    eq.glissement.N_d +
    (gG - c.geotechnique.gG_stb.valeur) * poussee.P_Gv +
    (gQ - c.geotechnique.gQ_stb.valeur) * poussee.P_Qv;
  // En DA3 le beton suit A1 et le moteur n'a qu'un jeu : on corrige son poids
  // favorable si le profil donne a A1 et A2 des gamma_G,stb differents.
  if (c.structure.gG_stb.valeur !== c.geotechnique.gG_stb.valeur) {
    const poidsBeton = b.voileRect.F + b.voileTri.F + b.semelle.F;
    N_d += (c.structure.gG_stb.valeur - c.geotechnique.gG_stb.valeur) * poidsBeton;
  }
  const R_d = Math.max(0, mu_d * N_d) + Pp_d;
  const glissement = { H_d: eq.glissement.H_d, N_d, R_d, taux: R_d > 0 ? eq.glissement.H_d / R_d : Infinity };

  const pb = pousseesBandes(d, Ka, phi_d);
  const H_d = gG * poussee.P_G + gQ * poussee.P_Q + pb.reduce((s, x) => s + facteur(x.nature) * x.P, 0);
  const M_H = (gG * poussee.P_G * poussee.H) / 3 + (gQ * poussee.P_Q * poussee.H) / 2 + pb.reduce((s, x) => s + facteur(x.nature) * x.P * x.z, 0);

  const pousseesCalcul: ResultatCombinaison['pousseesCalcul'] = [
    { origine: 'poussée des terres', nature: 'G', F: gG * poussee.P_G, z: poussee.H / 3 },
    ...(q > 0 ? [{ origine: 'poussée de la surcharge', nature: 'Q' as const, F: gQ * poussee.P_Q, z: poussee.H / 2 }] : []),
    ...pb.map((x) => ({ origine: `poussée de la bande ${x.indice + 1}`, nature: x.nature, F: facteur(x.nature) * x.P, z: x.z })),
  ];

  const As = d.armatures;

  // Voile : console chargee par la poussee seule, N favorable.
  const KaG = gG * KaVoile * gamma;
  const KaQ = gQ * KaVoile * q;
  // Le voile est l'ecran reel : la bande entiere se diffuse depuis son parement.
  const chVoile: ChargeVoile = { KaG, KaQ, bandes: [] };
  for (const x of d.remblai.charges ?? []) {
    const p = projectionBande(x.distance, x.largeur, phi_d, h);
    if (!p) continue;
    chVoile.bandes.push({ k: facteur(x.nature) * Ka * x.q, z1: p.z1, z2: p.z2 });
  }
  const { M: M_v, V: V_v } = effortsVoile(chVoile, h);
  const N_v = c.structure.gG_stb.valeur * (b.voileRect.F + b.voileTri.F);
  const voile = verifierSection(ctx, 'voile', c.nom, 'arriere', eBas * MM_PAR_M, As.voileArriere, As.voileAvant, N_v, M_v, V_v, As.fck, As.fyk);

  const cas: CasBase[] = [];
  let patinV: VerifSection | null = null;
  let talonV: VerifSection | null = null;
  const xh = patin + eBas;
  const milieu = b.B / 2;

  for (const verticales of ['sup', 'inf'] as const) {
    const fc = verticales === 'sup' ? c.structure.gG_dst.valeur : c.structure.gG_stb.valeur;
    const fs = verticales === 'sup' ? c.geotechnique.gG_dst.valeur : c.geotechnique.gG_stb.valeur;
    for (const surchargeSurTalon of [true, false]) {
      const fq = surchargeSurTalon ? gQ : 0;
      const surTalon = bandesSurTalon(d).map((x) => ({ ...x, f: x.nature === 'G' ? fs : fq }));
      const beton = [b.voileRect, b.voileTri, b.semelle];
      // Talus : coin de terre (permanent, comme les terres) et composantes verticales de la
      // poussee en x = B (coefficient de leur composante horizontale). Butee : moment oppose.
      const Pv_d = gG * poussee.P_Gv + gQ * poussee.P_Qv;
      const V =
        fc * beton.reduce((s, x) => s + x.F, 0) + fs * (b.terres.F + b.coin.F) + fq * b.surcharge.F + surTalon.reduce((s, x) => s + x.f * x.F, 0) + Pv_d;
      const M =
        fc * beton.reduce((s, x) => s + x.F * (milieu - x.x), 0) +
        fs * b.terres.F * (milieu - b.terres.x) +
        fs * b.coin.F * (milieu - b.coin.x) +
        Pv_d * (milieu - b.B) -
        (d.fondation.portance.mode === 'annexeD' ? (Pp_d * d.fondation.portance.D) / 3 : 0) +
        fq * b.surcharge.F * (milieu - b.surcharge.x) +
        surTalon.reduce((s, x) => s + x.f * x.F * (milieu - x.x), 0) +
        M_H;
      const e = M / V;
      const Bp = Math.max(0, regles.largeurPortance(b.B) - 2 * Math.abs(e));
      const nom = `${c.nom}, verticales ${verticales}${surchargeSurTalon ? ', surcharge sur le talon' : ''}`;

      let sol: ResultatPortance | null = null;
      let R_d = 0;
      const p = d.fondation.portance;
      if (Bp > 0) {
        if (p.mode === 'annexeD') {
          sol = regles.portance(p, c, Bp, V, Math.max(0, H_d - Pp_d));
          R_d = (Bp * sol.q_u) / c.resistance.gRv.valeur;
        } else {
          R_d = Bp * p.qRd;
        }
      }
      const taux = R_d > 0 ? V / R_d : Infinity;
      cas.push({ nom, verticales, surchargeSurTalon, V, H: H_d, M, e, Bp, sol, R_d, taux });

      // Sections : contrainte lineaire de ce cas. Si la resultante sort de la
      // base, l'etat n'existe pas : la portance est deja refusee.
      if (Bp <= 0) continue;
      const pression = contrainteSol(V, e, b.B);
      const coupes = Math.abs(e) > b.B / 6 ? [e > 0 ? 3 * (milieu - e) : b.B - 3 * (milieu + e)] : [];

      const wC = fc * d.gammaBeton * es;
      const wT = wC + fs * gamma * h + fq * q;
      const ch: ChargeConsoles = {
        B: b.B,
        xh,
        patin,
        talon,
        wC,
        wT,
        fs,
        coin: { F: b.coin.F, x: b.coin.x, k: gamma * Math.tan(beta) },
        surTalon,
        Pv_d,
        pression,
        coupes,
      };
      consoles.set(nom, ch);

      // Patin : reaction du sol moins poids de la semelle, console au nu du voile.
      const { M: Mp, V: V_p } = effortsPatin(ch, patin);
      patinV = pireSection(
        patinV,
        Mp >= 0
          ? verifierSection(ctx, 'patin', nom, 'bas', es * MM_PAR_M, As.semelleBas, As.semelleHaut, 0, Mp, Math.abs(V_p), As.fck, As.fyk)
          : verifierSection(ctx, 'patin', nom, 'haut', es * MM_PAR_M, As.semelleHaut, As.semelleBas, 0, -Mp, Math.abs(V_p), As.fck, As.fyk),
      );

      // Talon : poids et terres moins reaction du sol, console au nu du voile.
      const { M: M_t, V: V_t } = effortsTalon(ch, talon);
      talonV = pireSection(
        talonV,
        M_t >= 0
          ? verifierSection(ctx, 'talon', nom, 'haut', es * MM_PAR_M, As.semelleHaut, As.semelleBas, 0, M_t, Math.abs(V_t), As.fck, As.fyk)
          : verifierSection(ctx, 'talon', nom, 'bas', es * MM_PAR_M, As.semelleBas, As.semelleHaut, 0, -M_t, Math.abs(V_t), As.fck, As.fyk),
      );
    }
  }

  const portance = cas.reduce((x, y) => (y.taux > x.taux ? y : x));
  if (!patinV || !talonV) {
    // Aucun cas n'a de resultante dans la base : les sections ne sont pas calculables.
    throw new Error('La résultante sort de la base dans tous les cas : les sections ne sont pas calculables, revoir la géométrie.');
  }
  const resultat: ResultatCombinaison = {
    nom: c.nom, poussee, phi_d: (phi_d * 180) / Math.PI, mu_d, pousseesCalcul, glissement, cas, portance,
    voile: avecArmatureRequise(ctx, voile, eBas * MM_PAR_M, N_v, As),
    patin: avecArmatureRequise(ctx, patinV, es * MM_PAR_M, 0, As),
    talon: avecArmatureRequise(ctx, talonV, es * MM_PAR_M, 0, As),
  };
  return { resultat, voile: chVoile, consoles };
}

function nombreAffiche(valeur: number): string {
  if (!Number.isFinite(valeur)) return 'infini';
  return valeur.toFixed(3).replace('.', ',');
}

/** Controles des donnees et du profil de la 2e generation. */
function verifierDonnees2e(d: DonneesMur2e, profil: Profil2e): void {
  verifierProfil2e(profil);
  verifierDonnees({ ...d, approche: 'DA1' });
  positif(d.Dlower, 'D_lower', 'mm');
  if (d.Dlower < 8) throw new Error("D_lower inférieur à 8 mm : hors du domaine de l'EN 1992-1-1:2023 (mm).");
  if (d.fondation.deltaSurPhi > 1) throw new Error("k_interface ne peut pas dépasser 1 (EN 1997-3 §5.5.3) (-).");
}

/** Contexte des sections en 1re generation : materiaux et profil EC2. */
function contexte1re(d: DonneesMur, norme: NormProfile): ContexteSection {
  return {
    beton: createConcrete(d.armatures.fck, norme),
    acier: createSteel(d.armatures.fyk, E_S, norme),
    norme,
    a: d.armatures.a,
  };
}

/** Contexte des sections en 2e generation : EN 1992-1-1:2023, f_cd = eta_cc k_tc f_ck / gamma_C. */
function contexte2e(d: DonneesMur2e): ContexteSection {
  const { fck, fyk } = d.armatures;
  const norme: NormProfile = {
    name: 'EN 1992-1-1:2023',
    gammaC: 1.5,
    gammaS: 1.15,
    alphaCc: Math.min((FCK_REF_2023 / fck) ** (1 / 3), 1) * K_TC_2023,
    nBands: ec2Recommended().nBands,
  };
  return { beton: createConcrete(fck, norme), acier: createSteel(fyk, E_S, norme), norme, a: d.armatures.a, Dlower: d.Dlower };
}

/**
 * Verifie le mur : renversement EQU (EN 1997-1 §2.4.7.2 ; moteur
 * equilibre-statique), glissement et portance selon l'approche choisie
 * (§6.5.2, §6.5.3 ; annexe D), position de la resultante (§6.5.4), flexion et
 * tranchant du voile, du patin et du talon (EN 1992-1-1 §6.1, §6.2.2, moteur
 * section-uls), armature minimale (§9.2.1.1).
 */
export function verifierMur(d: DonneesMur, profil: ProfilMur, norme: NormProfile = ec2Recommended()): ResultatMur {
  verifierProfil(profil);
  verifierDonnees(d);
  const b = blocs(d);

  // Profil EC2 fourni par l'outil (annexe nationale, lot E) ; recommande par defaut.
  const ctx = contexte1re(d, norme);

  // EQU : jeu propre, phi' divise par son gamma de A.2. Pas de portance ici.
  const phiE = phiCalcul(d.remblai.phi, profil.EQU.sol.gPhi.valeur);
  const pE = pousseeMur(d, phiE);
  const KaE = pE.Ka;
  const eqE = verifierEquilibre(donneesEquilibre(d, pE, 0, phiE, buteeDevantPatin(d, profil.EQU.sol.gPhi.valeur)), profilPour(profil.EQU.actions));
  const pivot = pondereVerticaux(eqE.renversement[0], profil.EQU.actions.gG_dst.valeur, profil.EQU.actions.gQ_dst.valeur);

  // Excentricite : toutes actions caracteristiques, surcharge comprise.
  const pK = pousseeMur(d, phiCalcul(d.remblai.phi, 1));
  const eqK = verifierEquilibre(donneesEquilibre(d, pK, 0, phiCalcul(d.remblai.phi, 1), buteeDevantPatin(d, 1)), profilPour(profil.EQU.actions)).excentricite;
  if (!eqK) throw new Error('Aucun effort normal sur la base : vérifier les poids saisis.');
  const excentricite = { e: eqK.e, limite: b.B / 3, taux: eqK.e / (b.B / 3), noyauCentral: eqK.noyauCentral };

  const res = combinaisons(d.approche, profil).map((c) => calculerCombinaison(d, c, ctx, REGLES_1RE));

  const avertissements: string[] = [];
  if (!excentricite.noyauCentral) avertissements.push('Résultante caractéristique hors du noyau central (e > B/6) : base partiellement décomprimée.');
  if (d.remblai.charges?.length) avertissements.push(AVERTISSEMENT_BANDES);

  const r = conclure('1re', b, { Ka: KaE, phi_d: (phiE * 180) / Math.PI, poussee: pE, pivot, taux: pivot.taux }, excentricite, res, avertissements);
  if (!d.stabilite) return r;
  const cercle = d.stabilite.cercle;
  return { ...r, stabilite: combinaisonsStabilite1g(d.approche, profil1g()).map((cb) => stabiliteCombinaison(d, cb, cercle)) };
}

/**
 * Verifie le mur en 2e generation. Basculement : VC2(a) et VC2(b) de l'EN 1990:2023
 * (EN 1997-1:2024 §8.1.3.1), coefficients sur les actions seules, phi' representatif.
 * Glissement et portance : combinaisons du tableau 7.2 de l'EN 1997-3:2025 (§5.6.3,
 * §5.6.4 ; annexe B.4). Excentricite : tableau 5.3. Sections : EN 1992-1-1:2023, avec
 * le moteur section-uls pour la flexion (f_cd = eta_cc k_tc f_ck / gamma_C).
 *
 * Choix declares, en plus de ceux de la 1re generation :
 *  - e se calcule sur la largeur nominale ; B' = B_d - 2e, B_d = B - 0,1 m sauf
 *    dimensions controlees ; les sections gardent la largeur nominale ;
 *  - phi' est pris comme un angle de pic, gamma = 1,25 k_M et non 1,1 k_M : c'est sur ;
 *  - terres sur le talon, meme source que la poussee, a gamma_G,stb en VC2(a) ; poids
 *    du beton, independant de la poussee, a gamma_G,fav ;
 *  - voile verifie comme une poutre, sans les regles propres aux voiles.
 */
export function verifierMur2e(d: DonneesMur2e, profil: Profil2e): ResultatMur {
  verifierDonnees2e(d, profil);
  const b = blocs(d as unknown as DonneesMur);
  const m = d as unknown as DonneesMur;

  const ctx = contexte2e(d);

  // Basculement : phi' representatif, VC2(a) et VC2(b), le moins favorable.
  const phiRep = phiCalcul(d.remblai.phi, 1);
  const pK = pousseeMur(m, phiRep);
  const Ka = pK.Ka;
  const kF = profil.kF[d.consequences];
  const gQ = kF.valeur * profil.gQ.valeur;
  const vc2 = (cas: string, gG: number, gTerres: number) => {
    const source = 'EN 1990:2023, tableau A.1.8';
    const v = (valeur: number) => ({ valeur, source });
    const jeu: JeuActions = { gG_dst: v(gG), gG_stb: v(profil.gG_fav.valeur), gQ_dst: v(gQ), gQ_stb: v(0) };
    const brut = pondereVerticaux(verifierEquilibre(donneesEquilibre(m, pK, 0, phiRep, buteeDevantPatin(m, 1)), profilPour(jeu)).renversement[0], gG, gQ);
    const lignes = brut.lignes.map((l) =>
      l.elementaire.origine.includes('terres sur le talon') && l.role === 'stabilisant' ? { ...l, gamma: gTerres, Md: gTerres * Math.abs(l.M) } : l,
    );
    const M_stb_d = lignes.filter((l) => l.role === 'stabilisant').reduce((s, l) => s + l.Md, 0);
    return { cas, pivot: { ...brut, lignes, M_stb_d, taux: M_stb_d > 0 ? brut.M_dst_d / M_stb_d : Infinity } };
  };
  const a = vc2('VC2(a)', kF.valeur * profil.gG.valeur, profil.gG_stb_VC2a.valeur);
  const bb = vc2('VC2(b)', 1, 1);
  const renv = bb.pivot.taux > a.pivot.taux ? bb : a;

  // Excentricite, tableau 5.3 : permanentes seules, puis avec la variable.
  const milieu = b.B / 2;
  const PpK = buteeDevantPatin(m, 1);
  const poids = [b.voileRect, b.voileTri, b.semelle, b.terres, b.coin, { F: pK.P_Gv, x: b.B }, ...bandesSurTalon(m).filter((x) => x.nature === 'G')];
  const pb = pousseesBandes(m, Ka, phiRep);
  const momentBandes = (n: 'G' | 'Q') => pb.filter((x) => x.nature === n).reduce((s, x) => s + x.P * x.z, 0);
  const V0 = poids.reduce((s, x) => s + x.F, 0);
  const M0 = poids.reduce((s, x) => s + x.F * (milieu - x.x), 0);
  const momentButee = m.fondation.portance.mode === 'annexeD' ? (PpK * m.fondation.portance.D) / 3 : 0;
  const eG = (M0 + (pK.P_G * pK.H) / 3 - momentButee + momentBandes('G')) / V0;
  const eGQ = (M0 + (pK.P_G * pK.H) / 3 - momentButee + momentBandes('G') + (pK.P_Q * pK.H) / 2 + pK.P_Qv * (milieu - b.B) + momentBandes('Q')) / (V0 + pK.P_Qv);
  const tauxG = Math.abs(eG) / (b.B / 6);
  const tauxGQ = Math.abs(eGQ) / (b.B / 3);
  const excentricite =
    tauxG >= tauxGQ
      ? { e: eG, limite: b.B / 6, taux: tauxG, noyauCentral: Math.abs(eGQ) <= b.B / 6, detail: { eG, tauxG, eGQ, tauxGQ } }
      : { e: eGQ, limite: b.B / 3, taux: tauxGQ, noyauCentral: Math.abs(eGQ) <= b.B / 6, detail: { eG, tauxG, eGQ, tauxGQ } };

  if (d.fondation.portance.mode === 'annexeD') {
    const phi = (d.fondation.phi * Math.PI) / 180;
    if (Math.atan(d.fondation.deltaSurPhi * Math.tan(phi)) < phi / 2) {
      throw new Error("Interface trop lisse : l'annexe B.4 de l'EN 1997-3 ne donne N_gamma que pour delta au moins égal à phi'/2 ; saisir q_Rd (-).");
    }
  }
  const regles = regles2e(d);
  const res = combinaisons2e(d.approche, d.consequences, profil).map((c) => calculerCombinaison(m, c, ctx, regles));

  const avertissements: string[] = [];
  const eMax = Math.max(...res.flatMap((r) => r.cas.map((c) => Math.abs(c.e))));
  if (eMax > b.B / 3) {
    avertissements.push('Excentricité de calcul supérieure à B/3 : revoir les valeurs de calcul des actions et la position du bord de la semelle (EN 1997-3 §5.6.3).');
  }
  if (!d.dimensionsControlees) avertissements.push('Largeur de calcul de la portance réduite de 0,1 m (EN 1997-3 §5.6.3).');
  if (d.remblai.charges?.length) avertissements.push(AVERTISSEMENT_BANDES);

  const r = conclure('2e', b, { Ka, phi_d: d.remblai.phi, poussee: pK, pivot: renv.pivot, taux: renv.pivot.taux, cas: renv.cas }, excentricite, res, avertissements);
  if (!d.stabilite) return r;
  const cercle = d.stabilite.cercle;
  return { ...r, stabilite: combinaisonsStabilite2g(d.consequences, profil2g()).map((cb) => stabiliteCombinaison(m, cb, cercle)) };
}

/** Point d'un diagramme : s depuis le bord libre (m), moment (kN.m/m) et effort tranchant (kN/m). */
export interface PointEffort {
  s: number;
  M: number;
  V: number;
}

/**
 * Diagramme des efforts d'une console du mur (voile, patin ou talon), pour son cas
 * gouvernant en flexion.
 *
 * Signes : M est celui des sections de `verifierMur`, positif quand la face tendue
 * du cas est la face arriere (voile), basse (patin) ou haute (talon), negatif de
 * l'autre cote ; V est l'effort tranchant signe de la meme coupe, dont la valeur
 * absolue est le V_Ed des sections. N est neglige, comme pour les sections.
 */
export interface DiagrammeElement {
  element: 'voile' | 'patin' | 'talon';
  /** Nom du cas gouvernant en flexion de l'element (= VerifSection.casFlexion). */
  cas: string;
  /** s = 0 au bord libre (tete du voile, bout du patin, bout du talon), s croissant vers l'encastrement. */
  points: PointEffort[];
}

const POINTS_DIAGRAMME = 21;

/** Abscisses du diagramme : grille reguliere de 21 points et abscisses de rupture de pente, bornees a [0 ; L]. */
function abscissesDiagramme(L: number, coupes: number[]): number[] {
  const s = Array.from({ length: POINTS_DIAGRAMME }, (_, i) => (L * i) / (POINTS_DIAGRAMME - 1));
  const tous = [...s, ...coupes.filter((c) => c > 0 && c < L)].sort((u, v) => u - v);
  return tous.filter((v, i) => i === 0 || v - tous[i - 1] > 1e-9 * L);
}

/** Pour chaque element, le detail de la combinaison ou la flexion est la plus chargee, puis le diagramme de son cas. */
function diagrammesDe(d: DonneesMur, details: DetailCombinaison[]): DiagrammeElement[] {
  const { h, patin, talon } = d.geometrie;
  const pire = (nom: 'voile' | 'patin' | 'talon') => details.reduce((a, x) => (x.resultat[nom].tauxFlexion > a.resultat[nom].tauxFlexion ? x : a));

  const dv = pire('voile');
  const voile: DiagrammeElement = {
    element: 'voile',
    cas: dv.resultat.voile.casFlexion,
    points: abscissesDiagramme(h, dv.voile.bandes.flatMap((x) => [x.z1, x.z2])).map((s) => ({ s, ...effortsVoile(dv.voile, s) })),
  };

  const elementConsole = (nom: 'patin' | 'talon'): DiagrammeElement => {
    const dd = pire(nom);
    const cas = dd.resultat[nom].casFlexion;
    const ch = dd.consoles.get(cas);
    if (!ch) throw new Error(`Cas ${cas} sans chargement de console : diagramme impossible.`);
    if (nom === 'patin') {
      return { element: nom, cas, points: abscissesDiagramme(patin, ch.coupes).map((s) => ({ s, ...effortsPatin(ch, s) })) };
    }
    const coupes = [...ch.coupes, ...ch.surTalon.flatMap((x) => [x.x1, x.x2])].map((x) => ch.B - x);
    return { element: nom, cas, points: abscissesDiagramme(talon, coupes).map((s) => ({ s, ...effortsTalon(ch, s) })) };
  };
  return [voile, elementConsole('patin'), elementConsole('talon')];
}

/**
 * Diagrammes de M et V du voile, du patin et du talon (1re generation), pour le cas
 * gouvernant en flexion de chaque element. Memes chargements, memes coefficients et
 * memes fonctions que les sections de `verifierMur` : le dernier point de chaque
 * diagramme redonne M_Ed et V_Ed du tableau des sections.
 */
export function diagrammesEfforts(d: DonneesMur, profil: ProfilMur, norme: NormProfile = ec2Recommended()): DiagrammeElement[] {
  verifierProfil(profil);
  verifierDonnees(d);
  const ctx = contexte1re(d, norme);
  return diagrammesDe(d, combinaisons(d.approche, profil).map((c) => calculerDetail(d, c, ctx, REGLES_1RE)));
}

/** Diagrammes de M et V en 2e generation : meme principe que `diagrammesEfforts`, regles de `verifierMur2e`. */
export function diagrammesEfforts2e(d: DonneesMur2e, profil: Profil2e): DiagrammeElement[] {
  verifierDonnees2e(d, profil);
  const m = d as unknown as DonneesMur;
  const ctx = contexte2e(d);
  const regles = regles2e(d);
  return diagrammesDe(m, combinaisons2e(d.approche, d.consequences, profil).map((c) => calculerDetail(m, c, ctx, regles)));
}

/** Les taux par nature de constat, et le verdict. */
function conclure(
  generation: ResultatMur['generation'],
  b: ReturnType<typeof blocs>,
  renversement: ResultatMur['renversement'],
  excentricite: ResultatMur['excentricite'],
  res: ResultatCombinaison[],
  avertissements: string[],
): ResultatMur {
  const pivot = renversement.pivot;
  const lignesExt: [string, number][] = [
    ["renversement autour de l'arête du patin", pivot.taux],
    ...res.flatMap((r): [string, number][] => [
      [`glissement, ${r.nom}`, r.glissement.taux],
      [`portance, ${r.nom}`, r.portance.taux],
    ]),
  ];
  const lignesSec: [string, number][] = res.flatMap((r) =>
    [r.voile, r.patin, r.talon].flatMap((s): [string, number][] => [
      [`flexion du ${s.section}, ${r.nom}`, s.tauxFlexion],
      [`tranchant du ${s.section}, ${r.nom}`, s.tauxTranchant],
    ]),
  );
  const lignesDisp: [string, number][] = [
    ['excentricité de la résultante', excentricite.taux],
    ...res.flatMap((r) =>
      [r.voile, r.patin, r.talon].map((s): [string, number] => [`armature minimale du ${s.section}`, s.As > 0 ? s.As_min / s.As : Infinity]),
    ),
  ];
  const max = (l: [string, number][]): [string, number] => l.reduce((a, v) => (v[1] > a[1] ? v : a));
  const tous = [...lignesExt, ...lignesSec, ...lignesDisp];
  const [nom, tMax] = max(tous);
  const ok = tMax <= 1;

  return {
    generation,
    B: b.B,
    Ht: b.Ht,
    poids: { voile: b.voileRect.F + b.voileTri.F, semelle: b.semelle.F, terresTalon: b.terres.F, surchargeTalon: b.surcharge.F },
    renversement,
    excentricite,
    combinaisons: res,
    tauxExterne: max(lignesExt)[1],
    tauxSections: max(lignesSec)[1],
    tauxDispositions: max(lignesDisp)[1],
    verdict: ok ? 'conforme' : 'non-conforme',
    motif: `${ok ? 'Vérifications satisfaites' : 'Vérifications non satisfaites'} : taux maximal ${nombreAffiche(tMax)} (${nom}).`,
    avertissements,
    stabilite: null,
  };
}
