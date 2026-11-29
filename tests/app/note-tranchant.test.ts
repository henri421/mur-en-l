// Note : etapes de V_Rd,c tirees du chemin du moteur beton commun (fiche V0, T5).
import { describe, expect, it } from 'vitest';
import { saisieParDefaut } from '../../app/src/form';
import { noteDuCalcul } from '../../app/src/note';
import { calculer } from './_commun';

const CARTOUCHE = { projet: 'Quai', element: 'Mur M1', date: '2026-11-29' };

describe('note : etapes du tranchant sans armatures d ame', () => {
  const { calcul, r } = calculer(saisieParDefaut());
  const calculs = noteDuCalcul(calcul, r, CARTOUCHE).sections.calculs ?? [];
  const etapes = calculs.flatMap((e) => (e.type === 'etape' ? [e] : []));

  it('une suite d etapes par section armee, chacune avec ses valeurs', () => {
    const titres = calculs.flatMap((e) => (e.type === 'texte' && /Tranchant|tranchant/.test(e.texte) ? [e.texte] : []));
    expect(titres.length).toBeGreaterThan(0);
    for (const e of etapes) {
      expect(e.substituee).toMatch(/\d/);
      expect(e.resultat).toMatch(/\d/);
    }
  });

  it('la derniere etape de chaque suite est le V_Rd,c du cas gouvernant affiche', () => {
    const finales = etapes.filter((e) => e.formule.startsWith('V_Rd,c ='));
    const sections = (['voile', 'patin', 'talon'] as const).filter((s) => r.combinaisons.some((c) => c[s].cheminTranchant));
    expect(finales.length).toBe(sections.length);
    sections.forEach((s, i) => {
      const pire = r.combinaisons.map((c) => c[s]).reduce((a, b) => (b.tauxTranchant > a.tauxTranchant ? b : a));
      const lu = Number(finales[i].resultat.replace(/[^\d,.-]/g, '').replace(',', '.'));
      expect(Math.abs(lu - pire.V_Rd_c)).toBeLessThan(0.001 * pire.V_Rd_c + 0.001);
    });
  });
});
