/**
 * Rendu du mur poids (lot G2) : cartes de verdict, coupe, blocs de resultats et note de calcul.
 * Module PUR : tout vient du resultat du noyau (`src/poids.ts`) et du calcul (`form.ts`).
 */

import { avertissement2eGeneration, avertissementAnnexeLu, langueCourante, nombreAffiche, notationHtml, tauxAffiche } from 'aedificium-ui';
import type { BlocResultat, ElementNote, LigneResultat, NoteDeCalcul, VerificationNote } from 'aedificium-ui';
import type { CalculPoids, ResultatPoids } from './form';
import { phrase } from './textes';
import { messageDErreur } from './vue';
import { VERSION_OUTIL } from './version';

const en = (): boolean => langueCourante() === 'en';
const L = (fr: string, anglais: string): string => (en() ? anglais : fr);
const aff = (v: number, d = 1): string => (Number.isFinite(v) ? nombreAffiche(v, d) : tauxAffiche(v));
const sym = (s: string): string => notationHtml(s);

function largeur(t: number): string {
  if (Number.isNaN(t)) return '0';
  if (!Number.isFinite(t)) return t > 1 ? '100' : '0';
  return String(Math.min(100, Math.max(0, Math.round(t * 1000) / 10)));
}

function carte(nom: string, clause: string, taux: number, detail: string, cle: string): string {
  return (
    `<div class="verdict${taux > 1 ? ' depasse' : ''}" data-verification="${cle}">` +
    `<h3>${nom} <span class="clause">${clause}</span></h3>` +
    `<div class="jauge"><i style="width:${largeur(taux)}%"></i></div>` +
    `<span class="taux">${tauxAffiche(taux)}</span>` +
    `<p>${detail}</p></div>`
  );
}

function pire<T>(l: T[], taux: (x: T) => number): T {
  return l.reduce((a, v) => (taux(v) > taux(a) ? v : a), l[0]);
}

const kN = (): string => 'kN/m';
const kNm = (): string => 'kN·m/m';

/** Clauses de reference par generation. */
function clauses(g2: boolean) {
  return {
    renversement: g2 ? 'EN 1997-1:2024 §8.1.3.1' : 'EN 1997-1 §2.4.7.2',
    glissement: g2 ? 'EN 1997-3 §5.6.4' : 'EN 1997-1 §6.5.3',
    portance: g2 ? 'EN 1997-3 §5.6.3, B.4' : 'EN 1997-1 §6.5.2, D',
    excentricite: g2 ? 'EN 1997-3 tab. 5.3' : 'EN 1997-1 §6.5.4',
    joints: L('méthode classique, contraintes admissibles', 'classical method, allowable stresses'),
    stabilite: g2 ? 'EN 1997-3 §4.6.3' : L('Bishop simplifié · EN 1997-1 §11.5.1', 'Simplified Bishop · EN 1997-1 §11.5.1'),
  };
}

