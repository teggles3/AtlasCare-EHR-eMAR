import { useEffect, useRef } from 'react';
import { auth, signOut } from '../firebase';

export function useAutoLogout(timeoutMinutes = 15) {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const resetTimeout = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    // Only set timeout if user is logged in
    if (auth.currentUser) {
      timeoutRef.current = setTimeout(() => {
        console.log('Session expired due to inactivity');
        signOut(auth).catch(console.error);
      }, timeoutMinutes * 60 * 1000);
    }
  };

  useEffect(() => {
    const events = [
      'mousedown',
      'mousemove',
      'keypress',
      'scroll',
      'touchstart'
    ];

    const handleActivity = () => resetTimeout();

    // Initial setup
    resetTimeout();

    // Add event listeners
    events.forEach(event => {
      document.addEventListener(event, handleActivity);
    });

    // Listen for auth state changes to start/stop the timer
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        resetTimeout();
      } else {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
      }
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleActivity);
      });
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      unsubscribe();
    };
  }, [timeoutMinutes]);
}
