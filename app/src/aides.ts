/**
 * Textes des infobulles d'aide des champs (aedificium-ui, `brancherAides`). PUR.
 *
 * Cle : le `data-champ` d'un champ de la page. Texte [francais, anglais], lu au rendu dans
 * la langue courante. Une clause n'est citee que si elle est sure.
 */

import { langueCourante } from 'aedificium-ui';

/** Aide des quatre nappes d'armatures (voile arriere, voile avant, semelle en haut, en bas). */
const NAPPES: Record<string, [string, string]> = {
  voileArriere: ['la nappe du voile côté remblai, tendue par la poussée', 'the stem layer on the fill side, in tension under earth pressure'],
  voileAvant: ['la nappe du voile côté air, de construction le plus souvent', 'the stem layer on the air side, usually nominal'],
  semelleHaut: ['la nappe supérieure de la semelle, tendue dans le talon', 'the top layer of the base, in tension in the heel'],
  semelleBas: ['la nappe inférieure de la semelle, tendue dans le patin', 'the bottom layer of the base, in tension in the toe'],
};

const nappes = (): Record<string, [string, string]> => {
  const r: Record<string, [string, string]> = {};
  for (const [cle, [fr, en]] of Object.entries(NAPPES)) {
    r[`${cle}.mode`] = [`Saisie de ${fr} : diamètre et espacement des barres, ou aire d’acier par mètre.`, `Input of ${en}: bar diameter and spacing, or steel area per metre.`];
    r[`${cle}.diametre`] = [`Diamètre des barres de ${fr}.`, `Bar diameter of ${en}.`];
    r[`${cle}.espacement`] = [`Espacement des barres de ${fr}, souvent 150 à 200 mm.`, `Bar spacing of ${en}, often 150 to 200 mm.`];
    r[`${cle}.aire`] = [`Aire d’acier par mètre de mur pour ${fr}.`, `Steel area per metre of wall for ${en}.`];
  }
  return r;
};

