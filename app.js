const chat = document.getElementById('chat');
const form = document.getElementById('chatForm');
const input = document.getElementById('question');
const installBtn = document.getElementById('installBtn');

const API_URL = 'https://pargatee-ai-api.chandantri65.workers.dev/';
const SESSION_KEY = 'pargatee_ai_session_v1';

function getSessionId() {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID
      ? crypto.randomUUID()
      : 'session_' + Date.now() + Math.random().toString(36).slice(2);
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

const sessionId = getSessionId();

function formatCleanText(rawText) {
  const escaped = String(rawText || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/\n/g, '<br>');
}

function addBubble(text, who) {
  const div = document.createElement('div');
  div.className = `bubble ${who}`;
  if (who === 'bot') {
    div.innerHTML = formatCleanText(text);
  } else {
    div.textContent = text;
  }
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;

  addBubble(question, 'user');
  input.value = '';

  const loadingBubble = addBubble('Pargatee AI जवाब तैयार कर रहा है...', 'bot');
  const sendButton = form.querySelector('button[type="submit"]');
  if (sendButton) sendButton.disabled = true;

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-App': 'Pargatee-AI-Web'
      },
      body: JSON.stringify({
        message: question,
        sessionId: sessionId
      })
    });

    const rawText = await response.text();
    let data = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(`HTTP ${response.status} | ${rawText.slice(0, 120)}`);
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} | ${data.error || 'Server error'}`);
    }

    const aiText = data.answer || data.reply || data.response || data.text || '';
    if (!aiText) {
      throw new Error('Empty AI reply');
    }

    loadingBubble.innerHTML = formatCleanText(aiText);
  } catch (error) {
    console.error('Pargatee AI Error:', error);
    loadingBubble.textContent =
      `माफ कीजिए, अभी AI से संपर्क नहीं हो पा रहा है। (${error?.message || 'Error'})`;
  } finally {
    if (sendButton) sendButton.disabled = false;
    input.focus();
  }
});

let deferredPrompt;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  if (installBtn) {
    installBtn.style.display = 'block';
  }
});

if (installBtn) {
  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        await reg.unregister();
      }
    } catch (err) {
      console.error('SW Unregister Error:', err);
    }
  });
}
