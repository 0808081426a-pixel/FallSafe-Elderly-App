import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app-check.js";

const firebaseConfig = {

  apiKey: "AIzaSyC8H2oac-q7Wby8qvBUo_5RFh6YTDXv8rg",
  authDomain: "fallguard-elderly.firebaseapp.com",
  projectId: "fallguard-elderly",
  storageBucket: "fallguard-elderly.firebasestorage.app",
  messagingSenderId: "3943143884",
  appId: "1:3943143884:web:e165816044a0e5e814a569"
};
const app = initializeApp(firebaseConfig);
const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaEnterpriseProvider(
    "6LfgmkwuAAAAB7PX2e2esNskqe_jDeFjGPGYFgC"
  ),
  isTokenAutoRefreshEnabled: true
});


const db = getFirestore(app);
const auth = getAuth(app);

function getAnonymousUser() {
  return new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, async (user) => {
      stop();
      if (user) return resolve(user);
      try {
        const credential = await signInAnonymously(auth);
        resolve(credential.user);
      } catch (error) {
        reject(error);
      }
    }, reject);
  });
}

export { app, db, auth, getAnonymousUser };
