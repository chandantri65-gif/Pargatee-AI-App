const chat = document.getElementById('chat');
const form = document.getElementById('chatForm');
const input = document.getElementById('question');
const installBtn = document.getElementById('installBtn');

const knowledge = {
  'भारत की राजधानी क्या है': 'भारत की राजधानी नई दिल्ली है।',
  'भारत का राष्ट्रीय पशु कौन है': 'भारत का राष्ट्रीय पशु बाघ है।',
  'भारत का राष्ट्रीय पक्षी कौन है': 'भारत का राष्ट्रीय पक्षी मोर है।',
  'भारत कब आजाद हुआ': 'भारत 15 अगस्त 1947 को आजाद हुआ।',
  'भारत का संविधान कब लागू हुआ': 'भारत का संविधान 26 जनवरी 1950 को लागू हुआ।'
};

function addBubble(text, who) {
  const div = document.createElement('div');
  div.className = `bubble ${who}`;
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}

function answer(question) {
  const q = question.trim().toLocaleLowerCase('hi-IN').replace(/[?؟।]/g,'').trim();
  for (const [key, value] of Object.entries(knowledge)) {
    if (q === key.toLocaleLowerCase('hi-IN').replace(/[?؟।]/g,'').trim()) return value;
  }
  return 'माफ कीजिए, मुझे अभी इस सवाल का जवाब नहीं पता। इस जानकारी को ऐप के ज्ञान वाले हिस्से में जोड़ा जा सकता है।';
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  addBubble(q, 'user');
  addBubble(answer(q), 'bot');
  input.value = '';
  input.focus();
});

let installPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  installBtn.hidden = false;
});
installBtn.addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installBtn.hidden = true;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
}
