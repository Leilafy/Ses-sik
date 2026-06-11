import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { StatCard } from '../components/dashboard/StatCard';
import { Target, CheckCircle2, AlertCircle, Clock, Plus, Timer, Users, Zap, MessageSquare, ChevronRight, AlertOctagon, Play, DownloadCloud, Trash2, MapPin, Edit2, Send, MessageCircle, Settings, Bell, Activity } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Link } from 'react-router-dom';

export function Dashboard() {
  const { user } = useAuth();
  const { sendBroadcastNotification } = useNotifications();
  const [shifts, setShifts] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [allEvents, setAllEvents] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [currentWeekCycle, setCurrentWeekCycle] = useState<number>(1);
  const [issues, setIssues] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dailyNote, setDailyNote] = useState('');
  const [dailyNotes, setDailyNotes] = useState<any[]>([]);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [isNoteSaving, setIsNoteSaving] = useState(false);
  const [isRainy, setIsRainy] = useState(false);
  const [lastClickedStaff, setLastClickedStaff] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('last_clicked_staff');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.warn("localStorage is not accessible:", e);
      return [];
    }
  });

  const [quickTask, setQuickTask] = useState({ title: '', targetTime: '', assigneeIds: [] as string[], priority: 'Normal' });
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskFilter, setTaskFilter] = useState('Tümü');

  // Broadcast states
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastType, setBroadcastType] = useState<'default' | 'issue' | 'warning30' | 'warning10'>('default');
  const [broadcastTarget, setBroadcastTarget] = useState<'all' | 'custom'>('all');
  const [broadcastAssigneeIds, setBroadcastAssigneeIds] = useState<string[]>([]);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const isManager = user?.role !== 'Ekip Personeli';

  // Live Chat States
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [isChatSettingsOpen, setIsChatSettingsOpen] = useState(false);

  useEffect(() => {
    fetchData();

    // Set up real-time subscriptions
    const dashboardFeed = supabase
      .channel('dashboard-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shifts' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'areas' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'issue_reports' }, () => fetchData())
      .subscribe();

    // Fallback: Auto-refresh every 10 seconds if Realtime fails
    const autoRefresh = setInterval(() => {
      fetchData();
    }, 10000);

    return () => {
      supabase.removeChannel(dashboardFeed);
      clearInterval(autoRefresh);
    };
  }, []);

  // Live Chat Realtime Subscription & Fetch
  useEffect(() => {
     if (user?.id) {
        fetchChatMessages();

        // Subscribe to real-time chat changes
        const chatChannel = supabase
           .channel('operation-chat-dashboard')
           .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'operation_chat' },
              () => {
                 fetchChatMessages();
              }
           )
           .subscribe();

        return () => {
           supabase.removeChannel(chatChannel);
        };
     }
  }, [user?.id]);

  const fetchChatMessages = async () => {
     const { data, error } = await supabase
        .from('operation_chat')
        .select('*')
        .order('created_at', { ascending: true });
     
     if (error) {
        console.error("Error fetching chat messages:", error.message);
     } else if (data) {
        setChatMessages(data);
     }
  };

  const handleSendChatMessage = async (e?: React.FormEvent) => {
     if (e) e.preventDefault();
     if (!user || !chatInput.trim()) return;

     const messageText = chatInput.trim();
     setChatInput(''); // snappy UI

     // Optimistic UI update
     const tempId = `temp-${Date.now()}`;
     const optimisticMessage = {
        id: tempId,
        created_at: new Date().toISOString(),
        sender_id: user.id,
        message: messageText
     };
     setChatMessages(prev => [...prev, optimisticMessage]);

     const { error } = await supabase.from('operation_chat').insert({
        sender_id: user.id,
        message: messageText
     });

     if (error) {
        alert("Mesaj gönderilemedi: " + error.message);
        // Roll back on error
        setChatMessages(prev => prev.filter(m => m.id !== tempId));
     } else {
        fetchChatMessages();
     }
  };

  const handleClearChat = async () => {
     if (!confirm("Tüm canlı sohbet geçmişini silmek istediğinize emin misiniz? Bu işlem geri alınamaz!")) return;
     
     const { error } = await supabase
        .from('operation_chat')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // Deletes all rows

     if (error) {
        alert("Sohbet temizlenemedi: " + error.message);
     } else {
        alert("Sohbet geçmişi temizlendi.");
        setIsChatSettingsOpen(false);
        fetchChatMessages();
     }
  };

  // Auto scroll to bottom
  useEffect(() => {
     if (isChatOpen) {
        setTimeout(() => {
           messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
     }
  }, [chatMessages, isChatOpen]);

  const fetchData = async () => {
    try {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
      const todayDay = now.getDay();

      // Week Cycle Calculation
      const refDate = new Date('2024-01-01');
      refDate.setHours(0, 0, 0, 0);
      const nowCopy = new Date(now);
      nowCopy.setHours(0, 0, 0, 0);
      const dayDiff = Math.floor((nowCopy.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
      const weeksSinceRef = Math.floor(dayDiff / 7);
      const cycle = (weeksSinceRef % 2) === 0 ? 1 : 2;
      setCurrentWeekCycle(cycle);

      const { data: shiftList } = await supabase.from('shifts').select('*').eq('date', todayStr);
      const { data: taskList } = await supabase.from('tasks').select('*');
      const { data: profileList } = await supabase.from('profiles').select('*');
      const { data: eventList } = await supabase.from('events').select('*');
      const { data: areaList } = await supabase.from('areas').select('*');
      const { data: issueList } = await supabase.from('issue_reports').select('*').neq('status', 'Closed');

      const mappedEventList = eventList?.map(e => ({
        ...e,
        area_id: e.area_id || 'genel-alan'
      })) || [];

      const mappedTaskList = taskList?.map(t => ({
        ...t,
        area_id: t.area_id || 'genel-alan'
      })) || [];

      if (shiftList) setShifts(shiftList);
      if (areaList) setAreas([...areaList, { id: 'genel-alan', name: 'Genel Alan', active: true }]);
      if (profileList) setProfiles(profileList);
      if (issueList) setIssues(issueList.filter(i => i.event_id));
      if (eventList) setAllEvents(mappedEventList);

      // Fetch Daily Notes List
      const { data: notesData } = await supabase.from('daily_notes').select('*').eq('date', todayStr).order('created_at', { ascending: false });
      if (notesData) setDailyNotes(notesData);

      // Check Weather (Open-Meteo)
      try {
        const weatherRes = await fetch('https://api.open-meteo.com/v1/forecast?latitude=36.62&longitude=29.11&hourly=precipitation_probability&forecast_days=1');
        const weatherData = await weatherRes.json();
        const currentHour = now.getHours();
        const prob = weatherData.hourly.precipitation_probability[currentHour];
        const probNext = weatherData.hourly.precipitation_probability[currentHour + 1] || 0;
        setIsRainy(prob > 20 || probNext > 20); // 20% threshold
      } catch (e) { console.error("Weather fetch error", e); }

      // 1. Filter events for today (respecting 2-week cycle)
      if (mappedEventList) {
        const todayEvents = mappedEventList.filter(e => {
          if (e.is_standard) {
            return e.day_of_week === todayDay && (e.week_cycle === 0 || e.week_cycle === cycle);
          } else {
            return e.date === todayStr;
          }
        });
        const sortedEvents = todayEvents.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
        setEvents(sortedEvents);
      }

      // 2. Filter tasks for today's shifts and today's events
      if (mappedTaskList) {
        const shiftIds = shiftList?.map(s => s.id) || [];

        const filteredTasks = mappedTaskList.filter(t => {
          // Case 1: Task is linked to a shift active today
          if (t.shift_id && shiftIds.includes(t.shift_id)) return true;

          // Case 2: Task is linked to an event happening today
          if (t.event_id && mappedEventList) {
            const event = mappedEventList.find(e => e.id === t.event_id);
            if (event) {
              if (event.is_standard) {
                return event.day_of_week === todayDay && (event.week_cycle === 0 || event.week_cycle === cycle);
              } else {
                return event.date === todayStr;
              }
            }
          }

          // Case 3: Task is a standalone extra task created today
          if (!t.shift_id && !t.event_id) {
            return t.created_at?.startsWith(todayStr);
          }

          return false;
        });

        setTasks(filteredTasks);
      }

    } catch (err) {
      console.error("Dashboard data fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStaffClick = (staffId: string) => {
    const newOrder = [staffId, ...lastClickedStaff.filter(id => id !== staffId)];
    setLastClickedStaff(newOrder);
    try {
      localStorage.setItem('last_clicked_staff', JSON.stringify(newOrder));
    } catch (e) {
      console.warn("localStorage setItem failed:", e);
    }
  };

  const staffUsers = profiles
    .filter(u =>
      (u.role === 'Ekip Personeli' ||
        u.role === 'Asistan' ||
        u.role === 'Ses & Işık Müdürü' ||
        u.role === 'Ses & Işık Müdür Yardımcısı' ||
        u.role === 'Sahne Müdürü') &&
      u.active !== false
    )
    .sort((a, b) => {
      const indexA = lastClickedStaff.indexOf(a.id);
      const indexB = lastClickedStaff.indexOf(b.id);
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.status === 'Done').length;
  const now = new Date();
  const currentTimeStr = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');

  const delayedTasks = tasks.filter(t => {
    if (t.status === 'Done') return false;
    if (t.status === 'Incomplete') return false;
    if (t.status === 'Delayed') return true;
    if (t.target_time && t.target_time < currentTimeStr) return true;
    return false;
  }).length;
  const activeTasks = tasks.filter(t => t.status === 'InProgress').length;

  const tasksWithNotes = tasks.filter(t => t.description && t.description.trim() !== '');

  const handleSaveDailyNote = async () => {
    if (!user || !dailyNote.trim()) return;
    setIsNoteSaving(true);
    const todayStr = new Date().toISOString().split('T')[0];
    const { error } = await supabase.from('daily_notes').insert({
      date: todayStr,
      content: dailyNote,
      created_by: user.id
    });

    if (error) {
      alert("Not kaydedilemedi: " + error.message);
    } else {
      setDailyNote('');
      alert("Genel operasyon notu yayınlandı.");
      fetchData();
    }
    setIsNoteSaving(false);
  };

  const handleDeleteDailyNote = async (noteId: string) => {
    if (!confirm("Bu operasyon notunu silmek istediğinize emin misiniz?")) return;
    setIsNoteSaving(true);
    const { error } = await supabase.from('daily_notes').delete().eq('id', noteId);

    if (error) alert("Not silinemedi: " + error.message);
    else {
      alert("Operasyon notu silindi.");
      fetchData();
    }
    setIsNoteSaving(false);
  };

  const handleUpdateDailyNote = async (noteId: string) => {
    if (!editingNoteText.trim()) return;
    setIsNoteSaving(true);
    const { error } = await supabase.from('daily_notes').update({ content: editingNoteText }).eq('id', noteId);

    if (error) {
      alert("Not güncellenemedi: " + error.message);
    } else {
      setEditingNoteId(null);
      alert("Operasyon notu güncellendi.");
      fetchData();
    }
    setIsNoteSaving(false);
  };

  const handleUpdateTaskStatus = async (taskId: string, newStatus: string) => {
    const { error } = await supabase.from('tasks').update({ status: newStatus }).eq('id', taskId);
    if (error) {
      alert("Görev güncellenemedi: " + error.message);
    } else {
      fetchData();
    }
  };

  const handleCreateFastTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quickTask.assigneeIds.length === 0) { alert("Lütfen en az bir personel seçin"); return; }

    const insertPayloads: any[] = [];

    for (const uid of quickTask.assigneeIds) {
      // Find if this staff has a shift today
      const staffShift = shifts.find(s => s.assignees?.includes(uid));

      if (!staffShift) {
        console.warn(`Personel ID ${uid} için bugün vardiya bulunamadı, görev yine de oluşturuluyor...`);
      }

      insertPayloads.push({
        shift_id: staffShift?.id || null,
        title: quickTask.title,
        status: 'Todo',
        target_time: quickTask.targetTime || new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        priority: quickTask.priority,
        assignee_id: uid,
        created_by: user?.id || null
      });
    }

    const { error } = await supabase.from('tasks').insert(insertPayloads);

    if (error) {
      alert("Görev oluşturma hatası: " + error.message);
    } else {
      setQuickTask({ title: '', targetTime: '', assigneeIds: [], priority: 'Normal' });
      fetchData();
    }
  };

  const handleSendBroadcastNotification = async (e: React.FormEvent) => {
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

  const getEventStatusColor = (eventTime: string) => {
    if (!eventTime) return 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800';

    const now = new Date();
    const nowTotal = now.getHours() * 60 + now.getMinutes();
    const [evH, evM] = eventTime.split(':').map(Number);
    const evTotal = evH * 60 + evM;
    const diff = evTotal - nowTotal;

    if (diff <= 0) return 'bg-green-500 border-green-600 text-white'; // Başladı
    if (diff <= 30) return 'bg-red-500 border-red-600 text-white animate-pulse'; // Son 30 dk
    if (diff <= 60) return 'bg-amber-500 border-amber-600 text-white'; // Son 60 dk

    return 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'; // Normal
  };

  if (isLoading) return <div className="p-8 text-slate-500 font-bold animate-pulse">Operasyon verileri yükleniyor...</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">XO Ses Işık Operasyon Yönetim</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium">Bütün birimlerin canlı görev akışı ve personel performansı.</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
          <Link to="/my-shift" className="flex-1 sm:flex-initial">
            <Button className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl shadow-md shadow-indigo-600/10 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer h-11 border border-indigo-600/20">
              <Clock className="w-4 h-4" /> Vardiyam
            </Button>
          </Link>
          <Link to="/past-operations" className="flex-1 sm:flex-initial">
            <Button className="w-full sm:w-auto flex items-center justify-center gap-2 bg-primary hover:bg-primary/95 text-white font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl shadow-md shadow-primary/10 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer h-11 border border-primary/20">
              <Activity className="w-4 h-4" /> Operasyon Detayları
            </Button>
          </Link>
          <div className="font-black text-sm sm:text-base md:text-lg bg-slate-100 dark:bg-slate-800 px-4 py-2.5 rounded-xl text-slate-900 dark:text-white tracking-tighter shadow-sm whitespace-nowrap h-11 flex items-center justify-center">
            {new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Toplam Görev" 
          value={totalTasks} 
          icon={<Target className="w-6 h-6 text-indigo-500" />} 
          trend="Bugün" 
          trendUp 
          onClick={() => { setTaskFilter('Tümü'); setIsTaskModalOpen(true); }}
        />
        <StatCard 
          title="Tamamlanan" 
          value={completedTasks} 
          icon={<CheckCircle2 className="w-6 h-6 text-green-500" />} 
          trend={`${totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0}% Başarı`} 
          trendUp 
          onClick={() => { setTaskFilter('Done'); setIsTaskModalOpen(true); }}
        />
        <StatCard 
          title="Aktif İşlemde" 
          value={activeTasks} 
          icon={<Timer className="w-6 h-6 text-amber-500" />} 
          trend="Sahada Çalışılıyor" 
          trendUp 
          onClick={() => { setTaskFilter('InProgress'); setIsTaskModalOpen(true); }}
        />
        <StatCard 
          title="Geciken Kritik" 
          value={delayedTasks} 
          icon={<AlertCircle className="w-6 h-6 text-red-500 dark:text-red-400" />} 
          trend={delayedTasks > 0 ? 'Müdahale Gerekli' : 'Sorun Yok'} 
          trendUp={false} 
          onClick={() => { setTaskFilter('Delayed'); setIsTaskModalOpen(true); }}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 flex flex-col gap-6">
          {/* ACİL ARIZA BİLDİRİM PANELİ */}
          {issues.length > 0 && (
            <div className={`border-2 rounded-[2rem] p-6 shadow-xl animate-in zoom-in-95 duration-500 relative overflow-hidden ${issues.some(i => i.status === 'Open')
              ? 'bg-red-50 dark:bg-red-900/10 border-red-500 shadow-red-500/10'
              : 'bg-amber-50 dark:bg-amber-900/10 border-amber-500 shadow-amber-500/10'
              }`}>
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <AlertOctagon className={`w-24 h-24 ${issues.some(i => i.status === 'Open') ? 'text-red-500' : 'text-amber-500'}`} />
              </div>
              <div className="flex items-center gap-3 mb-6">
                <div className={`${issues.some(i => i.status === 'Open') ? 'bg-red-500 animate-pulse' : 'bg-amber-500'} p-2 rounded-lg`}>
                  <AlertOctagon className="w-5 h-5 text-white" />
                </div>
                <h3 className={`text-xl font-black uppercase tracking-tighter ${issues.some(i => i.status === 'Open') ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  Teknik Müdahale Akışı ({issues.length})
                </h3>
              </div>
              <div className="space-y-3">
                {issues.map(issue => {
                  const event = allEvents.find(e => e.id === issue.event_id);
                  const area = areas.find(a => a.id === event?.area_id);
                  const isUrgent = issue.status === 'Open';

                  return (
                    <Link
                      key={issue.id}
                      to="/issues"
                      className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-white dark:bg-black/20 rounded-2xl border transition-colors group ${isUrgent ? 'border-red-200 dark:border-red-900/50 hover:bg-red-100/50' : 'border-amber-200 dark:border-amber-900/50 hover:bg-amber-100/50'
                        }`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${isUrgent ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                            {area?.name || 'GENEL ALAN'}
                          </span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${isUrgent ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-700 text-white'
                            }`}>
                            {isUrgent ? 'ACİL' : 'İŞLEMDE'}
                          </span>
                          <span className="text-slate-400 text-[10px] font-bold">
                            Bildirim: {new Date(issue.issue_date || issue.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white group-hover:opacity-80 transition-opacity">{issue.description}</h4>
                      </div>
                      <div className="mt-3 sm:mt-0 text-right">
                        <div className={`text-xs font-black uppercase tracking-widest ${isUrgent ? 'text-red-500' : 'text-amber-600'}`}>{event?.title || 'Genel Arıza'}</div>
                        <div className="text-[10px] text-slate-400 font-medium">{isUrgent ? 'Hemen müdahale edilmelidir.' : 'Teknik ekip çalışıyor.'}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Yağmur Uyarısı */}
          {isRainy && (
            <div className="bg-blue-600 text-white p-6 rounded-[2rem] shadow-xl shadow-blue-500/20 flex items-center gap-4 animate-bounce-subtle mb-6 border-b-4 border-blue-800">
              <div className="bg-white/20 p-3 rounded-2xl">
                <DownloadCloud className="w-8 h-8 animate-pulse" />
              </div>
              <div>
                <h3 className="text-xl font-black uppercase tracking-tighter">YAĞMUR BEKLENİYOR!</h3>
                <p className="text-xs font-bold opacity-80 uppercase tracking-widest">Önümüzdeki 1 saat içerisinde yağış olasılığı yüksek. Saha ekiplerini uyarın.</p>
              </div>
            </div>
          )}

          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-sm">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-3 text-slate-900 dark:text-white">
              <Users className="w-6 h-6 text-primary" /> Sahadaki Personel Durumu ({
                staffUsers.filter(u => shifts.some(s => {
                  if (!s.assignees?.includes(u.id)) return false;
                  const nameLower = s.name.toLowerCase();
                  const isOff = nameLower === 'off' || nameLower.includes('off');
                  const isLeave = nameLower === 'üi' || nameLower.includes('üi') || nameLower.includes('izin') || nameLower.includes('ücretli');
                  return !(isOff || isLeave);
                })).length
              }/{staffUsers.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {staffUsers.map(staff => {
                const shift = shifts.find(s => {
                  if (!s.assignees?.includes(staff.id)) return false;
                  const nameLower = s.name.toLowerCase();
                  const isOff = nameLower === 'off' || nameLower.includes('off');
                  const isLeave = nameLower === 'üi' || nameLower.includes('üi') || nameLower.includes('izin') || nameLower.includes('ücretli');
                  return !(isOff || isLeave);
                });
                if (!shift) return null; // Not working today or on leave/off

                const staffTasks = tasks.filter(t => t.assignee_id === staff.id);
                const isDoing = staffTasks.find(t => t.status === 'InProgress');
                const hasDelayed = staffTasks.some(t => t.status === 'Delayed');
                const doneCount = staffTasks.filter(t => t.status === 'Done').length;

                return (
                  <Link
                    key={staff.id}
                    to={`/staff/${staff.id}`}
                    onClick={() => handleStaffClick(staff.id)}
                    className={`p-5 rounded-3xl border-2 transition-all group relative block ${hasDelayed ? 'border-red-500/50 bg-red-500/5' : isDoing ? 'border-amber-500/50 bg-amber-500/5' : 'border-[var(--border)] bg-[var(--background)] hover:border-primary/50 shadow-sm hover:shadow-md'}`}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h4 className="font-black text-lg text-slate-900 dark:text-white group-hover:text-primary transition-colors">{staff.full_name}</h4>
                        <div className="flex items-center gap-2">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{staff.role}</p>
                          {shift.area_id && (
                            <span className="text-[9px] font-black bg-indigo-500/10 text-indigo-600 px-1.5 py-0.5 rounded flex items-center gap-1">
                              <MapPin className="w-2.5 h-2.5" /> {areas.find(a => a.id === shift.area_id)?.name || 'Genel'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xl font-black text-slate-900 dark:text-white">{doneCount}</span>
                        <span className="text-xs font-bold text-slate-400 ml-1">/ {staffTasks.length}</span>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">GÖREVLER</p>
                      </div>
                    </div>

                    {isDoing ? (
                      <div className="text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 px-3 py-2.5 rounded-2xl flex items-center gap-2 shadow-sm">
                        <Play className="fill-current w-3 h-3 animate-pulse" />
                        <span className="truncate uppercase tracking-tighter">GÖREVDE: {isDoing.title}</span>
                      </div>) : hasDelayed ? (
                        <div className="text-xs font-bold text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-900/30 px-3 py-2.5 rounded-2xl flex items-center gap-2 shadow-sm border border-red-200 dark:border-red-800/50">
                          <AlertCircle className="w-4 h-4 text-red-500" /> GECİKEN KRİTİK GÖREV!
                        </div>) : shift ? (
                          (() => {
                            const sStart = (shift.start_time || shift.startTime || '').substring(0, 5);
                            const sEnd = (shift.end_time || shift.endTime || '').substring(0, 5);

                            const isUpcoming = sStart < sEnd 
                              ? (currentTimeStr < sStart) 
                              : (currentTimeStr < sStart && currentTimeStr > sEnd);
                              
                            const isActive = sStart < sEnd 
                              ? (currentTimeStr >= sStart && currentTimeStr <= sEnd)
                              : (currentTimeStr >= sStart || currentTimeStr <= sEnd);

                            if (isUpcoming) {
                              return (
                                <div className="text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-2xl flex items-center gap-2 border border-slate-200 dark:border-slate-800/50">
                                  <Clock className="w-4 h-4 opacity-50" /> Mesai Başlangıcı: {sStart}
                                </div>
                              );
                            } else if (isActive) {
                              return (
                                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30 px-3 py-2.5 rounded-2xl flex items-center gap-2 border border-emerald-200 dark:border-emerald-800/50 shadow-sm">
                                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                  <span className="uppercase tracking-tighter">PERSONEL SAHADA</span>
                                </div>
                              );
                            } else {
                              return (
                                <div className="text-xs font-bold text-red-600/70 dark:text-red-400/70 bg-red-50/50 dark:bg-red-900/10 px-3 py-2.5 rounded-2xl flex items-center gap-2 border border-dashed border-red-200 dark:border-red-900/30">
                                  <Clock className="w-4 h-4 opacity-30" /> MESAİ BİTTİ ({sEnd})
                                </div>
                              );
                            }
                          })()
                        ) : (
                      <div className="text-xs font-bold text-slate-400 bg-slate-50 dark:bg-slate-900/50 px-3 py-2.5 rounded-2xl flex items-center gap-2 border border-dashed border-slate-200 dark:border-slate-800">
                        <AlertCircle className="w-4 h-4 opacity-30" /> Vardiya Tanımsız
                      </div>
                    )}


                    <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
                      <ChevronRight className="w-5 h-5 text-primary" />
                    </div>
                  </Link>
                );
              })}
              {staffUsers.every(su => !shifts.find(s => s.assignees?.includes(su.id))) && (
                <div className="sm:col-span-2 text-center py-12 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border-2 border-dashed border-[var(--border)]">
                  Sahada şu an görevli personel bulunmuyor.
                </div>
              )}
            </div>
          </div>

          {/* Personel Görev Operasyon Notları */}
          {tasksWithNotes.length > 0 && (
            <div className="bg-indigo-50 dark:bg-indigo-900/10 border-2 border-indigo-500/20 rounded-3xl p-6 shadow-sm mt-2">
              <h3 className="text-xl font-bold mb-5 flex items-center gap-3 text-indigo-900 dark:text-indigo-400">
                <MessageSquare className="w-5 h-5" /> Personel Görev Operasyon Notları ({tasksWithNotes.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[400px] overflow-y-auto pr-2 pb-2">
                {tasksWithNotes.map(t => {
                  const staff = profiles.find(su => su.id === t.assignee_id);

                  return (
                    <div key={t.id} className="bg-white dark:bg-[#020817] p-4 rounded-2xl border border-indigo-500/20 shadow-sm flex flex-col">
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white pr-2">{t.title}</span>
                        <span className={`text-[9px] uppercase tracking-widest font-black px-2 py-0.5 rounded-lg shrink-0 ${t.status === 'Done' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{t.status === 'Done' ? 'BİTTİ' : 'Açık'}</span>
                      </div>
                      <p className="text-[10px] uppercase tracking-widest text-slate-500 font-black mb-2">{staff?.full_name || 'Ekip Personeli'}</p>
                      <div className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-pre-wrap mt-auto bg-indigo-50/50 dark:bg-indigo-900/30 p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-800/50 italic leading-relaxed">"{t.description}"</div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Genel Saha Operasyon Notları */}
          {dailyNotes.length > 0 && (
            <div className="bg-amber-50/50 dark:bg-amber-950/5 border-2 border-amber-500/20 rounded-3xl p-6 shadow-sm mt-2">
              <h3 className="text-xl font-bold mb-5 flex items-center gap-3 text-amber-700 dark:text-amber-400">
                <MessageSquare className="w-5 h-5" /> Genel Saha Operasyon Notları ({dailyNotes.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[400px] overflow-y-auto pr-2 pb-2">
                {dailyNotes.map(note => {
                  const author = profiles.find(p => p.id === note.created_by);
                  const authorText = author 
                    ? ((author.role === 'Etkinlik Koordinatörü' || author.role === 'Etkinlik Müdürü' || author.role === 'Asistan')
                      ? 'Sistem'
                      : `${author.full_name} (${author.role})`)
                    : 'Sistem';
                  const isEditing = editingNoteId === note.id;
                  return (
                    <div key={note.id} className="bg-gradient-to-r from-amber-500/10 to-indigo-500/10 dark:from-amber-950/20 dark:to-indigo-950/20 p-5 rounded-2xl border border-amber-500/30 dark:border-amber-800/50 shadow-md flex flex-col col-span-1 sm:col-span-2 relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-bl-full -z-10 group-hover:scale-110 transition-transform duration-500" />
                      <div className="flex justify-between items-start mb-2.5">
                        <span className="font-black text-sm text-amber-600 dark:text-amber-400 flex items-center gap-1.5 uppercase tracking-widest">
                          <Zap className="w-4 h-4 text-amber-500 animate-pulse" /> Genel Operasyon Notu
                        </span>
                        <div className="flex items-center gap-2 z-10">
                          {!isEditing && user && note.created_by === user.id && (
                            <button
                              onClick={() => {
                                setEditingNoteId(note.id);
                                setEditingNoteText(note.content || '');
                              }}
                              className="p-1 hover:bg-indigo-500/20 text-slate-400 hover:text-indigo-500 rounded-lg transition-all cursor-pointer"
                              title="Notu Düzenle"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteDailyNote(note.id)}
                            className="p-1 hover:bg-red-500/20 text-slate-400 hover:text-red-500 rounded-lg transition-all cursor-pointer"
                            title="Notu Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[9px] uppercase tracking-widest font-black px-2 py-0.5 rounded-lg bg-amber-500 text-white shadow-sm shadow-amber-500/20">
                            {new Date(note.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                      
                      {isEditing ? (
                        <div className="space-y-3 z-10">
                          <textarea
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm focus:ring-1 focus:ring-primary text-slate-800 dark:text-slate-100 font-medium"
                            rows={3}
                          />
                          <div className="flex gap-2 justify-end">
                            <Button 
                              onClick={() => setEditingNoteId(null)}
                              variant="outline"
                              className="h-8 px-3 rounded-lg text-xs font-bold"
                            >
                              İptal
                            </Button>
                            <Button 
                              onClick={() => handleUpdateDailyNote(note.id)}
                              className="h-8 px-4 rounded-lg text-xs font-bold bg-primary text-white"
                            >
                              Güncelle
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm font-extrabold text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed italic p-3 bg-white/60 dark:bg-black/30 rounded-xl border border-amber-100/50 dark:border-amber-900/20">
                          "{note.content}"
                        </div>
                      )}

                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-amber-500/10">
                        <div className="w-7 h-7 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-600 font-black text-[9px]">
                          {authorText.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-800 dark:text-slate-200">{authorText}</p>
                          <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">YAYINLAYAN</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6 flex flex-col">
          {/* Bugünün Etkinlikleri Widget */}
          <div className="bg-primary/5 border-2 border-primary/20 rounded-3xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                <Zap className="w-5 h-5 text-primary" /> Bugünün Programı
              </h3>
              <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black ${currentWeekCycle === 1 ? 'bg-blue-500 text-white' : 'bg-purple-500 text-white'}`}>
                {currentWeekCycle}. HAFTA (A/B)
              </span>
            </div>
            <div className="space-y-3">
              {events.map((event) => {
                const area = areas.find(a => a.id === event.area_id);
                const statusClasses = getEventStatusColor(event.time);
                const isActive = statusClasses.includes('bg-white') || statusClasses.includes('bg-slate-900');
                const hasActiveIssue = issues.some(i => i.event_id === event.id);

                return (
                  <Link
                    key={event.id}
                    to={`/events/${event.id}`}
                    className={`${statusClasses} flex items-center justify-between p-4 rounded-2xl border shadow-sm transition-all group hover:scale-[1.02] active:scale-95 relative overflow-hidden`}
                  >
                    {hasActiveIssue && (
                      <div className="absolute top-0 left-0 w-full h-1 bg-red-500 animate-pulse z-20"></div>
                    )}
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 ${isActive ? 'bg-primary/10 text-primary' : 'bg-white/20 text-white'} rounded-xl flex items-center justify-center font-black text-xs relative`}>
                        {event.time?.substring(0, 2)}
                        {hasActiveIssue && (
                          <span className="absolute -top-1 -right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className={`font-bold text-sm ${isActive ? 'text-slate-900 dark:text-white' : 'text-white'} leading-tight`}>{event.title}</h4>
                          {hasActiveIssue && <span className="bg-red-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded animate-pulse shadow-lg">ARIZA</span>}
                        </div>
                        <p className={`text-[10px] font-bold ${isActive ? 'text-slate-500' : 'text-white/80'} mt-0.5 flex flex-wrap items-center gap-1`}>
                          <span>{event.time?.substring(0, 5)} • {event.type} • {area?.name || 'GENEL ALAN'}</span>
                          {(() => {
                            if (area) {
                              const responsibleStaff = staffUsers.filter(u =>
                                (u.assigned_areas || u.assignedAreas || []).includes(area.id)
                              );
                              if (responsibleStaff.length > 0) {
                                const names = responsibleStaff
                                  .map(u => u.full_name.split(' ')[0])
                                  .join(', ');
                                return <span className="bg-emerald-500/20 px-1.5 py-0.5 rounded text-[9px] text-emerald-600 dark:text-emerald-400 font-black">👤 {names}</span>;
                              }
                            }
                            return null;
                          })()}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className={`w-4 h-4 ${isActive ? 'text-slate-300' : 'text-white/50'} group-hover:translate-x-1 transition-transform`} />
                  </Link>
                );
              })}
              {events.length === 0 && (
                <div className="text-center py-6 text-slate-400 text-xs font-bold italic">
                  Bugün için planlanmış etkinlik yok.
                </div>
              )}
            </div>
          </div>

          {/* Geciken İşlemler Widget */}
          <div className="bg-red-50 dark:bg-red-900/10 border-2 border-red-500/20 rounded-3xl p-6 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 rounded-full blur-3xl"></div>
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-red-600">
              <AlertCircle className="w-5 h-5" /> Geciken / Kritik Bekleyenler
            </h3>
            <div className="space-y-3 relative z-10">
              {tasks.filter(t => (t.status === 'Delayed' || (t.priority === 'Critical' && t.status !== 'Done')) && t.status !== 'Incomplete').map(t => {
                const shift = shifts.find(s => s.id === t.shift_id);
                return (
                  <div key={t.id} className="bg-white dark:bg-[#020817] p-3 rounded-2xl border border-red-500/20 shadow-sm flex flex-col gap-1">
                    <p className="font-bold text-sm text-slate-900 dark:text-white">{t.title}</p>
                    <div className="flex justify-between items-center text-xs font-bold text-slate-500 dark:text-slate-400">
                      <span className="flex items-center"><Clock className="w-3 h-3 mr-1" /> Hdf: {t.target_time}</span>
                      <span className="text-red-500 uppercase bg-red-50 dark:bg-red-500/10 px-2 py-0.5 rounded-md">{shift?.department || 'Genel'} DPT.</span>
                    </div>
                    {t.description && (
                      <div className="mt-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 p-2 rounded-lg border border-dashed border-[var(--border)] whitespace-pre-wrap">
                        <span className="font-bold">Not:</span> {t.description}
                      </div>
                    )}
                  </div>
                )
              })}
              {tasks.filter(t => (t.status === 'Delayed' || (t.priority === 'Critical' && t.status !== 'Done')) && t.status !== 'Incomplete').length === 0 && <p className="text-xs font-bold text-red-500/70">Harika! Geciken görev yok.</p>}
            </div>
          </div>

          {/* Günlük Operasyon Notu (Yönetici) */}
          <div className="bg-amber-50 dark:bg-amber-900/10 border-2 border-amber-500/20 rounded-3xl p-6 shadow-sm">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <MessageSquare className="w-5 h-5" /> Günlük Operasyon Notu
            </h3>
            <textarea
              className="w-full h-32 bg-white dark:bg-slate-900 border-none rounded-2xl p-4 text-sm font-medium shadow-inner focus:ring-2 focus:ring-amber-500/50 outline-none resize-none"
              placeholder="Bugün tüm personelin görmesini istediğiniz genel operasyon notu..."
              value={dailyNote}
              onChange={e => setDailyNote(e.target.value)}
            />
            <div className="flex gap-2 mt-3">
              <Button
                onClick={handleSaveDailyNote}
                disabled={isNoteSaving}
                className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl h-11"
              >
                {isNoteSaving ? 'Kaydediliyor...' : 'Notu Yayınla'}
              </Button>
            </div>
          </div>

          {/* Hızlı/Anlık Görev Ata */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-sm flex-1">
            <h3 className="text-lg font-bold mb-5 flex items-center gap-2 text-slate-900 dark:text-white">
              <Plus className="w-5 h-5 text-primary" /> Anlık Görev Ata
            </h3>
            <form onSubmit={handleCreateFastTask} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 block">Telsiz & WhatsApp Yerine</label>
                <Input required placeholder="Ne yapılacak?" value={quickTask.title} onChange={e => setQuickTask({ ...quickTask, title: e.target.value })} className="h-12 text-sm font-bold border-2 border-slate-200 dark:border-slate-700 focus-visible:ring-0 focus-visible:border-primary !bg-white dark:!bg-slate-800 !text-slate-900 dark:!text-slate-50" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 block">Bitiş Hedefi</label>
                  <Input required type="time" value={quickTask.targetTime} onChange={e => setQuickTask({ ...quickTask, targetTime: e.target.value })} className="h-10 text-sm font-bold bg-white dark:bg-slate-800 border-none text-slate-900 dark:text-slate-50" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 block">Önem Derecesi</label>
                  <select className="h-10 w-full rounded-md bg-white dark:bg-slate-800 border-none px-2 text-xs font-bold text-slate-900 dark:text-slate-50" value={quickTask.priority} onChange={e => setQuickTask({ ...quickTask, priority: e.target.value })}>
                    <option className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50" value="Normal">Normal</option>
                    <option className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50" value="Critical">Çok Kritik</option>
                  </select>
                </div>
              </div>
              <div className="lg:col-span-3">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 block uppercase tracking-wider">Görevli Personel / Ekip (Çoklu Seçilebilir)</label>
                <div className="grid grid-cols-2 gap-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-[var(--border)]">
                  {staffUsers.map(u => {
                    const hasShift = shifts.some(s => s.assignees?.includes(u.id));
                    if (!hasShift) return null;
                    return (
                      <label key={u.id} className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all ${quickTask.assigneeIds.includes(u.id) ? 'bg-primary/10 border-primary text-primary' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'}`}>
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={quickTask.assigneeIds.includes(u.id)}
                          onChange={() => {
                            const newIds = quickTask.assigneeIds.includes(u.id)
                              ? quickTask.assigneeIds.filter((id: string) => id !== u.id)
                              : [...quickTask.assigneeIds, u.id];
                            setQuickTask({ ...quickTask, assigneeIds: newIds });
                          }}
                        />
                        <div className={`w-4 h-4 rounded border flex items-center justify-center ${quickTask.assigneeIds.includes(u.id) ? 'bg-primary border-primary' : 'border-slate-300'}`}>
                          {quickTask.assigneeIds.includes(u.id) && <div className="w-2 h-2 bg-white rounded-full" />}
                        </div>
                        <span className="text-xs font-bold truncate">{u.full_name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <Button type="submit" className="w-full h-12 rounded-xl font-bold text-base shadow-xl shadow-primary/20 bg-primary hover:bg-primary/90 mt-2">Düşsün Ekrana!</Button>
            </form>
          </div>

          {/* Saha Ekibine Bildirim Gönder (Broadcast) Panel (Only for Managers) */}
          {isManager && (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-sm flex-1 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl"></div>
              <h3 className="text-lg font-bold mb-5 flex items-center gap-2 text-slate-900 dark:text-white">
                <Bell className="w-5 h-5 text-indigo-500 animate-bounce" /> Saha Ekibine Bildirim Gönder
              </h3>
              
              <form onSubmit={handleSendBroadcastNotification} className="space-y-4 relative z-10">
                {/* Target Selector */}
                <div>
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2 block">Hedef Kitle</label>
                  <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-[var(--border)]">
                    <button
                      type="button"
                      onClick={() => setBroadcastTarget('all')}
                      className={`flex-1 py-2 text-xs font-black rounded-lg transition-all cursor-pointer ${broadcastTarget === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                    >
                      Tüm Ekip (Broadcast)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBroadcastTarget('custom')}
                      className={`flex-1 py-2 text-xs font-black rounded-lg transition-all cursor-pointer ${broadcastTarget === 'custom' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                    >
                      Personel Seç
                    </button>
                  </div>
                </div>

                {/* Multiselect Checkbox list for Custom Target selection */}
                {broadcastTarget === 'custom' && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 block">Bildirim Alacak Personel (Çoklu Seçilebilir)</label>
                    <div className="grid grid-cols-2 gap-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-[var(--border)] max-h-48 overflow-y-auto">
                      {staffUsers.map(u => {
                        const isSelected = broadcastAssigneeIds.includes(u.id);
                        return (
                          <label key={u.id} className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all ${isSelected ? 'bg-indigo-500/10 border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'}`}>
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
                            <div className={`w-4 h-4 rounded border flex items-center justify-center ${isSelected ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'}`}>
                              {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                            </div>
                            <span className="text-xs font-bold truncate">{u.full_name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 block">Bildirim Başlığı</label>
                  <Input 
                    required 
                    placeholder="Örn: Önemli Duyuru, Acil Toplantı..." 
                    value={broadcastTitle} 
                    onChange={e => setBroadcastTitle(e.target.value)} 
                    className="h-12 text-sm font-bold border-2 border-slate-200 dark:border-slate-700 focus-visible:ring-0 focus-visible:border-indigo-500 !bg-white dark:!bg-slate-800 !text-slate-900 dark:!text-slate-50" 
                  />
                </div>
                
                <div>
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 block">Bildirim İçeriği</label>
                  <textarea
                    required
                    placeholder="Saha ekibine göndermek istediğiniz bildirim mesajı..."
                    value={broadcastBody}
                    onChange={e => setBroadcastBody(e.target.value)}
                    className="w-full h-24 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm font-semibold text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 block">Bildirim Tonu & Öncelik</label>
                  <select 
                    className="h-10 w-full rounded-md bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 px-2 text-xs font-bold text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none" 
                    value={broadcastType} 
                    onChange={e => setBroadcastType(e.target.value as any)}
                  >
                    <option value="default">Normal Bildirim Tonu</option>
                    <option value="issue">🚨 Acil Arıza Alarmı</option>
                    <option value="warning30">🎸 Geri Sayım (30 Dk Kala)</option>
                    <option value="warning10">⚠️ Kritik Geri Sayım (10 Dk Kala)</option>
                  </select>
                </div>

                <Button 
                  type="submit" 
                  disabled={isBroadcasting}
                  className="w-full h-12 rounded-xl font-bold text-base shadow-xl shadow-indigo-500/20 bg-indigo-600 hover:bg-indigo-700 text-white mt-2 flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {isBroadcasting ? 'Gönderiliyor...' : 'Yayınla (Tüm Cihazlara)'}
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* TÜM GÖREVLER PREMIUM MODAL */}
      {isTaskModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center z-50 sm:p-4 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-[#0c101d] border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-[2.5rem] sm:rounded-[2.5rem] shadow-2xl p-5 sm:p-8 max-w-4xl w-full h-[92vh] sm:h-auto sm:max-h-[85vh] overflow-y-auto flex flex-col gap-6 animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 pb-8 sm:pb-8">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="bg-primary/10 p-3 rounded-2xl">
                  <Target className="text-primary w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-2xl text-slate-900 dark:text-white">Bugünün Tüm Görevleri</h3>
                  <p className="text-xs font-medium text-slate-400">Verilen görevlerin detaylı listesi, kimin verdiği ve durumları.</p>
                </div>
              </div>
              <button 
                onClick={() => setIsTaskModalOpen(false)}
                className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                ×
              </button>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
              <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                Toplam <span className="text-primary font-black">{tasks.length}</span> Görev Kaydı
              </div>
              <div className="flex flex-wrap gap-2">
                {['Tümü', 'Todo', 'InProgress', 'Done', 'Incomplete', 'Delayed'].map((statusFilter) => {
                  const count = statusFilter === 'Tümü' ? tasks.length :
                                statusFilter === 'Todo' ? tasks.filter(t => t.status === 'Todo').length :
                                statusFilter === 'InProgress' ? tasks.filter(t => t.status === 'InProgress').length :
                                statusFilter === 'Done' ? tasks.filter(t => t.status === 'Done').length :
                                statusFilter === 'Incomplete' ? tasks.filter(t => t.status === 'Incomplete').length :
                                tasks.filter(t => {
                                  if (t.status === 'Done') return false;
                                  if (t.status === 'Incomplete') return false;
                                  if (t.status === 'Delayed') return true;
                                  if (t.target_time && t.target_time < currentTimeStr) return true;
                                  return false;
                                }).length;
                  return (
                    <button
                      key={statusFilter}
                      onClick={() => setTaskFilter(statusFilter)}
                      className={`px-3.5 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider transition-all ${
                        taskFilter === statusFilter
                          ? 'bg-primary border-primary text-white shadow-md'
                          : 'bg-transparent border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                    >
                      {statusFilter === 'Tümü' ? 'TÜMÜ' : 
                       statusFilter === 'Todo' ? 'YAPILACAK' : 
                       statusFilter === 'InProgress' ? 'SAHADA' : 
                       statusFilter === 'Done' ? 'BİTTİ' : 
                       statusFilter === 'Incomplete' ? 'EKSİK' : 'GECİKTİ'} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 min-h-[300px] max-h-[50vh] pr-2">
              {tasks
                .filter(t => {
                  if (taskFilter === 'Tümü') return true;
                  if (taskFilter === 'Todo') return t.status === 'Todo';
                  if (taskFilter === 'InProgress') return t.status === 'InProgress';
                  if (taskFilter === 'Done') return t.status === 'Done';
                  if (taskFilter === 'Incomplete') return t.status === 'Incomplete';
                  if (taskFilter === 'Delayed') {
                    if (t.status === 'Done') return false;
                    if (t.status === 'Incomplete') return false;
                    if (t.status === 'Delayed') return true;
                    if (t.target_time && t.target_time < currentTimeStr) return true;
                    return false;
                  }
                  return true;
                })
                .map((task) => {
                  const staff = profiles.find(p => p.id === task.assignee_id);
                  const creator = profiles.find(p => p.id === task.created_by);
                  const event = allEvents.find(e => e.id === task.event_id);
                  const area = areas.find(a => a.id === task.area_id || a.id === event?.area_id);
                  
                  // Determine who assigned it or origin
                  let creatorText = 'Yönetici (Anlık Atama)';
                  let creatorIcon = <Zap className="w-3.5 h-3.5 text-amber-500" />;
                  if (creator) {
                    creatorText = (creator.role === 'Etkinlik Koordinatörü' || creator.role === 'Etkinlik Müdürü' || creator.role === 'Asistan')
                      ? 'Sistem'
                      : `${creator.full_name} (${creator.role === 'Asistan' ? 'Ekip Personeli' : creator.role})`;
                    creatorIcon = <Users className="w-3.5 h-3.5 text-indigo-500" />;
                  } else if (task.shift_id) {
                    creatorText = 'Vardiya Şablonu (Sistem)';
                    creatorIcon = <Timer className="w-3.5 h-3.5 text-blue-500" />;
                  } else if (task.event_id) {
                    creatorText = `Etkinlik (${event?.title || 'Bağlantılı'})`;
                    creatorIcon = <Zap className="w-3.5 h-3.5 text-emerald-500" />;
                  }

                  return (
                    <div 
                      key={task.id} 
                      className="p-5 bg-slate-50/50 dark:bg-slate-900/20 border border-slate-100 dark:border-slate-800 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 group hover:border-primary/30 transition-all shadow-sm"
                    >
                      <div className="flex items-start gap-4">
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          task.status === 'Done' ? 'bg-green-500/10 text-green-500' : 
                          task.status === 'Delayed' ? 'bg-red-500/10 text-red-500 animate-pulse' : 
                          task.status === 'InProgress' ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-500'
                        }`}>
                          {task.status === 'Done' ? <CheckCircle2 className="w-5 h-5" /> : 
                           task.status === 'Delayed' ? <AlertCircle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-slate-900 dark:text-white group-hover:text-primary transition-colors">{task.title}</h4>
                          {task.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 italic">"{task.description}"</p>
                          )}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
                            <span className="text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded-md flex items-center gap-1">
                              {creatorIcon} {creatorText}
                            </span>
                            {task.target_time && (
                              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Bitiş: {task.target_time.substring(0, 5)}
                              </span>
                            )}
                            {area && (
                              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> Konum: {area.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between md:justify-end gap-6 pt-4 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
                        {/* Kime Verildi */}
                        <div className="text-left md:text-right">
                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">GÖREVLİ PERSONEL</p>
                          <p className="text-sm font-black text-slate-900 dark:text-white mt-1">{staff ? staff.full_name : 'Atanmamış'}</p>
                          <p className="text-[10px] font-bold text-slate-400">{staff ? staff.role : '-'}</p>
                        </div>

                        {/* Durum & Yönetici Aksiyonları */}
                        <div className="flex flex-col sm:flex-row items-center gap-2">
                          {task.status === 'Done' ? (
                            <button
                              onClick={() => handleUpdateTaskStatus(task.id, 'Incomplete')}
                              className="px-2.5 py-1 text-[9px] font-black uppercase text-amber-600 dark:text-amber-400 hover:text-white border border-amber-500/30 hover:bg-amber-500 rounded-xl transition-all cursor-pointer active:scale-95 shadow-sm"
                              title="Eksik tamamlandı olarak işaretle"
                            >
                              Eksik İşaretle
                            </button>
                          ) : task.status === 'Incomplete' ? (
                            <button
                              onClick={() => handleUpdateTaskStatus(task.id, 'Done')}
                              className="px-2.5 py-1 text-[9px] font-black uppercase text-green-600 dark:text-green-400 hover:text-white border border-green-500/30 hover:bg-green-500 rounded-xl transition-all cursor-pointer active:scale-95 shadow-sm"
                              title="Tamamlandı olarak işaretle"
                            >
                              Bitti İşaretle
                            </button>
                          ) : (
                            <button
                              onClick={() => handleUpdateTaskStatus(task.id, 'Done')}
                              className="px-2.5 py-1 text-[9px] font-black uppercase text-green-600 dark:text-green-400 hover:text-white border border-green-500/30 hover:bg-green-500 rounded-xl transition-all cursor-pointer active:scale-95 shadow-sm"
                              title="Görevi kapat (Bitti olarak işaretle)"
                            >
                              Görevi Kapat
                            </button>
                          )}

                          <span className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider ${
                            task.status === 'Done' ? 'bg-green-500 text-white shadow-lg shadow-green-500/20' :
                            task.status === 'Incomplete' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20' :
                            task.status === 'Delayed' ? 'bg-red-500 text-white shadow-lg shadow-red-500/20 animate-pulse' :
                            task.status === 'InProgress' ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20' :
                            'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}>
                            {task.status === 'Done' ? 'BİTTİ' :
                             task.status === 'Incomplete' ? 'EKSİK' :
                             task.status === 'Delayed' ? 'GECİKTİ' :
                             task.status === 'InProgress' ? 'SAHADA' : 'YAPILACAK'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              {tasks.filter(t => taskFilter === 'Tümü' ? true : t.status === taskFilter).length === 0 && (
                <div className="text-center py-12 text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl font-medium bg-slate-50/50 dark:bg-slate-900/10">
                  Bu kategoride görev bulunmuyor.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Canlı Sohbet Floating Butonu */}
      <button 
         onClick={() => setIsChatOpen(true)}
         className="fixed bottom-4 right-4 z-40 w-14 h-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full flex items-center justify-center shadow-xl hover:shadow-indigo-500/30 hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer border border-indigo-500"
         title="Canlı Operasyon Sohbeti"
      >
         <div className="relative">
            <MessageCircle className="w-7 h-7" />
            {/* Pulsing Live Connectivity Badge */}
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
               <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
               <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
            </span>
         </div>
      </button>

      {/* Canlı Sohbet Modalı */}
      {isChatOpen && (
         <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-200">
            <div className="bg-[var(--card)] border-t sm:border border-[var(--border)] w-full h-[92vh] sm:h-[80vh] sm:max-h-[85vh] sm:max-w-2xl rounded-t-[2rem] sm:rounded-3xl shadow-2xl animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 p-4 sm:p-6 space-y-4 flex flex-col pb-8 sm:pb-6">
               {/* Modal Header */}
               <div className="flex items-center justify-between border-b border-[var(--border)] pb-4 shrink-0">
                  <div className="flex items-center gap-2.5">
                     <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-xl">
                        <MessageCircle className="w-6 h-6" />
                     </div>
                     <div>
                        <h3 className="font-extrabold text-lg text-slate-800 dark:text-white leading-tight">Canlı Operasyon Sohbeti</h3>
                        <div className="flex items-center gap-1.5 mt-0.5">
                           <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                           <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">ÇEVRİMİÇİ • GERÇEK ZAMANLI</span>
                        </div>
                     </div>
                  </div>
                  <div className="flex items-center gap-2 relative">
                     {/* Settings Gear Button */}
                     <button
                        onClick={() => setIsChatSettingsOpen(!isChatSettingsOpen)}
                        className={`p-2 rounded-full transition-all cursor-pointer ${isChatSettingsOpen ? 'bg-indigo-500/10 text-indigo-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'}`}
                        title="Sohbet Ayarları"
                     >
                        <Settings className="w-5 h-5" />
                     </button>
                     
                     {/* Settings Dropdown/Popover */}
                     {isChatSettingsOpen && (
                        <div className="absolute right-0 top-11 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl p-3 z-50 min-w-[160px] animate-in fade-in slide-in-from-top-2 duration-150">
                           <button
                              onClick={handleClearChat}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-500/10 flex items-center gap-2 transition-all cursor-pointer"
                           >
                              <Trash2 className="w-4 h-4" /> Sohbeti Temizle
                           </button>
                        </div>
                     )}

                     <button 
                        onClick={() => {
                           setIsChatOpen(false);
                           setIsChatSettingsOpen(false);
                        }}
                        className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full font-black text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300 transition-all cursor-pointer"
                     >
                        Kapat
                     </button>
                  </div>
               </div>

               {/* Message Feed Area */}
               <div className="flex-1 overflow-y-auto pr-1 space-y-4 py-2 scrollbar-thin">
                  {chatMessages.length === 0 ? (
                     <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2">
                        <MessageCircle className="w-12 h-12 text-slate-300 stroke-[1.5]" />
                        <p className="text-xs font-bold uppercase tracking-wider italic">Henüz mesaj yok. İlk yazan siz olun!</p>
                     </div>
                  ) : (
                     chatMessages.map((msg) => {
                        const isMe = msg.sender_id === user?.id;
                        const senderProfile = profiles.find(p => p.id === msg.sender_id);
                        const senderName = senderProfile ? senderProfile.full_name : 'Bilinmeyen Kullanıcı';
                        const senderRole = senderProfile ? senderProfile.role : 'Personel';
                        const senderInitials = senderName.split(' ').map((n: string) => n[0]).join('').toUpperCase().substring(0, 2);
                        const msgTime = new Date(msg.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

                        return (
                           <div key={msg.id} className={`flex items-start gap-2.5 max-w-[85%] ${isMe ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}>
                              {/* Avatar */}
                              <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-black text-[10px] shadow-sm uppercase ${isMe ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'}`}>
                                 {senderInitials}
                              </div>

                              {/* Message Content & Meta */}
                              <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                                 {/* Sender Header */}
                                 <div className="flex items-center gap-1.5 mb-1 px-1">
                                    <span className="text-[10px] font-black text-slate-800 dark:text-slate-200">{senderName}</span>
                                    <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase">({senderRole})</span>
                                 </div>

                                 {/* Bubble */}
                                 <div className={`p-3.5 shadow-sm text-sm font-medium leading-relaxed whitespace-pre-wrap ${
                                    isMe 
                                       ? 'bg-indigo-600 text-white rounded-2xl rounded-tr-none' 
                                       : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-2xl rounded-tl-none border border-slate-200/50 dark:border-slate-700/30'
                                 }`}>
                                    {msg.message}
                                 </div>

                                 {/* Time stamp */}
                                 <span className="text-[8px] font-black text-slate-400 mt-1 px-1 uppercase tracking-wider">
                                    {msgTime}
                                 </span>
                              </div>
                           </div>
                        );
                     })
                  )}
                  <div ref={messagesEndRef} />
               </div>

               {/* Message Input Area */}
               <form onSubmit={handleSendChatMessage} className="flex gap-2 shrink-0 pt-2 border-t border-[var(--border)]">
                  <input
                     type="text"
                     value={chatInput}
                     onChange={(e) => setChatInput(e.target.value)}
                     placeholder="Mesajınızı yazın..."
                     className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/50 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-slate-800 dark:text-slate-100 font-semibold"
                  />
                  <Button 
                     type="submit"
                     className="w-12 h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-indigo-600/20 cursor-pointer border border-indigo-500"
                  >
                     <Send className="w-5 h-5" />
                  </Button>
               </form>
            </div>
         </div>
      )}
    </div>
  );
}