export function verdictsPoidsHtml(r: ResultatPoids): string {
  const g2 = r.generation === '2e';
  const c = clauses(g2);
  const cG = pire(r.combinaisons, (x) => x.glissement.taux);
  const cP = pire(r.combinaisons, (x) => x.portance.taux);
  const externe = [
    carte(
      L('Renversement', 'Overturning'),
      g2 ? `${c.renversement}, ${r.renversement.cas}` : c.renversement,
      r.renversement.taux,
      `${sym('M_dst,d')} = ${aff(r.renversement.M_dst_d, 2)} ${kNm()} ≤ ${sym('M_stb,d')} = ${aff(r.renversement.M_stb_d, 2)} ${kNm()}`,
      'renversement',
    ),
    carte(
      L('Glissement', 'Sliding'),
      `${c.glissement} · ${phrase(cG.nom)}`,
      cG.glissement.taux,
      `${sym('H_d')} = ${aff(cG.glissement.H_d)} ${kN()} ≤ ${sym('R_d')} = ${aff(cG.glissement.R_d)} ${kN()}`,
      'glissement',
    ),
    carte(
      L('Portance', 'Bearing'),
      `${c.portance} · ${phrase(cP.portance.nom)}`,
      cP.portance.taux,
      `${sym('V_d')} = ${aff(cP.portance.V)} ${kN()} ≤ ${sym('R_d')} = ${aff(cP.portance.R_d)} ${kN()} · B′ = ${aff(cP.portance.Bp, 2)} m`,
      'portance',
    ),
    carte(
      L('Excentricité', 'Eccentricity'),
      c.excentricite,
      r.excentricite.taux,
      `e = ${aff(r.excentricite.e, 3)} m ≤ ${L('limite', 'limit')} = ${aff(r.excentricite.limite, 3)} m`,
      'excentricite',
    ),
  ].join('');
  const i = r.interne;
  const interne =
    i === null
      ? ''
      : [
          carte(
            L('Joints : traction', 'Joints: tension'),
            c.joints,
            i.traction.tauxTraction,
            `z = ${aff(i.traction.z, 2)} m · e = ${aff(i.traction.e, 3)} m ≤ b/6 = ${aff(i.traction.b / 6, 3)} m`,
            'jointTraction',
          ),
          carte(
            L('Joints : compression', 'Joints: compression'),
            c.joints,
            i.compression.tauxCompression,
            `z = ${aff(i.compression.z, 2)} m · ${sym('σ_max')} = ${aff(i.compression.sigmaMax, 3)} MPa`,
            'jointCompression',
          ),
          carte(
            L('Joints : glissement', 'Joints: sliding'),
            c.joints,
            i.glissement.tauxGlissement,
            `z = ${aff(i.glissement.z, 2)} m · F = N tan φ / T = ${aff(i.glissement.Fglissement, 2)}`,
            'jointGlissement',
          ),
        ].join('');
  const stabilite =
    r.stabilite == null
      ? ''
      : `<section class="groupe-verdicts" data-groupe="stabilite"><h2>${L('Stabilité générale', 'Overall stability')}</h2>` +
        r.stabilite
          .map((s) =>
            carte(
              `${L('Stabilité générale', 'Overall stability')} · ${phrase(s.nom)}`,
              c.stabilite,
              s.taux,
              `F = ${aff(s.F, 2)}, ${L('cercle', 'circle')} (${sym('x_c')} ; ${sym('y_c')}) = (${aff(s.cercle.xc, 2)} ; ${aff(s.cercle.yc, 2)}) m, ${sym('R')} = ${aff(s.cercle.R, 2)} m`,
              'stabilite',
            ),
          )
          .join('') +
        `<p class="note">${L(
          'Cercle de Bishop simplifié passant sous le mur ; le mur est un matériau très résistant, le cercle ne le traverse pas.',
          'Simplified Bishop circle passing under the wall; the wall is a very strong material, the circle does not cross it.',
        )}</p></section>`;
  const global =
    r.global == null
      ? ''
      : `<section class="groupe-verdicts" data-groupe="global"><h2>${L('Méthode classique', 'Classical method')}</h2>` +
        r.global
          .map((f) =>
            carte(
              { renversement: L('Renversement', 'Overturning'), glissement: L('Glissement', 'Sliding'), portance: L('Portance', 'Bearing'), stabilite: L('Stabilité générale', 'Overall stability') }[f.nom],
              L('coefficient global', 'global factor'),
              f.taux,
              `F = ${aff(f.F, 2)} ≥ ${aff(f.Fmin, 2)}`,
              `global-${f.nom}`,
            ),
          )
          .join('') +
        `</section>`;
  return (
    `<p class="motif">${phrase(r.motif)}</p>` +
    `<section class="groupe-verdicts" data-groupe="externe"><h2>${L('Stabilité externe', 'External stability')}</h2>${externe}</section>` +
    `<section class="groupe-verdicts" data-groupe="interne"><h2>${L('Stabilité interne (joints)', 'Internal stability (joints)')}</h2>${interne}</section>` +
    stabilite +
    global +
    (r.avertissements.length ? `<ul class="avertissements">${r.avertissements.map((a) => `<li>${messageDErreur(a)}</li>`).join('')}</ul>` : '')
  );
}

