/**
 * Les textes affiches, en francais et en anglais. PUR.
 * Aucun texte ne se lit au chargement d'un module : toujours `textes()` ou `phrase()` au moment du rendu.
 */

import { langueCourante, traducteur } from 'aedificium-ui';

const FR = {
  messages: {
    nombreAttendu: (champ: string, brut: string) => `${champ} : nombre attendu, reçu « ${brut} ».`,
    positifAttendu: (champ: string, brut: string) =>
      `${champ} : valeur strictement positive attendue, reçue « ${brut} ».`,
    pourcentageAttendu: (champ: string, brut: string) =>
      `${champ} : pourcentage entre 0 et 100 attendu, reçu « ${brut} ».`,
    format: (recu: string, attendu: string) => `Fichier de format ${recu} : attendu ${attendu}.`,
    rienAExporter: 'Aucun calcul valide à exporter : corriger la saisie.',
    nouvelleVersion: 'Une nouvelle version est disponible. Recharger maintenant ?',
  },
  coupe: {
    ecranVirtuel: 'écran virtuel',
    noyauCentral: 'noyau central',
    linearite: "linéaire : pour les sections ; rectangle sur B' : pour la portance",
    pivot: 'pivot',
    noyauEpais: 'trait épais : noyau central',
    methodeCourante: 'Méthode courante : l’EN 1997 ne traite que la surcharge uniforme.',
  },
  mecanismes: {
    titre: 'Mécanismes de rupture',
    coinActif: 'coin actif (45° + φ/2)',
    butee: 'butée (45° − φ/2)',
    portance: "portance, Prandtl sous B'",
    cercle: 'cercle de glissement',
    legende: "Échelle unique. Mécanismes des cas les plus sollicités ; le Prandtl est indicatif (φ' caractéristique).",
  },
  note: {
    element: 'Mur en L',
    renversement: 'Renversement',
    glissement: 'Glissement',
    portance: 'Portance',
    coefficientGlobal: 'Coefficient global',
    stabilite: 'Stabilité générale',
    sections: 'Sections',
    glissementPortance: 'Glissement et portance',
    excentricite: 'Excentricité',
    flexion: 'Flexion',
    tranchant: 'Tranchant',
    armatureMin: 'Armature minimale',
    voile: 'Voile',
    patin: 'Patin',
    talon: 'Talon',
    hd: 'H_d',
    mDst: 'M_dst,d',
    mStb: 'M_stb,d',
    rdGlissement: 'R_d, glissement',
    v: 'V',
    bp: "B'",
    rdPortance: 'R_d, portance',
    mEd: 'M_Ed',
    mRd: 'M_Rd',
    vEd: 'V_Ed',
    vRdc: 'V_Rd,c',
    asMin: 'A_s,min',
    as: 'A_s',
    legendeCoupe: 'Coupe cotée du mur en L.',
    legendeCharges: 'Projection des bandes de charge.',
    hypotheses: [
      'Poussée de Rankine sur l’écran virtuel, remblai horizontal.',
      'K = p K_a + (1 − p) K_0, avec K_0 = 1 − sin φ′.',
      'Bandes de charge diffusées dans le remblai ; cette méthode est absente de l’EN 1997.',
      'Poussée sans cohésion ni nappe.',
      'Voile calculé comme une poutre.',
    ],
    mention:
      'Valeurs recommandées retenues : aucune annexe nationale belge n’est disponible pour ces normes.',
  },
  vue: {
    entrees: {
      symboleGeneration: 'génération',
      symboleApproche: 'approche',
      annexe: 'Annexe nationale',
      symboleAnnexe: 'annexe',
      alphaCc: 'Coefficient des effets à long terme sur f_cd',
      symboleClasse: 'classe',
      symboleDimensions: 'dimensions',
      symboleProfondeur: 'profondeur',
      symboleTaux: 'taux',
      symboleBande: (n: number) => `bande ${n}`,
      valeurBande: (nature: string, q: string, d: string, l: string) => `${nature}, ${q} kPa, à ${d} m, large de ${l} m`,
      classe: 'Classe de conséquences',
      dimensions: 'Dimensions contrôlées',
      profondeur: 'Facteur de profondeur compté',
      dLower: 'Plus petite dimension du plus gros granulat',
      axe: 'Axe des barres au parement',
      oui: 'oui',
      non: 'non',
      titre: 'Entrées',
      generation: 'Génération',
      approche: 'Approche',
      h: 'Hauteur du voile',
      eHaut: 'Épaisseur en haut du voile',
      eBas: 'Épaisseur en bas du voile',
      es: 'Épaisseur de la semelle',
      patin: 'Longueur du patin',
      talon: 'Longueur du talon',
      gammaBeton: 'Poids volumique du béton',
      remblaiGamma: 'Poids volumique du remblai',
      remblaiPhi: 'Frottement interne du remblai',
      surcharge: 'Surcharge en tête du remblai',
      partKa: 'Part de K_a, le reste en K_0',
      beta: 'Inclinaison du talus',
      butee: 'Butée devant le patin',
      modeCercle: 'Mode de recherche du cercle',
      cercleRecherche: 'recherche du cercle critique',
      cercleImpose: 'cercle imposé',
      cercleGeometrie: 'Géométrie du cercle',
      fondationPhi: 'Frottement interne de la fondation',
      deltaSurPhi: 'Rapport delta sur phi',
      portancePhi: 'Frottement interne sous la semelle',
      portanceC: 'Cohésion sous la semelle',
      portanceGamma: 'Poids volumique sous la semelle',
      portanceD: 'Encastrement',
      qRd: 'Résistance de calcul q_Rd',
      fck: 'Résistance du béton f_ck',
      fyk: 'Limite élastique des aciers f_yk',
      armatures: {
        voileArriere: 'Armature du voile, face arrière',
        voileAvant: 'Armature du voile, face avant',
        semelleHaut: 'Armature de la semelle, face supérieure',
        semelleBas: 'Armature de la semelle, face inférieure',
      },
      aucune: 'aucune',
      bande: (n: number) => `Bande de charge ${n}`,
    },
    generations: { '1re': '1re génération', '2e': '2e génération' },
    colonnes: { combinaison: 'Combinaison', taux: 'Taux', action: 'Action', effort: 'Effort (kN)', bras: 'Bras (m)', role: 'Rôle', section: 'Section' },
    groupes: {
      externe: 'Stabilité externe',
      sections: 'Sections',
      dispositions: 'Dispositions',
      stabilite: 'Stabilité générale',
      global: 'Méthode classique : coefficients globaux (hors Eurocode)',
    },
    notes: {
      global: 'F = résistant / moteur, valeurs caractéristiques, action variable favorable non comptée.',
      stabilite: 'Cercle de Bishop simplifié, coefficients partiels de la combinaison ; taux = γ<sub>R;e</sub> / F<sub>d</sub>, au-delà de 1 la combinaison est dépassée.',
    },
    noms: {
      renversement: 'Renversement',
      glissement: 'Glissement',
      portance: 'Portance',
      stabilite: 'Stabilité générale',
      excentricite: 'Excentricité',
      voile: 'Voile',
      patin: 'Patin',
      talon: 'Talon',
      armatureMinimale: 'Armature minimale',
      flexion: 'Flexion',
      tranchant: 'Tranchant',
    },
    clauses: {
      renversement1: 'EN 1997-1 §2.4.7.2, EQU',
      renversement2: 'EN 1997-1 §8.1.3.1',
      glissement1: '§6.5.3',
      glissement2: '§5.6.4',
      portance1: 'annexe D',
      portance2: 'annexe B.4',
      excentricite1: '§6.5.4',
      excentricite2: 'tableau 5.3',
      armatureMin1: '§9.2.1.1',
      armatureMin2: '(12.1)',
      stabilite1: 'Bishop simplifié · EN 1997-1 §11.5.1',
      stabilite2: 'EN 1997-3 §4.6.3',
    },
    volets: {
      glissementPortance: 'Glissement et portance, par combinaison',
      renversement: 'Renversement autour de l’arête du patin',
      cas: 'Quatre cas sur la base, par combinaison',
      sections: 'Sections : efforts et résistances',
      hypotheses: 'Coefficients partiels et hypothèses',
    },
    hypotheses: [
      'Poussée de Rankine sur l’écran virtuel au droit du talon, remblai horizontal.',
      'Terres devant le patin ignorées dans l’équilibre : elles ne servent qu’à q’.',
      'Poussée toujours défavorable, verticales prises sup. ou inf. selon le cas le plus sévère.',
      'Sections au nu du voile, sans réduction à la distance d : c’est sûr.',
    ],
    roles: {
      destabilisant: 'déstabilisant',
      stabilisant: 'stabilisant',
      nul: 'nul',
    },
    resultats: 'Résultats',
    unités: {
      kN: 'kN',
      kNm: 'kN·m',
      m: 'm',
      mm2: 'mm²/m',
    },
  },
};

