import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { ensureInitialPlatformData, logAudit } from '../lib/firestoreRepo';

const BOOTSTRAP_ADMINS = ['tbayi192@gmail.com', 'aryusayi2@gmail.com'];

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  adminChecked: boolean;
  role: string;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);
  const [role, setRole] = useState('viewer');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setIsAdmin(false);
        setRole('viewer');
        setAdminChecked(true);
        setLoading(false);
        return;
      }

      try {
        const emailLower = (fbUser.email || '').toLowerCase();
        const isBootstrap = fbUser.emailVerified && BOOTSTRAP_ADMINS.includes(emailLower);

        const adminRef = doc(db, 'admins', fbUser.uid);
        const adminSnap = await getDoc(adminRef);
        const hasAdminAccess = isBootstrap || (fbUser.emailVerified && adminSnap.exists());

        setIsAdmin(hasAdminAccess);
        setRole(hasAdminAccess ? (adminSnap.data()?.role || 'admin') : 'viewer');

        if (hasAdminAccess) {
          // Ensure user & admin records exist in Firestore
          const userRef = doc(db, 'users', fbUser.uid);
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            await setDoc(userRef, {
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: fbUser.displayName || 'Admin 3ADev',
              role: 'admin',
              language: 'fr',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          if (!adminSnap.exists() && isBootstrap) {
            await setDoc(adminRef, {
              uid: fbUser.uid,
              email: fbUser.email || '',
              role: 'admin',
              createdAt: serverTimestamp(),
            });
          }

          await ensureInitialPlatformData();
          await logAudit({
            actorUid: fbUser.uid,
            actorEmail: fbUser.email || '',
            action: 'admin_login',
            targetCollection: 'users',
            targetId: fbUser.uid,
            details: 'Connexion espace administrateur 3ADev Client Hunter',
          });
        }
      } catch (err) {
        console.error('Admin verification error:', err);
        if (err instanceof Error && err.message.includes('permission')) {
          handleFirestoreError(err, OperationType.GET, `admins/${fbUser.uid}`);
        }
      } finally {
        setAdminChecked(true);
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const registerWithEmail = async (email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(cred.user);
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const sendResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        adminChecked,
        role,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resendVerification,
        sendResetPassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
