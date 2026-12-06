import React, { createContext, useContext, useEffect, useState } from 'react';
import { loginApi, registerApi, googleLoginApi, logoutApi, refreshSession } from '../api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    const onSessionEnded = () => {
      setUser(null);
      setError('Your session ended. Sign in again to continue.');
    };
    window.addEventListener('school:session-ended', onSessionEnded);
    refreshSession()
      .then((data) => { if (mounted) setUser(data.user); })
      .catch((err) => {
        if (mounted && err.response?.status !== 401) setError('Could not restore your session.');
      })
      .finally(() => { if (mounted) setLoading(false); });

    return () => {
      mounted = false;
      window.removeEventListener('school:session-ended', onSessionEnded);
    };
  }, []);

  const authenticate = async (request) => {
    setError('');
    const data = await request();
    if (data.token) setUser(data.user);
    return data;
  };

  const logout = async () => {
    setError('');
    try {
      await logoutApi();
      setUser(null);
    } catch {
      setError('Could not sign out. Check your connection and try again.');
    }
  };

  const value = {
    user,
    loading,
    login: (email, password) => authenticate(() => loginApi(email, password)),
    loginWithGoogle: (idToken, extra) => authenticate(() => googleLoginApi(idToken, extra)),
    register: (userData) => authenticate(() => registerApi(userData)),
    logout,
    updateUser: setUser,
    isAdmin: user?.role === 'admin',
    isTeacher: user?.role === 'teacher',
    isStudent: user?.role === 'student',
  };

  return (
    <AuthContext.Provider value={value}>
      {error && <p role="alert" className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-800">{error}</p>}
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
