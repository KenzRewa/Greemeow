# GREEMEOW AI 1.0.0

## Replit deployment
Import this repository into Replit as a Node.js project and run `npm install`, then Run. The app listens on port 3000.

## AI modes
- **Local**: Ollama endpoint, default model `qwen2.5:1.5b` (smaller for low-RAM PCs). To try OLMo 2, set `OLLAMA_MODEL=olmo2:7b` and run `ollama pull olmo2:7b`; the official Ollama library lists OLMo 2 as 7B/13B, so it is much heavier and unsuitable for a 4 GB RAM PC. Download the model on the machine running Ollama.
- **Cloud**: add `CLOUD_API_KEY` in Replit Secrets; set `CLOUD_BASE_URL` and `CLOUD_MODEL` for an OpenAI-compatible provider.
- **Hybrid Auto**: tries Ollama first, then cloud if configured.

## Important offline limitation
A Replit-hosted backend cannot use Ollama at `127.0.0.1` on your personal PC. For true offline use, run the backend and downloaded model on the same device, or bundle a supported on-device inference runtime/model in the Android app. A cloud model cannot answer without internet. Cloud services without credentials are not guaranteed; local inference is the no-API-key option.

## Android
The web UI is responsive. Install it as a PWA from a browser, or wrap it as a native APK with Capacitor + Android Studio. The native APK is not prebuilt by this source commit.
