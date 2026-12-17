# GREEMEOW AI 1.2.0

GREEMEOW is built and deployed from GitHub. **No Replit is used.** GitHub Actions deploys the web app and API Worker to Cloudflare Workers. The browser and APK call the online Worker endpoint; neither device runs a local AI model.

## Three AI modes

1. **OpenAI Builder** — OpenAI API for building web and Android projects. When the user explicitly asks to save, commit, push, or publish, Builder can create or update project files in the configured GitHub repository.
2. **Qwen Coding** — Ollama Cloud model `qwen3-coder:480b-cloud` for software development and debugging.
3. **Qwen Serious** — Ollama Cloud model `qwen3-vl:235b-cloud` for analysis and serious discussions.

Qwen cloud inference uses Ollama's hosted HTTPS API. No Ollama installation is needed on a PC or phone.

## One-time GitHub setup

In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret | Purpose |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Deploy the Worker. Create a token with Cloudflare Workers edit permission. |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account identifier. |
| `OLLAMA_API_KEY` | Required for the two Qwen Cloud modes. |
| `OPENAI_API_KEY` | Required only for OpenAI Builder. |
| `GREEMEOW_GITHUB_TOKEN` | Optional; fine-grained token with Contents read/write access to this repo, used by Builder for explicit GitHub publishing. |

Push to `main` or manually run **Deploy GREEMEOW to Cloudflare** in GitHub Actions. The workflow deploys both the static web interface and the Worker API. The final deployment output includes the public `workers.dev` URL.

## Android APK

The APK is built through the separate **Build Android APK** GitHub Actions workflow. The app package needs the deployed Worker URL to send API requests. Once the Cloudflare URL is known, add a repository Actions Variable named `GREEMEOW_API_BASE_URL` with that URL; the APK workflow injects it into the app at build time.

## Security

Do not put Ollama, OpenAI, Cloudflare, or GitHub secrets in the `web/` folder or commit them to Git. The Worker keeps provider keys server-side. The Worker endpoint is internet-accessible; before sharing it publicly, configure Cloudflare rate limiting and an access policy to prevent unexpected API usage. GitHub write access should use a fine-grained token limited to this repository.

## Local development

The production deployment path is GitHub Actions → Cloudflare Workers. The legacy Express server under `server/` is for development only and is not the production API host.
