# LinkedIn AI Chatbot — Professional Messaging Assistant

## Tagline
AI co-pilot for crafting personalized, tone-appropriate LinkedIn messages.

## Description
An AI-powered assistant that drafts LinkedIn connection requests, follow-ups, replies and posts. It adapts to what you know about the recipient and to your goal, lets you pick the tone and language, and refines drafts through a conversational interface. Built with React and FastAPI on top of an OpenAI-compatible API.

## Motivation
Reducing time spent on repetitive professional outreach while maintaining authenticity and appropriate tone — automating the tedious parts, not the personal touch.

## Tech Stack
- **Backend**: Python, FastAPI, Pydantic
- **Frontend**: React, Vite
- **AI/ML**: OpenAI API (or any compatible provider), prompt engineering
- **Quality**: pytest (mocked LLM), ruff, ESLint, GitHub Actions

## Key Features
- Four text types with their own instructions and target length (connection request 200 chars, or 300 with Premium, follow-up 800, reply 800, post 3,000)
- Four tones and two languages (French, English), interface in both
- Recipient context and goal injected into the system prompt
- Conversational refinement over a sliding window of the last 8 messages
- Before copying: length, blanks to fill in, and numbers or names that are not in the request
- System prompt preview, without calling the LLM
- Guardrail against invented facts: missing information becomes a [placeholder]

## Skills Demonstrated
- LLM prompt engineering for professional communication
- Testable API design (dependency injection to mock the LLM)
- Full-stack development (React + FastAPI)
- UX design for AI-assisted workflows

## Category
`AI` · `Productivity` · `Full-Stack` · `NLP`

## Status
Live demo on Vercel, with call limits (no streaming, no persistence, no authentication)

## Complexity
⭐⭐⭐ Intermediate

## Links
- GitHub: https://github.com/yanimohellebi26/linkedin-ai-chatbot
