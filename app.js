const WORKER_URL = "https://pargatee-ai-api.chandantri65.workers.dev";
const SESSION_KEY = "pargatee_ai_session_v1";
const CHAT_HISTORY_KEY = "pargatee_ai_chat_v1";
const MEMORY_KEY = "pargatee_ai_memory_v1";

const chatEl = document.getElementById("chat");
const formEl = document.getElementById("chatForm");
const inputEl = document.getElementById("question");
const submitBtn = formEl ? formEl.querySelector('button[type="submit"]') : null;
const micBtn = document.getElementById("micBtn");
const clearChatBtn = document.getElementById("clearChatBtn");
const saveMemBtn = document.getElementById("saveMemBtn");
const clearMemBtn = document.getElementById("clearMemBtn");
const memoryStatusEl = document.getElementById("memoryStatus");
const stopSpeakBtn = document.getElementById("stopSpeakBtn");
const installBtn = document.getElementById("installBtn");
const quickBtns = document.querySelectorAll(".quick-btn");

function getSessionId() {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = "sess_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

const sessionId = getSessionId();

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatCleanText(text) {
  const safe = escapeHtml(text || "");
  return safe
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*/g, "")
    .replace(/\r?\n/g, "<br>");
}

function getMemories() {
  try {
    const arr = JSON.parse(localStorage.getItem(MEMORY_KEY) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function updateMemoryBar() {
  if (!memoryStatusEl) return;
  const mems = getMemories();
  if (mems.length === 0) {
    memoryStatusEl.style.display = "none";
    memoryStatusEl.textContent = "";
    return;
  }
  memoryStatusEl.style.display = "block";
  memoryStatusEl.textContent = "याद की गई बातें (" + mems.length + "): " + mems.join(" • ");
}

function addMemoryNote(note) {
  const clean = String(note || "").trim();
  if (!clean) return;
  const mems = getMemories();
  if (!mems.includes(clean)) {
    mems.push(clean);
    localStorage.setItem(MEMORY_KEY, JSON.stringify(mems.slice(-10)));
    updateMemoryBar();
  }
}

function autoDetectMemory(text) {
  const trimmed = String(text || "").trim();
  const lower = trimmed.toLowerCase();
  if (
    trimmed.includes("मेरा नाम") ||
    lower.includes("mera naam") ||
    trimmed.includes("पसंद है") ||
    lower.includes("pasand hai") ||
    trimmed.includes("याद रखो") ||
    lower.includes("yaad rakho")
  ) {
    addMemoryNote(trimmed);
  }
}

if (saveMemBtn) {
  saveMemBtn.addEventListener("click", () => {
    const current = inputEl ? inputEl.value.trim() : "";
    if (current) {
      addMemoryNote(current);
      inputEl.value = "";
      appendMessage("bot", 'याद रख लिया गया: "' + current + '"', false);
      return;
    }
    const typed = prompt("आप क्या याद रखना चाहते हैं? (जैसे: मेरा नाम चंदन है)");
    if (typed && typed.trim()) {
      addMemoryNote(typed.trim());
      appendMessage("bot", 'याद रख लिया गया: "' + typed.trim() + '"', false);
    }
  });
}

if (clearMemBtn) {
  clearMemBtn.addEventListener("click", () => {
    localStorage.removeItem(MEMORY_KEY);
    updateMemoryBar();
    appendMessage("bot", "सेव की गई सभी यादें मिटा दी गई हैं।", false);
  });
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (stopSpeakBtn) {
    stopSpeakBtn.style.display = "none";
  }
}

function speakText(plainText) {
  if (!("speechSynthesis" in window)) {
    alert("इस ब्राउज़र में बोलकर सुनाने की सुविधा उपलब्ध नहीं है।");
    return;
  }
  stopSpeaking();
  const clean = String(plainText || "").replace(/[*#]+/g, "").trim();
  if (!clean) return;

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = "hi-IN";
  utterance.rate = 1;
  utterance.onstart = () => {
    if (stopSpeakBtn) stopSpeakBtn.style.display = "inline-block";
  };
  utterance.onend = stopSpeaking;
  utterance.onerror = stopSpeaking;

  window.speechSynthesis.speak(utterance);
}

function copyText(plainText, btn) {
  const clean = String(plainText || "").trim();
  if (!clean) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(clean).then(() => {
      const old = btn.textContent;
      btn.textContent = "✅ कॉपी";
      setTimeout(() => { btn.textContent = old; }, 1200);
    }).catch(() => {});
  }
}

function saveHistoryItem(role, text) {
  try {
    const list = JSON.parse(localStorage.getItem(CHAT_HISTORY_KEY) || "[]");
    list.push({ role, text });
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(list.slice(-30)));
  } catch (_) {}
}

function appendMessage(role, text, shouldSave = true) {
  if (!chatEl) return null;
  const bubble = document.createElement("div");
  bubble.className = "bubble " + role;

  const contentDiv = document.createElement("div");
  contentDiv.innerHTML = formatCleanText(text);
  bubble.appendChild(contentDiv);

  if (role === "bot") {
    const actionsRow = document.createElement("div");
    actionsRow.style.display = "flex";
    actionsRow.style.gap = "6px";
    actionsRow.style.marginTop = "6px";

    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.textContent = "🔊 सुनें";
    speakBtn.style.padding = "4px 8px";
    speakBtn.style.fontSize = "12px";
    speakBtn.style.borderRadius = "6px";
    speakBtn.style.border = "1px solid #cbd5e1";
    speakBtn.style.background = "#ffffff";
    speakBtn.style.color = "#0f3d73";
    speakBtn.style.cursor = "pointer";
    speakBtn.addEventListener("click", () => speakText(text));

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = "📋 कॉपी";
    copyBtn.style.padding = "4px 8px";
    copyBtn.style.fontSize = "12px";
    copyBtn.style.borderRadius = "6px";
    copyBtn.style.border = "1px solid #cbd5e1";
    copyBtn.style.background = "#ffffff";
    copyBtn.style.color = "#0f3d73";
    copyBtn.style.cursor = "pointer";
    copyBtn.addEventListener("click", () => copyText(text, copyBtn));

    actionsRow.appendChild(speakBtn);
    actionsRow.appendChild(copyBtn);
    bubble.appendChild(actionsRow);
  }

  chatEl.appendChild(bubble);
  chatEl.scrollTop = chatEl.scrollHeight;

  if (shouldSave) {
    saveHistoryItem(role, text);
  }
  return bubble;
}

function renderSavedHistory() {
  if (!chatEl) return;
  try {
    const list = JSON.parse(localStorage.getItem(CHAT_HISTORY_KEY) || "[]");
    if (list.length > 0) {
      chatEl.innerHTML = "";
      for (const item of list) {
        appendMessage(item.role, item.text, false);
      }
    }
  } catch (_) {}
}

if (clearChatBtn) {
  clearChatBtn.addEventListener("click", () => {
    stopSpeaking();
    localStorage.removeItem(CHAT_HISTORY_KEY);
    if (chatEl) {
      chatEl.innerHTML = '<div class="bubble bot">नमस्ते! आज मैं आपकी क्या मदद करूँ?</div>';
    }
  });
}

if (stopSpeakBtn) {
  stopSpeakBtn.addEventListener("click", stopSpeaking);
}

for (const btn of quickBtns) {
  btn.addEventListener("click", () => {
    const q = btn.getAttribute("data-q") || "";
    if (q && inputEl) {
      inputEl.value = q;
      inputEl.focus();
    }
  });
}

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (micBtn && SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = "hi-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  let isListening = false;

  micBtn.addEventListener("click", () => {
    if (isListening) {
      recognition.stop();
      return;
    }
    try {
      recognition.start();
    } catch (_) {}
  });

  recognition.onstart = () => {
    isListening = true;
    micBtn.textContent = "🎙️...";
  };

  recognition.onresult = (event) => {
    const transcript = event.results && event.results[0] && event.results[0][0]
      ? event.results[0][0].transcript
      : "";
    if (transcript && inputEl) {
      inputEl.value = transcript;
      inputEl.focus();
    }
  };

  recognition.onerror = () => {
    appendMessage("bot", "माफ कीजिए, आवाज़ स्पष्ट नहीं मिल पाई। कृपया माइक अनुमति जाँचें या लिखकर पूछें।", false);
  };

  recognition.onend = () => {
    isListening = false;
    micBtn.textContent = "🎤";
  };
} else if (micBtn) {
  micBtn.style.display = "none";
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      reg.unregister();
    }
  });
}