const AIDES: Record<string, [string, string]> = {
  // --- Generation et approche ---
  approche1: ['Approche de calcul de l’EN 1997-1:2004 : DA1 (deux combinaisons), DA2 (actions et résistances), DA3 (actions et matériaux).', 'Design approach of EN 1997-1:2004: DA1 (two combinations), DA2 (actions and resistances), DA3 (actions and materials).'],
  annexe: ['Annexe nationale de la 1<sup>re</sup> génération pour les coefficients partiels.', 'National annex of the 1st generation for the partial factors.'],
  approche2: ['Cas de vérification de la 2<sup>e</sup> génération : (a) + (b), (c) ou (d), qui répartissent les coefficients entre actions, matériaux et résistances.', 'Verification case of the 2nd generation: (a) + (b), (c) or (d), which share the factors between actions, materials and resistances.'],
  consequences: ['Classe de conséquences de l’ouvrage (2<sup>e</sup> génération) : CC3 pour une rupture aux conséquences graves.', 'Consequence class of the structure (2nd generation): CC3 for a failure with severe consequences.'],
  dimensionsControlees: ['Semelle aux dimensions contrôlées (préfabriquée, coffrée). Sinon, la largeur de calcul est réduite de 0,1 m (EN 1997-3:2025, 5.6.3).', 'Base with controlled dimensions (precast, formed). Otherwise the design width is reduced by 0.1 m (EN 1997-3:2025, 5.6.3).'],
  profondeurComptee: ['Compte le facteur de profondeur d<sub>q</sub> de la portance, si le terrain devant le patin est durable et au moins aussi résistant que le sol d’assise.', 'Counts the depth factor d<sub>q</sub> in bearing, if the ground in front of the toe is permanent and at least as strong as the bearing soil.'],
  Dlower: ['Plus grande dimension des granulats du béton, pour l’effort tranchant de l’EN 1992-1-1:2023 : 20 mm couramment, 8 mm au moins.', 'Largest aggregate size of the concrete, for the shear resistance of EN 1992-1-1:2023: commonly 20 mm, at least 8 mm.'],
  // --- Type et geometrie ---
  typeMur: ['Mur en équerre en béton armé (voile et semelle) ou mur poids, qui tient par son propre poids.', 'Reinforced concrete L-wall (stem and base) or gravity wall, which stands by its own weight.'],
  h: ['Hauteur du voile au-dessus de la semelle.', 'Height of the stem above the base.'],
  eHaut: ['Épaisseur du voile en tête, souvent 0,2 à 0,3 m.', 'Stem thickness at the top, often 0.2 to 0.3 m.'],
  eBas: ['Épaisseur du voile en pied, souvent de l’ordre de h/10 à h/12.', 'Stem thickness at the bottom, often about h/10 to h/12.'],
  es: ['Épaisseur de la semelle, souvent proche de l’épaisseur du voile en pied.', 'Base thickness, often close to the stem thickness at the bottom.'],
  patin: ['Longueur de la semelle devant le voile, côté air.', 'Length of the base in front of the stem, on the air side.'],
  talon: ['Longueur de la semelle derrière le voile, sous le remblai, dont le poids stabilise le mur. Largeur totale de la semelle souvent 0,5 à 0,7 h.', 'Length of the base behind the stem, under the fill, whose weight stabilises the wall. Total base width often 0.5 to 0.7 h.'],
  gammaBeton: ['Poids volumique du béton armé, 25 kN/m³ en général.', 'Unit weight of reinforced concrete, generally 25 kN/m³.'],
  pB: ['Largeur de la base du mur poids, souvent 0,5 à 0,7 fois sa hauteur.', 'Base width of the gravity wall, often 0.5 to 0.7 times its height.'],
  pH: ['Hauteur totale du mur poids, socle compris.', 'Total height of the gravity wall, plinth included.'],
  pBTete: ['Largeur du mur en tête.', 'Wall width at the top.'],
  pHSocle: ['Hauteur du socle sous le fût. 0 : pas de socle.', 'Height of the plinth below the shaft. 0: no plinth.'],
  pDebordAvant: ['Retrait de la face avant du fût par rapport au bord avant du socle.', 'Set-back of the front face of the shaft from the front edge of the plinth.'],
  pDebordArriere: ['Retrait du dos du fût par rapport au bord arrière du socle.', 'Set-back of the back face of the shaft from the rear edge of the plinth.'],
  pDxDos: ['Déport horizontal de la tête du dos vers le remblai : positif pour un dos penché vers le remblai.', 'Horizontal offset of the top of the back face towards the fill: positive for a back leaning towards the fill.'],
  gammaMur: ['Poids volumique du mur : environ 23 à 24 kN/m³ pour un béton non armé, 20 à 22 kN/m³ pour une maçonnerie.', 'Unit weight of the wall: about 23 to 24 kN/m³ for plain concrete, 20 to 22 kN/m³ for masonry.'],
  terrainPoids: ['Profil d’un terre-plein irrégulier derrière le mur poids. Vide : talus plan de pente β.', 'Profile of an irregular backfill surface behind the gravity wall. Empty: plane slope of angle β.'],
  // --- Joints du mur poids ---
  fAdm: ['Contrainte de compression admissible dans les joints, méthode classique : 8 MPa en béton, 3 MPa en maçonnerie.', 'Allowable compressive stress in the joints, classical method: 8 MPa for concrete, 3 MPa for masonry.'],
  tanPhiJoint: ['Coefficient de frottement d’un joint horizontal du mur poids, souvent 0,6 à 0,7.', 'Friction coefficient of a horizontal joint of the gravity wall, often 0.6 to 0.7.'],
  FminJoint: ['Coefficient global requis pour le glissement d’un joint, méthode classique.', 'Required global factor for sliding of a joint, classical method.'],
  // --- Remblai ---
  gamma: ['Poids volumique du remblai retenu, 18 à 20 kN/m³ en général.', 'Unit weight of the retained fill, generally 18 to 20 kN/m³.'],
  phi: ['Angle de frottement effectif caractéristique du remblai, souvent 30 à 35° pour un remblai granulaire. Il fixe K<sub>a</sub>.', 'Characteristic effective friction angle of the fill, often 30 to 35° for a granular fill. It sets K<sub>a</sub>.'],
  q: ['Surcharge uniforme sur le terre-plein, variable : 10 kN/m² environ pour un trafic courant.', 'Uniform surcharge on the backfill, variable: about 10 kN/m² for ordinary traffic.'],
  partKa: ['Part de poussée active K<sub>a</sub>, le reste en poussée au repos K<sub>0</sub>. 100 % pour un mur qui peut tourner ou glisser un peu ; moins pour un mur bridé.', 'Share of active pressure K<sub>a</sub>, the rest at-rest pressure K<sub>0</sub>. 100 % for a wall free to rotate or slide slightly; less for a restrained wall.'],
  beta: ['Inclinaison du terre-plein derrière le mur. 0 : horizontal. Elle doit rester sous φ’.', 'Inclination of the backfill surface behind the wall. 0: horizontal. It must stay below φ’.'],
  deltaDos: ['Angle de frottement entre le sol et le dos du mur poids, souvent 2/3 de φ’ pour un dos rugueux.', 'Friction angle between the soil and the back of the gravity wall, often 2/3 of φ’ for a rough back.'],
  // --- Fondation ---
  phiBase: ['Angle de frottement effectif caractéristique du sol d’assise, pour le glissement et la portance.', 'Characteristic effective friction angle of the bearing soil, for sliding and bearing.'],
  deltaSurPhi: ['Rapport entre l’angle de frottement sol-semelle et φ’ : 1 pour un béton coulé en place, 2/3 pour une semelle préfabriquée lisse.', 'Ratio of the soil-base friction angle to φ’: 1 for cast-in-place concrete, 2/3 for a smooth precast base.'],
  modePortance: ['Portance calculée par la méthode analytique de l’annexe D de l’EN 1997-1:2004, ou résistance de calcul saisie directement.', 'Bearing resistance from the analytical method of EN 1997-1:2004 Annex D, or design resistance entered directly.'],
  c: ['Cohésion effective caractéristique du sol d’assise, souvent faible ou nulle à long terme.', 'Characteristic effective cohesion of the bearing soil, often small or zero in the long term.'],
  gammaBase: ['Poids volumique du sol d’assise, pour le terme de surface de la portance.', 'Unit weight of the bearing soil, for the self-weight term of bearing.'],
  D: ['Profondeur de la base de la semelle sous le terrain devant le mur.', 'Depth of the underside of the base below the ground in front of the wall.'],
  qRd: ['Résistance de calcul en portance, par exemple tirée de l’outil Fondations superficielles.', 'Design bearing resistance, for example from the Shallow foundations tool.'],
  butee: ['Part de la butée de Rankine devant le patin, comptée sur la hauteur D. 0 par défaut : ce terrain peut être enlevé.', 'Share of the Rankine passive resistance in front of the toe, over the depth D. 0 by default: this ground may be removed.'],
  // --- Charges en bande ---
  'bande/nature': ['Nature de la charge : G pour une charge permanente, Q pour une charge variable.', 'Nature of the load: G for a permanent load, Q for a variable load.'],
  'bande/q': ['Intensité de la charge répartie sur la bande, en kN/m².', 'Intensity of the load spread over the strip, in kN/m².'],
  'bande/distance': ['Distance horizontale du parement arrière du voile au bord de la bande, en m. 0 : bande contre le voile.', 'Horizontal distance from the back face of the stem to the near edge of the strip, in m. 0: strip against the stem.'],
  'bande/largeur': ['Largeur de la bande, en m. Ce qui repose sur le talon pèse sur lui, le reste pousse l’écran virtuel.', 'Width of the strip, in m. What lies on the heel weighs on it, the rest pushes on the virtual back plane.'],
  // --- Armatures ---
  fck: ['Résistance caractéristique en compression du béton, sur cylindre : 25 à 35 MPa pour un mur courant.', 'Characteristic cylinder compressive strength of concrete: 25 to 35 MPa for an ordinary wall.'],
  fyk: ['Limite d’élasticité caractéristique de l’acier, 500 MPa pour un B500.', 'Characteristic yield strength of the reinforcement, 500 MPa for B500.'],
  a: ['Enrobage nominal des armatures : 40 à 50 mm pour une face contre terre.', 'Nominal cover to the reinforcement: 40 to 50 mm for a face against soil.'],
  ...nappes(),
  // --- Stabilite generale ---
  stabilite: ['Vérifie la stabilité générale du mur et du terrain par un cercle de glissement (Bishop simplifié). Calcul plus long.', 'Checks the overall stability of wall and ground by a slip circle (simplified Bishop). Slower calculation.'],
  modeCercle: ['Recherche du cercle critique, ou vérification d’un cercle donné par son centre et son rayon.', 'Search for the critical circle, or check of a circle given by its centre and radius.'],
  xc: ['Abscisse du centre du cercle imposé, depuis l’arête du patin.', 'Abscissa of the centre of the given circle, from the toe edge.'],
  yc: ['Ordonnée du centre du cercle imposé, depuis le dessous de la semelle.', 'Ordinate of the centre of the given circle, from the underside of the base.'],
  R: ['Rayon du cercle imposé.', 'Radius of the given circle.'],
  // --- Methode classique ---
  methodeClassique: ['Affiche, à côté des taux de l’Eurocode, les coefficients de sécurité globaux de la méthode classique, hors Eurocode.', 'Shows, next to the Eurocode utilisations, the global factors of safety of the classical method, outside the Eurocodes.'],
  FminRenversement: ['Coefficient global requis pour le renversement, 2 usuellement.', 'Required global factor for overturning, usually 2.'],
  FminGlissement: ['Coefficient global requis pour le glissement, 1,5 usuellement.', 'Required global factor for sliding, usually 1.5.'],
  FminPortance: ['Coefficient global requis pour la portance, 2 usuellement dans cet outil.', 'Required global factor for bearing, usually 2 in this tool.'],
};

/** Texte de l'aide d'une cle, dans la langue courante ; `undefined` si la cle n'a pas d'aide. */
export function aide(cle: string): string | undefined {
  const a = AIDES[cle];
  return a ? a[langueCourante() === 'en' ? 1 : 0] : undefined;
}

/** Toutes les cles qui ont une aide. */
export const CLES_AIDE: readonly string[] = Object.keys(AIDES);
