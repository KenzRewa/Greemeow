# GREEMEOW AI 1.1.0

GREEMEOW has three explicit modes. There is no automatic online mode and no cloud fallback.

## Modes

1. **OpenAI Builder** — OpenAI API for creating web and Android projects. It can write files to the configured GitHub repository only when the user explicitly asks to push, commit, save, or publish.
2. **Qwen Coding** — local Ollama model, default `qwen2.5-coder:1.5b`, for programming and debugging.
3. **Qwen Serious** — local Ollama model, default `qwen2.5:1.5b`, for analysis and serious discussion.

## Local setup

Install Ollama, then pull both models:

```bash
ollama pull qwen2.5-coder:1.5b
ollama pull qwen2.5:1.5b
```

Copy `.env.example` to `.env`, then run:

```bash
npm install
npm start
```

Ollama modes need no API key and send prompts to the Ollama server configured by `OLLAMA_URL`. For a PC with 4 GB RAM, avoid running both models at once; Ollama loads the selected model when needed and performance depends on available memory.

## OpenAI Builder and GitHub

Set `OPENAI_API_KEY` to enable OpenAI Builder. This is the only mode that calls OpenAI.

For optional GitHub publishing, also configure:
- `GITHUB_TOKEN`: a fine-grained personal access token with Contents read/write access to the target repository.
- `GITHUB_REPO`: repository in `owner/name` format.
- `GITHUB_BRANCH`: target branch (default `main`).

Builder may create or update up to 20 text files per GitHub operation. It only calls the GitHub write tool when the user explicitly requests a push, commit, save, or publish. Keep tokens in environment secrets; never put them in frontend code or commit them to Git.

## Replit and offline notes

Replit can host the web interface, but a Replit backend cannot reach Ollama at `127.0.0.1` on your personal PC. For local Qwen mode, run the backend on the same computer as Ollama, or configure a securely reachable Ollama endpoint. Do not expose Ollama publicly without authentication and network protections.

The PWA can cache its interface, but that alone does not provide AI inference offline on Android. The Android APK workflow packages the interface; a true on-device Android model runtime is a separate feature.
