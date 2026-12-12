
const WORKER_URL =
  "https://pargatee-ai-api.chandantri65.workers.dev";

const SESSION_KEY = "pargatee_ai_session_v1";
const CHAT_HISTORY_KEY = "pargatee_ai_chat_v1";
const MEMORY_KEY = "pargatee_ai_memory_v1";

const REQUEST_TIMEOUT = 28000;

const chatEl = document.getElementById("chat");
const formEl = document.getElementById("chatForm");
const inputEl = document.getElementById("question");

const submitBtn = formEl?.querySelector(
  'button[type="submit"]'
);

const micBtn = document.getElementById("micBtn");
const clearChatBtn = document.getElementById("clearChatBtn");
const saveMemBtn = document.getElementById("saveMemBtn");
const clearMemBtn = document.getElementById("clearMemBtn");
const memoryStatusEl = document.getElementById("memoryStatus");
const stopSpeakBtn = document.getElementById("stopSpeakBtn");
const installBtn = document.getElementById("installBtn");

const quickBtns = document.querySelectorAll(".quick-btn");

const WELCOME =
  "नमस्ते! आज मैं आपकी क्या मदद करूँ?";

let isSending = false;
let deferredPrompt = null;

// सुरक्षित Storage
function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function storageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

// Session ID
function getSessionId() {
  let id = storageGet(SESSION_KEY);

  if (!id || !/^[a-zA-Z0-9_-]{12,100}$/.test(id)) {
    id =
      "sess_" +
      Date.now() +
      "_" +
      Math.random().toString(36).slice(2, 12);

    storageSet(SESSION_KEY, id);
  }

  return id;
}

const sessionId = getSessionId();

// चैट हिस्ट्री
function getHistory() {
  try {
    const data = JSON.parse(
      storageGet(CHAT_HISTORY_KEY) || "[]"
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  storageSet(
    CHAT_HISTORY_KEY,
    JSON.stringify(list.slice(-100))
  );
}

function getMemories() {
  try {
    const data = JSON.parse(
      storageGet(MEMORY_KEY) || "[]"
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// सुरक्षित HTML
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatText(text) {
  return escapeHtml(text || "")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");
}

// याददाश्त
function updateMemoryBar() {
  if (!memoryStatusEl) return;

  const memories = getMemories();

  if (!memories.length) {
    memoryStatusEl.style.display = "none";
    return;
  }

  memoryStatusEl.style.display = "block";

  memoryStatusEl.textContent =
    "याद की गई बातें: " + memories.join(" • ");
}

function addMemory(note) {
  const clean = String(note || "").trim();

  if (!clean) return;

  const memories = getMemories();

  if (!memories.includes(clean)) {
    memories.push(clean);

    storageSet(
      MEMORY_KEY,
      JSON.stringify(memories.slice(-10))
    );

    updateMemoryBar();
  }
}

function autoDetectMemory(text) {
  const value = String(text || "").trim();
  const lower = value.toLowerCase();

  if (
    value.includes("मेरा नाम") ||
    lower.includes("mera naam") ||
    value.includes("याद रखो") ||
    lower.includes("yaad rakho") ||
    value.includes("पसंद है") ||
    lower.includes("pasand hai")
  ) {
    addMemory(value);
  }
}

// संदेश दिखाना
function appendMessage(role, text, save = true) {
  if (!chatEl) return null;

  const bubble = document.createElement("div");
  bubble.className = "bubble " + role;

  const content = document.createElement("div");
  content.innerHTML = formatText(text);

  bubble.appendChild(content);

  if (role === "bot") {
    const actions = document.createElement("div");

    actions.style.display = "flex";
    actions.style.gap = "6px";
    actions.style.marginTop = "8px";

    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.textContent = "🔊 सुनें";

    speakBtn.addEventListener("click", () => {
      speakText(text);
    });

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = "📋 कॉपी";

    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = "✅ कॉपी";
      } catch {
        copyBtn.textContent = "कॉपी नहीं हुआ";
      }
    });

    actions.append(speakBtn, copyBtn);
    bubble.appendChild(actions);
  }

  chatEl.appendChild(bubble);
  chatEl.scrollTop = chatEl.scrollHeight;

  if (save) {
    const history = getHistory();

    history.push({ role, text });

    saveHistory(history);
  }

  return bubble;
}

// पुरानी चैट दिखाना
function renderHistory() {
  if (!chatEl) return;

  const history = getHistory();

  chatEl.innerHTML = "";

  if (!history.length) {
    appendMessage("bot", WELCOME, false);
    return;
  }

  history.forEach(item => {
    if (
      item &&
      (item.role === "user" || item.role === "bot") &&
      typeof item.text === "string"
    ) {
      appendMessage(item.role, item.text, false);
    }
  });
}

// बोलकर सुनाना
function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  if (stopSpeakBtn) {
    stopSpeakBtn.style.display = "none";
  }
}

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    alert("इस ब्राउज़र में आवाज की सुविधा उपलब्ध नहीं है।");
    return;
  }

  stopSpeaking();

  const speech = new SpeechSynthesisUtterance(
    String(text).replace(/[*#]+/g, "")
  );

  speech.lang = "hi-IN";

  speech.onstart = () => {
    if (stopSpeakBtn) {
      stopSpeakBtn.style.display = "inline-block";
    }
  };

  speech.onend = stopSpeaking;
  speech.onerror = stopSpeaking;

  window.speechSynthesis.speak(speech);
}

stopSpeakBtn?.addEventListener("click", stopSpeaking);

// याद रखें
saveMemBtn?.addEventListener("click", () => {
  const current = inputEl?.value.trim() || "";

  const value = current ||
    prompt("आप क्या याद रखना चाहते हैं?");

  if (!value?.trim()) return;

  addMemory(value.trim());

  if (inputEl && current) {
    inputEl.value = "";
  }

  appendMessage(
    "bot",
    "याद रख लिया गया: " + value.trim()
  );
});

// याददाश्त मिटाएँ
clearMemBtn?.addEventListener("click", () => {
  if (!confirm("क्या आप सभी सेव की गई यादें मिटाना चाहते हैं?")) {
    return;
  }

  storageRemove(MEMORY_KEY);
  updateMemoryBar();

  appendMessage(
    "bot",
    "सेव की गई यादें मिटा दी गई हैं।"
  );
});

// चैट मिटाएँ
clearChatBtn?.addEventListener("click", async () => {
  if (!confirm("क्या आप इस ब्राउज़र की पूरी बातचीत मिटाना चाहते हैं?")) {
    return;
  }

  stopSpeaking();

  storageRemove(CHAT_HISTORY_KEY);

  renderHistory();

  try {
    await fetch(
      WORKER_URL + "/memory?sessionId=" +
      encodeURIComponent(sessionId),
      { method: "DELETE", cache: "no-store" }
    );
  } catch {}

});

// AI से सवाल पूछना
async function sendQuestion(question) {
  if (isSending) return;

  const text = String(
    question || inputEl?.value || ""
  ).trim();

  if (!text) return;

  if (inputEl) {
    inputEl.value = "";
    inputEl.disabled = true;
  }

  isSending = true;

  if (submitBtn) submitBtn.disabled = true;

  autoDetectMemory(text);

  appendMessage("user", text);

  const loading = appendMessage(
    "bot",
    "सोच रहा हूँ...",
    false
  );

  const memories = getMemories();

  const finalQuestion = memories.length
    ? "[याद रखी गई जानकारी: " +
      memories.join(" | ") +
      "]\nसवाल: " + text
    : text;

  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT
  );

  try {
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      cache: "no-store",
      signal: controller.signal,

      body: JSON.stringify({
        message: finalQuestion,
        question: finalQuestion,
        sessionId: sessionId
      })
    });

    const data = await response.json().catch(() => ({}));

    loading?.remove();

    if (!response.ok) {
      throw new Error(
        data.error || "HTTP " + response.status
      );
    }

    const answer =
      data.answer || data.reply || data.response;

    if (!answer) {
      throw new Error("AI से खाली जवाब मिला।");
    }

    appendMessage("bot", answer);

  } catch (error) {
    loading?.remove();

    const reason =
      error.name === "AbortError"
        ? "जवाब आने में समय समाप्त हो गया।"
        : error.message || "नेटवर्क समस्या";

    appendMessage(
      "bot",
      "माफ कीजिए, अभी AI से संपर्क नहीं हो पाया। " +
      reason,
      false
    );

  } finally {
    clearTimeout(timer);

    isSending = false;

    if (inputEl) {
      inputEl.disabled = false;
      inputEl.focus();
    }

    if (submitBtn) {
      submitBtn.disabled = false;
    }
  }
}

