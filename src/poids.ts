/**
 * Mur poids en beton ou en maconnerie, par metre de mur (lot G2) : stabilite externe (EN 1997-1
 * et EN 1997-3) et stabilite interne par joint horizontal (methode des contraintes admissibles).
 *
 * Repere : x depuis l'arete avant de la base (le pied) vers le remblai, z vers le haut depuis la
 * base. Le contour est un polygone simple, parcouru dans le sens trigonometrique, qui commence par
 * la base : (0 ; 0) puis (B ; 0), le talon. Toute forme est admise (trapeze, socle, gradins) tant
 * que chaque section horizontale est d'un seul tenant.
 *
 * Choix de modelisation, declares :
 *  - poussee de Coulomb (sol-ec7, `kCoulomb`) sur l'ecran fictif qui va du talon a l'angle
 *    arriere de la tete (point le plus haut, puis le plus en arriere) ; le terre-plein part de cet
 *    angle avec la pente beta et porte la surcharge q (kPa en projection horizontale). Le sol
 *    compris entre l'ecran fictif et un dos non plan (gradins, socle) pese sur le mur ; delta est
 *    applique sur l'ecran fictif ;
 *  - P_G = ½ K gamma H² a H/3 et P_Q = K q H cos beta cos lambda / cos(beta + lambda) a H/2, le
 *    long de l'ecran fictif, inclinees de delta sur sa normale ;
 *  - comme pour le mur en L : composantes verticales de la poussee au coefficient defavorable de
 *    leur composante horizontale ; delta_d et delta de base divises comme phi' ; butee de Rankine
 *    devant le pied en option ;
 *  - interne : a chaque joint horizontal, actions caracteristiques sur la partie superieure (poids,
 *    terres du dos, poussee de la hauteur restante), sans traction (resultante dans le tiers central),
 *    compression maximale (diagramme lineaire, triangle reduit si la resultante sort du tiers central)
 *    sous une contrainte admissible saisie, glissement N tan phi_joint / T au-dessus d'un seuil.
 *    C'est la methode classique ; l'EN 1996 (outil Maconnerie) ou l'EN 1992 en beton non arme restent
 *    a faire a part pour une justification reglementaire du corps du mur.
 */
import { coinCritique, combinaisonsStabilite1g, combinaisonsStabilite2g, kCoulomb, kRankine, repartitionCoin, profil1g, profil2g, type Cercle } from 'sol-ec7';
import { stabilitePoidsCombinaison } from './stabilitePoids';
import type { ResultatStabiliteMur } from './stabilite';
import { combinaisons, verifierProfil, type Approche, type Combinaison, type ProfilMur } from './profil';
import { combinaisons2e, verifierProfil2e, type Approche2e, type ClasseConsequences, type Profil2e } from './profil2e';
import { phiCalcul, portanceDrainee, portanceDrainee2e, type ResultatPortance } from './sol';
import type { Fondation, PortanceSaisie } from './mur';

const RAD = Math.PI / 180;
const EPS = 1e-9;
/** Ecart de largeur d'une semelle coulee en place, EN 1997-3:2025 5.6.3, NOTE 1 de (5.10) (m). */
const DELTA_B_2E = 0.1;
/** Nombre de joints reguliers, en plus des niveaux des sommets du contour. */
const NB_JOINTS = 20;

export interface PointMur {
  x: number;
  z: number;
}

export interface RemblaiPoids {
  gamma: number;
  /** phi' caracteristique (degres). */
  phi: number;
  /** Frottement sol-mur sur l'ecran fictif (degres), de 0 a phi'. */
  delta: number;
  /** Pente du terre-plein (degres), de 0 a phi'. */
  beta: number;
  /** Surcharge variable sur le terre-plein (kPa, projection horizontale). */
  q: number;
  /**
   * Terre-plein irregulier (optionnel) : points (x ; z) du repere du mur derriere l'angle arriere de
   * la tete, x croissants, prolonge horizontalement au-dela du dernier. La tete est le premier point
   * implicite. Poussee alors par les coins d'essai (sol-ec7) ; beta doit etre nul.
   */
  terrain?: PointMur[];
}

export interface JointsPoids {
  /** Contrainte de compression admissible (MPa) : 8 en beton, 3 en maconnerie dans le cas d'ecole. */
  fAdm: number;
  /** tan phi du joint (frottement beton sur beton ou mortier). */
  tanPhi: number;
  /** Seuil du coefficient de glissement dans un joint, 1,5 par defaut. */
  Fmin?: number;
}

export interface DonneesMurPoids {
  contour: PointMur[];
  /** Poids volumique du mur (kN/m3). */
  gammaMur: number;
  remblai: RemblaiPoids;
  fondation: Fondation;
  joints: JointsPoids;
  approche: Approche;
  /** Stabilite generale : absente, non calculee ; cercle null, recherche du cercle critique. */
  stabilite?: { cercle: Cercle | null };
}

export interface DonneesMurPoids2e extends Omit<DonneesMurPoids, 'approche'> {
  approche: Approche2e;
  consequences: ClasseConsequences;
  /** Mesures de controle des dimensions : pas de reduction de B, EN 1997-3 §5.6.3. */
  dimensionsControlees: boolean;
  /** Facteur de profondeur d_q compte. */
  profondeurComptee: boolean;
}

/** Forme parametree courante : socle, faces avant et arriere droites. */
export interface FormeTrapeze {
  /** Largeur de la base et hauteur totale (m). */
  B: number;
  H: number;
  /** Largeur en tete (m). */
  bTete: number;
  /** Hauteur du socle de largeur B (m), 0 sans socle. */
  hSocle: number;
  /** Retraits de la face avant et du dos sur le socle (m), depuis le pied et le talon. */
  debordAvant: number;
  debordArriere: number;
  /** Deport horizontal de l'angle arriere de la tete par rapport au haut du dos du socle (m), positif vers le remblai. */
  dxDos: number;
}

