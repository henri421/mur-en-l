# Validation — mur en L sous un talus de 15° (cas d'école)

Exercice classique d'enseignement, résolu à la main par la méthode classique (coefficients globaux).
Les réponses citées sont celles de l'énoncé. Cas figé par `tests/g1-talus-butee.test.ts` (calcul à la main
dans la convention de l'outil) et calculé avec `facteursGlobaux` (méthode classique de l'outil).

## Données

Voile de 6,0 m au-dessus de la semelle, épaisseur 0,7 m ; semelle 5,0 × 0,7 m, patin 1,5 m, talon 2,8 m ; béton 25 kN/m³.
Remblai : φ = 30°, γ = 19 kN/m³, c = 0, talus β = 15°, sans surcharge. Sol de fondation : φ = 25°, γ = 18 kN/m³, c = 0,
δ = 2φ/3 ; terre devant le patin sur 0,7 m, butée de Rankine comptée en entier.

## Résultats

| Coefficient global | Énoncé | Outil | Lecture |
| --- | --- | --- | --- |
| Renversement | 4,03 | 4,028 | égal |
| Glissement | 0,88 | 0,918 (sans butée), 0,975 (avec) | voir 1 |
| Portance | 0,65 | 1,53 (sans butée), 1,66 (avec) | voir 2 |
| Stabilité générale (cercle critique) | — | 1,30 | voir 3 |

1. **Glissement.** L'énoncé ne compte pas la butée dans le glissement et applique sur l'épaisseur de la semelle le K_a du
   sol de fondation (φ = 25°, K_a′ = 0,486) ; l'outil prend le remblai sur tout l'écran virtuel. Écart de 4 %.
2. **Portance.** L'énoncé prend les facteurs d'inclinaison de Meyerhof, i_q = (1 − θ/90°)², i_γ = (1 − θ/φ)² = 0,06 pour
   θ = 18,8° ; l'outil suit l'annexe D de l'EN 1997-1, i_γ = (1 − H/V)³ ≈ 0,29. La méthode de Meyerhof est bien plus sévère
   pour une charge inclinée ; les deux concluent que le mur ne passe pas avec un seuil de 3.
3. **Stabilité générale.** L'énoncé ne la calcule pas. Le cercle critique passe sous la semelle ; avec les coefficients partiels
   de DA1, la combinaison DA1-1 est dépassée.

Conclusion commune : le mur n'est pas stable en glissement ni en portance ; il faut une bêche, une semelle plus large ou un talon plus long.