export type Textes = typeof FR;

const EN: Textes = {
  messages: {
    nombreAttendu: (champ: string, brut: string) => `${champ}: number expected, got “${brut}”.`,
    positifAttendu: (champ: string, brut: string) => `${champ}: positive value expected, got “${brut}”.`,
    pourcentageAttendu: (champ: string, brut: string) => `${champ}: percentage between 0 and 100 expected, got “${brut}”.`,
    format: (recu: string, attendu: string) => `File of format ${recu}: expected ${attendu}.`,
    rienAExporter: 'No valid calculation to export: correct the input.',
    nouvelleVersion: 'A new version is available. Reload now?',
  },
  coupe: {
    ecranVirtuel: 'virtual screen',
    noyauCentral: 'central core',
    linearite: "linear: for sections; rectangle over B': for bearing",
    pivot: 'pivot',
    noyauEpais: 'thick line: central core',
    methodeCourante: 'Common method: EN 1997 covers only uniform surcharge.',
  },
  mecanismes: {
    titre: 'Failure mechanisms',
    coinActif: 'active wedge (45° + φ/2)',
    butee: 'passive wedge (45° − φ/2)',
    portance: "bearing, Prandtl under B'",
    cercle: 'slip circle',
    legende: "True scale. Mechanisms of the most loaded cases; the Prandtl is indicative (characteristic φ').",
  },
  note: {
    element: 'L-shaped wall',
    renversement: 'Overturning',
    glissement: 'Sliding',
    portance: 'Bearing',
    coefficientGlobal: 'Global factor',
    stabilite: 'Overall stability',
    sections: 'Sections',
    glissementPortance: 'Sliding and bearing',
    excentricite: 'Eccentricity',
    flexion: 'Bending',
    tranchant: 'Shear',
    armatureMin: 'Minimum reinforcement',
    voile: 'Wall',
    patin: 'Heel',
    talon: 'Toe',
    hd: 'H_d',
    mDst: 'M_dst,d',
    mStb: 'M_stb,d',
    rdGlissement: 'R_d, sliding',
    v: 'V',
    bp: "B'",
    rdPortance: 'R_d, bearing',
    mEd: 'M_Ed',
    mRd: 'M_Rd',
    vEd: 'V_Ed',
    vRdc: 'V_Rd,c',
    asMin: 'A_s,min',
    as: 'A_s',
    legendeCoupe: 'Dimensioned section of the L-shaped wall.',
    legendeCharges: 'Projection of the load strips.',
    hypotheses: [
      'Rankine pressure on the virtual screen, horizontal backfill.',
      'K = p K_a + (1 − p) K_0, with K_0 = 1 − sin φ′.',
      'Load strips spread through the backfill; this method is absent from EN 1997.',
      'Pressure without cohesion or groundwater.',
      'Wall designed as a beam.',
    ],
    mention:
      'Recommended values used: no Belgian national annex is available for these standards.',
  },
  vue: {
    entrees: {
      symboleGeneration: 'generation',
      symboleApproche: 'approach',
      annexe: 'National Annex',
      symboleAnnexe: 'annex',
      alphaCc: 'Long-term effects coefficient on f_cd',
      symboleClasse: 'class',
      symboleDimensions: 'dimensions',
      symboleProfondeur: 'depth',
      symboleTaux: 'ratio',
      symboleBande: (n: number) => `strip ${n}`,
      valeurBande: (nature: string, q: string, d: string, l: string) => `${nature}, ${q} kPa, at ${d} m, ${l} m wide`,
      classe: 'Consequence class',
      dimensions: 'Dimensions controlled',
      profondeur: 'Depth factor counted',
      dLower: 'Smaller dimension of the largest aggregate',
      axe: 'Bar axis to the face',
      oui: 'yes',
      non: 'no',
      titre: 'Input data',
      generation: 'Generation',
      approche: 'Approach',
      h: 'Wall height',
      eHaut: 'Wall thickness at top',
      eBas: 'Wall thickness at bottom',
      es: 'Base slab thickness',
      patin: 'Toe length',
      talon: 'Heel length',
      gammaBeton: 'Concrete unit weight',
      remblaiGamma: 'Backfill unit weight',
      remblaiPhi: 'Backfill friction angle',
      surcharge: 'Surcharge at backfill top',
      partKa: 'Share of K_a, the rest in K_0',
      beta: 'Slope inclination',
      butee: 'Passive resistance in front of the toe',
      modeCercle: 'Circle search mode',
      cercleRecherche: 'critical circle search',
      cercleImpose: 'imposed circle',
      cercleGeometrie: 'Circle geometry',
      fondationPhi: 'Foundation friction angle',
      deltaSurPhi: 'delta over phi ratio',
      portancePhi: 'Friction angle under the base',
      portanceC: 'Cohesion under the base',
      portanceGamma: 'Unit weight under the base',
      portanceD: 'Embedment',
      qRd: 'Design resistance q_Rd',
      fck: 'Concrete strength f_ck',
      fyk: 'Steel yield strength f_yk',
      armatures: {
        voileArriere: 'Wall reinforcement, back face',
        voileAvant: 'Wall reinforcement, front face',
        semelleHaut: 'Base reinforcement, top face',
        semelleBas: 'Base reinforcement, bottom face',
      },
      aucune: 'none',
      bande: (n: number) => `Load strip ${n}`,
    },
    generations: { '1re': '1st generation', '2e': '2nd generation' },
    colonnes: { combinaison: 'Combination', taux: 'Ratio', action: 'Action', effort: 'Force (kN)', bras: 'Lever arm (m)', role: 'Role', section: 'Section' },
    groupes: {
      externe: 'External stability',
      sections: 'Sections',
      dispositions: 'Detailing',
      stabilite: 'Overall stability',
      global: 'Classical method: global factors (outside Eurocode)',
    },
    notes: {
      global: 'F = resisting / driving, characteristic values, favourable variable action not counted.',
      stabilite: 'Simplified Bishop circle, partial factors of the combination; ratio = γ<sub>R;e</sub> / F<sub>d</sub>, above 1 the combination is exceeded.',
    },
    noms: {
      renversement: 'Overturning',
      glissement: 'Sliding',
      portance: 'Bearing',
      stabilite: 'Overall stability',
      excentricite: 'Eccentricity',
      voile: 'Wall',
      patin: 'Heel',
      talon: 'Toe',
      armatureMinimale: 'Minimum reinforcement',
      flexion: 'Bending',
      tranchant: 'Shear',
    },
    clauses: {
      renversement1: 'EN 1997-1 §2.4.7.2, EQU',
      renversement2: 'EN 1997-1 §8.1.3.1',
      glissement1: '§6.5.3',
      glissement2: '§5.6.4',
      portance1: 'annex D',
      portance2: 'annex B.4',
      excentricite1: '§6.5.4',
      excentricite2: 'table 5.3',
      armatureMin1: '§9.2.1.1',
      armatureMin2: '(12.1)',
      stabilite1: 'Simplified Bishop · EN 1997-1 §11.5.1',
      stabilite2: 'EN 1997-3 §4.6.3',
    },
    volets: {
      glissementPortance: 'Sliding and bearing, per combination',
      renversement: 'Overturning about the heel edge',
      cas: 'Four cases on the base, per combination',
      sections: 'Sections: actions and resistances',
      hypotheses: 'Partial factors and assumptions',
    },
    hypotheses: [
      'Rankine pressure on the virtual screen at the toe, horizontal backfill.',
      'Soil in front of the heel ignored in equilibrium: only used for q’.',
      'Pressure always unfavourable, verticals taken sup. or inf. depending on the worst case.',
      'Sections at the wall face, without reduction at distance d: conservative.',
    ],
    resultats: 'Results',
    roles: {
      destabilisant: 'destabilising',
      stabilisant: 'stabilising',
      nul: 'nil',
    },
    unités: {
      kN: 'kN',
      kNm: 'kN·m',
      m: 'm',
      mm2: 'mm²/m',
    },
  },
};