export interface GeometriePoids {
  B: number;
  H: number;
  /** Hauteur de l'ecran fictif (m) : H, ou plus si l'ecran est vertical sous un talus. */
  hEcran: number;
  /** Angle arriere de la tete. */
  tete: PointMur;
  /** Inclinaison de l'ecran fictif sur la verticale (rad), positive vers le remblai ; 0 si l'ecran est vertical. */
  lambda: number;
  /** Aire et centre de gravite du mur. */
  aire: number;
  xG: number;
  zG: number;
  /** Sol entre l'ecran fictif et le dos (vide si le dos est plan), son aire et son centre. */
  polygoneSol: PointMur[];
  aireSol: number;
  xSol: number;
  zSol: number;
  /** Largeur de terre-plein au-dessus du dos (ecran vertical), qui porte la surcharge sur le mur (m). */
  largeurSurcharge: number;
}

export interface PousseePoids {
  K: number;
  /** Poussees totales des terres et de la surcharge (kN/m). */
  P_G: number;
  P_Q: number;
  /** Composantes horizontales (vers le pied) et verticales (vers le bas, signees) (kN/m). */
  P_Gh: number;
  P_Gv: number;
  P_Qh: number;
  P_Qv: number;
  /** Points d'application sur l'ecran fictif. */
  pointG: PointMur;
  pointQ: PointMur;
}

export interface LigneMoment {
  origine: string;
  role: 'destabilisant' | 'stabilisant';
  F: number;
  bras: number;
  gamma: number;
  Md: number;
}

export interface RenversementPoids {
  cas: string;
  phi_d: number;
  K: number;
  lignes: LigneMoment[];
  M_dst_d: number;
  M_stb_d: number;
  taux: number;
}

export interface CasBasePoids {
  nom: string;
  verticales: 'sup' | 'inf';
  V: number;
  H: number;
  /** Moment autour du milieu de la base, positif vers le pied (kN.m/m). */
  M: number;
  /** Excentricite vers le pied (m). */
  e: number;
  Bp: number;
  sol: ResultatPortance | null;
  R_d: number;
  taux: number;
}

export interface CombinaisonPoids {
  nom: string;
  /** phi' et delta de calcul (degres). */
  phi_d: number;
  delta_d: number;
  poussee: PousseePoids;
  glissement: { H_d: number; N_d: number; R_d: number; mu_d: number; taux: number };
  cas: CasBasePoids[];
  portance: CasBasePoids;
}

export interface JointPoids {
  /** Altitude du joint (m), largeur et abscisses de ses bords. */
  z: number;
  b: number;
  xAvant: number;
  xArriere: number;
  /** Effort normal, effort tangent (kN/m), excentricite vers l'avant (m). */
  N: number;
  T: number;
  e: number;
  /** Contrainte maximale de compression (MPa). */
  sigmaMax: number;
  tauxTraction: number;
  tauxCompression: number;
  Fglissement: number;
  tauxGlissement: number;
}

export interface ResultatMurPoids {
  generation: '1re' | '2e';
  geometrie: GeometriePoids;
  /** Poids du mur et du sol sur le dos (kN/m). */
  poids: { mur: number; sol: number };
  /** Poussee caracteristique. */
  poussee: PousseePoids;
  renversement: RenversementPoids;
  excentricite: { e: number; limite: number; taux: number; noyauCentral: boolean; detail?: { eG: number; tauxG: number; eGQ: number; tauxGQ: number } };
  combinaisons: CombinaisonPoids[];
  joints: JointPoids[];
  /** Joint le plus sollicite pour chaque critere. */
  interne: { traction: JointPoids; compression: JointPoids; glissement: JointPoids } | null;
  tauxExterne: number;
  tauxInterne: number;
  /** Stabilite generale par combinaison ; null si elle n'est pas demandee. */
  stabilite: ResultatStabiliteMur[] | null;
  verdict: 'conforme' | 'non-conforme';
  motif: string;
  avertissements: string[];
}

// ---------------------------------------------------------------- geometrie

function positif(v: number, nom: string, unite: string): number {
  if (!(Number.isFinite(v) && v > 0)) throw new Error(`${nom} doit être un nombre strictement positif (${unite}).`);
  return v;
}

function positifOuNul(v: number, nom: string, unite: string): number {
  if (!(Number.isFinite(v) && v >= 0)) throw new Error(`${nom} doit être un nombre positif ou nul (${unite}).`);
  return v;
}

/** Contour d'une forme parametree (sens trigonometrique, base en premier). */
export function contourTrapeze(f: FormeTrapeze): PointMur[] {
  positif(f.B, 'La largeur de la base', 'm');
  positif(f.H, 'La hauteur du mur', 'm');
  positif(f.bTete, 'La largeur en tête', 'm');
  positifOuNul(f.hSocle, 'La hauteur du socle', 'm');
  positifOuNul(f.debordAvant, 'Le débord avant du socle', 'm');
  positifOuNul(f.debordArriere, 'Le débord arrière du socle', 'm');
  if (!Number.isFinite(f.dxDos)) throw new Error('Le déport du dos doit être un nombre (m).');
  if (!(f.hSocle < f.H)) throw new Error('La hauteur du socle doit être inférieure à celle du mur (m).');
  if (f.hSocle === 0 && (f.debordAvant > 0 || f.debordArriere > 0)) throw new Error('Des débords supposent un socle de hauteur non nulle (m).');
  const xDos = f.B - f.debordArriere;
  const xt = xDos + f.dxDos;
  const xf = xt - f.bTete;
  if (!(f.debordAvant < xDos)) throw new Error('Les débords du socle ne laissent pas de largeur au fût (m).');
  if (!(xf < xt) || xf < -EPS) throw new Error("La tête dépasse en avant du pied : réduire la largeur en tête ou le déport du dos (m).");
  const pts: PointMur[] = [
    { x: 0, z: 0 },
    { x: f.B, z: 0 },
  ];
  if (f.hSocle > 0) {
    pts.push({ x: f.B, z: f.hSocle });
    if (f.debordArriere > 0) pts.push({ x: xDos, z: f.hSocle });
  }
  pts.push({ x: xt, z: f.H }, { x: xf, z: f.H });
  if (f.hSocle > 0) {
    pts.push({ x: f.debordAvant, z: f.hSocle });
    if (f.debordAvant > 0) pts.push({ x: 0, z: f.hSocle });
  }
  return sansDoublons(pts);
}

