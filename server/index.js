import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "../web")));

const baseSystem = "You are GREEMEOW, a helpful and honest AI assistant. Reply in the user's language. Never claim actions you did not perform.";
const modePrompts = {
  "qwen-coding": "You are GREEMEOW Qwen Coding. You run through Ollama Cloud on the internet. Focus on programming, debugging, architecture, commands, and complete practical code. Explain important assumptions and never claim code was executed unless it was.",
  "qwen-serious": "You are GREEMEOW Qwen Serious. You run through Ollama Cloud on the internet. Give thoughtful, careful, structured answers for serious discussion, reasoning, planning, and problem solving. Be candid about uncertainty."
};

async function ollamaCloud(messages, model) {
  const apiKey = process.env.OLLAMA_API_KEY;
  if (!apiKey) {
    throw new Error("Ollama Cloud belum dikonfigurasi. Tambahkan OLLAMA_API_KEY di Replit Secrets. Qwen berjalan melalui internet, bukan di komputer lokal.");
  }
  const base = (process.env.OLLAMA_BASE_URL || "https://ollama.com/api").replace(/\\/$/, "");
  const response = await fetch(base + "/chat", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: baseSystem + "\\n" + modePrompts[model === (process.env.OLLAMA_CODING_MODEL || "qwen3-coder:480b-cloud") ? "qwen-coding" : "qwen-serious"] }, ...messages],
      stream: false
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Ollama Cloud HTTP " + response.status);
  return data.message?.content || "";
}

async function githubWriteFiles(args) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  if (!token || !repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    throw new Error("Integrasi GitHub belum siap. Atur GITHUB_TOKEN dan GITHUB_REPO di environment.");
  }
  if (!Array.isArray(args.files) || args.files.length < 1 || args.files.length > 20) {
    throw new Error("Jumlah file harus 1 sampai 20.");
  }
  const branch = args.branch || process.env.GITHUB_BRANCH || "main";
  const results = [];
  for (const file of args.files) {
    if (!file || typeof file.path !== "string" || typeof file.content !== "string" ||
        file.path.startsWith("/") || file.path.split("/").includes("..") || file.path.length > 180 ||
        file.content.length > 200000) {
      throw new Error("Path atau isi file tidak valid (maksimum 200 KB per file).");
    }
    const headers = {
      "Authorization": "Bearer " + token,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json"
    };
    const url = "https://api.github.com/repos/" + repo + "/contents/" + file.path.split("/").map(encodeURIComponent).join("/");
    const existing = await fetch(url + "?ref=" + encodeURIComponent(branch), { headers });
    let sha;
    if (existing.ok) sha = (await existing.json()).sha;
    else if (existing.status !== 404) throw new Error("GitHub membaca " + file.path + " gagal: HTTP " + existing.status);
    const payload = {
      message: String(args.message || "GREEMEOW AI: update project").slice(0, 200),
      content: Buffer.from(file.content, "utf8").toString("base64"),
      branch
    };
    if (sha) payload.sha = sha;
    const written = await fetch(url, { method: "PUT", headers, body: JSON.stringify(payload) });
    const result = await written.json().catch(() => ({}));
    if (!written.ok) throw new Error("GitHub menulis " + file.path + " gagal: " + (result.message || written.status));
    results.push({ path: file.path, url: result.content?.html_url || "" });
  }
  return { repository: repo, branch, files: results };
}

const githubTool = {
  type: "function",
  function: {
    name: "github_write_project_files",
    description: "Create or update project files in the configured GitHub repository. Only call this after the user explicitly asks to push, save, commit, or publish the generated files to GitHub. Never call just because the user asks to write code.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        message: { type: "string" },
        branch: { type: "string" },
        files: {
          type: "array",
          minItems: 1,
          maxItems: 20,
          items: {
            type: "object",
            additionalProperties: false,
            properties: { path: { type: "string" }, content: { type: "string" } },
            required: ["path", "content"]
          }
        }
      },
      required: ["files"]
    }
  }
};

async function openaiBuilder(messages) {
  if (!process.env.OPENAI_API_KEY) throw new Error("Mode OpenAI Builder membutuhkan OPENAI_API_KEY. Mode Qwen lokal tidak membutuhkan API key.");
  const headers = {
    "Authorization": "Bearer " + process.env.OPENAI_API_KEY,
    "Content-Type": "application/json"
  };
  const endpoint = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "") + "/chat/completions";
  const request = async (thread, useTools = true) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [{ role: "system", content: baseSystem + " You are GREEMEOW OpenAI Builder, an expert software project builder. Help create complete websites and Android APK projects. Give clear file paths, commands, and build steps. You may use the configured GitHub tool only when the user explicitly asks to push, commit, save, or publish to GitHub. Do not claim an APK was built unless a build workflow confirms it." }, ...thread],
        temperature: 0.3,
        ...(useTools ? { tools: [githubTool], tool_choice: "auto" } : {})
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error?.message || "OpenAI HTTP " + response.status);
    return data.choices?.[0]?.message;
  };
  let thread = messages.slice(-20);
  let answer = await request(thread);
  if (answer?.tool_calls?.length) {
    thread.push(answer);
    for (const call of answer.tool_calls) {
      if (call.function?.name !== "github_write_project_files") continue;
      const args = JSON.parse(call.function.arguments || "{}");
      const result = await githubWriteFiles(args);
      thread.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
    answer = await request(thread, false);
  }
  return answer?.content || "Builder tidak menghasilkan jawaban.";
}

app.get("/api/health", (_, res) => res.json({
  ok: true,
  name: "GREEMEOW AI",
  version: "1.1.0",
  openaiConfigured: !!process.env.OPENAI_API_KEY,\n  ollamaCloudConfigured: !!process.env.OLLAMA_API_KEY,
  githubConfigured: !!(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO),
  codingModel: process.env.OLLAMA_CODING_MODEL || "qwen2.5-coder:1.5b",
  seriousModel: process.env.OLLAMA_SERIOUS_MODEL || "qwen2.5:1.5b"
}));

app.post("/api/chat", async (req, res) => {
  try {
    const messages = Array.isArray(req.body.messages)
      ? req.body.messages.slice(-20).map(m => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content || "").slice(0, 12000)
        }))
      : [];
    if (!messages.length) return res.status(400).json({ error: "Pesan kosong." });
    const mode = req.body.mode || "qwen-serious";
    if (mode === "openai-builder") {
      return res.json({ reply: await openaiBuilder(messages), provider: "OpenAI Builder" });
    }
    if (mode === "qwen-coding") {
      return res.json({
        reply: await ollamaCloud(messages, process.env.OLLAMA_CODING_MODEL || "qwen3-coder:480b-cloud"),
        provider: "Ollama Cloud · Qwen Coding"
      });
    }
    if (mode === "qwen-serious") {
      return res.json({
        reply: await ollamaCloud(messages, process.env.OLLAMA_SERIOUS_MODEL || "qwen3-vl:235b-cloud"),
        provider: "Ollama Cloud · Qwen Serious"
      });
    }
    return res.status(400).json({ error: "Mode tidak dikenal." });
  } catch (error) {
    res.status(503).json({ error: error.message || "AI tidak tersedia." });
  }
});

app.get("*", (_, res) => res.sendFile(path.join(__dirname, "../web/index.html")));
app.listen(PORT, "0.0.0.0", () => console.log("GREEMEOW AI ready on " + PORT));