let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (installBtn) installBtn.style.display = "inline-block";
});

if (installBtn) {
  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.style.display = "none";
  });
}

if (formEl) {
  formEl.addEventListener("submit", async (e) => {
    e.preventDefault();
    const question = inputEl ? inputEl.value.trim() : "";
    if (!question) return;

    autoDetectMemory(question);
    appendMessage("user", question, true);
    if (inputEl) {
      inputEl.value = "";
      inputEl.disabled = true;
    }
    if (submitBtn) submitBtn.disabled = true;

    const loadingBubble = appendMessage("bot", "सोच रहा हूँ...", false);

    const mems = getMemories();
    const payloadQuestion = mems.length > 0
      ? "[याद रखी गई जानकारी: " + mems.join(" | ") + "]\nसवाल: " + question
      : question;

    try {
      const res = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: payloadQuestion, sessionId })
      });

      const data = await res.json().catch(() => ({}));
      if (loadingBubble) loadingBubble.remove();

      if (!res.ok) {
        const detail = data.error || data.message || ("HTTP " + res.status);
        const friendlyQuota = String(detail).includes("429") || String(detail).toLowerCase().includes("quota")
          ? "आज की मुफ्त दैनिक सीमा पूरी हो गई है। रीसेट होने के बाद कोशिश करें।"
          : "अभी AI से संपर्क नहीं हो पा रहा है।";
        appendMessage("bot", "माफ कीजिए, " + friendlyQuota + " (" + detail + ")", false);
      } else {
        const reply = data.answer || data.reply || data.response || "जवाब प्राप्त हुआ।";
        appendMessage("bot", reply, true);
      }
    } catch (err) {
      if (loadingBubble) loadingBubble.remove();
      appendMessage("bot", "माफ कीजिए, नेटवर्क या सर्वर से जुड़ने में समस्या आई। (" + (err.message || "Error") + ")", false);
    } finally {
      if (inputEl) {
        inputEl.disabled = false;
        inputEl.focus();
      }
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

updateMemoryBar();
renderSavedHistory();
                          
