# Handoff

## T1 — Interface, saisie et cablage

### Fichiers modifiés
- `app/src/form.ts` (créé) : `Saisie`, `saisieParDefaut`, `lireSaisie`, `verifier`, `serialiser`, `relire`, `aireParMetre`.
- `app/src/main.ts` (créé) : cablage DOM, saisie en mémoire et localStorage, bascule de génération, bandes, exports.
- `app/index.html` (créé) : page française complète, `h1` « Mur en L », zones et actions exigées.
- `app/src/textes.ts` : ajout de `messages.positifAttendu` (FR et EN), seule chaîne demandée par `form.ts`.
- `app/src/style.css` : règles ajoutées en fin de fichier pour `table.bandes` et `.verdicts` / `.verdict-groupe`.

`app/src/pwa.ts`, `vite.config.ts`, `vue.ts`, `dessin.ts`, `note.ts`, `export.ts`, `src/` et `tests/` n’ont pas été modifiés.

### Décisions
- Une seule `Saisie` pour les deux générations ; les champs propres à l’autre génération restent mémorisés et ne sont pas lus (`qRd` en annexe D, `c`/`gammaBase`/`D` en saisie directe, `Dlower` en 1re).
- Un diamètre d’armature nul vaut une aire nulle sans lire l’espacement ; un espacement non strictement positif est refusé en le nommant (`...espacement`).
- `main.ts` ne calcule rien : il appelle `lireSaisie`, `verifier`, puis les rendus `vue`, `dessin`, `note`, `export`. Le chargement de `pwa.ts` est conditionnel à la présence de `serviceWorker`.
- `relire` remplit les champs absents par les valeurs par défaut et ignore les bandes mal formées ; un format inconnu lève une erreur nommant `/format/i`.

### Points douteux
- `app/src/style.css` contient déjà, vers la ligne 261, un commentaire mal formé (bloc ouvert sans `/*`). Hors périmètre de T1, laissé tel quel.
- La page `en/` n’existe pas encore ; le lien de langue pointe vers `en/` comme demandé.
- `index.html` charge `manifest.webmanifest` et `icone.svg` ; ces fichiers ne sont pas encore présents dans `app/`.

### Statut des tests
- `lancer.mjs . form.test` : 17 réussis, 0 échec.
- `lancer.mjs . page.test` : 11 réussis, 0 échec.
- `typecheck.mjs .` : 0 erreur (TypeScript 6.0.3).

## T2 — Verdicts et volets

Exécutant arrêté par la limite de tours, tests déjà verts : section écrite par Claude.

- **Fichiers modifiés** : `app/src/vue.ts`, `app/src/textes.ts`. Claude : `barres` ajouté à `Calcul` dans `form.ts`.
- **Statut des tests** : `lancer.mjs . vue.test` : 72 réussis, 0 échec ; typage : 0 erreur.

## T3 — Dessins : coupe, semelle, projection

- **Fichiers modifiés** : `app/src/dessin.ts` (créé : `vuesDisponibles`, `phiDeLaVue`, `coupe`, `baseSvg`, `projectionSvg`, `OptionsDessin`), `app/src/textes.ts` (bloc `coupe` en FR et EN), `app/src/style.css` et `STYLES_TRACE` de `app/src/export.ts` (mêmes règles, fin de fichier).
- **Décisions** : viewBox de largeur fixe 640, échelle x/y unique, marges 110 / 170 ; les textes de cotes et d’efforts passent par `notationSvg` ; `d === null` dans les lignes du pivot est ignoré (pas de bras ni de flèche).
- **Points douteux** : le libellé `q_max` de la semelle reste un simple nombre avec `kPa`, sans symbole ; la hauteur des bandes qui se chevauchent est décalée par rangées de 18 px, valeur non spécifiée par le brief.
- **Statut des tests** : `lancer.mjs . dessin.test` : 69 réussis, 0 échec ; `typecheck.mjs .` : 0 erreur (TypeScript 6.0.3).

## T4 — Note de calcul

- **Fichiers modifiés** : `app/src/note.ts`, `app/src/textes.ts`. Claude : symboles `q` et `génération` dans `vue.ts`, signalés par l'exécutant, qui s'est arrêté à raison sur ce point hors de son périmètre.
- **Statut des tests** : voir le dernier commit de la tâche.

## T5 — Version anglaise