function sansDoublons(pts: PointMur[]): PointMur[] {
  const r = pts.filter((p, i) => {
    const q = pts[(i + pts.length - 1) % pts.length];
    return Math.abs(p.x - q.x) > EPS || Math.abs(p.z - q.z) > EPS;
  });
  return r;
}

/** Aire signee et centre de gravite d'un polygone. */
function aireCentre(p: PointMur[]): { A: number; x: number; z: number } {
  let A = 0;
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < p.length; i += 1) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    const c = a.x * b.z - b.x * a.z;
    A += c;
    sx += (a.x + b.x) * c;
    sz += (a.z + b.z) * c;
  }
  A /= 2;
  return Math.abs(A) < EPS ? { A: 0, x: 0, z: 0 } : { A, x: sx / (6 * A), z: sz / (6 * A) };
}

function orient(a: PointMur, b: PointMur, c: PointMur): number {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

function secants(a: PointMur, b: PointMur, c: PointMur, d: PointMur): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < -EPS && o3 * o4 < -EPS;
}

/** Partie du polygone au-dessus de z0 (Sutherland-Hodgman sur un demi-plan). */
function decouperAuDessus(p: PointMur[], z0: number): PointMur[] {
  const r: PointMur[] = [];
  for (let i = 0; i < p.length; i += 1) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    const ia = a.z >= z0;
    const ib = b.z >= z0;
    if (ia) r.push(a);
    if (ia !== ib) {
      const t = (z0 - a.z) / (b.z - a.z);
      r.push({ x: a.x + t * (b.x - a.x), z: z0 });
    }
  }
  return r;
}

/** Abscisses ou le contour coupe la droite z = z0, triees. */
export function coupesHorizontales(p: PointMur[], z0: number): number[] {
  const xs: number[] = [];
  for (let i = 0; i < p.length; i += 1) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    if ((a.z < z0 && b.z >= z0) || (b.z < z0 && a.z >= z0)) xs.push(a.x + ((z0 - a.z) * (b.x - a.x)) / (b.z - a.z));
  }
  return xs.sort((u, v) => u - v);
}

/** Verifie le contour et en tire l'ecran fictif, le poids du mur et celui du sol sur le dos. */
export function analyserContour(contour: PointMur[], betaDeg = 0, terrain: PointMur[] = []): GeometriePoids {
  if (!Array.isArray(contour) || contour.length < 3) throw new Error('Le contour du mur doit avoir au moins trois sommets.');
  for (const p of contour) {
    if (!(Number.isFinite(p.x) && Number.isFinite(p.z))) throw new Error('Les sommets du contour doivent être des nombres (m).');
  }
  const p = sansDoublons(contour);
  if (Math.abs(p[0].x) > EPS || Math.abs(p[0].z) > EPS) throw new Error('Le contour doit commencer au pied, en (0 ; 0).');
  const B = p[1].x;
  if (!(Math.abs(p[1].z) < EPS && B > 0)) throw new Error('Le deuxième sommet du contour doit être le talon, en (B ; 0) avec B > 0.');
  for (let i = 2; i < p.length; i += 1) {
    if (!(p[i].z > EPS)) throw new Error('Seule la base du contour peut être à z = 0 ; les autres sommets doivent être au-dessus.');
  }
  for (let i = 0; i < p.length; i += 1) {
    for (let j = i + 2; j < p.length; j += 1) {
      if (i === 0 && j === p.length - 1) continue;
      if (secants(p[i], p[(i + 1) % p.length], p[j], p[(j + 1) % p.length])) throw new Error('Le contour du mur se recoupe.');
    }
  }
  const ac = aireCentre(p);
  if (!(ac.A > EPS)) throw new Error('Le contour doit être parcouru dans le sens trigonométrique (base de gauche à droite, puis le dos).');
  const H = Math.max(...p.map((q) => q.z));
  let k = -1;
  for (let i = 0; i < p.length; i += 1) {
    if (Math.abs(p[i].z - H) < EPS && (k < 0 || p[i].x > p[k].x)) k = i;
  }
  const tete = p[k];
  if (!(Number.isFinite(betaDeg) && betaDeg >= 0 && betaDeg < 90)) throw new Error('La pente du terre-plein doit être dans [0 ; 90[ (°).');
  // Ecran incline du talon a l'angle arriere de la tete si le mur reste devant lui ; sinon ecran
  // vertical au droit du talon, jusqu'au terre-plein (comme le mur en L).
  const tanL = (tete.x - B) / H;
  const incline = p.every((q) => q.x <= B + q.z * tanL + 1e-7);
  if (!incline && !p.every((q) => q.x <= B + 1e-7)) throw new Error("Le mur dépasse en arrière du talon : forme non traitée (le talon doit être le point le plus en arrière).");
  let prec = tete;
  for (const q of terrain) {
    if (!(Number.isFinite(q.x) && Number.isFinite(q.z))) throw new Error('Les points du terre-plein doivent être des nombres (m).');
    if (!(q.x > prec.x + EPS)) throw new Error("Les points du terre-plein doivent être derrière l'angle arrière de la tête, abscisses croissantes (m).");
    if (!(q.z > 0)) throw new Error('Les points du terre-plein doivent être au-dessus de la base du mur (m).');
    prec = q;
  }
  const hEcran = incline ? H : terrain.length > 0 ? cote([tete, ...terrain], B) : H + (B - tete.x) * Math.tan(betaDeg * RAD);
  // Sol entre le dos (talon -> tete, sens du contour) et l'ecran fictif ; sous un terre-plein
  // irregulier, le dessus du sol suit ses points entre la tete et le talon.
  const dos = p.slice(1, k + 1);
  const polygoneSol = incline || tete.x >= B - EPS ? dos : [...dos, ...terrain.filter((q) => q.x < B - EPS), { x: B, z: hEcran }];
  const sol = polygoneSol.length > 2 ? aireCentre(polygoneSol) : { A: 0, x: 0, z: 0 };
  const aireSol = Math.abs(sol.A);
  for (let i = 1; i < 2 * NB_JOINTS; i += 1) {
    const z = (H * i) / (2 * NB_JOINTS);
    if (coupesHorizontales(p, z).length !== 2) throw new Error("Une section horizontale du mur est en plusieurs morceaux : forme non traitée.");
  }
  return {
    B,
    H,
    hEcran,
    tete,
    lambda: incline ? Math.atan(tanL) : 0,
    aire: ac.A,
    xG: ac.x,
    zG: ac.z,
    polygoneSol: aireSol > EPS ? polygoneSol : [],
    aireSol,
    xSol: aireSol > EPS ? sol.x : B,
    zSol: aireSol > EPS ? sol.z : 0,
    largeurSurcharge: incline ? 0 : B - tete.x,
  };
}

