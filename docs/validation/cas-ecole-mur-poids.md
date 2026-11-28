# Validation — mur poids sous un talus de 20° (cas d'école)

Exercice classique d'enseignement, résolu à la main par la méthode classique (coefficients globaux).
Les réponses citées sont celles de l'énoncé. Cas figé par `tests/g2-mur-poids.test.ts` (calcul à la main
dans la convention de l'outil) et calculé avec `facteursGlobauxPoids` (méthode classique de l'outil).

## Données

Mur en béton, 24 kN/m³ : base B = 2,5 m, socle de 1,5 m de haut sur toute la base, fût de 4,5 m dont la tête mesure
1,0 m ; dos vertical, face avant inclinée du pied du fût (x = 0) à la tête. Remblai : sable, γ = 19 kN/m³, φ = 35°,
δ = 25° sur le dos, talus β = 20°, sans surcharge. Base : δ = 25°, sol d'assise identique, terre de 1,5 m devant le pied.

## Résultats

| Grandeur | Énoncé | Outil | Lecture |
| --- | --- | --- | --- |
| Poids du mur | 90 + 108 + 81 = 279 kN/m | 279 kN/m | égal |
| K_a de Coulomb | 0,323 | 0,3234 | égal |
| Poussée P_a ; P_h ; P_v | 110,6 ; 100,2 ; 46,7 kN/m | 110,61 ; 100,25 ; 46,75 kN/m | égal |
| Renversement | 2,63 | 2,625 | égal |
| Glissement | 1,52 | 1,515 | égal |
| Excentricité | 0,25 m | 0,250 m | égal |
| Portance | 6,3 | 4,55 | voir 1 |

1. **Portance.** L'énoncé prend les facteurs d'inclinaison de Meyerhof, i_q = (1 − θ/90°)² = 0,66 et
   i_γ = (1 − θ/φ)² = 0,26 pour θ = 17,1°, et ses propres facteurs de capacité ; l'outil suit l'annexe D de l'EN 1997-1,
   i_q = (1 − H/V)² = 0,48 et i_γ = (1 − H/V)³ = 0,33, N_γ = 2 (N_q − 1) tan φ. Les deux concluent que la portance
   passe avec un seuil de 2.

## Stabilité interne

L'énoncé ne la calcule pas. L'outil vérifie chaque joint horizontal (20 niveaux et ceux des sommets) en actions
caractéristiques : résultante dans le tiers central, compression maximale sous 8 MPa (béton) ou 3 MPa (maçonnerie),
glissement N tan φ_joint / T ≥ 1,5. La partie au-dessus d'un joint est traitée comme un mur poids, avec son propre
écran fictif.

Conclusion commune : le mur est stable au renversement et à la portance, juste au glissement (1,52 pour 1,5).
