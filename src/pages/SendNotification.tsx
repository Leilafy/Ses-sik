import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Bell, Send, ShieldAlert, AlertTriangle, Sparkles, Volume2 } from 'lucide-react';

export function SendNotification() {
  const { user } = useAuth();
  const { sendBroadcastNotification } = useNotifications();
  const [profiles, setProfiles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastType, setBroadcastType] = useState<'default' | 'issue' | 'warning30' | 'warning10'>('default');
  const [broadcastTarget, setBroadcastTarget] = useState<'all' | 'custom'>('all');
  const [broadcastAssigneeIds, setBroadcastAssigneeIds] = useState<string[]>([]);
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  useEffect(() => {
    const fetchProfiles = async () => {
      try {
        const { data, error } = await supabase.from('profiles').select('*');
        if (error) throw error;
        setProfiles(data || []);
      } catch (err) {
        console.error("Profil listesi yüklenirken hata:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfiles();
  }, []);

  const isManager = user?.role !== 'Ekip Personeli';

  const staffUsers = profiles
    .filter(u =>
      (u.role === 'Ekip Personeli' ||
        u.role === 'Asistan' ||
        u.role === 'Ses & Işık Müdürü' ||
        u.role === 'Ses & Işık Müdür Yardımcısı' ||
        u.role === 'Sahne Müdürü') &&
      u.active !== false
    )
    .sort((a, b) => a.full_name.localeCompare(b.full_name, 'tr'));

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastBody.trim()) {
      alert("Lütfen başlık ve içerik girin.");
      return;
    }

    if (broadcastTarget === 'custom' && broadcastAssigneeIds.length === 0) {
      alert("Lütfen en az bir personel seçin.");
      return;
    }

    setIsBroadcasting(true);
    try {
      if (broadcastTarget === 'all') {
        await sendBroadcastNotification('all', broadcastType, broadcastTitle.trim(), broadcastBody.trim());
      } else {
        // Send individually to all selected staff
        for (const targetUid of broadcastAssigneeIds) {
          await sendBroadcastNotification(targetUid, broadcastType, broadcastTitle.trim(), broadcastBody.trim());
        }
      }
      setBroadcastTitle('');
      setBroadcastBody('');
      setBroadcastType('default');
      setBroadcastAssigneeIds([]);
      setBroadcastTarget('all');
      alert("Bildirim başarıyla gönderildi.");
    } catch (err) {
      console.error("Bildirim gönderme hatası:", err);
      alert("Bildirim gönderilirken bir hata oluştu.");
    } finally {
      setIsBroadcasting(false);
    }
  };

  if (!isManager) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <ShieldAlert className="w-16 h-16 text-rose-500 animate-pulse" />
        <h2 className="text-2xl font-black text-[var(--foreground)]">Yetkisiz Erişim</h2>
        <p className="text-sm font-medium text-slate-500 max-w-sm text-center">
          Bu sayfaya sadece yönetici ve sahne amirleri erişebilir.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-[var(--border)] pb-6">
        <div className="w-14 h-14 bg-indigo-500/10 text-indigo-500 rounded-2xl flex items-center justify-center shadow-inner shrink-0">
          <Bell className="w-7 h-7 animate-bounce" />
        </div>
        <div>
          <h1 className="font-extrabold text-3xl tracking-tight text-[var(--foreground)]">Personel Bildirim Merkezi</h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Sahadaki ekibe anlık duyuru veya arıza alarmları gönderin. Hem aktif sekmelere hem de çevrimdışı mobil cihazlara ulaşır.
          </p>
        </div>
      </div>

      {/* Main card */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-10 -left-10 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl"></div>

        <form onSubmit={handleSendNotification} className="space-y-6 relative z-10">
          {/* Target Audience */}
          <div className="space-y-2">
            <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">Hedef Kitle</label>
            <div className="flex gap-4 max-w-md p-1.5 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setBroadcastTarget('all')}
                className={`flex-1 py-3 text-xs font-black rounded-xl transition-all cursor-pointer ${broadcastTarget === 'all' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
              >
                Tüm Ekip (Broadcast)
              </button>
              <button
                type="button"
                onClick={() => setBroadcastTarget('custom')}
                className={`flex-1 py-3 text-xs font-black rounded-xl transition-all cursor-pointer ${broadcastTarget === 'custom' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
              >
                Personel Seç
              </button>
            </div>
          </div>

          {/* Multiselect Checkbox list */}
          {broadcastTarget === 'custom' && (
            <div className="space-y-3 animate-in fade-in slide-in-from-top-3 duration-300">
              <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                Bildirim Gönderilecek Personeller ({broadcastAssigneeIds.length} Seçildi)
              </label>
              {isLoading ? (
                <div className="text-center py-6 text-xs text-slate-400 font-bold animate-pulse">Yükleniyor...</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 p-5 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-[var(--border)] max-h-72 overflow-y-auto">
                  {staffUsers.map(u => {
                    const isSelected = broadcastAssigneeIds.includes(u.id);
                    return (
                      <label key={u.id} className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${isSelected ? 'bg-indigo-500/10 border-indigo-500 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'}`}>
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={isSelected}
                          onChange={() => {
                            const newIds = isSelected
                              ? broadcastAssigneeIds.filter((id: string) => id !== u.id)
                              : [...broadcastAssigneeIds, u.id];
                            setBroadcastAssigneeIds(newIds);
                          }}
                        />
                        <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${isSelected ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'}`}>
                          {isSelected && <div className="w-2.5 h-2.5 bg-white rounded-full" />}
                        </div>
                        <div className="flex flex-col min-w-0">
                           <span className="text-xs font-extrabold truncate text-[var(--foreground)]">{u.full_name}</span>
                           <span className="text-[9px] font-medium text-slate-400 truncate">{u.role === 'Asistan' ? 'Ekip Personeli' : u.role}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Title & Body */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1 space-y-2">
              <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">Bildirim Tonu & Öncelik</label>
              <div className="space-y-2">
                {[
                  { value: 'default', label: 'Normal Ton', icon: Volume2, color: 'text-indigo-500 bg-indigo-500/10' },
                  { value: 'issue', label: '🚨 Acil Arıza Alarmı', icon: AlertTriangle, color: 'text-red-500 bg-red-500/10' },
                  { value: 'warning30', label: '🎸 Geri Sayım (30 Dk)', icon: Sparkles, color: 'text-amber-500 bg-amber-500/10' },
                  { value: 'warning10', label: '⚠️ Kritik Geri Sayım (10 Dk)', icon: Bell, color: 'text-orange-500 bg-orange-500/10' },
                ].map(item => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setBroadcastType(item.value as any)}
                    className={`w-full p-3.5 rounded-xl border text-left font-black text-xs flex items-center gap-3 transition-all cursor-pointer ${broadcastType === item.value ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900/80'}`}
                  >
                    <item.icon className={`w-4 h-4 ${broadcastType === item.value ? 'text-white' : item.color.split(' ')[0]}`} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-2 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">Bildirim Başlığı</label>
                <Input
                  required
                  placeholder="Önemli Duyuru, Toplantı Saati vb..."
                  value={broadcastTitle}
                  onChange={e => setBroadcastTitle(e.target.value)}
                  className="h-12 text-sm font-bold border-2 border-slate-200 dark:border-slate-700 focus-visible:ring-0 focus-visible:border-indigo-500 !bg-white dark:!bg-slate-800 !text-slate-900 dark:!text-slate-50 rounded-2xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">Bildirim İçeriği</label>
                <textarea
                  required
                  placeholder="Sahadaki ekibe iletilecek mesajı girin..."
                  value={broadcastBody}
                  onChange={e => setBroadcastBody(e.target.value)}
                  className="w-full h-36 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-4 text-sm font-semibold text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
                />
              </div>
            </div>
          </div>

          {/* Action Button */}
          <div className="pt-4 border-t border-[var(--border)] flex justify-end">
            <Button
              type="submit"
              disabled={isBroadcasting}
              className="px-8 h-13 rounded-2xl font-black text-sm shadow-xl shadow-indigo-600/20 bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              {isBroadcasting ? 'Bildirimler Gönderiliyor...' : 'Yayınla (Tüm Cihazlara)'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