/** Cote d'une polyligne a x croissants en x, prolongee a l'horizontale aux deux bouts. */
function cote(l: PointMur[], x: number): number {
  if (x <= l[0].x) return l[0].z;
  for (let i = 1; i < l.length; i += 1) {
    if (x <= l[i].x) return l[i - 1].z + ((l[i].z - l[i - 1].z) * (x - l[i - 1].x)) / (l[i].x - l[i - 1].x);
  }
  return l[l.length - 1].z;
}

// ---------------------------------------------------------------- poussee

/**
 * Poussee de Coulomb sur l'ecran fictif de hauteur `h` (m) dont le pied est en (x0 ; z0) :
 * phi et delta en radians.
 */
function pousseeEcran(g: GeometriePoids, r: RemblaiPoids, phi: number, delta: number, x0: number, z0: number, h: number): PousseePoids {
  if (r.terrain && r.terrain.length > 0) return pousseeCoins(g, r, phi, delta, x0, z0, h);
  const beta = r.beta * RAD;
  const lambda = g.lambda;
  const K = kCoulomb({ phi, delta, beta, lambda }, 'actif');
  const P_G = 0.5 * K * r.gamma * h * h;
  const P_Q = h > 0 ? (K * r.q * h * Math.cos(beta) * Math.cos(lambda)) / Math.cos(beta + lambda) : 0;
  const ch = Math.cos(lambda - delta);
  const cv = Math.sin(delta - lambda);
  const tanL = Math.tan(lambda);
  return {
    K,
    P_G,
    P_Q,
    P_Gh: P_G * ch,
    P_Gv: P_G * cv,
    P_Qh: P_Q * ch,
    P_Qv: P_Q * cv,
    pointG: { x: x0 + (h / 3) * tanL, z: z0 + h / 3 },
    pointQ: { x: x0 + (h / 2) * tanL, z: z0 + h / 2 },
  };
}

/** Points du terre-plein dans le repere de l'ecran (pied de l'ecran a l'origine), tete en premier. */
function terrainEcran(g: GeometriePoids, r: RemblaiPoids, x0: number, z0: number, h: number): { x: number; y: number }[] {
  const haut = { x: h * Math.tan(g.lambda), y: h };
  const derriere = (r.terrain ?? []).map((q) => ({ x: q.x - x0, y: q.z - z0 })).filter((q) => q.x > haut.x + EPS);
  return [haut, ...derriere];
}

/**
 * Terre-plein irregulier : poussee des terres et de la surcharge par les coins d'essai plans issus du
 * pied de l'ecran (sol-ec7, `coinCritique`), points d'application par la repartition des coins
 * (`repartitionCoin`). La surcharge est la difference des poussees avec et sans q.
 */
function pousseeCoins(g: GeometriePoids, r: RemblaiPoids, phi: number, delta: number, x0: number, z0: number, h: number): PousseePoids {
  const lambda = g.lambda;
  const terrain = terrainEcran(g, r, x0, z0, h);
  const xLoin = terrain[terrain.length - 1].x + 20 * Math.max(h, 1);
  const base = { H: h, lambda, terrain, gamma: r.gamma, phi, c: 0, delta, mode: 'actif' as const };
  const avecQ = r.q > 0 ? { ...base, bandes: [{ x0: terrain[0].x, x1: xLoin, q: r.q }] } : base;
  const cG = coinCritique(base);
  const cT = r.q > 0 ? coinCritique(avecQ) : cG;
  const P_G = cG.P;
  const P_Q = Math.max(0, cT.P - cG.P);
  const rG = repartitionCoin(base, 20);
  const rT = r.q > 0 ? repartitionCoin(avecQ, 20) : rG;
  const zG = h - rG.zPh;
  const PhQ = rT.PhTotal - rG.PhTotal;
  const zQ = PhQ > 1e-9 ? h - (rT.PhTotal * rT.zPh - rG.PhTotal * rG.zPh) / PhQ : h / 2;
  const ch = Math.cos(lambda - delta);
  const cv = Math.sin(delta - lambda);
  const tanL = Math.tan(lambda);
  return {
    K: h > 0 ? (2 * P_G) / (r.gamma * h * h) : 0,
    P_G,
    P_Q,
    P_Gh: P_G * ch,
    P_Gv: P_G * cv,
    P_Qh: P_Q * ch,
    P_Qv: P_Q * cv,
    pointG: { x: x0 + zG * tanL, z: z0 + zG },
    pointQ: { x: x0 + zQ * tanL, z: z0 + zQ },
  };
}

/** Le meme mur vu depuis la partie au-dessus d'un joint : terre-plein decale dans son repere. */
function remblaiDecale(r: RemblaiPoids, dx: number, dz: number): RemblaiPoids {
  // Un point du terre-plein sous le joint est ramene juste au-dessus (partie superieure seule).
  return r.terrain ? { ...r, terrain: r.terrain.map((q) => ({ x: q.x - dx, z: Math.max(q.z - dz, 1e-3) })) } : r;
}

function pousseeMur(g: GeometriePoids, r: RemblaiPoids, phi: number, delta: number): PousseePoids {
  return pousseeEcran(g, r, phi, delta, g.B, 0, g.hEcran);
}

/** delta de calcul : tan delta divise comme tan phi' (radians). */
function deltaCalcul(deltaDeg: number, gPhi: number): number {
  return Math.atan(Math.tan(deltaDeg * RAD) / gPhi);
}

// ---------------------------------------------------------------- verifications