export function textes(): Textes {
  return langueCourante() === 'en' ? EN : FR;
}

// --- Phrases du noyau ----------------------------------------------------------

/** Noms de champs et de grandeurs des messages du noyau. */
const NOMS: Record<string, string> = {
  'La hauteur du voile': 'Wall height',
  "L'épaisseur du voile en tête": 'Wall thickness at top',
  "L'épaisseur du voile à la base": 'Wall thickness at base',
  "L'épaisseur de la semelle": 'Base slab thickness',
  'La longueur du patin': 'Toe length',
  'La longueur du talon': 'Heel length',
  'Le poids volumique du béton': 'Concrete unit weight',
  'Le poids volumique du remblai': 'Backfill unit weight',
  'La surcharge': 'Surcharge',
  "L'intensité d'une charge en bande": 'Strip load intensity',
  "La distance d'une charge en bande": 'Strip load distance',
  "La largeur d'une charge en bande": 'Strip load width',
  'Le rapport delta/phi': 'delta/phi ratio',
  f_ck: 'f_ck',
  f_yk: 'f_yk',
  "La distance de l'axe des barres au parement": 'Distance from bar axis to face',
  "L'armature supérieure de la semelle": 'Top base slab reinforcement',
  "L'armature inférieure de la semelle": 'Bottom base slab reinforcement',
  "L'armature du voile, côté remblai": 'Wall reinforcement, backfill side',
  "L'armature du voile, côté avant": 'Wall reinforcement, front side',
  'La résistance q_Rd': 'Design resistance q_Rd',
  'La cohésion': 'Cohesion',
  'Le poids volumique du sol de fondation': 'Foundation soil unit weight',
  'La hauteur de terre devant le patin': 'Earth height in front of the toe',
  D_lower: 'D_lower',
  Renversement: 'Overturning',
  Glissement: 'Sliding',
  Portance: 'Bearing',
  Excentricité: 'Eccentricity',
  'Armature minimale': 'Minimum reinforcement',
  Flexion: 'Bending',
  Tranchant: 'Shear',
  'La largeur de la base': 'Base width',
  'La hauteur du mur': 'Wall height',
  'La largeur en tête': 'Top width',
  'La hauteur du socle': 'Plinth height',
  'Le débord avant du socle': 'Front set-back of the plinth',
  'Le débord arrière du socle': 'Back set-back of the plinth',
  'Le poids volumique du mur': 'Wall unit weight',
  'La contrainte admissible des joints': 'Allowable joint stress',
  'Le frottement des joints tan φ': 'Joint friction tan φ',
  'Le seuil de glissement des joints': 'Joint sliding threshold',
  'Le rapport delta/phi de la base': 'delta/phi ratio at the base',
  'La hauteur de terre devant le pied': 'Earth height in front of the toe',
};

