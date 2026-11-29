/**
 * Classeur Excel du calcul courant (fiche 11.3). Module PUR : la description vient du noyau
 * (`classeurMurEnL`, `classeurMurPoids`), la mise en page d'aedificium-ui ; ici, seulement le
 * cartouche et la traduction des libelles du noyau.
 */

import { classeurDeCalcul, langueCourante, libelleAnnexe, nomDeFichierXlsx, type CartoucheXlsx, type ClasseurCalcul } from 'aedificium-ui';
import { classeurMurEnL, classeurMurPoids, type ResultatMurClasseur, type ResultatMurPoidsClasseur } from '../../src/index';
import type { Calcul, CalculPoids } from './form';
import { NORMES } from './note';
import { phrase, textes } from './textes';
import { NORMES as NORMES_POIDS } from './vuePoids';
import { VERSION_OUTIL } from './version';

export const TYPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface InfosClasseur {
  titre: string;
  projet: string;
  element: string;
  date: string;
}

/** Une phrase du noyau s'ecrit « partie · partie » : chaque partie se traduit seule. */
const t = (s: string): string => s.split(' · ').map(phrase).join(' · ');
const tOu = (s: string | undefined): string | undefined => (s === undefined ? s : t(s));

/** Classeur traduit dans la langue courante (les libelles du noyau sont en francais). */
export function traduire(c: ClasseurCalcul): ClasseurCalcul {
  return {
    ...c,
    donnees: c.donnees.map((g) => ({
      titre: t(g.titre),
      lignes: g.lignes.map((l) => ({ ...l, grandeur: t(l.grandeur), source: tOu(l.source), valeur: typeof l.valeur === 'string' ? t(l.valeur) : l.valeur })),
    })),
    calcul: c.calcul.map((g) => ({ titre: t(g.titre), lignes: g.lignes.map((l) => ({ ...l, grandeur: t(l.grandeur), clause: tOu(l.clause) })) })),
    verifications: c.verifications.map((v) => ({ ...v, nom: t(v.nom), clause: tOu(v.clause) })),
  };
}

/** Classeur du mur en L. */
export function classeurMurEnLDuCalcul(calcul: Calcul, r: ResultatMurClasseur, infos: InfosClasseur): ClasseurCalcul {
  const lu = calcul.generation === '1re' && calcul.annexe === 'lu';
  const cartouche: CartoucheXlsx = {
    titre: infos.titre,
    projet: infos.projet,
    element: infos.element.trim() === '' ? textes().note.element : infos.element,
    outil: 'mur-en-l',
    version: VERSION_OUTIL,
    norme: lu ? 'EN 1997-1:2004, EN 1992-1-1:2004, AN-LU:2020 (ILNAS)' : NORMES[r.generation],
    annexe: calcul.generation === '1re' ? libelleAnnexe(calcul.annexe) : undefined,
    date: infos.date,
  };
  return traduire(classeurMurEnL(calcul.donnees, r, cartouche));
}

/** Classeur du mur poids. */
export function classeurMurPoidsDuCalcul(calcul: CalculPoids, r: ResultatMurPoidsClasseur, infos: InfosClasseur): ClasseurCalcul {
  const lu = calcul.generation === '1re' && calcul.annexe === 'lu';
  const cartouche: CartoucheXlsx = {
    titre: infos.titre,
    projet: infos.projet,
    element: infos.element.trim() === '' ? (langueCourante() === 'en' ? 'Gravity wall' : 'Mur poids') : infos.element,
    outil: 'mur-en-l',
    version: VERSION_OUTIL,
    norme: lu ? 'EN 1997-1:2004, AN-LU:2020 (ILNAS)' : NORMES_POIDS[r.generation],
    annexe: calcul.generation === '1re' ? libelleAnnexe(calcul.annexe) : undefined,
    date: infos.date,
  };
  return traduire(classeurMurPoids(calcul.donnees, r, cartouche));
}

/** Octets et nom du fichier. */
export function fichierExcel(c: ClasseurCalcul, type: 'L' | 'poids', generation: string): { nom: string; octets: Uint8Array } {
  return {
    nom: nomDeFichierXlsx('mur-en-l', c.cartouche.element, `${type}-${generation}`, c.cartouche.date),
    octets: classeurDeCalcul(c),
  };
}
