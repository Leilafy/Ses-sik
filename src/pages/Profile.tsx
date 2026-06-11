import { useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { User, Lock, Camera, Trash2, Shield, Mail, CheckCircle2, AlertCircle } from 'lucide-react';

export function Profile() {
  const { user, refreshUser } = useAuth();
  
  // Personal Info States
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [isSavingInfo, setIsSavingInfo] = useState(false);
  const [infoMessage, setInfoMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Password States
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Avatar Upload States
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!user) {
    return (
      <div className="p-8 text-center text-slate-500 font-bold animate-pulse">
        Kullanıcı oturumu yükleniyor...
      </div>
    );
  }

  // Handle Display Name Update
  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setInfoMessage({ type: 'error', text: 'Ad Soyad alanı boş bırakılamaz.' });
      return;
    }
    
    setIsSavingInfo(true);
    setInfoMessage(null);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim() })
        .eq('id', user.id);

      if (error) throw error;

      await refreshUser();
      setInfoMessage({ type: 'success', text: 'Profil bilgileri başarıyla güncellendi!' });
      
      setTimeout(() => setInfoMessage(null), 4000);
    } catch (err: any) {
      setInfoMessage({ type: 'error', text: `Güncelleme hatası: ${err.message}` });
    } finally {
      setIsSavingInfo(false);
    }
  };

  // Handle Password Update
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || !confirmPassword) {
      setPasswordMessage({ type: 'error', text: 'Lütfen şifre alanlarını doldurun.' });
      return;
    }
    if (password !== confirmPassword) {
      setPasswordMessage({ type: 'error', text: 'Şifreler uyuşmuyor.' });
      return;
    }
    if (password.length < 6) {
      setPasswordMessage({ type: 'error', text: 'Şifre en az 6 karakter olmalıdır.' });
      return;
    }

    setIsUpdatingPassword(true);
    setPasswordMessage(null);

    try {
      const { error } = await supabase.auth.updateUser({ password: password });
      
      if (error) throw error;

      setPassword('');
      setConfirmPassword('');
      setPasswordMessage({ type: 'success', text: 'Şifreniz başarıyla güncellendi!' });
      
      setTimeout(() => setPasswordMessage(null), 4000);
    } catch (err: any) {
      setPasswordMessage({ type: 'error', text: `Şifre güncelleme hatası: ${err.message}` });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Compress & Upload Photo (Base64 approach for absolute database compatibility)
  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate is image
    if (!file.type.startsWith('image/')) {
      alert('Lütfen geçerli bir görsel seçin.');
      return;
    }

    setIsUploadingPhoto(true);

    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = async () => {
          // Setup HTML5 Canvas for high-fidelity resizing & compression
          const canvas = document.createElement('canvas');
          const max_size = 250; // Resizing bounds (perfect resolution for avatar icons)
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > max_size) {
              height *= max_size / width;
              width = max_size;
            }
          } else {
            if (height > max_size) {
              width *= max_size / height;
              height = max_size;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            
            // Highly optimized compression (0.8 quality JPEGs result in tiny ~10KB strings!)
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
            
            // Save direct toprofiles table avatar_url
            const { error } = await supabase
              .from('profiles')
              .update({ avatar_url: compressedBase64 })
              .eq('id', user.id);

            if (error) throw error;
            
            await refreshUser();
          }
          setIsUploadingPhoto(false);
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      alert(`Fotoğraf yüklenirken hata oluştu: ${err.message}`);
      setIsUploadingPhoto(false);
    }
  };

  // Delete Avatar
  const handleDeletePhoto = async () => {
    if (!user.avatar_url) return;
    if (!confirm('Profil fotoğrafınızı silmek istediğinize emin misiniz?')) return;

    setIsUploadingPhoto(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', user.id);

      if (error) throw error;

      await refreshUser();
    } catch (err: any) {
      alert(`Fotoğraf silinirken hata oluştu: ${err.message}`);
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return '??';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      {/* Header card */}
      <div className="bg-[var(--card)] p-6 md:p-8 rounded-[2.5rem] border border-[var(--border)] shadow-sm relative overflow-hidden flex flex-col md:flex-row items-center gap-6">
        {/* Glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[80px] rounded-full pointer-events-none"></div>

        {/* Dynamic Avatar Container */}
        <div className="relative group shrink-0">
          <div className="w-28 h-28 md:w-32 md:h-32 rounded-full border-4 border-white dark:border-slate-800 shadow-xl overflow-hidden bg-gradient-to-tr from-primary/20 to-indigo-500/20 flex items-center justify-center relative">
            {isUploadingPhoto ? (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center backdrop-blur-xs">
                <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin"></div>
              </div>
            ) : null}

            {user.avatar_url ? (
              <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
            ) : (
              <div className="text-3xl font-black text-primary tracking-tighter uppercase">{getInitials(user.full_name)}</div>
            )}
          </div>
          
          {/* Action floating buttons */}
          <div className="absolute -bottom-1 -right-1 flex gap-1 bg-white dark:bg-slate-800 p-1 rounded-full shadow-lg border border-slate-200 dark:border-slate-700">
            <button 
              type="button" 
              onClick={() => fileInputRef.current?.click()} 
              title="Fotoğraf Yükle / Değiştir" 
              className="w-8 h-8 rounded-full bg-primary hover:bg-primary/90 text-white flex items-center justify-center transition-colors shadow-inner"
            >
              <Camera className="w-4 h-4" />
            </button>
            {user.avatar_url && (
              <button 
                type="button" 
                onClick={handleDeletePhoto} 
                title="Fotoğrafı Sil" 
                className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-950/20 hover:bg-red-100 text-red-500 flex items-center justify-center transition-colors border border-red-100 dark:border-red-900/50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handlePhotoChange} 
            accept="image/*" 
            className="hidden" 
          />
        </div>

        {/* Profile Meta */}
        <div className="text-center md:text-left space-y-1.5 flex-1 z-10">
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">{user.full_name}</h1>
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
            <span className="px-3.5 py-1 bg-primary/10 text-primary rounded-full text-xs font-black uppercase tracking-widest flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> {user.role === 'Asistan' ? 'Ekip Personeli' : user.role}
            </span>
            <span className="px-3.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-full text-xs font-black uppercase tracking-widest flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> {user.username || 'Email Tanımsız'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Details Form Card */}
        <div className="bg-[var(--card)] p-6 md:p-8 rounded-[2.5rem] border border-[var(--border)] shadow-sm space-y-6">
          <div>
            <h2 className="text-xl font-black tracking-tight flex items-center gap-2 text-slate-900 dark:text-white">
              <User className="text-primary w-5 h-5" /> Kişisel Bilgiler
            </h2>
            <p className="text-slate-400 text-xs font-semibold mt-1">Profildeki görünür kimlik bilgilerinizi güncelleyin.</p>
          </div>

          {infoMessage && (
            <div className={`p-4 rounded-2xl border flex items-center gap-3 ${infoMessage.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-950/10 border-red-200 dark:border-red-800/50 text-red-800 dark:text-red-400'}`}>
              {infoMessage.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" /> : <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />}
              <span className="text-xs font-bold leading-normal">{infoMessage.text}</span>
            </div>
          )}

          <form onSubmit={handleUpdateInfo} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-400">Ad Soyad</label>
              <Input 
                required 
                placeholder="Adınız Soyadınız" 
                value={fullName} 
                onChange={e => setFullName(e.target.value)} 
                className="h-12 rounded-xl font-bold bg-[var(--background)]"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                Kullanıcı Adı / E-posta <Lock className="w-3.5 h-3.5 text-slate-400" />
              </label>
              <Input 
                disabled 
                readOnly 
                value={user.username || 'Tanımsız'} 
                className="h-12 rounded-xl font-bold bg-slate-50 dark:bg-slate-900/30 text-slate-400 cursor-not-allowed border-dashed"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                Sistem Rolü <Lock className="w-3.5 h-3.5 text-slate-400" />
              </label>
              <Input 
                disabled 
                readOnly 
                value={user.role === 'Asistan' ? 'Ekip Personeli' : user.role} 
                className="h-12 rounded-xl font-bold bg-slate-50 dark:bg-slate-900/30 text-slate-400 cursor-not-allowed border-dashed"
              />
            </div>

            <Button 
              type="submit" 
              disabled={isSavingInfo} 
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary/95 text-white font-extrabold shadow-lg shadow-primary/20 transition-all active:scale-[0.98] mt-2"
            >
              {isSavingInfo ? (
                <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-white animate-spin"></div>
              ) : 'Değişiklikleri Kaydet'}
            </Button>
          </form>
        </div>

        {/* Change Password Form Card */}
        <div className="bg-[var(--card)] p-6 md:p-8 rounded-[2.5rem] border border-[var(--border)] shadow-sm space-y-6">
          <div>
            <h2 className="text-xl font-black tracking-tight flex items-center gap-2 text-slate-900 dark:text-white">
              <Lock className="text-primary w-5 h-5" /> Şifre Değiştir
            </h2>
            <p className="text-slate-400 text-xs font-semibold mt-1">Güvenliğiniz için düzenli olarak güçlü bir şifre belirleyin.</p>
          </div>

          {passwordMessage && (
            <div className={`p-4 rounded-2xl border flex items-center gap-3 ${passwordMessage.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-950/10 border-red-200 dark:border-red-800/50 text-red-800 dark:text-red-400'}`}>
              {passwordMessage.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" /> : <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />}
              <span className="text-xs font-bold leading-normal">{passwordMessage.text}</span>
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-400">Yeni Şifre</label>
              <Input 
                type="password" 
                required 
                placeholder="••••••" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                className="h-12 rounded-xl font-bold bg-[var(--background)]"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-400">Yeni Şifre Tekrar</label>
              <Input 
                type="password" 
                required 
                placeholder="••••••" 
                value={confirmPassword} 
                onChange={e => setConfirmPassword(e.target.value)} 
                className="h-12 rounded-xl font-bold bg-[var(--background)]"
              />
            </div>

            <Button 
              type="submit" 
              disabled={isUpdatingPassword} 
              className="w-full h-12 rounded-xl bg-slate-900 dark:bg-slate-100 dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 text-white font-extrabold shadow-lg transition-all active:scale-[0.98] mt-6"
            >
              {isUpdatingPassword ? (
                <div className="w-5 h-5 rounded-full border-2 border-slate-500/20 border-t-slate-500 animate-spin"></div>
              ) : 'Şifreyi Güncelle'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
