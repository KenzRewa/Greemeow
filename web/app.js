const $ = s => document.querySelector(s);
const API_BASE = (window.GREEMEOW_API_BASE || "").replace(/\/+$/, "");
let history = [];
const chat = $("#chat");
function add(role, text, meta = "") {
  const row = document.createElement("div");
  row.className = "msg";
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "U" : "G";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  if (meta) {
    const label = document.createElement("div");
    label.className = "meta";
    label.textContent = meta;
    bubble.append(label);
  }
  const content = document.createElement("div");
  content.textContent = text;
  bubble.append(content);
  row.append(avatar, bubble);
  chat.append(row);
  chat.scrollTop = chat.scrollHeight;
  return content;
}
function reset() {
  history = [];
  chat.innerHTML = '<div class="welcome"><div class="hero">G</div><small>YOUR PERSONAL AI</small><h1>Think beyond.<br><em>Create anything.</em></h1><p>OpenAI Builder untuk proyek web/APK, Qwen melalui Ollama Cloud untuk coding dan diskusi serius.</p></div>';
}
async function ask(value) {
  const question = (value || $("#input").value).trim();
  if (!question) return;
  if (!history.length) chat.innerHTML = "";
  $("#input").value = "";
  add("user", question);
  history.push({ role: "user", content: question });
  $("#send").disabled = true;
  const output = add("assistant", "GREEMEOW sedang berpikir…", "PROCESSING");
  try {
    const response = await fetch(API_BASE + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history, mode: $("#mode").value })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "AI error");
    output.textContent = data.reply;
    output.parentElement.querySelector(".meta").textContent = "GREEMEOW · " + data.provider.toUpperCase();
    history.push({ role: "assistant", content: data.reply });
  } catch (error) {
    output.textContent = "Tidak dapat menjawab: " + error.message;
    history.pop();
  } finally {
    $("#send").disabled = false;
    $("#input").focus();
  }
}
$("#form").addEventListener("submit", event => { event.preventDefault(); ask(); });
$("#input").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); ask(); }
});
$("#input").addEventListener("input", event => {
  event.target.style.height = "auto";
  event.target.style.height = Math.min(event.target.scrollHeight, 180) + "px";
});
$("#new").onclick = reset;
document.addEventListener("click", event => {
  const button = event.target.closest("[data-q]");
  if (button) ask(button.dataset.q);
});
fetch(API_BASE + "/api/health").then(r => r.json()).then(data => {
  $("#status").textContent = data.ollamaCloudConfigured ? (data.openaiConfigured ? "Ollama Cloud + OpenAI ready" : "Ollama Cloud ready · OpenAI belum diatur") : "Ollama Cloud API key belum diatur";
  $(".foot i").style.background = "#64f59a";
}).catch(() => $("#status").textContent = "Backend unavailable");
