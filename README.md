# LinkedIn AI Chatbot

[![CI](https://github.com/yanimohellebi26/linkedin-ai-chatbot/actions/workflows/ci.yml/badge.svg)](https://github.com/yanimohellebi26/linkedin-ai-chatbot/actions/workflows/ci.yml)

Chatbot IA conversationnel dédié à un usage **LinkedIn** — assistant pour rédiger des messages, des posts ou interagir intelligemment avec des profils.

## Fonctionnalités

- Backend Python avec API conversationnelle (`main.py`)
- Interface web React + Vite
- Intégration LLM pour génération de contenu LinkedIn

## Structure

```
├── main.py               # API Python (FastAPI / Flask)
├── requirements.txt      # Dépendances Python
├── main.jsx / App.jsx    # Interface React
├── vite.config.js        # Configuration Vite
└── package.json
```

## Installation

```bash
# Backend
pip install -r requirements.txt
python main.py

# Frontend
npm install
npm run dev
```

## Technologies

`Python` · `FastAPI` · `React` · `Vite` · LLM API
