
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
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

window.PargateeAuth = {
  auth,

  async login() {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  },

  async logout() {
    await signOut(auth);
  },

  onChange(callback) {
    return onAuthStateChanged(auth, callback);
  }
};
