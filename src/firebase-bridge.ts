import { auth, db, signInWithPopup, googleProvider, signOut, collection, doc, getDoc, getDocs, setDoc, updateDoc, onSnapshot, query, where, addDoc } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';

(window as any).firebaseApi = {
  auth, db, signInWithPopup, googleProvider, signOut,
  collection, doc, getDoc, getDocs, setDoc, updateDoc, onSnapshot, query, where, addDoc,
  onAuthStateChanged
};

console.log("Firebase Bridge Loaded");