function verifierDonnees(d: DonneesMurPoids | DonneesMurPoids2e): GeometriePoids {
  const g = analyserContour(d.contour, d.remblai.beta, d.remblai.terrain);
  positif(d.gammaMur, 'Le poids volumique du mur', 'kN/m3');
  const r = d.remblai;
  positif(r.gamma, 'Le poids volumique du remblai', 'kN/m3');
  if (!(Number.isFinite(r.phi) && r.phi > 0 && r.phi < 90)) throw new Error("L'angle de frottement du remblai doit être dans ]0 ; 90[ (°).");
  if (!(Number.isFinite(r.delta) && r.delta >= 0 && r.delta <= r.phi)) throw new Error("Le frottement sol-mur doit être compris entre 0 et φ' (°).");
  if (!(Number.isFinite(r.beta) && r.beta >= 0 && r.beta < r.phi)) throw new Error("La pente du terre-plein doit être comprise entre 0 et φ' (°).");
  positifOuNul(r.q, 'La surcharge', 'kPa');
  if (!(Math.cos(r.beta * RAD + g.lambda) > 0.05)) throw new Error("Écran fictif et terre-plein presque parallèles : forme non traitée.");
  if (r.terrain && r.terrain.length > 0 && r.beta !== 0) {
    throw new Error('Terre-plein irrégulier : la pente β doit être nulle, le terre-plein étant donné par ses points.');
  }
  const f = d.fondation;
  if (!(Number.isFinite(f.phi) && f.phi > 0 && f.phi < 90)) throw new Error("L'angle de frottement du sol d'assise doit être dans ]0 ; 90[ (°).");
  positif(f.deltaSurPhi, 'Le rapport delta/phi de la base', '-');
  if (f.portance.mode === 'saisie') positif(f.portance.qRd, 'La résistance q_Rd', 'kPa');
  else {
    positifOuNul(f.portance.c, 'La cohésion', 'kPa');
    positif(f.portance.gamma, 'Le poids volumique du sol de fondation', 'kN/m3');
    positifOuNul(f.portance.D, 'La hauteur de terre devant le pied', 'm');
  }
  const butee = f.butee ?? 0;
  if (!(Number.isFinite(butee) && butee >= 0 && butee <= 1)) throw new Error('La part de butée devant le pied doit être comprise entre 0 et 1 (-).');
  if (butee > 0 && f.portance.mode === 'saisie') throw new Error("Une butée devant le pied suppose le mode annexe D de la portance (-).");
  positif(d.joints.fAdm, 'La contrainte admissible des joints', 'MPa');
  positif(d.joints.tanPhi, 'Le frottement des joints tan φ', '-');
  positif(d.joints.Fmin ?? 1.5, 'Le seuil de glissement des joints', '-');
  return g;
}

/** Butee de Rankine caracteristique devant le pied (kN/m), pour un gamma_phi donne. */
function butee(f: Fondation, gPhi: number): number {
  const part = f.butee ?? 0;
  const p = f.portance;
  if (part <= 0 || p.mode !== 'annexeD') return 0;
  return part * 0.5 * kRankine(phiCalcul(f.phi, gPhi), 'passif') * p.gamma * p.D * p.D;
}

function brasButee(f: Fondation): number {
  return f.portance.mode === 'annexeD' ? f.portance.D / 3 : 0;
}

interface CoefsRenversement {
  cas: string;
  gPhi: number;
  /** Poussee G et Q (defavorables), mur et sol (favorables). */
  gG: number;
  gQ: number;
  gMur: number;
  gSol: number;
  gButee: number;
}

function renversement(d: DonneesMurPoids | DonneesMurPoids2e, g: GeometriePoids, k: CoefsRenversement): RenversementPoids {
  const phi = phiCalcul(d.remblai.phi, k.gPhi);
  const p = pousseeMur(g, d.remblai, phi, deltaCalcul(d.remblai.delta, k.gPhi));
  const Wm = d.gammaMur * g.aire;
  const Ws = d.remblai.gamma * g.aireSol;
  const Pp = butee(d.fondation, k.gPhi);
  const l = (origine: string, role: LigneMoment['role'], F: number, bras: number, gamma: number): LigneMoment => ({ origine, role, F, bras, gamma, Md: gamma * Math.abs(F * bras) });
  const lignes: LigneMoment[] = [
    l('poussée des terres, composante horizontale', 'destabilisant', p.P_Gh, p.pointG.z, k.gG),
    l('poids du mur', 'stabilisant', Wm, g.xG, k.gMur),
  ];
  if (Ws > 0) lignes.push(l('terres sur le dos', 'stabilisant', Ws, g.xSol, k.gSol));
  // Composante verticale : stabilisante vers le bas, au coefficient de la composante horizontale.
  if (Math.abs(p.P_Gv) > EPS) lignes.push(l('poussée des terres, composante verticale', p.P_Gv > 0 ? 'stabilisant' : 'destabilisant', p.P_Gv, p.pointG.x, k.gG));
  if (p.P_Q > 0) {
    lignes.push(l('poussée de la surcharge, composante horizontale', 'destabilisant', p.P_Qh, p.pointQ.z, k.gQ));
    if (Math.abs(p.P_Qv) > EPS) lignes.push(l('poussée de la surcharge, composante verticale', p.P_Qv > 0 ? 'stabilisant' : 'destabilisant', p.P_Qv, p.pointQ.x, k.gQ));
  }
  if (Pp > 0) lignes.push(l('butée devant le pied', 'stabilisant', Pp, brasButee(d.fondation), k.gButee));
  const M_dst_d = lignes.filter((x) => x.role === 'destabilisant').reduce((s, x) => s + x.Md, 0);
  const M_stb_d = lignes.filter((x) => x.role === 'stabilisant').reduce((s, x) => s + x.Md, 0);
  return { cas: k.cas, phi_d: phi / RAD, K: p.K, lignes, M_dst_d, M_stb_d, taux: M_stb_d > 0 ? M_dst_d / M_stb_d : Infinity };
}

interface ReglesPoids {
  tanDeltaBase(d: DonneesMurPoids | DonneesMurPoids2e): number;
  largeurPortance(B: number): number;
  portance(p: Extract<PortanceSaisie, { mode: 'annexeD' }>, f: Fondation, c: Combinaison, Bp: number, V: number, H: number): ResultatPortance;
}

const REGLES_1RE: ReglesPoids = {
  tanDeltaBase: (d) => Math.tan(d.fondation.deltaSurPhi * d.fondation.phi * RAD),
  largeurPortance: (B) => B,
  portance: (p, f, c, Bp, V, H) =>
    portanceDrainee({ Bp, V, H, phi: phiCalcul(f.phi, c.sol.gPhi.valeur), c: p.c / c.sol.gC.valeur, gamma: p.gamma, q: p.gamma * p.D }),
};

