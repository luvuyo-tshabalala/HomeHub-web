import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, db } from '../firebase/firebaseConfig';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export const AuthContext = createContext();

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

  useEffect(() => {
    // Check if offline/dev bypass is set in sessionStorage
    const isBypass = sessionStorage.getItem('admin_bypass') === 'true';

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            const normalizedFamilyId = data.FamilyID || data.familyId || 'FAM-DEFAULT';
            setUserProfile({
              ...data,
              uid: user.uid,
              userId: user.uid,
              FamilyID: normalizedFamilyId,
              familyId: normalizedFamilyId,
              role: data.role || (user.email === 'admin@homehub.com' ? 'Admin' : 'Member'),
              fullName: data.fullName || (user.email === 'admin@homehub.com' ? 'System Administrator' : 'Family Member')
            setUserProfile({
              ...data,
              // Normalize FamilyID casing so both FamilyID and familyId resolve
              FamilyID: data.FamilyID || data.familyId || 'FAM-DEFAULT',
              role: data.role || (user.email === 'admin@homehub.com' ? 'Admin' : 'Member')
            });
          } else {
            // Default profile fallback for newly registered or default admin
            setUserProfile({
              uid: user.uid,
              userId: user.uid,
              FamilyID: 'FAM-DEFAULT',
              familyId: 'FAM-DEFAULT',
              FamilyID: 'FAM-DEFAULT',
              role: user.email === 'admin@homehub.com' ? 'Admin' : 'Parent',
              fullName: user.email === 'admin@homehub.com' ? 'System Administrator' : 'Household Member'
            });
          }
        } catch (error) {
          console.warn('Could not read user profile from Firestore:', error);
          setUserProfile({
            uid: user.uid,
            userId: user.uid,
            FamilyID: 'FAM-DEFAULT',
            familyId: 'FAM-DEFAULT',
            role: 'Parent',
            fullName: user.displayName || 'Household Member'
            FamilyID: 'FAM-DEFAULT',
            role: 'Parent',
            fullName: 'System Administrator'
          });
        }
      } else if (isBypass) {
        // Admin dev bypass session
        setCurrentUser({ uid: 'admin-bypass-id', email: 'admin@homehub.com' });
        setUserProfile({
          uid: 'admin-bypass-id',
          userId: 'admin-bypass-id',
          FamilyID: 'FAM-DEFAULT',
          familyId: 'FAM-DEFAULT',
          FamilyID: 'FAM-DEFAULT',
          role: 'Admin',
          fullName: 'System Administrator (Dev Bypass)'
        });
      } else {
        setCurrentUser(null);
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Sign out error:', err);
    }
    sessionStorage.removeItem('admin_bypass');
    sessionStorage.removeItem('homehub_has_seen_splash');
    setCurrentUser(null);
    setUserProfile(null);
  };

  const value = {
    currentUser,
    userProfile,
    loading,
    logout
  const value = {
    currentUser,
    userProfile,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export default AuthContext;