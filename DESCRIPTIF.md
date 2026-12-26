# LinkedIn AI Chatbot — Professional Messaging Assistant

## Description

An AI-powered writing assistant for LinkedIn. It helps draft connection requests, follow-up messages, replies and posts in the right professional tone, then rework them on request. Each request creates a version with the changed words highlighted. The interface is in French and English.

## What it brings

Effective LinkedIn communication requires consistent effort and a good sense of tone. This tool acts as a writing co-pilot: given a context (what you know about the recipient, your goal, the type of text and the tone), it drafts a message that you can iterate on ("shorter", "mention the trade show"…). It never connects to LinkedIn: you paste the context yourself and copy the final text.

## How it works

The React frontend sends the drafting settings and the conversation history to a FastAPI backend. The backend builds a system prompt from those settings (type of text, tone, language, recipient, goal, target length, rule against inventing facts), keeps the last 8 messages, and calls an OpenAI-compatible Chat Completions API. The reply comes back with its character count and whether it fits the target length. A prompt preview endpoint shows the exact system prompt without calling the LLM.

## Status

Live demo on Vercel, calling Gemini from the server with per-visitor and daily limits; nine recorded examples remain readable when the model is unavailable. Automated tests (prompt building, limits, API with a mocked LLM, OpenAI client, text analysis in the interface), CI on GitHub Actions. No streaming, no saved versions, no user accounts.

## Tech Stack

`Python` · `FastAPI` · `Pydantic` · `OpenAI API` · `React` · `Vite` · `pytest` · LLM Prompt Engineering