function regles2e(d: DonneesMurPoids2e): ReglesPoids {
  return {
    tanDeltaBase: (m) => m.fondation.deltaSurPhi * Math.tan(m.fondation.phi * RAD),
    largeurPortance: (B) => (d.dimensionsControlees ? B : B - DELTA_B_2E),
    portance: (p, f, c, Bp, V, H) =>
      portanceDrainee2e({
        Bp,
        V,
        H,
        phi: phiCalcul(f.phi, c.sol.gPhi.valeur),
        c: p.c / c.sol.gC.valeur,
        gamma: p.gamma,
        q: p.gamma * p.D,
        Df: d.profondeurComptee ? p.D : undefined,
      }),
  };
}

function calculerCombinaison(d: DonneesMurPoids | DonneesMurPoids2e, g: GeometriePoids, c: Combinaison, regles: ReglesPoids): CombinaisonPoids {
  const gPhi = c.sol.gPhi.valeur;
  const phi_d = phiCalcul(d.remblai.phi, gPhi);
  const delta_d = deltaCalcul(d.remblai.delta, gPhi);
  const p = pousseeMur(g, d.remblai, phi_d, delta_d);
  const gG = c.geotechnique.gG_dst.valeur;
  const gQ = c.geotechnique.gQ_dst.valeur;
  const Wm = d.gammaMur * g.aire;
  const Ws = d.remblai.gamma * g.aireSol;
  const Pp_d = c.geotechnique.gG_stb.valeur * butee(d.fondation, gPhi);
  const H_d = gG * p.P_Gh + gQ * p.P_Qh;
  const Pv_d = gG * p.P_Gv + gQ * p.P_Qv;

  // Glissement : verticales favorables, composantes verticales de la poussee a leur coefficient.
  const mu_d = regles.tanDeltaBase(d) / gPhi / c.resistance.gRh.valeur;
  const N_d = c.structure.gG_stb.valeur * Wm + c.geotechnique.gG_stb.valeur * Ws + Pv_d;
  const R_d = Math.max(0, mu_d * N_d) + Pp_d;
  const glissement = { H_d, N_d, R_d, mu_d, taux: R_d > 0 ? H_d / R_d : Infinity };

  const milieu = g.B / 2;
  const M_H = gG * p.P_Gh * p.pointG.z + gQ * p.P_Qh * p.pointQ.z;
  const cas: CasBasePoids[] = [];
  const Fq = d.remblai.q * g.largeurSurcharge;
  const xq = (g.tete.x + g.B) / 2;
  for (const verticales of ['sup', 'inf'] as const) {
   for (const surchargeSurDos of Fq > 0 ? [true, false] : [false]) {
    const fc = verticales === 'sup' ? c.structure.gG_dst.valeur : c.structure.gG_stb.valeur;
    const fs = verticales === 'sup' ? c.geotechnique.gG_dst.valeur : c.geotechnique.gG_stb.valeur;
    const fq = surchargeSurDos ? gQ : 0;
    const V = fc * Wm + fs * Ws + fq * Fq + Pv_d;
    const M =
      fc * Wm * (milieu - g.xG) +
      fs * Ws * (milieu - g.xSol) +
      fq * Fq * (milieu - xq) +
      gG * p.P_Gv * (milieu - p.pointG.x) +
      gQ * p.P_Qv * (milieu - p.pointQ.x) +
      M_H -
      Pp_d * brasButee(d.fondation);
    const e = V > 0 ? M / V : Infinity;
    const Bp = Math.max(0, regles.largeurPortance(g.B) - 2 * Math.abs(e));
    let sol: ResultatPortance | null = null;
    let R = 0;
    const pr = d.fondation.portance;
    if (Bp > 0) {
      if (pr.mode === 'annexeD') {
        sol = regles.portance(pr, d.fondation, c, Bp, V, Math.max(0, H_d - Pp_d));
        R = (Bp * sol.q_u) / c.resistance.gRv.valeur;
      } else R = Bp * pr.qRd;
    }
    cas.push({ nom: `${c.nom}, verticales ${verticales}${surchargeSurDos ? ', surcharge sur le dos' : ''}`, verticales, V, H: H_d, M, e, Bp, sol, R_d: R, taux: R > 0 ? V / R : Infinity });
   }
  }
  const portance = cas.reduce((x, y) => (y.taux > x.taux ? y : x));
  return { nom: c.nom, phi_d: phi_d / RAD, delta_d: delta_d / RAD, poussee: p, glissement, cas, portance };
}

/** Partie du contour au-dessus de z0, ramenee a un mur de base (0 ; 0) - (b ; 0). */
function partieAuDessus(contour: PointMur[], z0: number): PointMur[] {
  const c = sansDoublons(decouperAuDessus(contour, z0));
  const surJoint = c.filter((q) => Math.abs(q.z - z0) < EPS);
  const xAvant = Math.min(...surJoint.map((q) => q.x));
  const i = c.findIndex((q) => Math.abs(q.z - z0) < EPS && q.x === xAvant);
  const r = [...c.slice(i), ...c.slice(0, i)];
  return r.map((q) => ({ x: q.x - xAvant, z: Math.max(0, q.z - z0) }));
}

/**
 * Actions caracteristiques sur la base d'un mur de geometrie g : effort normal V, effort
 * horizontal H (vers le pied) et moment M autour du milieu de la base, positif vers le pied.
 */
function actionsCaracteristiques(d: DonneesMurPoids | DonneesMurPoids2e, g: GeometriePoids, avecQ: boolean, avecButee: boolean): { V: number; H: number; M: number } {
  const p = pousseeMur(g, d.remblai, d.remblai.phi * RAD, d.remblai.delta * RAD);
  const Wm = d.gammaMur * g.aire;
  const Ws = d.remblai.gamma * g.aireSol;
  const Pp = avecButee ? butee(d.fondation, 1) : 0;
  const m = g.B / 2;
  const kq = avecQ ? 1 : 0;
  const Fq = kq * d.remblai.q * g.largeurSurcharge;
  const V = Wm + Ws + Fq + p.P_Gv + kq * p.P_Qv;
  const M =
    Wm * (m - g.xG) +
    Ws * (m - g.xSol) +
    Fq * (m - (g.tete.x + g.B) / 2) +
    p.P_Gv * (m - p.pointG.x) +
    p.P_Gh * p.pointG.z +
    kq * (p.P_Qv * (m - p.pointQ.x) + p.P_Qh * p.pointQ.z) -
    Pp * brasButee(d.fondation);
  return { V, H: p.P_Gh + kq * p.P_Qh - Pp, M };
}

