import { auth, db, signInWithPopup, googleProvider, signOut } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';

(window as any).firebaseApi = {
  auth, db, signInWithPopup, googleProvider, signOut, onAuthStateChanged
};
console.log("Firebase initialized on window");
