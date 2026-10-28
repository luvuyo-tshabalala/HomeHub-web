import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { auth, db } from '../firebase/firebaseConfig';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';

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

  // Helper to construct normalized profile object
  const buildProfileObject = (user, data = {}) => {
    const normalizedFamilyId = data.familyId || data.FamilyID || null;
    return {
      ...data,
      uid: user.uid,
      userId: user.uid,
      email: user.email,
      familyId: normalizedFamilyId,
      FamilyID: normalizedFamilyId,
      role: data.role || 'Member',
      fullName: data.fullName || user.displayName || user.email?.split('@')[0] || 'Family Member',
      photoURL: data.photoURL || user.photoURL || null,
      rewardPoints: Number(data.rewardPoints ?? data.points ?? 0),
      points: Number(data.points ?? data.rewardPoints ?? 0),
      streak: Number(data.streak ?? 0),
      completedChoresCount: Number(data.completedChoresCount ?? 0),
    };
  };

  // Helper to manually hydrate user profile from Firestore if needed
  const fetchUserProfile = useCallback(async (user) => {
    if (!user) {
      setUserProfile(null);
      return;
    }

    try {
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        setUserProfile(buildProfileObject(user, userDoc.data()));
      } else {
        setUserProfile(buildProfileObject(user, {}));
      }
    } catch (error) {
      console.warn('[AuthContext] Firestore profile fetch error:', error);
      setUserProfile(buildProfileObject(user, {}));
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await fetchUserProfile(auth.currentUser);
    }
  }, [fetchUserProfile]);

  useEffect(() => {
    let profileUnsubscribe = null;

    const authUnsubscribe = onAuthStateChanged(auth, (user) => {
      // Clean up previous profile listener
      if (profileUnsubscribe) {
        profileUnsubscribe();
        profileUnsubscribe = null;
      }

      if (user) {
        setCurrentUser(user);
        const userDocRef = doc(db, 'users', user.uid);

        profileUnsubscribe = onSnapshot(
          userDocRef,
          (docSnap) => {
            if (docSnap.exists()) {
              setUserProfile(buildProfileObject(user, docSnap.data()));
            } else {
              setUserProfile(buildProfileObject(user, {}));
            }
            setLoading(false);
          },
          (err) => {
            console.warn('[AuthContext] Real-time profile sync error:', err);
            setUserProfile(buildProfileObject(user, {}));
            setLoading(false);
          }
        );
      } else {
        setCurrentUser(null);
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => {
      authUnsubscribe();
      if (profileUnsubscribe) {
        profileUnsubscribe();
      }
    };
  }, []);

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
