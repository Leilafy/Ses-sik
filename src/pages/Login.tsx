import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Lock, User as UserIcon, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import logo from '../assets/logo.png'; 

export function Login() {
  const { user } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [debugInfo, setDebugInfo] = useState<any>({
    storage: 'Checking...',
    connection: 'Checking...',
    url: 'Checking...',
    lastEvent: 'None'
  });

  useEffect(() => {
    if (user) {
      window.location.replace('/');
    }
  }, [user]);

  useEffect(() => {
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
      setError('KRİTİK HATA: Sistem anahtarları eksik! Lütfen Cloudflare üzerinden Environment Variables ayarlarını yapın.');
    }

    const checkStatus = async () => {
      const { error } = await supabase.from('profiles').select('count', { count: 'exact', head: true });
      let storageSession = null;
      try {
         storageSession = localStorage.getItem('SES_ISIK_SESSION');
      } catch (e) {
         console.warn("localStorage is not accessible:", e);
      }
      setDebugInfo({
        storage: storageSession ? 'Kayıt Var ✅' : 'Kayıt Yok ❌',
        connection: error ? `Bağlantı Hatası: ${error.message}` : 'XO Enterteinment Digital Operations Panel Ready',
        lastEvent: 'Sistem Hazır'
      });
    };
    checkStatus();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    
    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    let email = cleanUsername;
    if (cleanUsername === 'admin') {
      email = 'admin@xo.com';
    } else if (!cleanUsername.includes('@')) {
      email = `${cleanUsername}@xo.com`;
    }

    console.log("Giriş Deneniyor:", email);

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password: cleanPassword
      });
      
      if (authError) {
        console.error("Auth Hatası:", authError);
        setError(`Hata: ${authError.message}`);
        setIsLoading(false);
        return;
      } 
      
      if (data.user && data.session) {
        try {
          localStorage.setItem('SES_ISIK_SESSION', JSON.stringify({
             user: data.user,
             session: data.session,
             timestamp: Date.now()
          }));
        } catch (e) {
          console.warn("localStorage write failed:", e);
        }
        
        await supabase.auth.setSession({
           access_token: data.session.access_token,
           refresh_token: data.session.refresh_token
        });

        // Başarılı girişte butonu hemen kapatıp yönlendir
        setTimeout(() => {
          window.location.replace('/');
        }, 500);
      } else {
        setError('Oturum bilgileri alınamadı.');
        setIsLoading(false);
      }
    } catch (err: any) {
      console.error("Beklenmedik Hata:", err);
      setError('Sistem hatası: ' + (err.message || 'Bilinmeyen hata'));
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] p-4 relative overflow-hidden">
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-primary/10 blur-[120px] rounded-full" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-blue-500/5 blur-[150px] rounded-full" />

      <div className="w-full max-w-md relative z-10">
        <div className="bg-[var(--card)]/80 backdrop-blur-2xl border border-[var(--border)] shadow-2xl rounded-[2.5rem] p-10">
          
          <div className="flex flex-col items-center mb-10">
            <div className="bg-white p-4 rounded-3xl shadow-inner border border-slate-100 mb-6 w-24 h-24 flex items-center justify-center">
               <img src={logo} alt="Logo" className="w-full h-full object-contain" />
            </div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white">XO Cape Arnna</h1>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <UserIcon className="absolute left-4 top-4 h-5 w-5 text-slate-400" />
              <Input required value={username} onChange={e => setUsername(e.target.value)} placeholder="Kullanıcı Adı" className="pl-12 h-14 rounded-2xl bg-slate-50 border-2" />
            </div>

            <div className="relative">
              <Lock className="absolute left-4 top-4 h-5 w-5 text-slate-400" />
              <Input required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Şifre" className="pl-12 h-14 rounded-2xl bg-slate-50 border-2" />
            </div>

            {error && (
              <div className="p-4 bg-red-50 text-red-600 rounded-2xl text-xs font-bold border border-red-100 text-center">
                {error}
              </div>
            )}

            <Button type="submit" disabled={isLoading} className="w-full h-14 rounded-2xl font-black text-lg shadow-xl shadow-primary/20">
              {isLoading ? 'Giriş Yapılıyor...' : 'Sisteme Giriş Yap'}
            </Button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3 text-center">
             <div className="flex items-center justify-center gap-2 text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-500 animate-pulse" /> {debugInfo.connection}
             </div>
          </div>

        </div>
      </div>

      {/* XO Advanced Entertainment Operations Management Button */}
      <div className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-50">
        <Button 
          type="button"
          onClick={() => {
            alert("Bu kısım şu an geliştirme aşamasında!");
          }}
          className="rounded-2xl px-3.5 md:px-5 h-10 md:h-12 bg-slate-900/90 text-white border-primary/40 hover:bg-slate-800 hover:border-primary shadow-2xl backdrop-blur-md flex items-center gap-2 md:gap-2.5 font-bold text-[9px] md:text-[10px] uppercase tracking-widest animate-in fade-in slide-in-from-bottom-4 duration-700 shadow-primary/20"
        >
          <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-primary animate-pulse"></div>
          <span className="hidden md:inline">XO Advanced Entertainment Operations Management</span>
          <span className="inline md:hidden">XO Ops Management</span>
        </Button>
      </div>
    </div>
  );
}
