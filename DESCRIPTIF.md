# LinkedIn AI Chatbot — Professional Messaging Assistant

## Description

An AI-powered assistant designed for LinkedIn power users. The chatbot helps craft personalised connection requests, follow-up messages, and engagement posts in the right professional tone — reducing the time spent on repetitive outreach while keeping communication authentic.

## What it brings

Effective LinkedIn communication requires consistent effort and a good sense of tone. This tool acts as a writing co-pilot: given a context (recipient's profile, your goal, previous interactions), it drafts messages that sound natural and tailored — not templated.

## How it works

The FastAPI backend receives context from the React frontend and sends structured prompts to an LLM API. Responses are streamed back to the interface in real time. The system maintains a conversational context window so the assistant can refine drafts through dialogue.

## Status

🔄 MVP functional — fine-tuning prompt strategies and tone controls.

## Tech Stack

`Python` · `FastAPI` · `React` · `Vite` · `OpenAI API` · LLM Prompt Engineering