/** Lignes d'entree du mur poids, pour l'ecran, le CSV et la note. */
export function blocEntreesPoids(c: CalculPoids): BlocResultat {
  const d = c.donnees;
  const g = d.contour;
  const B = g[1].x;
  const H = Math.max(...g.map((p) => p.z));
  const l = (symbole: string, libelle: string, valeur: string): LigneResultat => ({ symbole, libelle, valeur });
  const lignes: LigneResultat[] = [
    l(L('génération', 'generation'), L('génération', 'generation'), c.generation),
    l('B', L('largeur de la base', 'base width'), `${aff(B, 2)} m`),
    l('H', L('hauteur du mur', 'wall height'), `${aff(H, 2)} m`),
    l(L('contour', 'outline'), L('sommets (x ; z)', 'vertices (x ; z)'), g.map((p) => `(${aff(p.x, 2)} ; ${aff(p.z, 2)})`).join(' ')),
    l('gamma_m', L('poids volumique du mur', 'wall unit weight'), `${aff(d.gammaMur, 1)} kN/m³`),
    l('gamma', L('poids volumique du remblai', 'backfill unit weight'), `${aff(d.remblai.gamma, 1)} kN/m³`),
    l("phi'", L('frottement du remblai', 'backfill friction'), `${aff(d.remblai.phi, 1)}°`),
    l('delta', L('frottement sur le dos', 'friction on the back'), `${aff(d.remblai.delta, 1)}°`),
    l('beta', L('pente du terre-plein', 'backfill slope'), `${aff(d.remblai.beta, 1)}°`),
    l('q', L('surcharge', 'surcharge'), `${aff(d.remblai.q, 1)} kPa`),
    l("phi'_b", L("frottement du sol d'assise", 'bearing soil friction'), `${aff(d.fondation.phi, 1)}°`),
    l('delta/phi', L('rapport à la base', 'ratio at the base'), aff(d.fondation.deltaSurPhi, 3)),
    l('f_adm', L('contrainte admissible des joints', 'allowable joint stress'), `${aff(d.joints.fAdm, 1)} MPa`),
    l('tan phi_j', L('frottement des joints', 'joint friction'), aff(d.joints.tanPhi, 2)),
  ];
  if (d.remblai.terrain && d.remblai.terrain.length > 0) {
    const t = d.remblai.terrain;
    lignes.push(l(L('terre-plein', 'backfill'), L('points du terre-plein (x ; z)', 'backfill points (x ; z)'), t.map((p) => `(${aff(p.x, 2)} ; ${aff(p.z, 2)})`).join(' ')));
  }
  if (d.stabilite) {
    const k = d.stabilite.cercle;
    lignes.push(
      l(
        L('cercle', 'circle'),
        L('stabilité générale', 'overall stability'),
        k === null ? L('recherche du cercle critique', 'critical circle search') : `${L('cercle imposé', 'imposed circle')} x_c = ${aff(k.xc, 2)} m ; y_c = ${aff(k.yc, 2)} m ; R = ${aff(k.R, 2)} m`,
      ),
    );
  }
  return { titre: L('Entrées', 'Inputs'), lignes, note: null };
}