const sansApostrophe = (s: string): string => s.replace(/’/g, "'");

const nomEn = (nom: string): string =>
  NOMS[nom] ?? NOMS[sansApostrophe(nom)] ?? nom.replace(/, résistances$/, ', resistances');

const EXACTES: Record<string, string> = {
  // Noms de combinaisons.
  '(d) VC1, résistances': '(d) VC1, resistances',
  // Sections et origines du pivot.
  voile: 'stem',
  patin: 'toe',
  talon: 'heel',
  semelle: 'base slab',
  'terres sur le talon': 'earth on the heel',
  'fruit du voile': 'stem batter',
  'surcharge sur le talon': 'surcharge on the heel',
  'poussée des terres': 'earth pressure',
  'poussée de la surcharge': 'surcharge pressure',
  // Avertissements et erreurs du noyau.
  'Résultante caractéristique hors du noyau central (e > B/6) : base partiellement décomprimée.':
    'Characteristic resultant outside the middle third (e > B/6): base partially decompressed.',
  "L'épaisseur du voile à la base doit être au moins égale à celle en tête (m).":
    'Wall thickness at base must be at least that at top (m).',
  "Charges en bande : projection par diffusion, méthode usuelle absente de l'EN 1997.":
    'Strip loads: projection by diffusion, a usual method absent from EN 1997.',
  "L'angle de frottement doit être compris entre 0 et 90 (°).": 'The friction angle must be between 0 and 90 (°).',
  'La part de K_a doit être comprise entre 0 et 100 %.': 'The share of K_a must be between 0 and 100 %.',
  'La résultante sort de la base dans tous les cas : les sections ne sont pas calculables, revoir la géométrie.':
    'The resultant falls outside the base in all cases: sections cannot be calculated, check the geometry.',
  'Aucun effort normal sur la base : vérifier les poids saisis.':
    'No normal force on the base: check the input weights.',
  "D_lower inférieur à 8 mm : hors du domaine de l'EN 1992-1-1:2023 (mm).":
    'D_lower less than 8 mm: outside the scope of EN 1992-1-1:2023 (mm).',
  'k_interface ne peut pas dépasser 1 (EN 1997-3 §5.5.3) (-).':
    'k_interface cannot exceed 1 (EN 1997-3 §5.5.3) (-).',
  "Interface trop lisse : l'annexe B.4 de l'EN 1997-3 ne donne N_gamma que pour delta au moins égal à phi'/2 ; saisir q_Rd (-).":
    "Interface too smooth: Annex B.4 of EN 1997-3 gives N_gamma only for delta at least equal to phi'/2; enter q_Rd (-).",
  'Excentricité de calcul supérieure à B/3 : revoir les valeurs de calcul des actions et la position du bord de la semelle (EN 1997-3 §5.6.3).':
    'Design eccentricity greater than B/3: check the design action values and the position of the base slab edge (EN 1997-3 §5.6.3).',
  'Largeur de calcul de la portance réduite de 0,1 m (EN 1997-3 §5.6.3).':
    'Design bearing width reduced by 0.1 m (EN 1997-3 §5.6.3).',
  'Terre-plein irrégulier : la pente β doit être nulle, le terre-plein étant donné par ses points.':
    'Irregular backfill: the slope β must be zero, the backfill being given by its points.',
  "Coins d'essai : aucun coin valide.":
    'Trial wedges: no valid wedge.',
  'Les points du terre-plein doivent être des nombres (m).':
    'The backfill points must be numbers (m).',
  "Les points du terre-plein doivent être derrière l'angle arrière de la tête, abscisses croissantes (m).":
    'The backfill points must be behind the rear top corner, with increasing abscissae (m).',
  'Les points du terre-plein doivent être au-dessus de la base du mur (m).':
    'The backfill points must be above the wall base (m).',
  "Terre-plein irrégulier : poussée et points d'application par les coins d'essai plans issus du talon (sol sans cohésion).":
    'Irregular backfill: earth pressure and points of application by plane trial wedges from the heel (cohesionless soil).',
  "La pente du terre-plein doit être comprise entre 0 et φ' (°).":
    "The backfill slope must be between 0 and φ' (°).",
  'La tête dépasse en avant du pied : réduire la largeur en tête ou le déport du dos (m).':
    'The top projects in front of the toe: reduce the top width or the back offset (m).',
  "Le frottement sol-mur doit être compris entre 0 et φ' (°).":
    "The soil-wall friction must be between 0 and φ' (°).",
  'Le mur dépasse en arrière du talon : forme non traitée (le talon doit être le point le plus en arrière).':
    'The wall projects behind the heel: shape not handled (the heel must be the rearmost point).',
  'Une butée devant le pied suppose le mode annexe D de la portance (-).':
    'Passive resistance in front of the toe requires the Annex D bearing mode (-).',
  'Une section horizontale du mur est en plusieurs morceaux : forme non traitée.':
    'A horizontal section of the wall is in several pieces: shape not handled.',
  'Écran fictif et terre-plein presque parallèles : forme non traitée.':
    'Virtual back and backfill surface almost parallel: shape not handled.',
  'Des débords supposent un socle de hauteur non nulle (m).':
    'Set-backs require a plinth of non-zero height (m).',
  'La hauteur du socle doit être inférieure à celle du mur (m).':
    'The plinth height must be less than the wall height (m).',
  'La part de butée devant le pied doit être comprise entre 0 et 1 (-).':
    'The share of passive resistance in front of the toe must be between 0 and 1 (-).',
  'La pente du terre-plein doit être dans [0 ; 90[ (°).':
    'The backfill slope must be in [0 ; 90[ (°).',
  'Le contour doit commencer au pied, en (0 ; 0).':
    'The outline must start at the toe, at (0 ; 0).',
  'Le contour doit être parcouru dans le sens trigonométrique (base de gauche à droite, puis le dos).':
    'The outline must run anticlockwise (base from left to right, then the back).',
  'Le contour du mur doit avoir au moins trois sommets.':
    'The wall outline must have at least three vertices.',
  'Le contour du mur se recoupe.':
    'The wall outline intersects itself.',
  'Le deuxième sommet du contour doit être le talon, en (B ; 0) avec B > 0.':
    'The second vertex of the outline must be the heel, at (B ; 0) with B > 0.',
  'Le déport du dos doit être un nombre (m).':
    'The back offset must be a number (m).',
  'Les débords du socle ne laissent pas de largeur au fût (m).':
    'The plinth set-backs leave no width for the shaft (m).',
  'Les sommets du contour doivent être des nombres (m).':
    'The outline vertices must be numbers (m).',
  'Seule la base du contour peut être à z = 0 ; les autres sommets doivent être au-dessus.':
    'Only the base of the outline may be at z = 0; the other vertices must be above it.',
  "L'angle de frottement du remblai doit être dans ]0 ; 90[ (°).":
    'The backfill friction angle must be in ]0 ; 90[ (°).',
  "L'angle de frottement du sol d'assise doit être dans ]0 ; 90[ (°).":
    'The bearing soil friction angle must be in ]0 ; 90[ (°).',
  'Résultante caractéristique hors du tiers central (e > B/6) : base partiellement décomprimée.':
    'Characteristic resultant outside the middle third (e > B/6): base partially decompressed.',
  "Dos non plan : poussée sur l'écran fictif vertical au droit du talon, sol au-dessus du dos compté comme poids, δ saisi appliqué sur l'écran.":
    'Non-planar back: earth pressure on the vertical virtual back at the heel, soil above the back counted as weight, input δ applied on the virtual back.',
  "Dos non plan : poussée sur l'écran fictif du talon à l'angle arrière de la tête, sol entre l'écran et le dos compté comme poids, δ saisi appliqué sur l'écran.":
    'Non-planar back: earth pressure on the virtual back from the heel to the rear top corner, soil between the virtual back and the wall counted as weight, input δ applied on the virtual back.',
  'Joints : méthode classique en contraintes admissibles (actions caractéristiques) ; justification du corps du mur selon l’EN 1996 ou l’EN 1992 à faire à part.':
    'Joints: classical allowable-stress method (characteristic actions); verification of the wall body to EN 1996 or EN 1992 to be done separately.',
};

