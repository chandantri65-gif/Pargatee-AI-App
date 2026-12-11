
const chat = document.getElementById('chat');
const form = document.getElementById('chatForm');
const input = document.getElementById('question');
const installBtn = document.getElementById('installBtn');

const API_URL =
  'https://pargatee-ai-api.chandantri65.workers.dev/';

function addBubble(text, who) {
  const div = document.createElement('div');
  div.className = `bubble ${who}`;
  div.textContent = text;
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

  const loadingBubble = addBubble(
    'Pargatee AI जवाब तैयार कर रहा है...',
    'bot'
  );

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: question
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || 'सर्वर से जवाब नहीं मिला।'
      );
    }

    if (!data.answer) {
      throw new Error('AI से जवाब नहीं मिला।');
    }

    loadingBubble.textContent = data.answer;

  } catch (error) {
    console.error('Pargatee AI Error:', error);

    loadingBubble.textContent =
      'माफ कीजिए, अभी AI से संपर्क नहीं हो पा रहा है। कृपया थोड़ी देर बाद कोशिश करें।';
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
