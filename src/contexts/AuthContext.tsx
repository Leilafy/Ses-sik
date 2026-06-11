import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { User } from '../db/models';

interface AuthContextType {
  user: User | null;
  logout: () => Promise<void>;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = async (uid: string, email?: string) => {
    console.log("Profil çekme denemesi (UID):", uid);
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000));
    
    try {
      const { data, error } = await Promise.race([
        supabase.from('profiles').select('*').eq('id', uid).single(),
        timeout
      ]) as any;

      if (data && !error) {
        console.log("Profil başarıyla yüklendi:", data.full_name);
        setUser({
          id: data.id,
          full_name: data.full_name,
          username: data.username,
          role: data.role,
          active: data.active,
          job_positions: data.job_positions || [],
          assigned_areas: data.assigned_areas || [],
          avatar_url: data.avatar_url,
          isTemporary: false
        } as User);
      } else {
        throw new Error('No profile data');
      }
    } catch (err) {
      console.warn("Profil güncellenemedi (veya zaman aşımı):", err);
      // Sadece eğer elimizde hiç kullanıcı yoksa veya mevcut kullanıcı geçiciyse yedek kullanıcı ata
      setUser(prev => {
        if (prev && !prev.isTemporary) {
          console.log("Mevcut geçerli profil korunuyor.");
          return prev;
        }
        return {
          id: uid,
          full_name: email?.split('@')[0] || 'Kullanıcı',
          username: email?.split('@')[0] || 'user',
          role: 'Ekip Personeli',
          active: true,
          job_positions: [],
          assigned_areas: [],
          isTemporary: true
        } as User;
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const checkInitialAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user && mounted) {
        await fetchProfile(session.user.id, session.user.email);
      }
      if (mounted) setIsLoading(false);
    };

    checkInitialAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log("Auth durumu:", event);
      if (session?.user && mounted) {
        await fetchProfile(session.user.id, session.user.email);
      } else if (event === 'SIGNED_OUT' && mounted) {
        setUser(null);
        try {
          localStorage.removeItem('SES_ISIK_SESSION');
        } catch (e) {
          console.warn("localStorage removeItem failed:", e);
        }
      }
      if (mounted) setIsLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    try {
      localStorage.removeItem('SES_ISIK_SESSION');
    } catch (e) {
      console.warn("localStorage removeItem failed:", e);
    }
    setUser(null);
  };

  const refreshUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      await fetchProfile(session.user.id, session.user.email);
    }
  };

  return (
    <AuthContext.Provider value={{ user, logout, isLoading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
