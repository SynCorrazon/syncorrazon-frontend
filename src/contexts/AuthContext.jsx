import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../services/firebase';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [, setUserVersion] = useState(0);
  const [loading, setLoading] = useState(true);

  const signup = (email, password) => {
    return createUserWithEmailAndPassword(auth, email, password);
  };

  const login = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const loginWithGoogle = () => {
    const provider = new GoogleAuthProvider();
    return signInWithPopup(auth, provider);
  };

  const logout = () => {
    return signOut(auth);
  };

  const updateDisplayName = async (displayName) => {
    if (!currentUser) throw new Error('You must be signed in to update your profile.');
    const normalizedName = displayName.trim();
    if (normalizedName.length < 2 || normalizedName.length > 32) {
      throw new Error('Display name must be between 2 and 32 characters.');
    }
    await updateProfile(currentUser, { displayName: normalizedName });
    // Refresh the Firebase ID token so room presence receives the new name claim.
    await currentUser.getIdToken(true);
    setUserVersion((version) => version + 1);
    return normalizedName;
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    loading,
    signup,
    login,
    loginWithGoogle,
    logout,
    updateDisplayName,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading ? children : (
        <div className="app-loading-screen" aria-label="SynCorrazon is starting">
          <span className="app-loading-wordmark">SynCorrazon</span>
          <span className="app-loading-indicator" aria-hidden="true" />
        </div>
      )}
    </AuthContext.Provider>
  );
};
