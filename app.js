
const WORKER_URL = "https://pargatee-ai-api.chandantri65.workers.dev";

const SESSION_KEY = "pargatee_ai_session_v1";
const CHAT_HISTORY_KEY = "pargatee_ai_chat_v1";
const MEMORY_KEY = "pargatee_ai_memory_v1";
const CHAT_LIST_KEY = "pargatee_ai_chat_list_v1";
const CURRENT_CHAT_KEY = "pargatee_ai_current_chat_v1";

const REQUEST_TIMEOUT = 28000;
const WELCOME = "नमस्ते! आज मैं आपकी क्या मदद करूँ?";

const $ = id => document.getElementById(id);

const chatEl = $("chat");
const formEl = $("chatForm");
const inputEl = $("question");
const submitBtn = formEl?.querySelector('button[type="submit"]');
const micBtn = $("micBtn");
const clearChatBtn = $("clearChatBtn");
const saveMemBtn = $("saveMemBtn");
const clearMemBtn = $("clearMemBtn");
const memoryStatusEl = $("memoryStatus");
const stopSpeakBtn = $("stopSpeakBtn");
const installBtn = $("installBtn");

const sidebar = $("sidebar");
const sidebarOverlay = $("sidebarOverlay");
const menuBtn = $("menuBtn");
const closeSidebarBtn = $("closeSidebar");
const newChatBtn = $("newChatBtn");
const chatListEl = $("chatList");
const noticeEl = $("notice");

let isSending = false;
let deferredPrompt = null;
let sessionId = "";
let currentChatId = "";

/* Google Login के साथ सुरक्षित अनुरोध */

async function authenticatedFetch(url, options = {}) {
  if (!window.PargateeAuth) {
    throw new Error("Google लॉगिन अभी तैयार नहीं हुआ। पेज Refresh करें।");
  }

  const token = await window.PargateeAuth.getIdToken();
  const headers = new Headers(options.headers || {});

  headers.set("Authorization", "Bearer " + token);

  return fetch(url, {
    ...options,
    headers
  });
}

/* Storage */

function getItem(key, fallback = null) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function setItem(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    showNotice("ब्राउज़र में डेटा सेव नहीं हो पाया।");
    return false;
  }
}

