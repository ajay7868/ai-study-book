import { createContext, useContext, useState, useEffect } from 'react';
import * as authApi from '../api/authApi';
import toast from 'react-hot-toast';
import { getFirebaseAuth } from '../config/firebase';

const AuthContext = createContext(null);

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);
  const [confirmationResult, setConfirmationResult] = useState(null);

  const isAuthenticated = !!user;
  const isAdmin = !!admin;

  // Load user on mount if token exists
  useEffect(() => {
    const loadUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const stored = localStorage.getItem('userType');
        if (stored === 'admin') {
          // Admin token — restore from localStorage
          const adminData = JSON.parse(localStorage.getItem('admin') || 'null');
          if (adminData) {
            setAdmin(adminData);
          }
        } else if (stored === 'vendor' || stored === 'teacher') {
          // Vendor/Teacher tokens are managed by their own portals — skip /auth/me
          // Their auth state lives in localStorage, not in AuthContext
        } else {
          // Regular user — fetch profile from /auth/me
          const res = await authApi.getMe();
          setUser(res.data.data.user);
        }
      } catch {
        // Only clear user auth — don't touch vendor/teacher tokens
        const stored = localStorage.getItem('userType');
        if (stored !== 'vendor' && stored !== 'teacher') {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          localStorage.removeItem('admin');
          localStorage.removeItem('userType');
          setToken(null);
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [token]);

  const sendOtp = async (phone, recaptchaVerifier) => {
    const firebaseAuth = recaptchaVerifier ? await getFirebaseAuth() : null;
    if (firebaseAuth) {
      try {
        const { signInWithPhoneNumber } = await import('firebase/auth');
        console.log('Attempting primary Firebase Phone Auth for:', phone);
        // shortcut: a timed-out Firebase call can still finish later; the SDK has no cancel.
        const confirmation = await withTimeout(
          signInWithPhoneNumber(firebaseAuth, phone, recaptchaVerifier),
          15000,
          'Firebase phone auth timed out'
        );
        setConfirmationResult(confirmation);
        return { success: true, method: 'firebase' };
      } catch (error) {
        console.warn('Firebase Sign-In error, triggering Twilio fallback:', error.message);
      }
    }
    
    // Fallback path
    console.log('Executing secondary Twilio OTP fallback for:', phone);
    const res = await authApi.sendOtp(phone);
    setConfirmationResult(null);
    return { success: true, method: 'twilio', data: res.data };
  };

  const verifyOtp = async (phone, otp) => {
    let res;
    if (confirmationResult) {
      try {
        console.log('Verifying Firebase OTP...');
        const credential = await confirmationResult.confirm(otp);
        const idToken = await credential.user.getIdToken();
        res = await authApi.firebaseVerify(idToken);
      } catch (error) {
        console.error('Firebase OTP Verification failed:', error.message);
        throw error;
      }
    } else {
      console.log('Verifying custom Twilio fallback OTP...');
      res = await authApi.verifyOtp(phone, otp);
    }

    const { token: newToken, user: userData } = res.data.data;
    localStorage.setItem('token', newToken);
    localStorage.setItem('userType', 'user');
    setToken(newToken);
    setUser(userData);
    return res.data;
  };

  const adminLoginFn = async (email, password) => {
    const res = await authApi.adminLogin(email, password);
    const { token: newToken, admin: adminData } = res.data.data;
    localStorage.setItem('token', newToken);
    localStorage.setItem('userType', 'admin');
    localStorage.setItem('admin', JSON.stringify(adminData));
    setToken(newToken);
    setAdmin(adminData);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('admin');
    localStorage.removeItem('userType');
    setToken(null);
    setUser(null);
    setAdmin(null);
    toast.success('Logged out');
  };

  const updateProfile = async (data) => {
    const res = await authApi.updateProfile(data);
    setUser(res.data.data.user);
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        admin,
        token,
        loading,
        isAuthenticated,
        isAdmin,
        sendOtp,
        verifyOtp,
        adminLogin: adminLoginFn,
        logout,
        updateProfile,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
