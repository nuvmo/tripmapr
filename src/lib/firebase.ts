import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Public web app config (not secret: protected by Firestore security rules
// and the Auth provider config, not by hiding these values).
const firebaseConfig = {
  apiKey: 'AIzaSyD1S7DnE09dO5jeoaK0AZGjl3nXVpgZAZE',
  authDomain: 'where-have-you-been-cfbf3.firebaseapp.com',
  projectId: 'where-have-you-been-cfbf3',
  storageBucket: 'where-have-you-been-cfbf3.firebasestorage.app',
  messagingSenderId: '295752789325',
  appId: '1:295752789325:web:89f2bdf3b8e7b646171b04',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
