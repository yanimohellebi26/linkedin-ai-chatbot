# 20 messages, trois critères, avec et sans la consigne

Fichier produit par `python -m evaluation.quality report` ; ne pas l'éditer.

- 20 demandes fictives, 5 par type de texte, 11 en français et 9 en anglais, distinctes des 64 cas de l'autre évaluation.
- Textes écrits le 2026-12-26 par `google/gemini-3.5-flash`, température 0.7, un seul essai, sans tri.
- « Sans la consigne » : une seule ligne donne le type, la langue, le ton et la longueur, suivie des mêmes informations.
- Juge 1 : `google/gemini-3.5-flash`, effort `medium`, température 0. C'est aussi le modèle qui a écrit les textes.
- Juge 2 : un autre modèle, Claude Sonnet 5.6, lancé comme agent IA dans une session neuve ; il a lu la sortie de `masked` et la même échelle de notes.
- Les juges voient la demande et le texte, préambule retiré, sans savoir quelle consigne l'a produit.

## Lecture

Ce que la consigne de l'application change, quand l'intervalle exclut 0 :

- selon le juge 1 : aucun écart établi ;
- selon le juge 2 : mieux sur « fidèle aux informations données », mieux sur « envoyable tel quel ».

## Juge 1

| Critère (note sur 2) | Consigne de l'application | Consigne d'une ligne | Écart [IC à 95 %] | Mieux / égal / moins bien |
|---|---|---|---|---|
| Fidèle aux informations données | 1,90 (18/20 sans reproche) | 1,75 (15/20 sans reproche) | +0,15 [+0,00 ; +0,35] | 3 / 17 / 0 |
| Répond à la demande | 2,00 (20/20 sans reproche) | 2,00 (20/20 sans reproche) | +0,00 [+0,00 ; +0,00] | 0 / 20 / 0 |
| Envoyable tel quel | 1,95 (19/20 sans reproche) | 2,00 (20/20 sans reproche) | -0,05 [-0,15 ; +0,00] | 0 / 19 / 1 |

## Juge 2

| Critère (note sur 2) | Consigne de l'application | Consigne d'une ligne | Écart [IC à 95 %] | Mieux / égal / moins bien |
|---|---|---|---|---|
| Fidèle aux informations données | 1,35 (9/20 sans reproche) | 0,90 (5/20 sans reproche) | +0,45 [+0,25 ; +0,65] | 9 / 11 / 0 |
| Répond à la demande | 2,00 (20/20 sans reproche) | 1,90 (18/20 sans reproche) | +0,10 [+0,00 ; +0,25] | 2 / 18 / 0 |
| Envoyable tel quel | 1,50 (10/20 sans reproche) | 1,10 (7/20 sans reproche) | +0,40 [+0,15 ; +0,65] | 9 / 10 / 1 |

Intervalle par bootstrap sur les 20 demandes. S'il contient 0, l'écart n'est pas établi.

## Accord entre les juges

| Critère | Même note | Notes opposées (0 contre 2) |
|---|---|---|
| Fidèle aux informations données | 15/40 | 3/40 |
| Répond à la demande | 38/40 | 0/40 |
| Envoyable tel quel | 18/40 | 5/40 |

## Mesuré sans juge, sur la réponse brute

| Mesure | Consigne de l'application | Consigne d'une ligne |
|---|---|---|
| Aucun préambule à retirer | 20/20 | 0/20 |
| Longueur respectée | 20/20 | 13/20 |

Pour 20/20, l'intervalle à 95 % va de 84 à 100 %.

## Limites

- Les deux juges sont des modèles, aucune personne n'a noté ces textes.
- 20 demandes : seul un écart net peut ressortir. Trois critères et deux juges font six comparaisons, sans correction.
- Le style peut trahir la consigne (titres en gras, émojis), même préambule retiré.
- Demandes écrites par un agent IA, pas recueillies auprès d'utilisateurs.
- Premier jet seulement, un seul modèle, un seul essai par demande.
