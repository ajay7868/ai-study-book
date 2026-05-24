import { createContext, useContext, useState, useEffect } from 'react';
import * as authApi from '../api/authApi';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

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
        }
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [token]);

  const sendOtp = async (phone) => {
    const res = await authApi.sendOtp(phone);
    return res.data;
  };

  const verifyOtp = async (phone, otp) => {
    const res = await authApi.verifyOtp(phone, otp);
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
