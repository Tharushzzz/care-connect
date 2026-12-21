import { useState, useEffect, useCallback } from 'react';

export type VerificationStepId = 'identity' | 'background' | 'rn' | 'cpr';
export type VerificationStepStatus = 'required' | 'pending' | 'completed' | 'rejected';

export interface VerificationStepData {
  status: VerificationStepStatus;
  documentUrl?: string;
  documentName?: string;
  referenceNumber?: string;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  reviewNotes?: string;
  reviewedBy?: string;
}

export type VerificationStepsMap = Record<VerificationStepId, VerificationStepData>;

export interface AuthUser {
  _id?: string;
  id?: string;
  name: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role: 'family' | 'caregiver' | 'staff' | 'admin';
  status?: string;
  avatar?: string;
  phone?: string;
  title?: string;
  experience?: number;
  hourlyRate?: number;
  bio?: string;
  verificationSteps?: VerificationStepsMap;
  token?: string;
}

export interface SignupData {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  password: string;
  role: 'family' | 'caregiver';
  title?: string;
  experience?: string | number;
  hourlyRate?: string | number;
  bio?: string;
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const storedUser = localStorage.getItem('careconnect_user');
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('careconnect_token') || null;
  });

  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('isLoggedIn') === 'true' || !!localStorage.getItem('careconnect_token');
  });

  const [loading, setLoading] = useState<boolean>(false);

  const syncAuthState = useCallback(() => {
    try {
      const storedUser = localStorage.getItem('careconnect_user');
      const storedToken = localStorage.getItem('careconnect_token');
      const isLogged = localStorage.getItem('isLoggedIn') === 'true' || !!storedToken;

      setUser(storedUser ? JSON.parse(storedUser) : null);
      setToken(storedToken || null);
      setIsLoggedIn(isLogged);
    } catch {
      setUser(null);
      setToken(null);
      setIsLoggedIn(false);
    }
  }, []);

  useEffect(() => {
    const handleAuthChange = () => {
      syncAuthState();
    };

    window.addEventListener('storage', handleAuthChange);
    window.addEventListener('authChange', handleAuthChange);

    return () => {
      window.removeEventListener('storage', handleAuthChange);
      window.removeEventListener('authChange', handleAuthChange);
    };
  }, [syncAuthState]);

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string; user?: AuthUser }> => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setLoading(false);
        return { success: false, error: data.message || 'Login failed. Please check your credentials.' };
      }

      // Map response to AuthUser
      const authenticatedUser: AuthUser = {
        id: data._id,
        _id: data._id,
        name: data.name,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        role: data.role,
        status: data.status,
        avatar: data.avatar || '',
        title: data.title || '',
        experience: data.experience || 0,
        hourlyRate: data.hourlyRate || 0,
        bio: data.bio || '',
        verificationSteps: data.verificationSteps,
      };

      localStorage.setItem('careconnect_user', JSON.stringify(authenticatedUser));
      localStorage.setItem('careconnect_token', data.token);
      localStorage.setItem('isLoggedIn', 'true');
      sessionStorage.removeItem('careconnect_caregivers_cache');

      setUser(authenticatedUser);
      setToken(data.token);
      setIsLoggedIn(true);
      setLoading(false);

      window.dispatchEvent(new Event('authChange'));
      return { success: true, user: authenticatedUser };
    } catch (err: unknown) {
      setLoading(false);
      const message = err instanceof Error ? err.message : 'Network error. Please make sure the backend server is running.';
      return { success: false, error: message };
    }
  };

  const signup = async (formData: SignupData): Promise<{ success: boolean; error?: string; user?: AuthUser }> => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        setLoading(false);
        return { success: false, error: data.message || 'Registration failed' };
      }

      const newUser: AuthUser = {
        id: data._id,
        _id: data._id,
        name: data.name,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        role: data.role,
        status: data.status,
        avatar: data.avatar || '',
        title: data.title || '',
        experience: data.experience || 0,
        hourlyRate: data.hourlyRate || 0,
        bio: data.bio || '',
        verificationSteps: data.verificationSteps,
      };

      localStorage.setItem('careconnect_user', JSON.stringify(newUser));
      localStorage.setItem('careconnect_token', data.token);
      localStorage.setItem('isLoggedIn', 'true');
      sessionStorage.removeItem('careconnect_caregivers_cache');

      setUser(newUser);
      setToken(data.token);
      setIsLoggedIn(true);
      setLoading(false);

      window.dispatchEvent(new Event('authChange'));
      return { success: true, user: newUser };
    } catch (err: unknown) {
      setLoading(false);
      const message = err instanceof Error ? err.message : 'Network error. Please make sure the backend server is running.';
      return { success: false, error: message };
    }
  };

  const updateProfile = async (profileData: Partial<AuthUser>): Promise<{ success: boolean; error?: string; user?: AuthUser }> => {
    setLoading(true);
    try {
      const currentToken = token || localStorage.getItem('careconnect_token');
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
        },
        body: JSON.stringify(profileData),
      });

      const data = await res.json();

      if (!res.ok) {
        setLoading(false);
        return { success: false, error: data.message || 'Profile update failed' };
      }

      const updated: AuthUser = {
        ...(user || {}),
        id: data._id,
        _id: data._id,
        name: data.name,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone || '',
        role: data.role,
        status: data.status || (user ? user.status : undefined),
        avatar: data.avatar || '',
        title: data.title || '',
        experience: data.experience || 0,
        hourlyRate: data.hourlyRate || 0,
        bio: data.bio || '',
        verificationSteps: data.verificationSteps || (user ? user.verificationSteps : undefined),
      };

      localStorage.setItem('careconnect_user', JSON.stringify(updated));
      setUser(updated);
      setLoading(false);
      window.dispatchEvent(new Event('authChange'));
      return { success: true, user: updated };
    } catch (err: unknown) {
      setLoading(false);
      const message = err instanceof Error ? err.message : 'Network error';
      return { success: false, error: message };
    }
  };

  const refreshProfile = useCallback(async (): Promise<AuthUser | null> => {
    const currentToken = token || localStorage.getItem('careconnect_token');
    if (!currentToken) return null;
    try {
      const res = await fetch('/api/auth/profile', {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      if (!res.ok) return null;
      const data = await res.json();
      const synced: AuthUser = {
        id: data._id,
        _id: data._id,
        name: data.name,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone || '',
        role: data.role,
        status: data.status,
        avatar: data.avatar || '',
        title: data.title || '',
        experience: data.experience || 0,
        hourlyRate: data.hourlyRate || 0,
        bio: data.bio || '',
        verificationSteps: data.verificationSteps,
      };
      localStorage.setItem('careconnect_user', JSON.stringify(synced));
      setUser(synced);
      window.dispatchEvent(new Event('authChange'));
      return synced;
    } catch {
      return null;
    }
  }, [token]);

  const logout = () => {
    localStorage.removeItem('careconnect_user');
    localStorage.removeItem('careconnect_token');
    localStorage.removeItem('isLoggedIn');
    setUser(null);
    setToken(null);
    setIsLoggedIn(false);
    window.dispatchEvent(new Event('authChange'));
  };

  return {
    user,
    token,
    isLoggedIn,
    loading,
    login,
    signup,
    updateProfile,
    refreshProfile,
    logout,
  };
}
