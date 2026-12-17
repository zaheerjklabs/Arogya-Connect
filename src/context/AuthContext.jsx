import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../api.js';
import { getSupabaseClient } from '../lib/supabaseClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [supabaseReady, setSupabaseReady] = useState(false);

  async function refreshSupabaseStatus() {
    const client = await getSupabaseClient();
    setSupabaseReady(Boolean(client));
    return client;
  }

  useEffect(() => {
    refreshSupabaseStatus();
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function loginWithRole(role, email, password) {
    const supabase = await getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      const res = await apiFetch('/api/auth/supabase-exchange', {
        method: 'POST',
        body: JSON.stringify({
          access_token: data.session.access_token,
          expected_role: role,
        }),
      });
      setStoredToken(res.token);
      setUser(res.user);
      return res.user;
    }

    const endpoint =
      role === 'admin'
        ? '/api/auth/admin/login'
        : role === 'hospital'
          ? '/api/auth/hospital/login'
          : '/api/auth/patient/login';

    const res = await apiFetch(endpoint, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function loginAdmin(email, password) {
    return loginWithRole('admin', email, password);
  }

  async function loginHospital(email, password) {
    return loginWithRole('hospital', email, password);
  }

  async function loginPatient(email, password) {
    return loginWithRole('patient', email, password);
  }

  async function registerPatient({ full_name, email, password, phone, village }) {
    const supabase = await getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name, phone, village, role: 'patient' },
        },
      });
      if (error) throw new Error(error.message);
      if (data.session) {
        const res = await apiFetch('/api/auth/supabase-exchange', {
          method: 'POST',
          body: JSON.stringify({
            access_token: data.session.access_token,
            expected_role: 'patient',
          }),
        });
        setStoredToken(res.token);
        setUser(res.user);
        return res.user;
      }
      throw new Error('Check your email to confirm your Supabase account, then sign in.');
    }

    const res = await apiFetch('/api/auth/patient/register', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password, phone, village }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function logout() {
    const supabase = await getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setStoredToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        supabaseReady,
        refreshSupabaseStatus,
        loginAdmin,
        loginHospital,
        loginPatient,
        registerPatient,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
