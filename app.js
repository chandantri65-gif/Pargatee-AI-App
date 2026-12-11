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

function addBubble(text, who) {
  const div = document.createElement('div');
  div.className = `bubble ${who}`;
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

async function loadHistory() {
  try {
    const response = await fetch(
      API_URL + '?action=history&sessionId=' + encodeURIComponent(sessionId)
    );

    if (!response.ok) return;

    const data = await response.json();

    if (Array.isArray(data.messages)) {
      data.messages.forEach((item) => {
        addBubble(
          item.content,
          item.role === 'user' ? 'user' : 'bot'
        );
      });
    }
  } catch (error) {
    console.error('History Error:', error);
  }
}

const historyReady = loadHistory();

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await historyReady;

  const question = input.value.trim();
  if (!question) return;

  addBubble(question, 'user');
  input.value = '';

  const loadingBubble = addBubble(
    'Pargatee AI जवाब तैयार कर रहा है...',
    'bot'
  );

  const sendButton = form.querySelector('button[type="submit"]');
  if (sendButton) sendButton.disabled = true;

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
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
      throw new Error(`अमान्य सर्वर रिस्पॉन्स (${response.status}): ${rawText.slice(0, 120)}`);
    }

    if (!response.ok) {
      throw new Error(data.error || `सर्वर त्रुटि (${response.status})`);
    }

    const aiText = data.answer || data.reply || data.response || data.text || '';
    if (!aiText) {
      throw new Error('AI से खाली जवाब मिला।');
    }

    loadingBubble.textContent = aiText;
  } catch (error) {
    console.error('Pargatee AI Error:', error);

    loadingBubble.textContent =
      `माफ कीजिए, अभी AI से संपर्क नहीं हो पा रहा है। (कारण: ${error?.message || 'अज्ञात त्रुटि'})`;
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
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .catch((error) => {
        console.error('Service Worker Error:', error);
      });
  });
}