/** Blocs de resultats du mur poids. */
export function blocsResultatPoids(r: ResultatPoids): BlocResultat[] {
  const l = (symbole: string, libelle: string, valeur: string): LigneResultat => ({ symbole, libelle, valeur });
  const p = r.poussee;
  const blocs: BlocResultat[] = [
    {
      titre: L('Poids et poussée caractéristiques', 'Characteristic weights and earth pressure'),
      lignes: [
        l('W_mur', L('poids du mur', 'wall weight'), `${aff(r.poids.mur)} ${kN()}`),
        l('W_sol', L('terres sur le dos', 'soil on the back'), `${aff(r.poids.sol)} ${kN()}`),
        l('K_a', L('coefficient de Coulomb', 'Coulomb coefficient'), aff(p.K, 4)),
        l('P_a', L('poussée des terres', 'earth pressure'), `${aff(p.P_G)} ${kN()}`),
        l('P_a,h', L('composante horizontale', 'horizontal component'), `${aff(p.P_Gh)} ${kN()}`),
        l('P_a,v', L('composante verticale', 'vertical component'), `${aff(p.P_Gv)} ${kN()}`),
        l('P_q', L('poussée de la surcharge', 'surcharge pressure'), `${aff(p.P_Q)} ${kN()}`),
      ],
      note: null,
    },
    {
      titre: L('Stabilité externe', 'External stability'),
      lignes: [
        l('M_dst,d / M_stb,d', `${L('renversement', 'overturning')} (${r.renversement.cas})`, `${aff(r.renversement.M_dst_d, 2)} / ${aff(r.renversement.M_stb_d, 2)} = ${tauxAffiche(r.renversement.taux)}`),
        l('e', L('excentricité caractéristique', 'characteristic eccentricity'), `${aff(r.excentricite.e, 3)} m (${tauxAffiche(r.excentricite.taux)})`),
        ...r.combinaisons.flatMap((c) => [
          l('H_d / R_d', `${L('glissement', 'sliding')} · ${phrase(c.nom)}`, `${aff(c.glissement.H_d)} / ${aff(c.glissement.R_d)} = ${tauxAffiche(c.glissement.taux)}`),
          l('V_d / R_d', `${L('portance', 'bearing')} · ${phrase(c.portance.nom)}`, `${aff(c.portance.V)} / ${aff(c.portance.R_d)} = ${tauxAffiche(c.portance.taux)}`),
        ]),
      ],
      note: null,
    },
    {
      titre: L('Joints horizontaux', 'Horizontal joints'),
      lignes: r.joints.map((j) =>
        l(
          `z = ${aff(j.z, 2)} m`,
          `b = ${aff(j.b, 2)} m · N = ${aff(j.N)} · T = ${aff(j.T)} ${kN()}`,
          `e = ${aff(j.e, 3)} m · σ = ${aff(j.sigmaMax, 3)} MPa · F = ${aff(j.Fglissement, 2)}`,
        ),
      ),
      note: L('Actions caractéristiques ; partie au-dessus du joint traitée comme un mur poids.', 'Characteristic actions; the part above the joint is treated as a gravity wall.'),
    },
  ];
  if (r.stabilite) {
    blocs.push({
      titre: L('Stabilité générale', 'Overall stability'),
      lignes: r.stabilite.map((s) =>
        l('F', phrase(s.nom), `${aff(s.F, 2)} · ${L('cercle', 'circle')} (${aff(s.cercle.xc, 2)} ; ${aff(s.cercle.yc, 2)}) R = ${aff(s.cercle.R, 2)} m · ${tauxAffiche(s.taux)}`),
      ),
      note: L('Bishop simplifié, coefficients partiels de la combinaison.', 'Simplified Bishop, partial factors of the combination.'),
    });
  }
  if (r.global) {
    blocs.push({
      titre: L('Méthode classique', 'Classical method'),
      lignes: r.global.map((f) => l('F', f.nom, `${aff(f.F, 2)} (${L('requis', 'required')} ${aff(f.Fmin, 2)})`)),
      note: null,
    });
  }
  return blocs;
}