function removeItem(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

function newId() {
  return "sess_" + Date.now() + "_" +
    Math.random().toString(36).slice(2, 12);
}

function readChats() {
  try {
    const data = JSON.parse(getItem(CHAT_LIST_KEY, "[]"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeChats(chats) {
  setItem(CHAT_LIST_KEY, JSON.stringify(chats.slice(0, 50)));
}

function getCurrentChat() {
  const chats = readChats();
  return chats.find(chat => chat.id === currentChatId) || null;
}

function createChat() {
  const chat = {
    id: newId(),
    title: "नई चैट",
    createdAt: Date.now(),
    messages: []
  };

  const chats = readChats();
  chats.unshift(chat);
  writeChats(chats);

  currentChatId = chat.id;
  sessionId = chat.id;

  setItem(CURRENT_CHAT_KEY, currentChatId);
  setItem(SESSION_KEY, sessionId);
  setItem(CHAT_HISTORY_KEY, "[]");

  renderHistory();
  renderChatList();
  closeSidebar();

  return chat;
}

/* Old chat migration */

function migrateOldChat() {
  const chats = readChats();

  if (chats.length) return;

  let oldHistory = [];

  try {
    oldHistory = JSON.parse(
      getItem(CHAT_HISTORY_KEY, "[]")
    );
  } catch {}

  const oldSession = getItem(SESSION_KEY, "");

  const chat = {
    id: oldSession && /^[a-zA-Z0-9_-]{12,100}$/.test(oldSession)
      ? oldSession
      : newId(),
    title: oldHistory.find(x => x.role === "user")?.text?.slice(0, 35)
      || "पुरानी बातचीत",
    createdAt: Date.now(),
    messages: Array.isArray(oldHistory) ? oldHistory : []
  };

  writeChats([chat]);
  setItem(CURRENT_CHAT_KEY, chat.id);
}

/* Notice */

let noticeTimer;

function showNotice(message) {
  if (!noticeEl) return;

  noticeEl.textContent = message;
  clearTimeout(noticeTimer);

  noticeTimer = setTimeout(() => {
    noticeEl.textContent = "";
  }, 3500);
}

/* Sidebar */

function openSidebar() {
  sidebar?.classList.add("open");
  sidebarOverlay?.classList.add("show");
}

function closeSidebar() {
  sidebar?.classList.remove("open");
  sidebarOverlay?.classList.remove("show");
}

menuBtn?.addEventListener("click", openSidebar);
closeSidebarBtn?.addEventListener("click", closeSidebar);
sidebarOverlay?.addEventListener("click", closeSidebar);

newChatBtn?.addEventListener("click", createChat);

/* Chat list */

function renderChatList() {
  if (!chatListEl) return;

  chatListEl.innerHTML = "";

  const chats = readChats();

  chats.forEach(chat => {
    const button = document.createElement("button");
    button.className = "chat-entry" +
      (chat.id === currentChatId ? " active" : "");

    const title = document.createElement("span");
    title.className = "chat-entry-title";
    title.textContent = chat.title || "नई चैट";

    button.appendChild(title);

    button.addEventListener("click", () => {
      openChat(chat.id);
    });

    chatListEl.appendChild(button);
  });

  if (!chats.length) {
    const empty = document.createElement("p");
    empty.textContent = "अभी कोई पुरानी चैट नहीं है।";
    empty.style.color = "#b7bec9";
    empty.style.fontSize = "13px";
    chatListEl.appendChild(empty);
  }
}

async function openChat(id) {
  const chat = readChats().find(item => item.id === id);
  if (!chat) return;

  currentChatId = chat.id;
  sessionId = chat.id;

  setItem(CURRENT_CHAT_KEY, currentChatId);
  setItem(SESSION_KEY, sessionId);
  setItem(CHAT_HISTORY_KEY, JSON.stringify(chat.messages || []));

  renderHistory();
  renderChatList();
  closeSidebar();

  try {
    const response = await authenticatedFetch(
      WORKER_URL + "/history?sessionId=" + encodeURIComponent(sessionId),
      { cache: "no-store" }
    );

    if (!response.ok) {
      if (response.status === 401) {
        showNotice("Google लॉगिन की पुष्टि नहीं हुई। दोबारा लॉगिन करें।");
      }
      return;
    }

    const data = await response.json();
    if (!Array.isArray(data.messages)) return;

    const messages = data.messages.map(item => ({
      role: item.role === "user" ? "user" : "bot",
      text: item.content
    }));

    const updated = readChats();
    const index = updated.findIndex(item => item.id === id);

    if (index >= 0 && messages.length) {
      updated[index].messages = messages;
      writeChats(updated);

      if (currentChatId === id) {
        setItem(CHAT_HISTORY_KEY, JSON.stringify(messages));
        renderHistory();
      }
    }
  } catch (error) {
    showNotice(error.message || "पुरानी बातचीत नहीं खुल पाई।");
  }
}

/* Memories */

function getMemories() {
  try {
    const data = JSON.parse(getItem(MEMORY_KEY, "[]"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function updateMemoryBar() {
  if (!memoryStatusEl) return;

  const memories = getMemories();

  if (!memories.length) {
    memoryStatusEl.style.display = "none";
    memoryStatusEl.textContent = "";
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
    setItem(MEMORY_KEY, JSON.stringify(memories.slice(-20)));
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

/* Safe text formatting */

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

/* Chat history */

function getHistory() {
  try {
    const data = JSON.parse(getItem(CHAT_HISTORY_KEY, "[]"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  setItem(CHAT_HISTORY_KEY, JSON.stringify(list.slice(-100)));

  const chats = readChats();
  const index = chats.findIndex(chat => chat.id === currentChatId);

  if (index >= 0) {
    chats[index].messages = list.slice(-100);

    const firstQuestion = list.find(item => item.role === "user");
    if (firstQuestion && chats[index].title === "नई चैट") {
      chats[index].title = firstQuestion.text.slice(0, 35);
    }

    chats[index].updatedAt = Date.now();
    writeChats(chats);
  }

  renderChatList();
}

function appendMessage(role, text, shouldSave = true) {
  if (!chatEl) return null;

  const bubble = document.createElement("div");
  bubble.className = "bubble " + role;

  const content = document.createElement("div");
  content.innerHTML = formatText(text);
  bubble.appendChild(content);

  if (role === "bot") {
    const actions = document.createElement("div");
    actions.className = "message-actions";

    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.textContent = "🔊 सुनें";
    speakBtn.addEventListener("click", () => speakText(text));

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = "📋 कॉपी";

    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = "✅ कॉपी";
      } catch {
        showNotice("कॉपी नहीं हो पाया।");
      }
    });

    actions.append(speakBtn, copyBtn);
    bubble.appendChild(actions);
  }

  chatEl.appendChild(bubble);
  chatEl.scrollTop = chatEl.scrollHeight;

  if (shouldSave) {
    const history = getHistory();
    history.push({ role, text });
    saveHistory(history);
  }

  return bubble;
}

function renderHistory() {
  if (!chatEl) return;

  chatEl.innerHTML = "";

  const history = getHistory();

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

/* Speech */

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
    showNotice("इस ब्राउज़र में आवाज की सुविधा उपलब्ध नहीं है।");
    return;
  }

  stopSpeaking();

  const speech = new SpeechSynthesisUtterance(
    String(text).replace(/[*#]+/g, "")
  );

  speech.lang = "hi-IN";
  speech.rate = 1;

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

/* Save memory */

saveMemBtn?.addEventListener("click", () => {
  const current = inputEl?.value.trim() || "";
  const value = current || prompt("आप क्या याद रखना चाहते हैं?");

  if (!value?.trim()) return;

  addMemory(value.trim());

  if (inputEl && current) inputEl.value = "";

  appendMessage("bot", "याद रख लिया गया: " + value.trim());
});

/* Clear memory */

clearMemBtn?.addEventListener("click", () => {
  if (!confirm("क्या आप सभी सेव की गई यादें मिटाना चाहते हैं?")) {
    return;
  }

  removeItem(MEMORY_KEY);
  updateMemoryBar();

  appendMessage("bot", "इस ब्राउज़र की सेव की गई यादें मिटा दी गई हैं।");
});

/* Clear current chat */

clearChatBtn?.addEventListener("click", async () => {
  if (!confirm("क्या आप इस बातचीत को मिटाना चाहते हैं?")) return;

  stopSpeaking();

  const id = sessionId;
  removeItem(CHAT_HISTORY_KEY);

  const chats = readChats();
  const index = chats.findIndex(chat => chat.id === id);

  if (index >= 0) {
    chats[index].messages = [];
    chats[index].title = "नई चैट";
    writeChats(chats);
  }

  renderHistory();
  renderChatList();

  try {
    const response = await authenticatedFetch(
      WORKER_URL + "/memory?sessionId=" + encodeURIComponent(id),
      { method: "DELETE", cache: "no-store" }
    );

    if (!response.ok) {
      showNotice("सर्वर की बातचीत मिटाने की पुष्टि नहीं हुई।");
    }
  } catch {
    showNotice("स्थानीय चैट मिट गई, लेकिन सर्वर की चैट की पुष्टि नहीं हो सकी।");
  }
});

/* Send question */

async function sendQuestion(question) {
  if (isSending) return;

  const text = String(question || inputEl?.value || "").trim();
  if (!text) return;

  if (!currentChatId) createChat();

  isSending = true;

  if (inputEl) {
    inputEl.value = "";
    inputEl.disabled = true;
  }

  if (submitBtn) submitBtn.disabled = true;

  autoDetectMemory(text);
  appendMessage("user", text);

  const loading = appendMessage("bot", "सोच रहा हूँ...", false);

  const memories = getMemories();

  const finalQuestion = memories.length
    ? "[याद रखी गई जानकारी: " + memories.join(" | ") + "]\nसवाल: " + text
    : text;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await authenticatedFetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: controller.signal,
      body: JSON.stringify({
        message: finalQuestion,
        question: finalQuestion,
        sessionId
      })
    });

    const data = await response.json().catch(() => ({}));

    loading?.remove();

    if (!response.ok) {
      throw new Error(data.error || "HTTP " + response.status);
    }

    const answer = data.answer || data.reply || data.response;

    if (!answer) {
      throw new Error("AI से खाली जवाब मिला।");
    }

    appendMessage("bot", answer);

  } catch (error) {
    loading?.remove();

    const reason = error.name === "AbortError"
      ? "जवाब आने में समय समाप्त हो गया।"
      : error.message || "नेटवर्क समस्या";

    appendMessage(
      "bot",
      "माफ कीजिए, अभी AI से संपर्क नहीं हो पाया। " + reason,
      false
    );

  } finally {
    clearTimeout(timer);
    isSending = false;

    if (inputEl) {
      inputEl.disabled = false;
      inputEl.focus();
    }

    if (submitBtn) submitBtn.disabled = false;
  }
}

formEl?.addEventListener("submit", event => {
  event.preventDefault();
  sendQuestion();
});

/* Quick buttons */

document.querySelectorAll(".quick-btn").forEach(button => {
  button.addEventListener("click", () => {
    const question = button.getAttribute("data-q");
    if (question) sendQuestion(question);
  });
});

/* Voice input */

const Recognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (micBtn && Recognition) {
  const recognition = new Recognition();

  recognition.lang = "hi-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  let listening = false;

  micBtn.addEventListener("click", () => {
    try {
      if (listening) recognition.stop();
      else recognition.start();
    } catch {}
  });

  recognition.onstart = () => {
    listening = true;
    micBtn.textContent = "🎙️...";
  };

  recognition.onresult = event => {
    const result = event.results?.[0]?.[0]?.transcript;

    if (result && inputEl) {
      inputEl.value = result;
      inputEl.focus();
    }
  };

  recognition.onerror = () => {
    showNotice("माइक से आवाज नहीं मिली। कृपया दोबारा कोशिश करें।");
  };

  recognition.onend = () => {
    listening = false;
    micBtn.textContent = "🎤";
  };

} else if (micBtn) {
  micBtn.style.display = "none";
}

/* Menu items */

document.querySelectorAll("[data-menu]").forEach(button => {
  button.addEventListener("click", () => {
    const type = button.dataset.menu;

    closeSidebar();

    if (type === "chats") {
      showNotice("आपकी पुरानी चैट बाईं ओर सूची में दिखाई देती हैं।");
    } else if (type === "memory") {
      const memories = getMemories();

      showNotice(
        memories.length
          ? "आपकी यादें: " + memories.join(" • ")
          : "अभी कोई याददाश्त सेव नहीं है।"
      );
    } else if (type === "library") {
      showNotice("लाइब्रेरी सुविधा अभी तैयार नहीं है।");
    } else if (type === "projects") {
      showNotice("प्रोजेक्ट सुविधा आगे जोड़ी जाएगी।");
    } else if (type === "images") {
      showNotice("इमेज बनाने की सुविधा अभी जोड़ी नहीं गई है।");
    }
  });
});

/* Profile */

$("profileBtn")?.addEventListener("click", () => {
  closeSidebar();
  showNotice(
    "Pargatee AI को Pargatee Team ने बनाया है। संस्थापक: चंदन कुमार।"
  );
});

/* PWA install */

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredPrompt = event;

  if (installBtn) {
    installBtn.style.display = "inline-block";
  }
});

installBtn?.addEventListener("click", async () => {
  if (!deferredPrompt) {
    showNotice("इंस्टॉल विकल्प अभी उपलब्ध नहीं है।");
    return;
  }

  deferredPrompt.prompt();
  await deferredPrompt.userChoice;

  deferredPrompt = null;
  installBtn.style.display = "none";
});

/* Startup */

migrateOldChat();

const savedChatId = getItem(CURRENT_CHAT_KEY, "");
const availableChats = readChats();

const activeChat = availableChats.find(chat => chat.id === savedChatId)
  || availableChats[0];

if (activeChat) {
  currentChatId = activeChat.id;
  sessionId = activeChat.id;

  setItem(CURRENT_CHAT_KEY, currentChatId);
  setItem(SESSION_KEY, sessionId);
  setItem(CHAT_HISTORY_KEY, JSON.stringify(activeChat.messages || []));
} else {
  createChat();
}

renderHistory();
renderChatList();
updateMemoryBar();

if (activeChat) {
  openChat(activeChat.id);
                }
