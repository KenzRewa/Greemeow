# GREEMEOW AI 1.0.0

## Replit deployment
Import this repository into Replit as a Node.js project and run `npm install`, then Run. The app listens on port 3000.

## AI modes
- **Local**: Ollama endpoint, default model `olmo2:1b`. Download a model on the machine running Ollama.
- **Cloud**: add `CLOUD_API_KEY` in Replit Secrets; set `CLOUD_BASE_URL` and `CLOUD_MODEL` for an OpenAI-compatible provider.
- **Hybrid Auto**: tries Ollama first, then cloud if configured.

## Important offline limitation
A Replit-hosted backend cannot use Ollama at `127.0.0.1` on your personal PC. For true offline use, run the backend and downloaded model on the same device, or bundle a supported on-device inference runtime/model in the Android app. A cloud model cannot answer without internet. Cloud services without credentials are not guaranteed; local inference is the no-API-key option.

## Android
The web UI is responsive. Install it as a PWA from a browser, or wrap it as a native APK with Capacitor + Android Studio. The native APK is not prebuilt by this source commit.