// फॉर्म
formEl?.addEventListener("submit", event => {
  event.preventDefault();
  sendQuestion();
});

// Quick Buttons
quickBtns.forEach(button => {
  button.addEventListener("click", () => {
    const question = button.getAttribute("data-q");

    if (question) {
      sendQuestion(question);
    }
  });
});

// आवाज से सवाल
const Recognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (micBtn && Recognition) {
  const recognition = new Recognition();

  recognition.lang = "hi-IN";
  recognition.interimResults = false;

  let listening = false;

  micBtn.addEventListener("click", () => {
    try {
      if (listening) {
        recognition.stop();
      } else {
        recognition.start();
      }
    } catch {}
  });

  recognition.onstart = () => {
    listening = true;
    micBtn.textContent = "🎙️...";
  };

  recognition.onresult = event => {
    const result =
      event.results?.[0]?.[0]?.transcript;

    if (result && inputEl) {
      inputEl.value = result;
      inputEl.focus();
    }
  };

  recognition.onerror = () => {
    appendMessage(
      "bot",
      "माइक से आवाज नहीं मिली। कृपया दोबारा कोशिश करें।",
      false
    );
  };

  recognition.onend = () => {
    listening = false;
    micBtn.textContent = "🎤";
  };

} else if (micBtn) {
  micBtn.style.display = "none";
}

// PWA Install
window.addEventListener(
  "beforeinstallprompt",
  event => {
    event.preventDefault();

    deferredPrompt = event;

    if (installBtn) {
      installBtn.style.display = "inline-block";
    }
  }
);

installBtn?.addEventListener("click", async () => {
  if (!deferredPrompt) return;

  deferredPrompt.prompt();

  await deferredPrompt.userChoice;

  deferredPrompt = null;
  installBtn.style.display = "none";
});

// शुरुआत
renderHistory();
updateMemoryBar();
