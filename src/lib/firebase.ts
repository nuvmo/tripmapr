import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Public web app config (not secret: protected by Firestore security rules
// and the Auth provider config, not by hiding these values).
const firebaseConfig = {
  apiKey: "AIzaSyAWW3GYdaI0lXvHUTWc68bNz_jp8U_MjAE",
  authDomain: "tripmapr-98eb7.firebaseapp.com",
  projectId: "tripmapr-98eb7",
  storageBucket: "tripmapr-98eb7.firebasestorage.app",
  messagingSenderId: "704476302337",
  appId: "1:704476302337:web:f4a215498b0033b6310400"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
