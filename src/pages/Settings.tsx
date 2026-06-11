import { useState, useEffect } from 'react';
import { Button } from '../components/ui/button';
import { Database, ShieldAlert, Cloud, ExternalLink, Bell, Volume2, MessageSquare, AlertTriangle, FileText, Sparkles, Radio, Search, Sliders, UserX, FlaskConical } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { supabase } from '../lib/supabase';

export function Settings() {
  const { user } = useAuth();
  const { permission, settings, profiles, requestPermission, updateSettings, sendTestNotification, sendBroadcastNotification } = useNotifications();
  const isManager = user?.role !== 'Ekip Personeli';
  const [searchTerm, setSearchTerm] = useState('');

  // Global Push notification config states (Test mode, Blacklist, Test Group)
  const [configMode, setConfigMode] = useState<'live' | 'test'>('live');
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [testUsers, setTestUsers] = useState<string[]>([]);
  const [warningMinutes, setWarningMinutes] = useState<number[]>([10, 30]);
  const [newMinuteVal, setNewMinuteVal] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [blacklistSearch, setBlacklistSearch] = useState('');
  const [testlistSearch, setTestlistSearch] = useState('');

  useEffect(() => {
    if (!isManager) return;

    const fetchConfig = async () => {
      const { data } = await supabase
        .from('push_notification_config')
        .select('*')
        .eq('id', 'global')
        .single();
      if (data) {
        setConfigMode(data.mode || 'live');
        setBlockedUsers(Array.isArray(data.blocked_user_ids) ? data.blocked_user_ids : []);
        setTestUsers(Array.isArray(data.test_user_ids) ? data.test_user_ids : []);
        setWarningMinutes(Array.isArray(data.warning_minutes) ? data.warning_minutes : [10, 30]);
      }
    };

    fetchConfig();
  }, [isManager]);

  const handleSaveConfig = async (
    newMode: 'live' | 'test',
    newBlocked: string[],
    newTest: string[],
    newMinutes: number[] = warningMinutes
  ) => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('push_notification_config')
        .upsert({
          id: 'global',
          mode: newMode,
          blocked_user_ids: newBlocked,
          test_user_ids: newTest,
          warning_minutes: newMinutes,
          updated_at: new Date().toISOString()
        });
      if (error) {
        alert("Bildirim ayarları kaydedilemedi: " + error.message);
      } else {
        setConfigMode(newMode);
        setBlockedUsers(newBlocked);
        setTestUsers(newTest);
        setWarningMinutes(newMinutes);
      }
    } catch (e: any) {
      alert("Hata: " + e.message);
    }
    setIsSaving(false);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-[var(--card)] p-8 rounded-3xl border border-[var(--border)] shadow-sm">
        <h1 className="text-3xl font-extrabold flex items-center gap-3 tracking-tight"><Database className="text-primary w-8 h-8"/> Sistem & Veri Yönetimi</h1>
        <p className="text-slate-500 mt-2 font-medium max-w-2xl">Sistem artık modern bulut mimarisi (Supabase) üzerine kurulmuştur. Verileriniz güvenli sunucularda saklanmakta ve tüm cihazlarınızla anlık olarak senkronize edilmektedir.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
         <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 flex flex-col items-center text-center space-y-6 shadow-sm hover:shadow-lg transition-shadow">
            <div className="w-20 h-20 bg-blue-50 text-blue-500 dark:bg-blue-900/20 rounded-full flex items-center justify-center shadow-inner">
               <Cloud className="w-10 h-10" />
            </div>
            <div>
               <h3 className="font-extrabold text-2xl text-[var(--foreground)] tracking-tight">Bulut Veritabanı Durumu</h3>
               <p className="text-sm font-medium text-slate-500 mt-2">Supabase bağlantısı aktif. Tüm operasyonel kayıtlar (Vardiyalar, Envanter, Etkinlikler) bulutta korunmaktadır.</p>
            </div>
            <div className="w-full p-4 bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800/50 rounded-2xl flex items-center justify-center gap-3">
               <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
               <span className="font-bold text-green-700 dark:text-green-400">Canlı Bağlantı Aktif</span>
            </div>
         </div>

         <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 flex flex-col items-center text-center space-y-6 shadow-sm hover:shadow-lg transition-shadow">
            <div className="w-20 h-20 bg-slate-50 text-slate-500 dark:bg-slate-900/30 rounded-full flex items-center justify-center shadow-inner">
               <ShieldAlert className="w-10 h-10" />
            </div>
            <div>
               <h3 className="font-extrabold text-2xl text-[var(--foreground)] tracking-tight">Erişim Yönetimi</h3>
               <p className="text-sm font-medium text-slate-500 mt-2">Veri güvenliği Rol Tabanlı Erişim Kontrolü (RBAC) ile sağlanmaktadır.</p>
            </div>
            <div className="w-full flex gap-3 flex-col sm:flex-row">
               <div className="flex-1 p-3 bg-[var(--background)] border border-[var(--border)] rounded-xl text-xs font-bold">Rol: {user?.role}</div>
               <div className="flex-1 p-3 bg-[var(--background)] border border-[var(--border)] rounded-xl text-xs font-bold">Mod: Production</div>
            </div>
         </div>
         
         <div className="bg-slate-900 text-white rounded-3xl p-8 flex flex-col md:flex-row items-center justify-between xl:col-span-2 shadow-2xl overflow-hidden relative group">
            {/* Background design */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[100px] rounded-full translate-x-1/2 -translate-y-1/2 pointer-events-none group-hover:bg-primary/20 transition-all"></div>
            
            <div className="relative z-10 space-y-2">
               <h3 className="font-extrabold text-2xl tracking-tight">Teknik Destek & Panel</h3>
               <p className="text-slate-400 font-medium">Veritabanı yönetimi ve ileri düzey ayarlar için Supabase Console'u ziyaret edin.</p>
            </div>
            
            <Button className="relative z-10 mt-6 md:mt-0 px-8 h-14 rounded-2xl bg-white text-slate-900 hover:bg-slate-100 font-extrabold shadow-xl gap-2">
               <a href="https://supabase.com" target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-5 h-5" /> Supabase Console
               </a>
            </Button>
         </div>

         {/* Anlık Bildirim Ayarları */}
         <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 xl:col-span-2 shadow-sm hover:shadow-md transition-all space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
               <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center shadow-inner shrink-0">
                     <Bell className="w-6 h-6" />
                  </div>
                  <div>
                     <h3 className="font-extrabold text-2xl tracking-tight text-[var(--foreground)]">Anlık Bildirim Ayarları</h3>
                     <p className="text-sm font-medium text-slate-500 mt-1">Uygulama arka plandayken veya Tauri masaüstündeyken gelen canlı olayları anında takip edin.</p>
                  </div>
               </div>

               {/* Permission Switch / Badge */}
               <div className="flex items-center gap-3 shrink-0">
                  {permission === 'granted' ? (
                     <div className="px-4 py-2 bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800/30 rounded-full flex items-center gap-2">
                        <span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse"></span>
                        <span className="text-xs font-black text-green-700 dark:text-green-400 uppercase tracking-wider">Bildirim İzni Aktif</span>
                     </div>
                  ) : permission === 'denied' ? (
                     <div className="px-4 py-2 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30 rounded-full flex items-center gap-2">
                        <span className="w-2.5 h-2.5 bg-red-500 rounded-full"></span>
                        <span className="text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-wider">İzin Engellendi</span>
                     </div>
                  ) : (
                     <Button 
                        onClick={requestPermission}
                        className="h-10 px-5 rounded-full bg-primary text-white hover:bg-primary/90 font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-primary/20 cursor-pointer"
                     >
                        <Sparkles className="w-3.5 h-3.5" /> Bildirim İzni İste
                     </Button>
                  )}
               </div>
            </div>

            {permission === 'denied' && (
               <div className="p-4 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/40 rounded-2xl text-xs sm:text-sm text-red-700 dark:text-red-400 font-medium leading-relaxed">
                  ⚠️ <strong>Bildirimler Engellenmiş:</strong> Tarayıcınız veya işletim sisteminiz üzerinden bildirim iznini engellemişsiniz. Bildirimleri alabilmek için tarayıcınızın adres çubuğundaki kilit simgesine tıklayıp bildirim izinlerini sıfırlamanız veya Windows bildirim ayarlarından bu uygulamaya izin vermeniz gerekmektedir.
               </div>
            )}

            {/* Notification settings switches */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               {/* 1. Chat */}
               <div className="p-5 bg-slate-50 dark:bg-slate-900/20 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-4 group">
                  <div className="flex gap-3.5 items-start">
                     <div className="w-10 h-10 bg-indigo-500/10 text-indigo-500 rounded-xl flex items-center justify-center shrink-0">
                        <MessageSquare className="w-5 h-5" />
                     </div>
                     <div>
                        <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">Saha Telsiz Bildirimleri</h4>
                        <p className="text-xs font-medium text-slate-400 mt-0.5">Canlı sohbet telsizine yeni mesaj geldiğinde bildirim gönder.</p>
                     </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                     <input 
                        type="checkbox" 
                        checked={settings.chatNotifications}
                        onChange={(e) => updateSettings({ chatNotifications: e.target.checked })}
                        className="sr-only peer" 
                     />
                     <div className="w-11 h-6 bg-slate-300 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
               </div>

               {/* 2. Tasks */}
               <div className="p-5 bg-slate-50 dark:bg-slate-900/20 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-4 group">
                  <div className="flex gap-3.5 items-start">
                     <div className="w-10 h-10 bg-amber-500/10 text-amber-500 rounded-xl flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                     </div>
                     <div>
                        <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">Görev & Gecikme Bildirimleri</h4>
                        <p className="text-xs font-medium text-slate-400 mt-0.5">Size yeni bir görev atandığında veya görev süreniz geciktiğinde bildir.</p>
                     </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                     <input 
                        type="checkbox" 
                        checked={settings.taskNotifications}
                        onChange={(e) => updateSettings({ taskNotifications: e.target.checked })}
                        className="sr-only peer" 
                     />
                     <div className="w-11 h-6 bg-slate-300 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
               </div>

               {/* 3. Issues */}
               <div className="p-5 bg-slate-50 dark:bg-slate-900/20 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-4 group">
                  <div className="flex gap-3.5 items-start">
                     <div className="w-10 h-10 bg-red-500/10 text-red-500 rounded-xl flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-5 h-5" />
                     </div>
                     <div>
                        <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">Teknik Arıza Bildirimleri</h4>
                        <p className="text-xs font-medium text-slate-400 mt-0.5">Saha ekipleri yeni bir arıza rapor ettiğinde acil bildirim gönder.</p>
                     </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                     <input 
                        type="checkbox" 
                        checked={settings.issueNotifications}
                        onChange={(e) => updateSettings({ issueNotifications: e.target.checked })}
                        className="sr-only peer" 
                     />
                     <div className="w-11 h-6 bg-slate-300 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
               </div>

               {/* 4. Daily Notes */}
               <div className="p-5 bg-slate-50 dark:bg-slate-900/20 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-4 group">
                  <div className="flex gap-3.5 items-start">
                     <div className="w-10 h-10 bg-sky-500/10 text-sky-500 rounded-xl flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                     </div>
                     <div>
                        <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">Operasyon Notu Bildirimleri</h4>
                        <p className="text-xs font-medium text-slate-400 mt-0.5">Yöneticiler veya saha ekipleri yeni bir operasyon notu paylaştığında haber ver.</p>
                     </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                     <input 
                        type="checkbox" 
                        checked={settings.noteNotifications}
                        onChange={(e) => updateSettings({ noteNotifications: e.target.checked })}
                        className="sr-only peer" 
                     />
                     <div className="w-11 h-6 bg-slate-300 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
               </div>

               {/* 5. Chime Sound */}
               <div className="p-5 bg-slate-50 dark:bg-slate-900/20 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-4 group col-span-1 md:col-span-2">
                  <div className="flex gap-3.5 items-start">
                     <div className="w-10 h-10 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center shrink-0">
                        <Volume2 className="w-5 h-5" />
                     </div>
                     <div>
                        <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">Premium Bildirim Sesi (Zil Sesi)</h4>
                        <p className="text-xs font-medium text-slate-400 mt-0.5">Bildirimler ulaştığında Web Audio API ile sentezlenen premium dijital chime zil sesini oynat.</p>
                     </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                     <input 
                        type="checkbox" 
                        checked={settings.chimeEnabled}
                        onChange={(e) => updateSettings({ chimeEnabled: e.target.checked })}
                        className="sr-only peer" 
                     />
                     <div className="w-11 h-6 bg-slate-300 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
               </div>
            </div>

            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pt-6 border-t border-[var(--border)]">
               <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Sentezleyici Zil Seslerini Test Edin:</span>
               <div className="flex flex-wrap gap-3.5 w-full xl:w-auto">
                  <Button 
                     onClick={() => sendTestNotification('default')}
                     className="px-4 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 font-extrabold text-xs gap-2 cursor-pointer shadow-sm"
                  >
                     <Volume2 className="w-4 h-4 text-indigo-500" /> Normal Ton
                  </Button>
                  <Button 
                     onClick={() => sendTestNotification('issue')}
                     className="px-4 h-11 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 font-extrabold text-xs gap-2 cursor-pointer shadow-sm border border-red-200/50 dark:border-red-900/30"
                  >
                     <AlertTriangle className="w-4 h-4 text-red-500 animate-pulse" /> Acil Arıza Tonu
                  </Button>
                  <Button 
                     onClick={() => sendTestNotification('warning30')}
                     className="px-4 h-11 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/20 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400 font-extrabold text-xs gap-2 cursor-pointer shadow-sm border border-amber-200/50 dark:border-amber-900/30"
                  >
                     <Sparkles className="w-4 h-4 text-amber-500" /> 30 Dk Kala Tonu
                  </Button>
                  <Button 
                     onClick={() => sendTestNotification('warning10')}
                     className="px-4 h-11 rounded-xl bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/20 dark:hover:bg-orange-950/40 text-orange-600 dark:text-orange-400 font-extrabold text-xs gap-2 cursor-pointer shadow-sm border border-orange-200/50 dark:border-orange-900/30"
                  >
                     <Bell className="w-4 h-4 text-orange-500" /> 10 Dk Kala Tonu
                  </Button>
               </div>
            </div>
         </div>

         {/* Gelişmiş Bildirim Filtreleme & Test Modu (Sadece Yöneticiler Görür) */}
         {isManager && (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 xl:col-span-2 shadow-sm hover:shadow-md transition-all space-y-6">
               <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
                  <div className="flex items-center gap-3.5">
                     <div className="w-12 h-12 bg-indigo-500/10 text-indigo-500 rounded-2xl flex items-center justify-center shadow-inner shrink-0">
                        <Sliders className="w-6 h-6" />
                     </div>
                     <div>
                        <h3 className="font-extrabold text-2xl tracking-tight text-[var(--foreground)]">Gelişmiş Bildirim Filtreleme & Test Modu</h3>
                        <p className="text-sm font-medium text-slate-500 mt-1">Saha bildirimlerinin kimlere ulaşacağını filtreleyin, kara listeler oluşturun veya sistemi test moduna alın.</p>
                     </div>
                  </div>
               </div>

               {/* Mode Selector */}
               <div className="p-6 bg-slate-50 dark:bg-slate-900/40 rounded-3xl border border-[var(--border)] flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-1">
                     <h4 className="font-extrabold text-base text-[var(--foreground)] flex items-center gap-2">
                        <FlaskConical className="w-5 h-5 text-indigo-500" /> Bildirim Gönderim Modu
                     </h4>
                     <p className="text-xs font-semibold text-slate-400">
                        {configMode === 'live' 
                           ? '🔴 CANLI ÇALIŞMA MODU: Bildirimler normal akışta tüm ilgili personele iletilir (Kara Liste hariç).'
                           : '🔬 TEST ÇALIŞMA MODU: Bildirimler YALNIZCA aşağıda işaretlenen "Test Grubu" hesaplarına gider. Diğer ekip üyeleri rahatsız edilmez.'
                        }
                     </p>
                  </div>
                  
                  <div className="flex bg-slate-200 dark:bg-slate-800 p-1.5 rounded-2xl shrink-0 gap-1 w-full md:w-auto">
                     <button
                        type="button"
                        onClick={() => handleSaveConfig('live', blockedUsers, testUsers)}
                        disabled={isSaving}
                        className={`flex-1 md:flex-initial px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                           configMode === 'live'
                              ? 'bg-rose-500 text-white shadow-md shadow-rose-500/10'
                              : 'text-slate-500 hover:text-[var(--foreground)]'
                        }`}
                      >
                         Canlı Mod
                      </button>
                      <button
                         type="button"
                         onClick={() => handleSaveConfig('test', blockedUsers, testUsers)}
                         disabled={isSaving}
                         className={`flex-1 md:flex-initial px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                            configMode === 'test'
                               ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/10'
                               : 'text-slate-500 hover:text-[var(--foreground)]'
                         }`}
                      >
                         Test Modu
                      </button>
                  </div>
               </div>

               {/* Dynamic Countdown Warning Minutes */}
               <div className="p-6 bg-slate-50 dark:bg-slate-900/40 rounded-3xl border border-[var(--border)] space-y-4">
                  <div className="space-y-1">
                     <h4 className="font-extrabold text-base text-[var(--foreground)] flex items-center gap-2">
                        <Sliders className="w-5 h-5 text-indigo-500" /> Operasyon & Görev Geri Sayım Uyarıları
                     </h4>
                     <p className="text-xs font-semibold text-slate-400">
                        Yaklaşan etkinlikler ve görevler için çalınacak olan geri sayım bildirim sürelerini (dakika) belirleyin veya yenilerini ekleyin.
                     </p>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 items-center">
                     {warningMinutes.sort((a, b) => a - b).map(m => (
                        <div key={m} className="inline-flex items-center gap-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 px-3.5 py-1.5 rounded-full text-xs font-black">
                           <button
                              type="button"
                              onClick={() => sendTestNotification(m >= 20 ? 'warning30' : 'warning10', m)}
                              className="hover:underline cursor-pointer bg-transparent border-none p-0 text-indigo-600 dark:text-indigo-400 font-black text-xs flex items-center gap-1 focus:outline-none"
                              title="Bu geri sayım uyarısı için test bildirimi gönder"
                           >
                              <span>{m} Dk</span>
                           </button>
                           <button 
                              type="button" 
                              onClick={() => {
                                 const updated = warningMinutes.filter(val => val !== m);
                                 handleSaveConfig(configMode, blockedUsers, testUsers, updated);
                              }}
                              disabled={isSaving}
                              className="w-4 h-4 rounded-full bg-indigo-500/20 hover:bg-indigo-500/40 flex items-center justify-center cursor-pointer transition-colors text-[10px] border-none"
                              title="Bu uyarı süresini sil"
                           >
                              ×
                           </button>
                        </div>
                     ))}
                  </div>

                  <div className="flex gap-2 max-w-sm">
                     <input 
                        type="number"
                        min="1"
                        max="1440"
                        value={newMinuteVal}
                        onChange={(e) => setNewMinuteVal(e.target.value)}
                        placeholder="Yeni dakika değeri (Örn: 15)..."
                        className="flex-1 h-10 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                     />
                     <Button
                        type="button"
                        onClick={() => {
                           const val = parseInt(newMinuteVal);
                           if (isNaN(val) || val <= 0) {
                              alert("Lütfen geçerli bir pozitif dakika girin.");
                              return;
                           }
                           if (warningMinutes.includes(val)) {
                              alert("Bu dakika uyarısı zaten mevcut.");
                              return;
                           }
                           const updated = [...warningMinutes, val];
                           handleSaveConfig(configMode, blockedUsers, testUsers, updated);
                           setNewMinuteVal('');
                        }}
                        disabled={isSaving}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs px-5 rounded-xl cursor-pointer"
                     >
                        Ekle
                     </Button>
                  </div>
               </div>

               {/* Multiselect Lists */}
               <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                  {/* Column 1: Kara Liste (Blocked Users) */}
                  <div className="space-y-4">
                     <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <span className="text-xs font-black text-rose-500 uppercase tracking-widest flex items-center gap-1.5 shrink-0">
                           <UserX className="w-4 h-4" /> ⛔ BİLDİRİM ENGELLE (KARA LİSTE)
                        </span>
                        <div className="relative w-full sm:w-60">
                           <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                           <input 
                              type="text" 
                              value={blacklistSearch}
                              onChange={(e) => setBlacklistSearch(e.target.value)}
                              placeholder="Kara listede personel ara..." 
                              className="w-full h-8.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-full pl-9 pr-4 text-[11px] font-medium focus:ring-1 focus:ring-rose-500 focus:outline-none"
                           />
                        </div>
                     </div>

                     <div className="border border-[var(--border)] rounded-2xl overflow-hidden divide-y divide-[var(--border)] max-h-[250px] overflow-y-auto pr-1">
                        {profiles
                           .filter(p => p.full_name.toLowerCase().includes(blacklistSearch.toLowerCase()))
                           .map(profile => {
                              const isBlocked = blockedUsers.includes(profile.id);
                              return (
                                 <label 
                                    key={`block-${profile.id}`} 
                                    className={`flex items-center justify-between p-3.5 cursor-pointer transition-all hover:bg-slate-50 dark:hover:bg-slate-950/20 select-none ${
                                       isBlocked ? 'bg-red-500/5 dark:bg-red-950/5' : ''
                                    }`}
                                 >
                                    <div className="flex items-center gap-3">
                                       <input 
                                          type="checkbox"
                                          checked={isBlocked}
                                          onChange={() => {
                                             const newBlocked = isBlocked 
                                                ? blockedUsers.filter(id => id !== profile.id)
                                                : [...blockedUsers, profile.id];
                                             handleSaveConfig(configMode, newBlocked, testUsers);
                                          }}
                                          disabled={isSaving}
                                          className="w-4.5 h-4.5 text-rose-500 border-[var(--border)] rounded-lg focus:ring-rose-500 cursor-pointer"
                                       />
                                       <div>
                                          <h4 className="font-extrabold text-xs text-slate-800 dark:text-slate-200">{profile.full_name}</h4>
                                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mt-0.5">{profile.role === 'Asistan' ? 'Ekip Personeli' : profile.role}</p>
                                       </div>
                                    </div>
                                    {isBlocked && (
                                       <span className="text-[9px] font-black text-rose-600 bg-rose-500/10 px-2 py-0.5 rounded-md uppercase tracking-wide">
                                          ENGELLENDİ
                                       </span>
                                    )}
                                 </label>
                              );
                           })}
                        {profiles.filter(p => p.full_name.toLowerCase().includes(blacklistSearch.toLowerCase())).length === 0 && (
                           <div className="p-8 text-center text-xs font-bold text-slate-400 italic">Eşleşen personel bulunamadı.</div>
                        )}
                     </div>
                  </div>

                  {/* Column 2: Test Grubu (Test Users) */}
                  <div className="space-y-4">
                     <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <span className="text-xs font-black text-indigo-500 uppercase tracking-widest flex items-center gap-1.5 shrink-0">
                           <FlaskConical className="w-4 h-4" /> 🧪 TEST GRUBU HESAPLARI
                        </span>
                        <div className="relative w-full sm:w-60">
                           <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                           <input 
                              type="text" 
                              value={testlistSearch}
                              onChange={(e) => setTestlistSearch(e.target.value)}
                              placeholder="Test grubunda personel ara..." 
                              className="w-full h-8.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-full pl-9 pr-4 text-[11px] font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                           />
                        </div>
                     </div>

                     <div className="border border-[var(--border)] rounded-2xl overflow-hidden divide-y divide-[var(--border)] max-h-[250px] overflow-y-auto pr-1">
                        {profiles
                           .filter(p => p.full_name.toLowerCase().includes(testlistSearch.toLowerCase()))
                           .map(profile => {
                              const isTestUser = testUsers.includes(profile.id);
                              return (
                                 <label 
                                    key={`test-${profile.id}`} 
                                    className={`flex items-center justify-between p-3.5 cursor-pointer transition-all hover:bg-slate-50 dark:hover:bg-slate-950/20 select-none ${
                                       isTestUser ? 'bg-indigo-500/5 dark:bg-indigo-950/5' : ''
                                    }`}
                                 >
                                    <div className="flex items-center gap-3">
                                       <input 
                                          type="checkbox"
                                          checked={isTestUser}
                                          onChange={() => {
                                             const newTest = isTestUser 
                                                ? testUsers.filter(id => id !== profile.id)
                                                : [...testUsers, profile.id];
                                             handleSaveConfig(configMode, blockedUsers, newTest);
                                          }}
                                          disabled={isSaving}
                                          className="w-4.5 h-4.5 text-indigo-600 border-[var(--border)] rounded-lg focus:ring-indigo-500 cursor-pointer"
                                       />
                                       <div>
                                          <h4 className="font-extrabold text-xs text-slate-800 dark:text-slate-200">{profile.full_name}</h4>
                                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mt-0.5">{profile.role === 'Asistan' ? 'Ekip Personeli' : profile.role}</p>
                                       </div>
                                    </div>
                                    {isTestUser && (
                                       <span className="text-[9px] font-black text-indigo-600 bg-indigo-500/10 px-2 py-0.5 rounded-md uppercase tracking-wide">
                                          TEST HESABI
                                       </span>
                                    )}
                                 </label>
                              );
                           })}
                        {profiles.filter(p => p.full_name.toLowerCase().includes(testlistSearch.toLowerCase())).length === 0 && (
                           <div className="p-8 text-center text-xs font-bold text-slate-400 italic">Eşleşen personel bulunamadı.</div>
                        )}
                     </div>
                  </div>
               </div>
            </div>
         )}

         {/* Saha Ekibine Uzaktan Bildirim Gönder (Broadcast) */}
         <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 xl:col-span-2 shadow-sm hover:shadow-md transition-all space-y-6">
            <div className="flex items-center gap-3.5 border-b border-[var(--border)] pb-6">
               <div className="w-12 h-12 bg-rose-500/10 text-rose-500 rounded-2xl flex items-center justify-center shadow-inner shrink-0 animate-pulse">
                  <Radio className="w-6 h-6 animate-pulse" />
               </div>
               <div>
                  <h3 className="font-extrabold text-2xl tracking-tight text-[var(--foreground)]">Saha Ekibine Uzaktan Bildirim Gönder (Broadcast)</h3>
                  <p className="text-sm font-medium text-slate-500 mt-1">Sistemdeki tüm kayıtlı hesaplara gerçek zamanlı test ve uyarı bildirim sinyalleri gönderin.</p>
               </div>
            </div>

            {/* Tüm Ekip Yayını Panel */}
            <div className="p-6 bg-rose-500/5 border border-rose-500/20 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
               <div>
                  <h4 className="font-extrabold text-base text-rose-600 dark:text-rose-400 flex items-center gap-2">
                     <Radio className="w-4 h-4 text-rose-500" /> Tüm Ekibe Aynı Anda Bildirim Gönder
                  </h4>
                  <p className="text-xs font-medium text-slate-400 mt-1">Uygulaması açık olan tüm aktif personelin cihazlarında anında seçilen ses tonuyla bildirim tetiklenir.</p>
               </div>
               <div className="flex flex-wrap gap-2.5 shrink-0">
                  <Button 
                     onClick={() => {
                        sendBroadcastNotification('all', 'default');
                        alert('Tüm ekibe "Normal Ton" test bildirimi gönderildi.');
                     }}
                     className="px-4 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 font-bold text-xs gap-1.5 cursor-pointer shadow-sm border border-[var(--border)]"
                  >
                     <Volume2 className="w-3.5 h-3.5 text-indigo-500" /> Normal Ton
                  </Button>
                  <Button 
                     onClick={() => {
                        sendBroadcastNotification('all', 'issue');
                        alert('Tüm ekibe acil "Arıza Sireni" uyarısı gönderildi.');
                     }}
                     className="px-4 h-10 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 font-bold text-xs gap-1.5 cursor-pointer shadow-sm border border-red-200/50 dark:border-red-900/30"
                  >
                     <AlertTriangle className="w-3.5 h-3.5 text-red-500 animate-pulse" /> Arıza Sireni
                  </Button>
                  <Button 
                     onClick={() => {
                        sendBroadcastNotification('all', 'warning30');
                        alert('Tüm ekibe "30 Dk Kala" hazırlık bildirimi gönderildi.');
                     }}
                     className="px-4 h-10 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/20 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400 font-bold text-xs gap-1.5 cursor-pointer shadow-sm border border-amber-200/50 dark:border-amber-900/30"
                  >
                     <Sparkles className="w-3.5 h-3.5 text-amber-500" /> 30 Dk Tonu
                  </Button>
                  <Button 
                     onClick={() => {
                        sendBroadcastNotification('all', 'warning10');
                        alert('Tüm ekibe "10 Dk Kala" kritik görevi tamamlama uyarısı gönderildi.');
                     }}
                     className="px-4 h-10 rounded-xl bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/20 dark:hover:bg-orange-950/40 text-orange-600 dark:text-orange-400 font-bold text-xs gap-1.5 cursor-pointer shadow-sm border border-orange-200/50 dark:border-orange-900/30"
                  >
                     <Bell className="w-3.5 h-3.5 text-orange-500 animate-bounce-subtle" /> 10 Dk Tonu
                  </Button>
               </div>
            </div>

            {/* Bireysel Kullanıcı Listesi Taraması */}
            <div className="space-y-4 pt-4">
               <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <span className="text-xs font-black text-slate-400 uppercase tracking-widest animate-pulse flex items-center gap-1.5">
                     <Radio className="w-3.5 h-3.5 text-rose-500" /> Kayıtlı Hesap Listesi ({profiles.length})
                  </span>
                  {/* Search input */}
                  <div className="relative w-full sm:w-72">
                     <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                     <input 
                        type="text" 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Personel ara..." 
                        className="w-full h-10 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-full pl-10 pr-4 text-xs font-medium focus:ring-1 focus:ring-primary focus:outline-none"
                     />
                  </div>
               </div>

               <div className="border border-[var(--border)] rounded-2xl overflow-hidden divide-y divide-[var(--border)] max-h-[350px] overflow-y-auto pr-1">
                  {profiles
                     .filter(p => p.full_name.toLowerCase().includes(searchTerm.toLowerCase()))
                     .map(profile => {
                        const getInitials = (name: string) => {
                           if (!name) return '??';
                           return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
                        };
                        return (
                           <div key={profile.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4 hover:bg-slate-50 dark:hover:bg-slate-950/20 transition-all group">
                              <div className="flex items-center gap-3">
                                 <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-primary shadow-inner border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
                                    {profile.avatar_url ? (
                                       <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full rounded-full object-cover" />
                                    ) : (
                                       <div className="text-xs font-black uppercase text-primary">{getInitials(profile.full_name)}</div>
                                    )}
                                 </div>
                                 <div>
                                    <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">{profile.full_name} {profile.id === user?.id && <span className="text-[10px] font-bold text-slate-400">(Siz)</span>}</h4>
                                    <p className="text-[10px] font-black text-primary uppercase tracking-widest mt-0.5">{profile.role === 'Asistan' ? 'Ekip Personeli' : profile.role}</p>
                                 </div>
                              </div>

                              {/* Action buttons for each user */}
                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                 <button 
                                    onClick={() => {
                                       sendBroadcastNotification(profile.id, 'default');
                                       alert(`"${profile.full_name}" kullanıcısına "Normal Ton" test bildirimi gönderildi.`);
                                    }}
                                    className="w-9 h-9 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg flex items-center justify-center transition-all cursor-pointer border border-[var(--border)] shadow-sm"
                                    title="Normal Ton Gönder"
                                 >
                                    <Volume2 className="w-4 h-4 text-indigo-500" />
                                 </button>
                                 <button 
                                    onClick={() => {
                                       sendBroadcastNotification(profile.id, 'issue');
                                       alert(`"${profile.full_name}" kullanıcısına acil "Arıza Sireni" uyarısı gönderildi.`);
                                    }}
                                    className="w-9 h-9 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 rounded-lg flex items-center justify-center transition-all cursor-pointer border border-red-200/40 dark:border-red-900/30 shadow-sm"
                                    title="Arıza Sireni Gönder"
                                 >
                                    <AlertTriangle className="w-4 h-4 text-red-500 animate-pulse" />
                                 </button>
                                 <button 
                                    onClick={() => {
                                       sendBroadcastNotification(profile.id, 'warning30');
                                       alert(`"${profile.full_name}" kullanıcısına "30 Dk Kala" uyarısı gönderildi.`);
                                    }}
                                    className="w-9 h-9 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/20 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-lg flex items-center justify-center transition-all cursor-pointer border border-amber-200/40 dark:border-amber-900/30 shadow-sm"
                                    title="30 Dk Kala Tonu Gönder"
                                 >
                                    <Sparkles className="w-4 h-4 text-amber-500" />
                                 </button>
                                 <button 
                                    onClick={() => {
                                       sendBroadcastNotification(profile.id, 'warning10');
                                       alert(`"${profile.full_name}" kullanıcısına "10 Dk Kala" uyarısı gönderildi.`);
                                    }}
                                    className="w-9 h-9 bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/20 dark:hover:bg-orange-950/40 text-orange-600 dark:text-orange-400 rounded-lg flex items-center justify-center transition-all cursor-pointer border border-orange-200/40 dark:border-orange-900/30 shadow-sm"
                                    title="10 Dk Kala Tonu Gönder"
                                 >
                                    <Bell className="w-4 h-4 text-orange-500" />
                                 </button>
                              </div>
                           </div>
                        );
                     })}
                  {profiles.filter(p => p.full_name.toLowerCase().includes(searchTerm.toLowerCase())).length === 0 && (
                     <div className="p-8 text-center text-xs font-bold text-slate-400 italic">Eşleşen personel bulunamadı.</div>
                  )}
               </div>
            </div>
         </div>
      </div>
    </div>
  );
}
