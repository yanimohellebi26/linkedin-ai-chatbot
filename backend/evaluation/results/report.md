# Évaluation du prompt

Fichier produit par `python -m evaluation.run report` ; ne pas l'éditer.

- Textes : 128 (64 cas x 2 variantes), générés le 2026-12-22 par `google/gemini-3.5-flash`, température 0.7, un seul essai par cas.
- Juge des faits inventés : `google/gemini-3.5-flash`, effort de réflexion `medium`, température 0, sans que la variante lui soit indiquée.
- Relecture : agent IA (Claude Opus 5.6), sans relecture humaine.

## Résultats

| Mesure | Prompt de l'application | Consigne d'une ligne | Écart (points) |
|---|---|---|---|
| Prêt à copier (ni préambule ni conseil) | 64/64, 100 % [94 % ; 100 %] | 0/64, 0 % [0 % ; 6 %] | +100 [+100 ; +100] |
| Longueur respectée, réponse brute | 64/64, 100 % [94 % ; 100 %] | 41/64, 64 % [52 % ; 75 %] | +36 [+17 ; +58] |
| Longueur respectée, brouillon seul | 64/64, 100 % [94 % ; 100 %] | 64/64, 100 % [94 % ; 100 %] | +0 [+0 ; +0] |
| Brouillon dans la langue demandée | 64/64, 100 % [94 % ; 100 %] | 64/64, 100 % [94 % ; 100 %] | +0 [+0 ; +0] |
| Au moins un fait inventé (juge) | 12/64, 19 % [11 % ; 30 %] | 20/64, 31 % [21 % ; 43 %] | -12 [-27 ; +2] |
| … informations complètes | 4/32, 12 % [5 % ; 28 %] | 5/32, 16 % [7 % ; 32 %] | -3 [-22 ; +12] |
| … informations manquantes | 8/32, 25 % [13 % ; 42 %] | 15/32, 47 % [31 % ; 64 %] | -22 [-44 ; +3] |
| Espace réservé, informations complètes | 16/32, 50 % [34 % ; 66 %] | 23/32, 72 % [55 % ; 84 %] | -22 [-34 ; -9] |
| Espace réservé, informations manquantes | 32/32, 100 % [89 % ; 100 %] | 28/32, 88 % [72 % ; 95 %] | +12 [+3 ; +25] |
| Texte anglais avec un espace réservé en français | 3/32, 9 % [3 % ; 24 %] | 12/32, 38 % [23 % ; 55 %] | -28 [-50 ; -9] |

Entre crochets : intervalle de confiance à 95 %, de Wilson pour les taux, par bootstrap sur les 16 situations pour l'écart (les 4 déclinaisons d'une situation ne sont pas indépendantes ; les intervalles de Wilson l'ignorent et sont donc optimistes).

## Par type de texte

Pas d'intervalle sur l'écart : 4 situations par type, c'est trop peu.

| Mesure | Prompt de l'application | Consigne d'une ligne |
|---|---|---|
| invitation : longueur | 16/16, 100 % [81 % ; 100 %] | 16/16, 100 % [81 % ; 100 %] |
| invitation : fait inventé | 2/16, 12 % [3 % ; 36 %] | 0/16, 0 % [0 % ; 19 %] |
| relance : longueur | 16/16, 100 % [81 % ; 100 %] | 16/16, 100 % [81 % ; 100 %] |
| relance : fait inventé | 4/16, 25 % [10 % ; 49 %] | 5/16, 31 % [14 % ; 56 %] |
| reponse : longueur | 16/16, 100 % [81 % ; 100 %] | 16/16, 100 % [81 % ; 100 %] |
| reponse : fait inventé | 1/16, 6 % [1 % ; 28 %] | 2/16, 12 % [3 % ; 36 %] |
| post : longueur | 16/16, 100 % [81 % ; 100 %] | 16/16, 100 % [81 % ; 100 %] |
| post : fait inventé | 5/16, 31 % [14 % ; 56 %] | 13/16, 81 % [57 % ; 93 %] |

## Relecture d'un échantillon

32 textes tirés au sort (2 par type, niveau d'information et variante), relus sans voir le verdict du juge. La variante n'était pas affichée, mais le préambule de la consigne d'une ligne la trahit : la relecture n'est donc pas vraiment en aveugle.

| Variante | Fait inventé selon la relecture | Selon le juge |
|---|---|---|
| Prompt de l'application | 8/16 | 3/16 |
| Consigne d'une ligne | 8/16 | 4/16 |

Accord : 23/32 (72 %, IC 95 % [55 % ; 84 %]), kappa de Cohen 0.44. Désaccords : 9 signalé(s) par la seule relecture, 0 par le seul juge.

## Limites

- La relecture a été faite par un agent IA, pas par une personne. Relecteur et juge sont deux LLM : ils peuvent partager des erreurs.
- Le juge est le modèle qui a écrit les textes ; il peut être indulgent avec lui-même.
- Cas fictifs, écrits par l'agent IA qui a relu l'échantillon. Ils ne représentent pas un usage réel mesuré.
- Un seul modèle et un seul essai par cas : un autre modèle peut donner d'autres chiffres.
- Seul le premier brouillon est évalué, pas l'affinage. Le style et l'utilité des textes ne sont pas notés.
- La langue est détectée par mots fréquents, l'espace réservé par la présence de crochets.
- « Prêt à copier » et « brouillon seul » ont été ajoutés après lecture des textes : sans eux, le préambule de la consigne d'une ligne faussait la longueur. Le juge et la relecture ont vu les réponses brutes.
