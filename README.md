# GREEMEOW AI 1.1.0

GREEMEOW runs as an internet-hosted web app. Qwen inference is handled by **Ollama Cloud**, not by the user's PC or phone. The app server sends requests to Ollama's hosted API.

## Three modes

1. **OpenAI Builder** — OpenAI API for creating web and Android projects. It can write project files to the configured GitHub repository only when the user explicitly asks to push, commit, save, or publish.
2. **Qwen Coding** — Ollama Cloud model `qwen3-coder:480b-cloud` for programming, debugging, and software-building assistance.
3. **Qwen Serious** — Ollama Cloud model `qwen3-vl:235b-cloud` for serious discussion, analysis, planning, and reasoning.

There is no local Ollama runtime and no automatic fallback between providers.

## Deploy on Replit

1. Import this GitHub repository into Replit as a Node.js app.
2. Add the environment variables below in Replit Secrets.
3. Run `npm install`, then start the app with `npm start` (or the Run button).

Required for both Qwen modes:
- `OLLAMA_BASE_URL=https://ollama.com/api`
- `OLLAMA_API_KEY`: an API key created in your Ollama account.

The Qwen model defaults are:
- `OLLAMA_CODING_MODEL=qwen3-coder:480b-cloud`
- `OLLAMA_SERIOUS_MODEL=qwen3-vl:235b-cloud`

You do not need to install Ollama on the Replit container, PC, or Android phone. The backend calls Ollama Cloud over HTTPS. Ollama's hosted API requires an API key and cloud usage may depend on the account's plan/credits. Keep the key in Replit Secrets; never put it in browser code or commit it to Git.

## OpenAI Builder and GitHub

Set `OPENAI_API_KEY` to enable OpenAI Builder. This is separate from the Qwen modes.

For optional GitHub publishing, also configure:
- `GITHUB_TOKEN`: a fine-grained personal access token with Contents read/write access to the target repository.
- `GITHUB_REPO`: repository in `owner/name` format.
- `GITHUB_BRANCH`: target branch (default `main`).

Builder may create or update up to 20 text files per GitHub operation. It only calls the GitHub write tool when the user explicitly requests a push, commit, save, or publish. Keep tokens in environment secrets.

## Android and offline note

The Android APK is a client for the hosted GREEMEOW backend. Qwen responses require internet access. The PWA can cache its interface, but that does not make AI inference available offline.