Exécutant arrêté par la limite de tours avec 20 tests en échec : terminé par Claude.

- **Fichiers modifiés** : `app/en/index.html`, `app/src/textes.ts`, `app/src/form.ts` (exécutant) ; `vue.ts`, `note.ts`, `textes.ts` (Claude).
- **Corrections de Claude** : `messageDErreur` ne traduisait rien ; noms de combinaisons et de cas non traduits ; `patin` et `talon` inversés en anglais ; classe `CC2` écrite en dur ; entrées sans unités ; CSV réduit à trois taux, il porte maintenant le détail (`blocsCalcul`, partagé avec la note).
- **Statut des tests** : `lancer.mjs .` : 338 réussis, 0 échec ; typage : 0 erreur.

## T6 (Claude)

- **Fichiers** : `app/public/` (icônes), `README.md`, en-têtes des deux pages, `HANDOFF.md`.
- **Décisions** : lien de manifeste retiré des pages, comme le gabarit (le plugin PWA l'injecte) ; liens vers le hub absolus.
- **Douteux** : aucune compilation Vite ni test jsdom possible sur le poste : la première vérification complète est la CI du premier envoi.
- **Tests** : banc local, tout passe (voir le résultat de la séance) ; la CI reste à constater.

## Lot G4 — Coefficients de sécurité globaux

### Fichiers modifiés
- `app/src/form.ts` : `Saisie` (`methodeClassique`, `FminRenversement`, `FminGlissement`, `FminPortance`), valeurs par défaut, lecture des seuils (`seuilsGlobauxOu`), `global` dans les deux branches de `Calcul`, `Resultat` (`ResultatMur & { global: FacteurGlobal[] | null }`), `ResultatAffiche` (même type avec `global` facultatif), `verifier` (appel à `facteursGlobaux`), `relire`.
- `app/src/vue.ts` : groupe `data-groupe="global"`, cartes `data-verification="global-<nom>"`, note de méthode ; signatures en `ResultatAffiche`.
- `app/src/note.ts` : lignes de vérification des coefficients globaux ; signatures en `ResultatAffiche`.
- `app/src/textes.ts` : `note.coefficientGlobal`, `vue.groupes.global`, `vue.notes.global`, en FR et EN.
- `app/src/main.ts` : type `Resultat` importé de `form.ts` (liage inchangé : `data-champ` gérait déjà les cases à cocher).
- `app/index.html`, `app/en/index.html` : fieldset « Méthode classique » / « Classical method », mêmes balises et attributs dans les deux langues.
- `src/`, `tests/`, `vite.config.ts` et `package.json` non modifiés (vérifié par `git status` / `git diff`).

### Décisions
- `ResultatAffiche` (`global?`) est le type d'entrée de `verdictsHtml` et `noteDuCalcul` : les tests existants leur passent un `ResultatMur` brut, qui vaut alors « pas de coefficients globaux ». `verifier`, lui, renvoie toujours `Resultat` avec `global` explicite (tableau ou `null`).
- Les seuils ne sont lus que si `methodeClassique` est actif ; un seuil illisible ou ≤ 0 est refusé en nommant le champ, comme les autres saisies.
- La note de page affiche « Valeurs usuelles : 2 ; 1,5 ; 2. » au lieu de « 2,0 » : le test d'affichage (non modifiable) refuse le zéro inutile. Même choix en anglais.
- Le lien `data-champ` de `main.ts` n'a pas été touché : les cases à cocher y étaient déjà gérées.

### Points douteux
- Écart assumé avec le texte littéral du PLAN (`2,0`) pour cause de test d'affichage.
- `ResultatAffiche` est une concession aux tests d'acceptation, qui ne peuvent pas être modifiés ; sans elle, `tsc -p .` refuse les appels existants avec un `ResultatMur` brut.
- En mode `saisie` de portance, `facteursGlobaux` omet la portance : le groupe affiché ne contient alors que renversement et glissement, comportement du noyau non contourné.

### Statut des tests
- `npx vitest run` : 11 fichiers réussis, 360 tests réussis, 0 échec.
- `npx tsc --noEmit -p .` : 0 erreur.

## Lot G1a — remblai incliné et butée devant le patin (27/11/2026)
- **Fichiers** : src/sol.ts (kaRankineIncline, Poussee.H, P_Gv, P_Qv), src/mur.ts (beta, butee, coin de talus, composantes verticales, butée).
- **Déroulé** : claude-ds a fait le cœur des combinaisons, puis s'est arrêté (402, solde DeepSeek épuisé) ; Claude a fini l'EQU,
  l'excentricité, la 2e génération, les cas de portance, le voile (K′ cos² β) et le talon (coin et composantes verticales).
- **Décisions** : composantes verticales au coefficient de leur composante horizontale (source unique) ; butée = action permanente
  favorable (γG,stb), dans le glissement, le renversement, le moment de la base et H de la portance (H_d − Pp_d).
- **Points douteux** : le voile reçoit K′ cos² β sur sa hauteur réelle (approximation courante) ; un talus exclut les charges en bande
  et la part de K0.
- **Tests** : `npx vitest run` 366/366 ; `npx tsc --noEmit -p .` sans erreur.

## Lot G1c — interface du talus, de la butée et de la stabilité générale (27/11/2026)

### Fichiers modifiés
- `app/src/form.ts` : `ModeCercle`, champs `beta`, `butee`, `stabilite`, `modeCercle`, `xc`, `yc`, `R` dans `Saisie` et `saisieParDefaut`, lecture dans `lireSaisie` (refus d'un pourcentage hors 0–100, du cercle imposé illisible), `relire`. `remblai.beta`, `fondation.butee` et `stabilite` ne sont posés que s'ils diffèrent du défaut.
- `app/src/textes.ts` : `messages.pourcentageAttendu`, `note.stabilite`, `vue.entrees.beta/butee/modeCercle/cercleRecherche/cercleImpose/cercleGeometrie`, `vue.groupes.stabilite`, `vue.notes.stabilite`, `vue.clauses.stabilite1/stabilite2`, en FR et EN.
- `app/src/vue.ts` : groupe `data-groupe="stabilite"` (une carte `data-verification="stabilite"` par combinaison), lignes d'entrée β, butée et cercle ; le groupe des coefficients globaux continue d'afficher `stabilite` sans changement.
- `app/src/note.ts` : une ligne de vérification par combinaison de stabilité (`note.stabilite` + nom de combinaison), clause 1re/2e génération.
- `app/src/dessin.ts` : `beta` dans le type structurel `Calcul.remblai` ; ligne de talus `class="talus"` quand β > 0 ; cercle de la combinaison gouvernante `class="cercle-glissement"` en pointillés, limité au cadre par un `clipPath`, ignoré si une coordonnée n'est pas finie.
- `app/index.html`, `app/en/index.html` : champs β, butée, et fieldset « Stabilité générale » / « Overall stability » (case, mode de cercle, x_c, y_c, R) ; mentions devenues fausses retirées de « Hors périmètre » / « Out of scope ».
- `src/`, `tests/`, `package.json`, `vite.config.ts` non modifiés (vérifié par `git status` et `git diff --stat -- tests src`).

### Décisions
- Les trois réglages sont ajoutés à l'objet `communes` de `lireSaisie`, donc communs aux deux générations, sans duplication.
- La butée est saisie en pourcentage et convertie en fraction (`/100`) ; le noyau garde son domaine [0, 1] et son refus si la portance n'est pas en annexe D.
- Le seuil de stabilité reste celui du noyau (1,5) : aucun champ `FminStabilite` ajouté.
- Dessin : origine du cercle du noyau (x depuis l'arête du patin, y = 0 sous la semelle, y vers le haut) projetée en `(x0 + xc·échelle, yBas − yc·échelle)`, rayon `R·échelle`.
- Le talus est tracé depuis l'arrière du voile jusqu'à l'écran virtuel ; la pente est bornée pour que l'extrémité reste dans le cadre.

### Points douteux
- Le talus est dessiné par-dessus la ligne de surface horizontale existante : les deux traits coexistent quand β > 0 (choix visuel, sans incidence sur les calculs).
- Le cercle affiché est celui de la combinaison de taux maximal ; en l'absence de combinaison exploitable ou de coordonnées finies, il n'est pas tracé.
- Les champs x_c, y_c, R restent affichés en mode « recherche » ; ils sont simplement ignorés, comme les champs des autres modes.

### Statut des tests
- `npx vitest run` : 14 fichiers réussis, 378 tests réussis, 0 échec.
- `npx tsc --noEmit -p .` : 0 erreur.
