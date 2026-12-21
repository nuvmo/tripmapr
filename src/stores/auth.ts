import { defineStore } from 'pinia';
import {
  deleteUser,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { inAppBrowserName, regularBrowserName } from '../lib/inAppBrowser';
import { useVisitedStore } from './visited';

function errorCode(err: unknown): string | undefined {
  return (err as { code?: string } | null)?.code;
}

/** A friendly message for a failed sign-in, or null when there's nothing to say. */
function signInErrorMessage(err: unknown): string | null {
  switch (errorCode(err)) {
    // The person closed the window, or clicked twice: not an error.
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null;
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.';
    case 'auth/network-request-failed':
      return "Couldn't reach Google to sign in. Check your connection and try again.";
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
      return `Sign-in doesn't work in this browser. Try opening the site in ${regularBrowserName()}.`;
    default:
      return 'Sign-in failed. Please try again.';
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    ready: false,
    listening: false,
    error: null as string | null,
    /** Set when Google sign-in can't work here (an app's built-in browser). */
    inAppBrowser: inAppBrowserName(),
  }),

  getters: {
    isSignedIn: (state) => !!state.user,
    displayName: (state) => state.user?.displayName ?? null,
    photoURL: (state) => state.user?.photoURL ?? null,
    /** Explains why sign-in won't work in an in-app browser, or null. */
    inAppBrowserMessage: (state) =>
      state.inAppBrowser
        ? `Google doesn't allow signing in from ${state.inAppBrowser}'s built-in browser. ` +
          `Open this page in ${regularBrowserName()} to sign in.`
        : null,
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
      // Don't even open Google's window: it would only show a 403 page.
      if (this.inAppBrowserMessage) {
        this.error = this.inAppBrowserMessage;
        return;
      }
      try {
        await signInWithPopup(auth, new GoogleAuthProvider());
      } catch (err) {
        console.error('Sign-in failed', err);
        this.error = signInErrorMessage(err);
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

    clearError() {
      this.error = null;
    },

    /**
     * Deletes everything we hold about the signed-in person: their lists and share links in
     * Firestore, the copy in this browser, and their Firebase account. Returns false (with
     * `error` set) if something failed.
     */
    async deleteAccount(): Promise<boolean> {
      const user = auth.currentUser;
      if (!user) return false;
      this.error = null;
      try {
        await useVisitedStore().deleteAllData();
      } catch (err) {
        console.error('Failed to delete cloud data', err);
        this.error = "Couldn't delete your data. Nothing was removed from your account; please try again.";
        return false;
      }
      try {
        try {
          await deleteUser(user);
        } catch (err) {
          // Firebase only deletes accounts that signed in recently; confirm with Google first.
          if (errorCode(err) !== 'auth/requires-recent-login') throw err;
          await reauthenticateWithPopup(user, new GoogleAuthProvider());
          await deleteUser(user);
        }
      } catch (err) {
        console.error('Failed to delete account', err);
        this.error =
          'Your lists and share links were deleted, but your sign-in account was not. ' +
          'Try "Delete my account" again to finish.';
        return false;
      }
      return true;
    },
  },
});