/**
 * Joints horizontaux, niveaux reguliers et niveaux des sommets : la partie au-dessus de chaque
 * joint est traitee comme un mur poids, avec son propre ecran fictif, en actions caracteristiques.
 */
export function verifierJoints(d: DonneesMurPoids | DonneesMurPoids2e): JointPoids[] {
  const contour = sansDoublons(d.contour);
  const H = Math.max(...contour.map((q) => q.z));
  const niveaux = new Set<number>();
  for (let i = 1; i < NB_JOINTS; i += 1) niveaux.add((H * i) / NB_JOINTS);
  for (const q of contour) if (q.z > EPS && q.z < H - EPS) niveaux.add(q.z);
  const Fmin = d.joints.Fmin ?? 1.5;
  return [...niveaux]
    .sort((u, v) => u - v)
    .map((z0) => {
      // Joint pris juste au-dessus du niveau : a hauteur d'un gradin, la partie superieure seule.
      const zc = z0 + 1e-6;
      const xs = coupesHorizontales(contour, zc);
      const xAvant = xs[0];
      const xArriere = xs[xs.length - 1];
      const dj = d.remblai.terrain ? { ...d, remblai: remblaiDecale(d.remblai, xAvant, zc) } : d;
      const gj = analyserContour(partieAuDessus(contour, zc), d.remblai.beta, dj.remblai.terrain);
      const { V: N, H: T, M } = actionsCaracteristiques(dj, gj, true, false);
      const b = gj.B;
      const e = N > 0 ? M / N : Infinity;
      const ae = Math.abs(e);
      const sigma = !(N > 0) || ae >= b / 2 ? Infinity : ae <= b / 6 ? (N / b) * (1 + (6 * ae) / b) : (2 * N) / (3 * (b / 2 - ae));
      const sigmaMax = sigma / 1000;
      const Fglissement = T > 0 ? (N * d.joints.tanPhi) / T : Infinity;
      return {
        z: z0,
        b,
        xAvant,
        xArriere,
        N,
        T,
        e,
        sigmaMax,
        tauxTraction: ae / (b / 6),
        tauxCompression: sigmaMax / d.joints.fAdm,
        Fglissement,
        tauxGlissement: Fglissement === Infinity ? 0 : Fmin / Fglissement,
      };
    });
}

function nombreAffiche(v: number): string {
  return Number.isFinite(v) ? v.toFixed(3).replace('.', ',') : 'infini';
}

function conclure(
  generation: ResultatMurPoids['generation'],
  d: DonneesMurPoids | DonneesMurPoids2e,
  g: GeometriePoids,
  renv: RenversementPoids,
  excentricite: ResultatMurPoids['excentricite'],
  res: CombinaisonPoids[],
  avertissements: string[],
): ResultatMurPoids {
  const pK = pousseeMur(g, d.remblai, d.remblai.phi * RAD, d.remblai.delta * RAD);
  const joints = verifierJoints(d);
  const pire = (f: (j: JointPoids) => number) => joints.reduce((a, j) => (f(j) > f(a) ? j : a));
  const interne = joints.length ? { traction: pire((j) => j.tauxTraction), compression: pire((j) => j.tauxCompression), glissement: pire((j) => j.tauxGlissement) } : null;
  const lignesExt: [string, number][] = [
    ['renversement autour du pied', renv.taux],
    ['excentricité de la résultante', excentricite.taux],
    ...res.flatMap((r): [string, number][] => [
      [`glissement, ${r.nom}`, r.glissement.taux],
      [`portance, ${r.nom}`, r.portance.taux],
    ]),
  ];
  const lignesInt: [string, number][] = interne
    ? [
        [`traction dans le joint à z = ${nombreAffiche(interne.traction.z)} m`, interne.traction.tauxTraction],
        [`compression dans le joint à z = ${nombreAffiche(interne.compression.z)} m`, interne.compression.tauxCompression],
        [`glissement dans le joint à z = ${nombreAffiche(interne.glissement.z)} m`, interne.glissement.tauxGlissement],
      ]
    : [];
  const max = (l: [string, number][]): [string, number] => l.reduce((a, v) => (v[1] > a[1] ? v : a), ['', -Infinity]);
  const [nom, tMax] = max([...lignesExt, ...lignesInt]);
  const ok = tMax <= 1;
  if (!excentricite.noyauCentral) avertissements.push('Résultante caractéristique hors du tiers central (e > B/6) : base partiellement décomprimée.');
  if (g.aireSol > EPS) {
    avertissements.push(
      g.largeurSurcharge > 0 || (g.lambda === 0 && g.tete.x < g.B)
        ? "Dos non plan : poussée sur l'écran fictif vertical au droit du talon, sol au-dessus du dos compté comme poids, δ saisi appliqué sur l'écran."
        : "Dos non plan : poussée sur l'écran fictif du talon à l'angle arrière de la tête, sol entre l'écran et le dos compté comme poids, δ saisi appliqué sur l'écran.",
    );
  }
  if (d.remblai.terrain && d.remblai.terrain.length > 0) {
    avertissements.push("Terre-plein irrégulier : poussée et points d'application par les coins d'essai plans issus du talon (sol sans cohésion).");
  }
  avertissements.push('Joints : méthode classique en contraintes admissibles (actions caractéristiques) ; justification du corps du mur selon l’EN 1996 ou l’EN 1992 à faire à part.');
  return {
    generation,
    geometrie: g,
    poids: { mur: d.gammaMur * g.aire, sol: d.remblai.gamma * g.aireSol },
    poussee: pK,
    renversement: renv,
    excentricite,
    combinaisons: res,
    joints,
    interne,
    tauxExterne: max(lignesExt)[1],
    tauxInterne: lignesInt.length ? max(lignesInt)[1] : 0,
    stabilite: null,
    verdict: ok ? 'conforme' : 'non-conforme',
    motif: `${ok ? 'Vérifications satisfaites' : 'Vérifications non satisfaites'} : taux maximal ${nombreAffiche(tMax)} (${nom}).`,
    avertissements,
  };
}