/** Coupe a l'echelle : mur, terrain, ecran fictif, poussee, resultante sur la base, joint le plus sollicite. */
export function coupePoids(c: CalculPoids, r: ResultatPoids): string {
  const g = r.geometrie;
  const d = c.donnees;
  const beta = (d.remblai.beta * Math.PI) / 180;
  const ext = Math.max(2, 0.8 * g.H);
  const gouv = r.stabilite && r.stabilite.length > 0 ? pire(r.stabilite, (s) => s.taux) : null;
  const k = gouv && [gouv.cercle.xc, gouv.cercle.yc, gouv.cercle.R].every(Number.isFinite) ? gouv.cercle : null;
  const xMin = k ? Math.min(-1, Math.max(k.xc - k.R, -3 * g.H) - 0.3) : -1;
  const pts0 = d.remblai.terrain ?? [];
  const xTerrain = pts0.length ? Math.min(pts0[pts0.length - 1].x + 1, g.B + 3 * g.H) : -Infinity;
  const xMax = Math.max(k ? Math.max(g.B + ext, Math.min(k.xc + k.R, g.B + 3 * g.H) + 0.3) : g.B + ext, xTerrain);
  const zMin = k ? Math.min(-0.8, k.yc - k.R - 0.3) : -0.8;
  const zMax = Math.max(g.hEcran + ext * Math.tan(beta), g.H + 0.15 * g.H, ...pts0.map((q) => q.z)) + 0.6;
  const W = 560;
  const echelle = Math.min((W - 40) / (xMax - xMin), 420 / (zMax - zMin));
  const X = (x: number): number => 20 + (x - xMin) * echelle;
  const Z = (z: number): number => 20 + (zMax - z) * echelle;
  const Ht = Math.round(Z(zMin) + 20);
  const pts = (l: { x: number; z: number }[]): string => l.map((p) => `${X(p.x).toFixed(1)},${Z(p.z).toFixed(1)}`).join(' ');
  const t = g.tete;
  const dessus = pts0.length
    ? [...pts0.filter((q) => q.x < xMax), { x: xMax, z: pts0.reduce((z, q) => (q.x <= xMax ? q.z : z), t.z) }]
    : [{ x: xMax, z: t.z + (xMax - t.x) * Math.tan(beta) }];
  const terrain = [{ x: t.x, z: t.z }, ...dessus, { x: xMax, z: zMin }, { x: g.B, z: zMin }, { x: g.B, z: 0 }];
  const D = d.fondation.portance.mode === 'annexeD' ? d.fondation.portance.D : 0;
  const devant = [{ x: xMin, z: D }, { x: 0, z: D }, { x: 0, z: zMin }, { x: xMin, z: zMin }];
  const sousBase = [{ x: 0, z: 0 }, { x: g.B, z: 0 }, { x: g.B, z: zMin }, { x: 0, z: zMin }];
  const ecran = `<line class="ecran" x1="${X(g.B)}" y1="${Z(0)}" x2="${X(g.B + g.hEcran * Math.tan(g.lambda))}" y2="${Z(g.hEcran)}" />`;
  // Poussee : fleche de longueur fixe vers le mur, au point d'application, inclinee comme la resultante.
  const p = r.poussee;
  const P = Math.hypot(p.P_Gh, p.P_Gv) || 1;
  const lg = 0.25 * g.H;
  const ux = -p.P_Gh / P;
  const uz = -p.P_Gv / P;
  const a = p.pointG;
  const fleche =
    `<line class="poussee" x1="${X(a.x - ux * lg).toFixed(1)}" y1="${Z(a.z - uz * lg).toFixed(1)}" x2="${X(a.x).toFixed(1)}" y2="${Z(a.z).toFixed(1)}" />` +
    `<text class="force-traction" x="${(X(a.x - ux * lg) + 4).toFixed(1)}" y="${(Z(a.z - uz * lg) - 4).toFixed(1)}">P = ${aff(P)} kN/m</text>`;
  const e = r.excentricite.e;
  const xe = g.B / 2 - e;
  const resultante =
    `<line class="noyau" x1="${X(g.B / 3)}" y1="${Z(0) + 3}" x2="${X((2 * g.B) / 3)}" y2="${Z(0) + 3}" />` +
    `<circle class="pivot" cx="${X(xe).toFixed(1)}" cy="${Z(0).toFixed(1)}" r="4" />` +
    `<text class="pivot-nom" x="${(X(xe) + 6).toFixed(1)}" y="${(Z(0) + 16).toFixed(1)}">e = ${aff(e, 3)} m</text>`;
  const j = r.interne ? pire([r.interne.traction, r.interne.compression, r.interne.glissement], (x) => Math.max(x.tauxTraction, x.tauxCompression, x.tauxGlissement)) : null;
  const joint = j
    ? `<line class="rappel" x1="${X(j.xAvant)}" y1="${Z(j.z)}" x2="${X(j.xArriere)}" y2="${Z(j.z)}" />` +
      `<text class="bras" x="${(X(j.xAvant) + 4).toFixed(1)}" y="${(Z(j.z) - 3).toFixed(1)}">${L('joint', 'joint')} z = ${aff(j.z, 2)} m</text>`
    : '';
  const cercle = k
    ? `<clipPath id="mp-cadre"><rect x="${X(xMin)}" y="${Z(zMax)}" width="${(xMax - xMin) * echelle}" height="${(zMax - zMin) * echelle}" /></clipPath>` +
      `<circle class="cercle-glissement" clip-path="url(#mp-cadre)" cx="${X(k.xc).toFixed(1)}" cy="${Z(k.yc).toFixed(1)}" r="${(k.R * echelle).toFixed(1)}" />` +
      `<text class="bras" x="${(X(k.xc) + 4).toFixed(1)}" y="${(Z(k.yc) - 4).toFixed(1)}">F = ${aff(gouv!.F, 2)}</text>`
    : '';
  const sol = g.polygoneSol.length > 2 ? `<polygon class="terrain" points="${pts([...g.polygoneSol])}" />` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Ht}" width="${W}" height="${Ht}" role="img" aria-label="${L('Coupe du mur poids', 'Gravity wall section')}">` +
    `<polygon class="terrain" points="${pts(terrain)}" />` +
    `<polygon class="terrain" points="${pts(devant)}" />` +
    `<polygon class="terrain" points="${pts(sousBase)}" />` +
    sol +
    `<polygon class="voile" points="${pts(d.contour)}" />` +
    ecran +
    fleche +
    resultante +
    joint +
    cercle +
    `<text class="cote" x="${X(g.B / 2)}" y="${Ht - 4}" text-anchor="middle">B = ${aff(g.B, 2)} m</text>` +
    `<text class="cote" x="${X(xMin) + 2}" y="${Z(g.H) + 4}">H = ${aff(g.H, 2)} m</text>` +
    `</svg>`
  );
}

