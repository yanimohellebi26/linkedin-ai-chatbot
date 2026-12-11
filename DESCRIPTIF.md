# LinkedIn AI Chatbot — Professional Messaging Assistant

## Description

An AI-powered writing assistant for LinkedIn. It helps draft connection requests, follow-up messages, replies and posts in the right professional tone, then refine them through a conversation — reducing the time spent on repetitive outreach while keeping communication personal.

## What it brings

Effective LinkedIn communication requires consistent effort and a good sense of tone. This tool acts as a writing co-pilot: given a context (what you know about the recipient, your goal, the type of text and the tone), it drafts a message that you can iterate on ("shorter", "mention the trade show"…). It never connects to LinkedIn: you paste the context yourself and copy the final text.

## How it works

The React frontend sends the drafting settings and the conversation history to a FastAPI backend. The backend builds a system prompt from those settings (type of text, tone, language, recipient, goal, target length, rule against inventing facts), keeps the last 20 messages, and calls an OpenAI-compatible Chat Completions API. The reply comes back with its character count and whether it fits the target length. A prompt preview endpoint shows the exact system prompt without calling the LLM.

## Status

Working prototype: backend and frontend run locally, 32 automated tests (prompt building, API with a mocked LLM, OpenAI client), CI on GitHub Actions. No streaming, no conversation persistence, no authentication (local use).

## Tech Stack

`Python` · `FastAPI` · `Pydantic` · `OpenAI API` · `React` · `Vite` · `React-Bootstrap` · `pytest` · LLM Prompt Engineering