/** Unites en toutes lettres dans les phrases du noyau. */
const unite = (u: string): string => (u === 'degrés' ? 'degrees' : u);

/** Traduit une phrase du noyau ; en francais, elle sort intacte. */
export const phrase = traducteur(EXACTES, [
  // Noms de cas : verticales hautes ou basses, avec ou sans surcharge sur le talon.
  [/^(.+), verticales inf, surcharge sur le talon$/, (_m, nom: string) => `${nomEn(nom)}, verticals low, surcharge on the heel`],
  [/^(.+), verticales inf$/, (_m, nom: string) => `${nomEn(nom)}, verticals low`],
  [/^(.+), verticales sup, surcharge sur le talon$/, (_m, nom: string) => `${nomEn(nom)}, verticals high, surcharge on the heel`],
  [/^(.+), verticales sup$/, (_m, nom: string) => `${nomEn(nom)}, verticals high`],
  [/^(.+), verticales (sup|inf), surcharge sur le dos$/, (_m, nom: string, v: string) => `${nomEn(nom)}, verticals ${v === 'sup' ? 'high' : 'low'}, surcharge on the back`],
  [/^(traction|compression|glissement) dans le joint à z = (.+) m$/, (_m, c: string, z: string) => `${c === 'traction' ? 'tension' : c === 'glissement' ? 'sliding' : 'compression'} in the joint at z = ${z} m`],
  [/^(Vérifications (?:non )?satisfaites) : taux maximal (.+) \((.+)\)\.$/, (_m, v: string, t: string, nom: string) => `${v.includes('non') ? 'Checks not satisfied' : 'Checks satisfied'}: maximum ratio ${t} (${nom === 'renversement autour du pied' ? 'overturning about the toe' : nom === 'excentricité de la résultante' ? 'eccentricity of the resultant' : nom.replace(/^stabilité générale, /, 'overall stability, ').replace(/^glissement, /, 'sliding, ').replace(/^portance, /, 'bearing, ').replace(/^(traction|compression|glissement) dans le joint à z = /, (_x: string, c: string) => `${c === 'traction' ? 'tension' : c === 'glissement' ? 'sliding' : 'compression'} in the joint at z = `)}).`],
  // Origines du pivot qui portent un numero de bande.
  [/^bande (\d+) sur le talon$/, (_m, n: string) => `strip ${n} on the heel`],
  [/^poussée de la bande (\d+)$/, (_m, n: string) => `pressure from strip ${n}`],
  // Erreurs de donnees.
  [/^(.+) doit être un nombre strictement positif \((.+)\)\.$/, (_m, nom: string, u: string) => `${nomEn(nom)} must be a strictly positive number (${unite(u)}).`],
  [/^(.+) doit être un nombre positif ou nul \((.+)\)\.$/, (_m, nom: string, u: string) => `${nomEn(nom)} must be a non-negative number (${unite(u)}).`],
  [/^(.+) : équilibre de la section introuvable \(section-uls\)\.$/, (_m, nom: string) => `${nomEn(nom)}: section equilibrium not found (beton-ec2).`],
]);
