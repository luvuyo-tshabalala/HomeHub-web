import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { 
  initializeFirestore, 
  getFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager 
} from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Fallback configuration to prevent blank screen crashes if environment variables are not yet loaded
const fallbackConfig = {
  apiKey: "AIzaSyBNRhJzKRQ1XWpmZPBiDrWD68Ixm8JqC_I",
  authDomain: "homehub-88bb9.firebaseapp.com",
  projectId: "homehub-88bb9",
  storageBucket: "homehub-88bb9.firebasestorage.app",
  messagingSenderId: "466040038836",
  appId: "1:466040038836:web:546f9a36ef311e4d7f3ee1",
  measurementId: "G-VG6VXDZKN6",
};

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || fallbackConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || fallbackConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || fallbackConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || fallbackConfig.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || fallbackConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || fallbackConfig.appId,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || fallbackConfig.measurementId,
};

// Informative developer warnings for missing environment variables
const requiredKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID'
];

const missingKeys = requiredKeys.filter((key) => !import.meta.env[key]);
if (missingKeys.length > 0) {
  console.warn(
    `[Firebase Config Warning]: Missing environment variables: ${missingKeys.join(', ')}. ` +
    `Using verified fallback credentials.`
  );
}

// Initialize Firebase singleton
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Safe Auth Initialization
let authInstance;
try {
  authInstance = getAuth(app);
} catch (authErr) {
  console.error('[Firebase Auth Error]:', authErr);
  authInstance = getAuth();
}
export const auth = authInstance;

// Configure persistent offline cache support for Cloud Firestore using persistentMultipleTabManager
let firestoreInstance;
try {
  firestoreInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch (cacheErr) {
  console.warn('[Firestore Initialization Note]: Reusing existing Firestore instance or fallback:', cacheErr?.message || cacheErr);
  firestoreInstance = getFirestore(app);
}
export const db = firestoreInstance;

// Safe Storage Initialization
let storageInstance;
try {
  storageInstance = getStorage(app);
} catch (storageErr) {
  console.error('[Firebase Storage Error]:', storageErr);
  storageInstance = getStorage();
}
export const storage = storageInstance;

export default app;
