import { getApp, getApps, initializeApp } from "firebase/app";
import { doc, getDoc, getFirestore, onSnapshot, runTransaction } from "firebase/firestore";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut
} from "firebase/auth";

const firebaseConfig = window.SAGA_FIREBASE_CONFIG;
if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.appId) {
  throw new Error("Firebase Authentication configuration is incomplete.");
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const authPersistenceReady = setPersistence(auth, browserLocalPersistence).catch((error) => {
  console.warn("Could not enable persistent Google sign-in for this browser context.", error);
  return false;
});
export const db = getFirestore(app, "ai-studio-wiyadamguide-9c375a47-f83a-412b-95ef-4546d2877919");
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
export { doc, getDoc, onAuthStateChanged, onSnapshot, runTransaction, signInWithPopup, signInWithRedirect, signOut };
