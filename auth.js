
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCUANTbefbs0gnaPRwt9DgtfCWL1mjeaWM",
  authDomain: "pargatee-ai.firebaseapp.com",
  projectId: "pargatee-ai",
  storageBucket: "pargatee-ai.firebasestorage.app",
  messagingSenderId: "419874425414",
  appId: "1:419874425414:web:d68f01e9e137e348d3d847"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const userInfo = document.getElementById("userInfo");
const notice = document.getElementById("notice");

function showMessage(message) {
  if (notice) notice.textContent = message;
}

loginBtn?.addEventListener("click", async () => {
  loginBtn.disabled = true;
  showMessage("Google लॉगिन खुल रहा है...");

  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    if (
      error.code === "auth/popup-blocked" ||
      error.code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, provider);
      return;
    }
    showMessage("लॉगिन नहीं हुआ: " + error.message);
  } finally {
    loginBtn.disabled = false;
  }
});

logoutBtn?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    showMessage("आप लॉगआउट हो गए हैं।");
  } catch (error) {
    showMessage("लॉगआउट नहीं हुआ: " + error.message);
  }
});

getRedirectResult(auth).catch(error => {
  showMessage("लॉगिन में समस्या: " + error.message);
});

onAuthStateChanged(auth, user => {
  if (user) {
    loginBtn.style.display = "none";
    logoutBtn.style.display = "inline-block";
    userInfo.style.display = "inline-block";
    userInfo.textContent = user.displayName || user.email;
    showMessage("Google लॉगिन सफल हुआ!");
  } else {
    loginBtn.style.display = "inline-block";
    logoutBtn.style.display = "none";
    userInfo.style.display = "none";
  }
});

const originalFetch = window.fetch.bind(window);

window.fetch = async (resource, options = {}) => {
  const url = typeof resource === "string"
    ? resource
    : resource.url;

  if (url.startsWith("https://pargatee-ai-api.chandantri65.workers.dev")) {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("पहले Google से लॉगिन करें।");
    }

    const token = await user.getIdToken();
    const headers = new Headers(options.headers || {});

    headers.set("Authorization", "Bearer " + token);

    options = { ...options, headers };
  }

  return originalFetch(resource, options);
};

window.PargateeAuth = {
  auth,
  async getIdToken() {
    const user = auth.currentUser;
    if (!user) throw new Error("पहले Google से लॉगिन करें।");
    return user.getIdToken();
  }
};
