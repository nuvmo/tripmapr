import { defineStore } from 'pinia';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useVisitedStore } from './visited';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    ready: false,
    listening: false,
    error: null as string | null,
  }),

  getters: {
    isSignedIn: (state) => !!state.user,
    displayName: (state) => state.user?.displayName ?? null,
    photoURL: (state) => state.user?.photoURL ?? null,
  },

  actions: {
    listen() {
      if (this.listening) return;
      this.listening = true;
      onAuthStateChanged(auth, (user) => {
        this.user = user;
        this.ready = true;
        const visited = useVisitedStore();
        if (user) {
          visited.bindToUser(user.uid);
        } else {
          visited.unbindFromUser();
        }
      });
    },

    async signIn() {
      this.error = null;
      try {
        await signInWithPopup(auth, new GoogleAuthProvider());
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Sign-in failed.';
      }
    },

    async signOutUser() {
      this.error = null;
      try {
        await signOut(auth);
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Sign-out failed.';
      }
    },
  },
});
