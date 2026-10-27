import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { auth, db } from '../firebase/firebaseConfig';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Helper to hydrate user profile from Firestore
  const fetchUserProfile = useCallback(async (user) => {
    if (!user) {
      setUserProfile(null);
      return;
    }

    try {
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        const data = userDoc.data();
        const normalizedFamilyId = data.FamilyID || data.familyId || null;

        setUserProfile({
          ...data,
          uid: user.uid,
          userId: user.uid,
          email: user.email,
          familyId: normalizedFamilyId,
          FamilyID: normalizedFamilyId,
          role: data.role || (user.email === 'admin@homehub.com' ? 'Admin' : 'Member'),
          fullName: data.fullName || user.displayName || (user.email === 'admin@homehub.com' ? 'System Administrator' : 'Family Member'),
        });
      } else {
        // Fallback profile if Firestore user document does not exist yet
        const defaultFamilyId = user.email === 'admin@homehub.com' ? 'FAM-DEFAULT' : null;
        setUserProfile({
          uid: user.uid,
          userId: user.uid,
          email: user.email,
          familyId: defaultFamilyId,
          FamilyID: defaultFamilyId,
          role: user.email === 'admin@homehub.com' ? 'Admin' : 'Member',
          fullName: user.displayName || (user.email === 'admin@homehub.com' ? 'System Administrator' : 'Household Member'),
        });
      }
    } catch (error) {
      console.warn('[AuthContext] Firestore profile fetch error (using fallback):', error);
      const fallbackFamilyId = user.email === 'admin@homehub.com' ? 'FAM-DEFAULT' : null;
      setUserProfile({
        uid: user.uid,
        userId: user.uid,
        email: user.email,
        familyId: fallbackFamilyId,
        FamilyID: fallbackFamilyId,
        role: user.email === 'admin@homehub.com' ? 'Admin' : 'Member',
        fullName: user.displayName || 'Household Member',
      });
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await fetchUserProfile(auth.currentUser);
    }
  }, [fetchUserProfile]);

  useEffect(() => {
    const isBypass = sessionStorage.getItem('admin_bypass') === 'true';

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        await fetchUserProfile(user);
      } else if (isBypass) {
        // Dev bypass session
        const bypassUser = { uid: 'admin-bypass-id', email: 'admin@homehub.com', displayName: 'System Administrator' };
        setCurrentUser(bypassUser);
        setUserProfile({
          uid: 'admin-bypass-id',
          userId: 'admin-bypass-id',
          email: 'admin@homehub.com',
          familyId: 'FAM-DEFAULT',
          FamilyID: 'FAM-DEFAULT',
          role: 'Admin',
          fullName: 'System Administrator (Dev Bypass)',
        });
      } else {
        setCurrentUser(null);
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [fetchUserProfile]);

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('[AuthContext] Sign out warning:', err);
    }
    sessionStorage.removeItem('admin_bypass');
    sessionStorage.removeItem('homehub_has_seen_splash');
    sessionStorage.removeItem('user_role');
    setCurrentUser(null);
    setUserProfile(null);
  };

  const value = {
    currentUser,
    userProfile,
    loading,
    logout,
    refreshProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContext;