/** Excentricite caracteristique de la resultante sur la base (m, vers le pied). */
function excentriciteCar(d: DonneesMurPoids | DonneesMurPoids2e, g: GeometriePoids, avecQ: boolean): number {
  const { V, M } = actionsCaracteristiques(d, g, avecQ, true);
  if (!(V > 0)) throw new Error('Aucun effort normal sur la base : vérifier les poids saisis.');
  return M / V;
}

/**
 * Verifie le mur poids en 1re generation : renversement EQU autour du pied (EN 1997-1 §2.4.7.2),
 * glissement et portance selon l'approche (§6.5.3, annexe D), position de la resultante
 * caracteristique (§6.5.4, limite B/3 ; le tiers central est signale), joints horizontaux.
 */
export function verifierMurPoids(d: DonneesMurPoids, profil: ProfilMur): ResultatMurPoids {
  verifierProfil(profil);
  const g = verifierDonnees(d);
  const a = profil.EQU.actions;
  const renv = renversement(d, g, {
    cas: 'EQU',
    gPhi: profil.EQU.sol.gPhi.valeur,
    gG: a.gG_dst.valeur,
    gQ: a.gQ_dst.valeur,
    gMur: a.gG_stb.valeur,
    gSol: a.gG_stb.valeur,
    gButee: a.gG_stb.valeur,
  });
  const e = excentriciteCar(d, g, true);
  const excentricite = { e, limite: g.B / 3, taux: Math.abs(e) / (g.B / 3), noyauCentral: Math.abs(e) <= g.B / 6 };
  const res = combinaisons(d.approche, profil).map((c) => calculerCombinaison(d, g, c, REGLES_1RE));
  const r = conclure('1re', d, g, renv, excentricite, res, []);
  return d.stabilite ? avecStabilite(r, combinaisonsStabilite1g(d.approche, profil1g()).map((cb) => stabilitePoidsCombinaison(d, cb, d.stabilite!.cercle))) : r;
}

/**
 * Verifie le mur poids en 2e generation : basculement VC2(a) et VC2(b) (EN 1990:2023, phi'
 * representatif), glissement et portance selon le tableau 7.2 de l'EN 1997-3:2025, excentricite
 * selon le tableau 5.3, joints horizontaux.
 */
export function verifierMurPoids2e(d: DonneesMurPoids2e, profil: Profil2e): ResultatMurPoids {
  verifierProfil2e(profil);
  const g = verifierDonnees(d);
  if (d.fondation.deltaSurPhi > 1) throw new Error("k_interface ne peut pas dépasser 1 (EN 1997-3 §5.5.3) (-).");
  if (d.fondation.portance.mode === 'annexeD') {
    const phi = d.fondation.phi * RAD;
    if (Math.atan(d.fondation.deltaSurPhi * Math.tan(phi)) < phi / 2) {
      throw new Error("Interface trop lisse : l'annexe B.4 de l'EN 1997-3 ne donne N_gamma que pour delta au moins égal à phi'/2 ; saisir q_Rd (-).");
    }
  }
  const kF = profil.kF[d.consequences].valeur;
  const gQ = kF * profil.gQ.valeur;
  const fav = profil.gG_fav.valeur;
  const va = renversement(d, g, { cas: 'VC2(a)', gPhi: 1, gG: kF * profil.gG.valeur, gQ, gMur: fav, gSol: profil.gG_stb_VC2a.valeur, gButee: fav });
  const vb = renversement(d, g, { cas: 'VC2(b)', gPhi: 1, gG: 1, gQ, gMur: fav, gSol: 1, gButee: fav });
  const renv = vb.taux > va.taux ? vb : va;
  const eG = excentriciteCar(d, g, false);
  const eGQ = excentriciteCar(d, g, true);
  const tauxG = Math.abs(eG) / (g.B / 6);
  const tauxGQ = Math.abs(eGQ) / (g.B / 3);
  const detail = { eG, tauxG, eGQ, tauxGQ };
  const excentricite =
    tauxG >= tauxGQ
      ? { e: eG, limite: g.B / 6, taux: tauxG, noyauCentral: Math.abs(eGQ) <= g.B / 6, detail }
      : { e: eGQ, limite: g.B / 3, taux: tauxGQ, noyauCentral: Math.abs(eGQ) <= g.B / 6, detail };
  const res = combinaisons2e(d.approche, d.consequences, profil).map((c) => calculerCombinaison(d, g, c, regles2e(d)));
  const avertissements: string[] = [];
  if (!d.dimensionsControlees) avertissements.push('Largeur de calcul de la portance réduite de 0,1 m (EN 1997-3 §5.6.3).');
  const r = conclure('2e', d, g, renv, excentricite, res, avertissements);
  return d.stabilite ? avecStabilite(r, combinaisonsStabilite2g(d.consequences, profil2g()).map((cb) => stabilitePoidsCombinaison(d, cb, d.stabilite!.cercle))) : r;
}

/** Ajoute la stabilite generale au resultat : elle compte dans le taux externe et le verdict. */
function avecStabilite(r: ResultatMurPoids, stabilite: ResultatStabiliteMur[]): ResultatMurPoids {
  const pire = stabilite.reduce((a, b) => (b.taux > a.taux ? b : a));
  const tMax = Math.max(r.tauxExterne, r.tauxInterne);
  if (!(pire.taux > tMax)) return { ...r, stabilite, tauxExterne: Math.max(r.tauxExterne, pire.taux) };
  const ok = pire.taux <= 1;
  return {
    ...r,
    stabilite,
    tauxExterne: pire.taux,
    verdict: ok ? 'conforme' : 'non-conforme',
    motif: `${ok ? 'Vérifications satisfaites' : 'Vérifications non satisfaites'} : taux maximal ${nombreAffiche(pire.taux)} (stabilité générale, ${pire.nom}).`,
  };
}
