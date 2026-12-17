const BASE_SYSTEM = "You are GREEMEOW, a helpful and honest AI assistant. Reply in the user's language. Never claim actions you did not perform.";

const MODE_PROMPTS = {
  "qwen-coding": "You are GREEMEOW Qwen Coding. Focus on programming, debugging, software architecture, commands, and practical complete code. Explain assumptions and never claim code was executed unless it was.",
  "qwen-serious": "You are GREEMEOW Qwen Serious. Give thoughtful, careful, structured answers for serious discussion, reasoning, planning, and problem solving. Be candid about uncertainty."
};

const GITHUB_TOOL = {
  type: "function",
  function: {
    name: "github_write_project_files",
    description: "Create or update project files in the configured GitHub repository. Only call this after the user explicitly asks to push, save, commit, or publish generated files to GitHub. Never call merely because the user asks you to write code.",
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
            properties: {
              path: { type: "string" },
              content: { type: "string" }
            },
            required: ["path", "content"]
          }
        }
      },
      required: ["files"]
    }
  }
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  };
}

function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function callOllama(env, messages, model, mode) {
  if (!env.OLLAMA_API_KEY) {
    throw new Error("OLLAMA_API_KEY belum diatur pada GitHub Actions/Cloudflare Worker Secrets.");
  }

  const endpoint = (env.OLLAMA_BASE_URL || "https://ollama.com/api").replace(/\/$/, "") + "/chat";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + env.OLLAMA_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: BASE_SYSTEM + "\n" + MODE_PROMPTS[mode] },
        ...messages
      ],
      stream: false
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Ollama Cloud returned HTTP " + response.status);
  }
  return data.message?.content || "";
}

async function writeGitHubFiles(env, args) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    throw new Error("Integrasi GitHub belum dikonfigurasi pada Worker Secrets.");
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPO)) {
    throw new Error("GITHUB_REPO harus menggunakan format owner/repository.");
  }
  if (!Array.isArray(args.files) || args.files.length < 1 || args.files.length > 20) {
    throw new Error("Jumlah file harus 1 sampai 20.");
  }

  const branch = args.branch || env.GITHUB_BRANCH || "main";
  const headers = {
    "Authorization": "Bearer " + env.GITHUB_TOKEN,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json"
  };
  const results = [];

  for (const file of args.files) {
    if (!file || typeof file.path !== "string" || typeof file.content !== "string" ||
        file.path.startsWith("/") || file.path.split("/").includes("..") ||
        file.path.length > 180 || file.content.length > 200000) {
      throw new Error("Path atau isi file tidak valid (maksimum 200 KB per file).");
    }

    const encodedPath = file.path.split("/").map(encodeURIComponent).join("/");
    const url = "https://api.github.com/repos/" + env.GITHUB_REPO + "/contents/" + encodedPath;
    const existing = await fetch(url + "?ref=" + encodeURIComponent(branch), { headers });
    let sha;

    if (existing.ok) {
      sha = (await existing.json()).sha;
    } else if (existing.status !== 404) {
      throw new Error("GitHub gagal membaca " + file.path + ": HTTP " + existing.status);
    }

    const payload = {
      message: String(args.message || "GREEMEOW AI: update project").slice(0, 200),
      content: encodeBase64(file.content),
      branch
    };
    if (sha) payload.sha = sha;

    const written = await fetch(url, {
      method: "PUT",
      headers,
      body: JSON.stringify(payload)
    });
    const result = await written.json().catch(() => ({}));
    if (!written.ok) {
      throw new Error("GitHub gagal menulis " + file.path + ": " + (result.message || written.status));
    }
    results.push({ path: file.path, url: result.content?.html_url || "" });
  }

  return { repository: env.GITHUB_REPO, branch, files: results };
}

async function callOpenAIBuilder(env, messages) {
  if (!env.OPENAI_API_KEY) {
    throw new Error("Mode OpenAI Builder memerlukan OPENAI_API_KEY pada Cloudflare Worker Secrets.");
  }

  const endpoint = (env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "") + "/chat/completions";
  const headers = {
    "Authorization": "Bearer " + env.OPENAI_API_KEY,
    "Content-Type": "application/json"
  };

  const request = async (thread, useTools = true) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: BASE_SYSTEM +
              " You are GREEMEOW OpenAI Builder, an expert software project builder. Help create complete web and Android projects. Give clear file paths, commands, and build instructions. You may write to the configured GitHub repository only when the user explicitly asks to push, commit, save, or publish. Never claim an APK has been built unless the build workflow confirms it."
          },
          ...thread
        ],
        temperature: 0.3,
        ...(useTools ? { tools: [GITHUB_TOOL], tool_choice: "auto" } : {})
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error?.message || "OpenAI returned HTTP " + response.status);
    }
    return data.choices?.[0]?.message;
  };

  const thread = messages.slice(-20);
  let answer = await request(thread);

  if (answer?.tool_calls?.length) {
    thread.push(answer);
    for (const call of answer.tool_calls) {
      if (call.function?.name !== "github_write_project_files") continue;
      let args;
      try {
        args = JSON.parse(call.function.arguments || "{}");
      } catch {
        throw new Error("OpenAI Builder menghasilkan argumen GitHub yang tidak valid.");
      }
      const result = await writeGitHubFiles(env, args);
      thread.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result)
      });
    }
    answer = await request(thread, false);
  }

  return answer?.content || "Builder tidak menghasilkan jawaban.";
}

async function handleChat(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Request harus berupa JSON." }, 400, corsHeaders());
  }

  const messages = Array.isArray(body.messages)
    ? body.messages.slice(-20).map(message => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: String(message.content || "").slice(0, 12000)
      }))
    : [];

  if (!messages.length) {
    return json({ error: "Pesan kosong." }, 400, corsHeaders());
  }

  try {
    const mode = body.mode || "qwen-serious";

    if (mode === "openai-builder") {
      const reply = await callOpenAIBuilder(env, messages);
      return json({ reply, provider: "OpenAI Builder" }, 200, corsHeaders());
    }

    if (mode === "qwen-coding") {
      const reply = await callOllama(
        env,
        messages,
        env.OLLAMA_CODING_MODEL || "qwen3-coder:480b-cloud",
        "qwen-coding"
      );
      return json({ reply, provider: "Ollama Cloud · Qwen Coding" }, 200, corsHeaders());
    }

    if (mode === "qwen-serious") {
      const reply = await callOllama(
        env,
        messages,
        env.OLLAMA_SERIOUS_MODEL || "qwen3-vl:235b-cloud",
        "qwen-serious"
      );
      return json({ reply, provider: "Ollama Cloud · Qwen Serious" }, 200, corsHeaders());
    }

    return json({ error: "Mode tidak dikenal." }, 400, corsHeaders());
  } catch (error) {
    return json({ error: error.message || "AI tidak tersedia." }, 503, corsHeaders());
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        name: "GREEMEOW AI",
        version: "1.2.0",
        platform: "cloudflare-workers",
        ollamaCloudConfigured: Boolean(env.OLLAMA_API_KEY),
        openaiConfigured: Boolean(env.OPENAI_API_KEY),
        githubConfigured: Boolean(env.GITHUB_TOKEN && env.GITHUB_REPO),
        codingModel: env.OLLAMA_CODING_MODEL || "qwen3-coder:480b-cloud",
        seriousModel: env.OLLAMA_SERIOUS_MODEL || "qwen3-vl:235b-cloud"
      }, 200, corsHeaders());
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      return handleChat(request, env);
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "API route tidak ditemukan." }, 404, corsHeaders());
    }

    return env.ASSETS.fetch(request);
  }
};
