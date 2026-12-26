# LinkedIn AI Chatbot

[![CI](https://github.com/yanimohellebi26/linkedin-ai-chatbot/actions/workflows/ci.yml/badge.svg)](https://github.com/yanimohellebi26/linkedin-ai-chatbot/actions/workflows/ci.yml)

> **In English.** Describe who you are writing to and why: a language model drafts the LinkedIn message, then revises it on request, with the changes highlighted and the length checked. The prompt asks the model to leave blanks rather than invent facts. On 64 fictional cases, an LLM judge still found invented facts in 12, against 20 with a simple prompt. On 20 other requests, two judges disagree on whether the prompt improves quality. Nothing is automated on LinkedIn: you paste the context and copy the result. [Write a message](https://linkedin-ai-chatbot-zeta.vercel.app/?lang=en).

**[Démo en ligne](https://linkedin-ai-chatbot-zeta.vercel.app)** : écrivez votre
demande, `google/gemini-3.5-flash` rédige le texte. Neuf exemples fictifs déjà
enregistrés restent lisibles quand le modèle ne répond pas.

Assistant de rédaction pour LinkedIn. Vous décrivez le destinataire et votre
objectif, vous choisissez le type de texte et le ton, et un LLM propose un
brouillon que vous faites ensuite reprendre (« plus court »,
« mentionne notre rencontre au salon »…).

L'outil n'automatise rien sur LinkedIn : il ne se connecte pas au site et ne
lit aucun profil. Vous collez vous-même les informations utiles et copiez le
texte final.

![À gauche la demande ; au centre la version 2 du texte, avec les passages modifiés surlignés ; à droite la longueur, les informations à compléter et les détails à vérifier](docs/demo.png)

## Fonctionnalités

- **Quatre types de textes**, chacun avec ses consignes et une longueur cible :
  demande de connexion (200 caractères avec un compte gratuit, 300 avec un compte
  Premium, voir [Longueur des invitations](#longueur-des-invitations)), relance
  (800), réponse à un message (800), publication (3 000).
- **Réponse à un message** : le message reçu se colle dans son propre champ,
  obligatoire pour ce type de texte. Le prompt le présente comme un contenu à
  traiter, pas comme une consigne.
- **Quatre tons** (professionnel, chaleureux, enthousiaste, concis) et
  **deux langues** (français, anglais).
- **Interface en français et en anglais** : la langue suit le navigateur, se change
  d'un clic et se partage par l'adresse (`?lang=en`). Thème sombre ou clair.
- **Contexte injecté dans le prompt** : ce que l'on sait du destinataire et
  l'objectif du message.
- **Versions** : chaque demande d'affinage crée une version. Les mots changés sont
  surlignés, et l'on peut revenir à une version pour repartir d'elle. Les 8
  derniers messages sont renvoyés au modèle, qui réécrit le texte complet.
- **Correction à la main** : votre texte corrigé devient une version, et le modèle
  repart de lui.
- **Avant de copier**, une colonne réunit la longueur (le texte en trop est barré),
  les espaces réservés à remplir, comme `[Votre nom]`, et les détails à vérifier :
  les chiffres et les noms absents de votre demande, que le modèle a pu inventer.
  C'est un repérage de mots : il en signale parfois à tort, et une invention sans
  chiffre ni nom lui échappe.
- **Aperçu du prompt système** : l'interface affiche le prompt exact construit
  à partir des réglages, sans appeler le LLM.
- **Consigne contre l'invention** : le prompt interdit d'inventer des faits et
  demande un espace réservé entre crochets (`[nom de l'entreprise]`) quand une
  information manque. Elle ne suffit pas toujours : voir
  [Évaluation du prompt](#évaluation-du-prompt).
- **Fournisseur au choix** : API OpenAI par défaut, ou tout service compatible
  (Mistral, Groq, Gemini par Vertex AI, Ollama en local…) via `OPENAI_BASE_URL`.
- **Réponses inexploitables signalées** : une réponse vide, coupée ou filtrée
  donne une erreur `502` lisible au lieu d'un brouillon vide, et la demande
  revient dans la zone de saisie.
- **Sans clé d'API**, les exemples enregistrés et l'aperçu du prompt restent
  utilisables ; l'API répond `503` avec un message explicite.
- **Limites pour une instance publique** : appels par visiteur et par heure, appels
  par jour, longueur et délai maximaux (voir [Mise en ligne](#mise-en-ligne)).

## Architecture

```mermaid
flowchart LR
    U([Utilisateur]) --> F["Frontend React + Vite<br/>demande · versions · aperçu du prompt"]
    F -- "POST /api/chat<br/>réglages + historique" --> B["Backend FastAPI"]
    B --> P["prompts.py<br/>prompt système + 8 messages et 12 000 caractères au plus"]
    P --> L["llm.py<br/>client Chat Completions"]
    L -- HTTPS --> O[("API OpenAI<br/>ou service compatible")]
    O -- brouillon --> B
    B -- "texte + nb de caractères<br/>+ respect de la limite" --> F
```

```
.
├── backend/
│   ├── api/
│   │   ├── main.py        # routes FastAPI, CORS, chargement de backend/.env
│   │   ├── prompts.py     # types de textes, tons, construction du prompt (module pur)
│   │   ├── limits.py      # appels par visiteur et par jour
│   │   └── llm.py         # client OpenAI configuré par variables d'environnement
│   ├── demo/              # scénarios fictifs et enregistrement des réponses de la démo
│   ├── evaluation/        # cas fictifs, script, sorties brutes et rapport
│   ├── tests/             # pytest : prompts, API (LLM simulé), client LLM, démo, mesures
│   ├── requirements.txt   # dépendances d'exécution
│   ├── requirements-dev.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.jsx                     # état : demande, versions, appels API
│   │   ├── i18n.js                     # textes de l'interface, français et anglais
│   │   ├── text.js                     # mots changés, espaces réservés, détails à vérifier
│   │   ├── demo/                       # exemples enregistrés, textes de l'évaluation
│   │   └── components/
│   │       ├── Brief.jsx               # la demande et l'aperçu du prompt
│   │       ├── Sheet.jsx               # le brouillon, ses versions, l'affinage
│   │       ├── Review.jsx              # longueur, champs à remplir, détails à vérifier
│   │       └── Evidence.jsx            # résultats de l'évaluation
│   └── vite.config.js                  # proxy /api vers le backend en dev
├── api/index.py                        # point d'entrée Vercel, sert backend/api
├── docs/                               # captures
└── .github/workflows/ci.yml            # ruff + pytest, eslint + vitest + build
```

### API

| Méthode | Route | Rôle |
|---|---|---|
| `GET` | `/api/health` | État du serveur, LLM configuré ou non, modèle utilisé |
| `GET` | `/api/options` | Types de textes, tons et langues proposés |
| `POST` | `/api/prompt` | Prompt système généré pour des réglages donnés (sans appel au LLM) |
| `POST` | `/api/chat` | Brouillon du LLM, nombre de caractères et respect de la longueur cible |

La documentation interactive (Swagger) est servie sur
<http://localhost:8000/docs> quand le backend tourne.

## Installation

Prérequis : Python 3.11 ou plus récent, Node.js 20 ou plus récent (testé avec
Python 3.13 et Node 22), une clé d'API OpenAI ou d'un service compatible.

**Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows : .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # puis renseigner OPENAI_API_KEY
uvicorn api.main:app --reload      # http://localhost:8000
```

**Frontend** (dans un second terminal)

```bash
cd frontend
npm ci
npm run dev                        # http://localhost:5173
```

En développement, Vite relaie les appels `/api` vers `http://localhost:8000`
(modifiable avec `VITE_API_PROXY`, voir `frontend/.env.example`).

### Variables d'environnement (`backend/.env`)

| Variable | Obligatoire | Défaut | Rôle |
|---|---|---|---|
| `OPENAI_API_KEY` | oui, pour générer | — | Clé d'API |
| `OPENAI_MODEL` | non | `gpt-4o-mini` | Modèle utilisé |
| `OPENAI_BASE_URL` | non | API OpenAI | URL d'un service compatible OpenAI |
| `OPENAI_API_KEY_HEADER` | non | `Authorization: Bearer` | En-tête de la clé, par exemple `x-goog-api-key` |
| `OPENAI_REASONING_EFFORT` | non | non envoyé | Effort de réflexion, par exemple `minimal` pour Gemini Flash |
| `OPENAI_MAX_TOKENS` | non | non envoyé | Longueur maximale d'une réponse |
| `OPENAI_TIMEOUT` | non | `60` | Délai maximal d'un appel, en secondes |
| `CHAT_LIMIT_PER_HOUR` | non | `0` (aucune) | Appels par visiteur et par heure |
| `CHAT_LIMIT_PER_DAY` | non | `0` (aucune) | Appels par jour, tous visiteurs confondus |
| `CORS_ORIGINS` | non | `http://localhost:5173` | Origines autorisées, séparées par des virgules |

`backend/.env.example` donne un exemple complet pour Gemini par Vertex AI.

## Utilisation

1. Choisissez le type de texte, le ton et la langue. Pour une réponse, collez le
   message reçu ; pour une invitation, indiquez votre type de compte.
2. Décrivez le destinataire (poste, entreprise, parcours, intérêts) et
   l'objectif du message.
3. Cliquez sur **Écrire le brouillon**.
4. Dites ce qu'il faut changer : « plus court », « ajoute une question à la
   fin », « tutoie »… Chaque demande donne une nouvelle version.
5. Vérifiez la longueur, remplissez les espaces réservés, puis copiez le texte.

**Voir la consigne envoyée au modèle** montre le prompt exact pour les réglages en
cours.

### Longueur des invitations

L'aide de LinkedIn indique 200 caractères au plus par note d'invitation
([Personalize invitations to connect](https://www.linkedin.com/help/linkedin/answer/a563153)).
Les 300 caractères de certains comptes Premium viennent d'une source tierce,
l'[aide de Lemlist](https://help.lemlist.com/en/articles/8514157-linkedin-connection-requests-limits-best-practices-avoiding-restrictions).
Pages consultées le 22/12/2026 ; la limite n'a pas été vérifiée sur un compte.

### Exemples enregistrés

`cd backend && python -m demo.record` réenregistre les neuf exemples (LLM configuré
requis) ; ajoutez des identifiants pour n'en refaire que certains. Les réponses sont gardées au premier essai, sans tri ni retouche. Un test
échoue si le prompt système change sans nouvel enregistrement.

## Tests et qualité

```bash
cd backend
pip install -r requirements-dev.txt
pytest
ruff check . && ruff format --check .

cd ../frontend
npm run lint
npm test
npm run build
```

Les tests n'appellent jamais d'API externe : le LLM est remplacé par un faux
client (`app.dependency_overrides`). Ils couvrent la construction des prompts
(type, ton, langue, contexte, fenêtre d'historique), les validations, les codes
d'erreur de l'API (`422`, `429`, `502`, `503`), les limites d'appels et le client
OpenAI. Côté interface, Vitest vérifie le repérage des mots changés, des espaces
réservés, des détails à vérifier et du dépassement, et que les deux langues ont les
mêmes textes. La CI GitHub
Actions exécute ces mêmes commandes à chaque push sur `main` et sur chaque
pull request.

## Mise en ligne

`vercel.json` publie le frontend et l'API sur une même adresse. Le projet Vercel ne
demande que `VERTEX_API_KEY`, `VERTEX_PROJECT`, `VERTEX_LOCATION` et
`GEMINI_MODEL` ; `api/index.py` les traduit et fixe les limites de la démo :
20 appels par visiteur et par heure, 100 par jour et par instance, 1 500 tokens et
20 secondes par appel. L'API refuse une demande de plus de 600 caractères et ne transmet
au modèle que les 8 derniers messages, 12 000 caractères au plus. `.vercelignore` écarte tout fichier `.env`.

## Évaluation du prompt

Le prompt de l'application est comparé à une consigne d'une ligne (type de texte,
langue, ton, longueur, puis les mêmes informations) sur 64 cas fictifs : 4 types
de texte, 2 langues, avec et sans informations manquantes. Modèle :
`google/gemini-3.5-flash`, 22/12/2026, un essai par cas.

| Mesure (IC à 95 %) | Prompt de l'application | Consigne d'une ligne |
|---|---|---|
| Réponse prête à copier, sans préambule ni conseil | 64/64 [94 ; 100 %] | 0/64 [0 ; 6 %] |
| Longueur respectée, réponse brute | 64/64 [94 ; 100 %] | 41/64 [52 ; 75 %] |
| Longueur respectée, préambule retiré | 64/64 [94 ; 100 %] | 64/64 [94 ; 100 %] |
| Au moins un fait inventé, selon un juge LLM (le même modèle) | 12/64 [11 ; 30 %] | 20/64 [21 ; 43 %] |
| Espace réservé quand des informations manquent | 32/32 [89 ; 100 %] | 28/32 [72 ; 95 %] |

- **Ce que le prompt apporte clairement** : un texte prêt à copier et des espaces
  réservés systématiques quand une information manque.
- **Ce qu'il ne garantit pas** : l'absence d'invention. L'écart avec la consigne
  d'une ligne est de -12 points, avec un intervalle de -27 à +2 : il n'est pas
  établi. Relisez toujours le brouillon.
- **Relecture** : 32 textes relus par un agent IA, pas par une personne. Il
  signale une invention dans 8 textes sur 16 pour chaque variante, contre 3 et 4
  pour le juge (accord 23/32, kappa 0,44). Les taux du juge sont donc
  probablement sous-estimés, d'autant qu'il évalue ses propres textes.

[Rapport complet et limites](backend/evaluation/results/report.md) ·
[textes bruts](backend/evaluation/results/generations.json) ·
[verdicts du juge](backend/evaluation/results/judgments.json) ·
[relecture](backend/evaluation/results/review.json)

Pour relancer, depuis `backend/` avec un LLM configuré (environ 256 appels) :
`python -m evaluation.run generate`, puis `judge` et `report`. De nouveaux textes
demandent une nouvelle relecture (`python -m evaluation.run sample`).

### 20 messages, trois critères, deux juges

L'évaluation ci-dessus ne disait rien de la qualité. Le 26/12/2026, 20 nouvelles
demandes fictives (5 par type, 11 en français, 9 en anglais) ont été rédigées avec la
consigne de l'application, puis avec la consigne d'une ligne. Deux modèles ont noté
chaque texte de 0 à 2, sans savoir quelle consigne l'avait produit : Gemini, qui a
écrit les textes, et Claude Sonnet 5.6. Préambules retirés avant le jugement.

| Textes sans reproche (écart moyen, IC à 95 %) | Application | Une ligne | Écart sur 2 |
|---|---|---|---|
| Fidèle aux informations, selon Gemini | 18/20 | 15/20 | +0,15 [0,00 ; +0,35] |
| Fidèle aux informations, selon Claude | 9/20 | 5/20 | +0,45 [+0,25 ; +0,65] |
| Répond à la demande, selon Gemini | 20/20 | 20/20 | 0 |
| Répond à la demande, selon Claude | 20/20 | 18/20 | +0,10 [0,00 ; +0,25] |
| Envoyable tel quel, selon Gemini | 19/20 | 20/20 | -0,05 [-0,15 ; 0,00] |
| Envoyable tel quel, selon Claude | 10/20 | 7/20 | +0,40 [+0,15 ; +0,65] |

- **Gemini ne voit pas d'écart établi.** Claude juge les textes de l'application plus
  fidèles et plus faciles à envoyer, mais n'en trouve que 9 sur 20 entièrement fidèles.
- **Les juges s'accordent mal** : même note pour 15 textes sur 40 en fidélité et 18
  sur 40 pour « envoyable ». Le gain de qualité reste donc à confirmer par des
  personnes ; aucune n'a noté ces textes.
- **Le gain pratique se confirme** : 20/20 réponses sans préambule contre 0/20, et
  20/20 dans la limite contre 13/20.

[Rapport](backend/evaluation/results/quality.md) ·
[textes](backend/evaluation/results/quality_texts.json) ·
[notes de Gemini](backend/evaluation/results/quality_judge.json) ·
[notes de Claude](backend/evaluation/results/quality_second_judge.json)

Pour relancer (80 appels) : `python -m evaluation.quality generate`, puis `judge` et
`report`. De nouveaux textes demandent de nouvelles notes du second juge, à partir de
`python -m evaluation.quality masked`.

## État du projet et limites

Ce qui est vérifié : le backend et le frontend se lancent, les tests
passent, le lint et le build sont propres.

Limites connues :

- le modèle invente parfois des détails malgré la consigne (voir ci-dessus) ;
- sur 32 textes anglais, 3 contiennent un espace réservé libellé en français. La
  consigne envoyée au modèle est en français, même dans l'interface anglaise ;
- réponses renvoyées en une fois (pas de streaming) ;
- versions non sauvegardées : un rechargement de la page les efface ;
- aucune authentification. Les compteurs d'appels vivent en mémoire, donc par
  instance du serveur : ils freinent l'abus sans garantir un total exact.

## Technologies

`Python` · `FastAPI` · `Pydantic` · `OpenAI SDK` · `React 19` · `Vite 6` ·
`pytest` · `Vitest` · `ruff` · `ESLint` · `GitHub Actions`

## Licence

Distribué sous licence MIT : voir [LICENSE](LICENSE).