export const NORMES = {
  '1re': 'EN 1997-1:2004',
  '2e': 'EN 1997-1:2024, EN 1997-3:2025, EN 1990:2023',
};

/** Note de calcul du mur poids. */
export function notePoids(c: CalculPoids, r: ResultatPoids, cartouche: { projet: string; element: string; date: string }): NoteDeCalcul {
  const entrees = blocEntreesPoids(c);
  const geo = new Set(['B', 'H', L('contour', 'outline')]);
  const charges = new Set(['q', 'beta']);
  const parSection = (f: (s: string) => boolean): LigneResultat[] => entrees.lignes.filter((x) => f(x.symbole));
  const bloc = (titre: string, lignes: LigneResultat[]): ElementNote => ({ type: 'bloc', bloc: { titre, lignes, note: null } });
  const verifs: VerificationNote[] = [];
  const v = (nom: string, clause: string, taux: number): void => {
    verifs.push({ nom, clause, taux, ok: Number.isFinite(taux) && taux <= 1 });
  };
  const cl = clauses(r.generation === '2e');
  v(L('Renversement', 'Overturning'), cl.renversement, r.renversement.taux);
  v(L('Excentricité', 'Eccentricity'), cl.excentricite, r.excentricite.taux);
  for (const x of r.combinaisons) {
    v(`${L('Glissement', 'Sliding')} · ${phrase(x.nom)}`, cl.glissement, x.glissement.taux);
    v(`${L('Portance', 'Bearing')} · ${phrase(x.nom)}`, cl.portance, x.portance.taux);
  }
  if (r.interne) {
    v(`${L('Joint, traction', 'Joint, tension')} · z = ${aff(r.interne.traction.z, 2)} m`, cl.joints, r.interne.traction.tauxTraction);
    v(`${L('Joint, compression', 'Joint, compression')} · z = ${aff(r.interne.compression.z, 2)} m`, cl.joints, r.interne.compression.tauxCompression);
    v(`${L('Joint, glissement', 'Joint, sliding')} · z = ${aff(r.interne.glissement.z, 2)} m`, cl.joints, r.interne.glissement.tauxGlissement);
  }
  for (const s of r.stabilite ?? []) v(`${L('Stabilité générale', 'Overall stability')} · ${phrase(s.nom)}`, cl.stabilite, s.taux);
  for (const f of r.global ?? []) v(`${L('Méthode classique', 'Classical method')} · ${f.nom}`, L('coefficient global', 'global factor'), f.taux);
  return {
    cartouche: {
      version: VERSION_OUTIL,
      projet: cartouche.projet,
      element: cartouche.element.trim() === '' ? L('Mur poids', 'Gravity wall') : cartouche.element,
      date: cartouche.date,
      norme: c.generation === '1re' && c.annexe === 'lu' ? 'EN 1997-1:2004, AN-LU:2020 (ILNAS)' : NORMES[r.generation],
      outil: 'mur-en-l',
    },
    sections: {
      geometrie: [bloc(L('Entrées', 'Inputs'), parSection((s) => geo.has(s))), { type: 'figure', svg: coupePoids(c, r), legende: L('Coupe du mur poids, écran fictif et poussée caractéristique', 'Gravity wall section, virtual back and characteristic earth pressure') }],
      materiaux: [bloc(L('Entrées', 'Inputs'), parSection((s) => !geo.has(s) && !charges.has(s) && s !== L('génération', 'generation')))],
      hypotheses: [
        bloc(L('Entrées', 'Inputs'), parSection((s) => s === L('génération', 'generation'))),
        {
          type: 'liste',
          items: [
            L("Poussée de Coulomb sur l'écran fictif du talon à l'angle arrière de la tête (ou vertical au talon si le dos dépasse), inclinée de δ.", 'Coulomb earth pressure on the virtual back from the heel to the rear top corner (or vertical at the heel if the back protrudes), inclined at δ.'),
            L('Composantes verticales de la poussée au coefficient de leur composante horizontale.', 'Vertical components of the earth pressure at the factor of their horizontal component.'),
            L('Joints : actions caractéristiques, contraintes admissibles, partie supérieure traitée comme un mur poids.', 'Joints: characteristic actions, allowable stresses, upper part treated as a gravity wall.'),
          ],
        },
      ],
      charges: [bloc(L('Entrées', 'Inputs'), parSection((s) => charges.has(s)))],
      calculs: blocsResultatPoids(r).map((b) => ({ type: 'bloc', bloc: b })),
    },
    verifications: verifs,
    avertissements: [
      ...(r.generation === '2e' ? [avertissement2eGeneration()] : []),
      ...(c.generation === '1re' && c.annexe === 'lu' && avertissementAnnexeLu(false) !== '' ? [avertissementAnnexeLu(false)] : []),
      ...r.avertissements.map(messageDErreur),
    ],
  };
}
