import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { CheckCircle2, Clock, AlertCircle, Play, MapPin, MessageSquare, ChevronRight, AlertOctagon, DownloadCloud, Plus, Edit2, Trash2, Send, MessageCircle } from 'lucide-react';

export function MyShift() {
  const { user } = useAuth();
  const isManager = user?.role !== 'Ekip Personeli';
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
  const [myShifts, setMyShifts] = useState<any[]>([]);
  const [myTasks, setMyTasks] = useState<any[]>([]);
  const [todayEvents, setTodayEvents] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dailyNotes, setDailyNotes] = useState<any[]>([]);
  const [myNotesToday, setMyNotesToday] = useState<any[]>([]);
  const [isRainy, setIsRainy] = useState(false);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [isFabMenuOpen, setIsFabMenuOpen] = useState(false);
  const [isMyNotesModalOpen, setIsMyNotesModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  // Live Chat States
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const todayStr = `${new Date().getFullYear()}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}-${new Date().getDate().toString().padStart(2, '0')}`;

  useEffect(() => {
    if (user?.id) {
      fetchData();
      
      const tasksSub = supabase
        .channel('my-tasks')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `assignee_id=eq.${user.id}` }, () => fetchData())
        .subscribe();

      const issuesSub = supabase
        .channel('staff-issues')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'issue_reports' }, () => fetchData())
        .subscribe();

      return () => {
        supabase.removeChannel(tasksSub);
        supabase.removeChannel(issuesSub);
      };
    }
  }, [user?.id]);

  // Live Chat Realtime Subscription & Fetch
  useEffect(() => {
     if (user?.id) {
        fetchChatMessages();

        // Subscribe to real-time chat changes
        const chatChannel = supabase
           .channel('operation-chat')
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

  // Auto scroll to bottom
  useEffect(() => {
     if (isChatOpen) {
        setTimeout(() => {
           messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
     }
  }, [chatMessages, isChatOpen]);

  const fetchData = async () => {
    if (!user?.id) return;
    
    const { data: shiftData } = await supabase
      .from('shifts')
      .select('*')
      .eq('date', todayStr);
    
    const filteredShifts = shiftData?.filter(s => s.assignees?.includes(user.id)) || [];
    setMyShifts(filteredShifts);
    const shiftIds = filteredShifts.map(s => s.id);

    const { data: taskData } = await supabase.from('tasks').select('*');
    const { data: eventData } = await supabase.from('events').select('*');
    const { data: areaData } = await supabase.from('areas').select('*');
    const { data: issueData } = await supabase.from('issue_reports').select('*').neq('status', 'Closed');
    const { data: profileData } = await supabase.from('profiles').select('*');

    if (profileData) setProfiles(profileData);
    if (areaData) setAreas(areaData);
    if (issueData) setIssues(issueData.filter(i => i.event_id));

    // Calculate Week Cycle and Day of Week for Date Filtering
    const refDate = new Date('2024-01-01');
    refDate.setHours(0, 0, 0, 0);
    const now = new Date();
    const nowCopy = new Date(now);
    nowCopy.setHours(0, 0, 0, 0);
    const dayDiff = Math.floor((nowCopy.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
    const weeksSinceRef = Math.floor(dayDiff / 7);
    const currentCycle = (weeksSinceRef % 2) === 0 ? 1 : 2;
    const todayDay = now.getDay();

    // 1. Filter today's events
    if (eventData) {
      const filteredEvents = eventData.filter(e => {
        if (e.is_standard) {
          return e.day_of_week === todayDay && (e.week_cycle === 0 || e.week_cycle === currentCycle);
        }
        return e.date === todayStr;
      }).sort((a,b) => (a.time || '').localeCompare(b.time || ''));
      setTodayEvents(filteredEvents);
    }

    // 2. Filter tasks assigned to this user that belong to today
    if (taskData) {
      const filteredTasks = taskData.filter(t => {
        // Must be assigned to the current user
        if (t.assignee_id !== user.id) return false;

        // Case 1: Linked to a shift active today
        if (t.shift_id && shiftIds.includes(t.shift_id)) return true;

        // Case 2: Linked to an event active today
        if (t.event_id && eventData) {
          const ev = eventData.find(e => e.id === t.event_id);
          if (ev) {
            if (ev.is_standard) {
              return ev.day_of_week === todayDay && (ev.week_cycle === 0 || ev.week_cycle === currentCycle);
            } else {
              return ev.date === todayStr;
            }
          }
        }

        // Case 3: Standalone task created today
        if (!t.shift_id && !t.event_id) {
          return t.created_at?.startsWith(todayStr);
        }

        return false;
      }).sort((a,b) => (a.target_time || '23:59').localeCompare(b.target_time || '23:59'));
      
      setMyTasks(filteredTasks);
    }

    // Fetch Daily Notes List
    const { data: notesData } = await supabase.from('daily_notes').select('*').eq('date', todayStr).order('created_at', { ascending: false });
    if (notesData) {
      setDailyNotes(notesData);
      const userNotes = notesData.filter((n: any) => n.created_by === user.id);
      setMyNotesToday(userNotes);
    } else {
      setDailyNotes([]);
      setMyNotesToday([]);
    }
    setNoteInput('');

    // Check Weather
    try {
       const weatherRes = await fetch('https://api.open-meteo.com/v1/forecast?latitude=36.62&longitude=29.11&hourly=precipitation_probability&forecast_days=1');
       const weatherData = await weatherRes.json();
       const currentHour = new Date().getHours();
       const prob = weatherData.hourly.precipitation_probability[currentHour];
       const probNext = weatherData.hourly.precipitation_probability[currentHour + 1] || 0;
       setIsRainy(prob > 20 || probNext > 20);
    } catch (e) { console.error("Weather fetch error", e); }

    setIsLoading(false);
  };

  const checkDelayedTasks = async (nowTime: string) => {
     if (!myTasks || myTasks.length === 0) return;
     let updated = false;
     for (const task of myTasks) {
        if (task.status !== 'Done' && task.status !== 'Delayed' && task.status !== 'Incomplete' && task.target_time && task.target_time < nowTime) {
            await supabase.from('tasks').update({ status: 'Delayed' }).eq('id', task.id);
            updated = true;
        }
     }
     if (updated) fetchData();
  };

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const nowStr = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
      setCurrentTime(nowStr);
      checkDelayedTasks(nowStr);
    }, 30000);
    return () => clearInterval(timer);
  }, [myTasks]);

  useEffect(() => {
    if (!isLoading) {
      const now = new Date();
      const nowStr = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
      checkDelayedTasks(nowStr);
    }
  }, [myTasks, isLoading]);

  const setStatus = async (id: string, status: 'Todo' | 'InProgress' | 'Done' | 'Delayed') => {
      await supabase.from('tasks').update({ status }).eq('id', id);
      fetchData();
  };

  const updateDescription = async (id: string, description: string) => {
    await supabase.from('tasks').update({ description }).eq('id', id);
  };

  const handleDeleteMyNote = async (noteId: string) => {
     if (!confirm("Bu operasyon notunu silmek istediğinize emin misiniz?")) return;
     const { error } = await supabase.from('daily_notes').delete().eq('id', noteId);
     if (error) {
        alert("Not silinemedi: " + error.message);
     } else {
        alert("Not silindi.");
        fetchData();
     }
  };

  const handleUpdateMyNote = async (noteId: string) => {
     if (!editingNoteText.trim()) return;
     const { error } = await supabase.from('daily_notes').update({ content: editingNoteText }).eq('id', noteId);
     if (error) {
        alert("Not güncellenemedi: " + error.message);
     } else {
        setEditingNoteId(null);
        alert("Not güncellendi.");
        fetchData();
     }
  };

  const getStatusColor = (status: string) => {
     switch (status) {
        case 'Todo': return 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:border-slate-700';
        case 'InProgress': return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-400';
        case 'Done': return 'bg-green-100 text-green-700 border-green-300 dark:bg-green-900/30 dark:border-green-800 dark:text-green-500';
        case 'Incomplete': return 'bg-orange-50 text-orange-900 border-orange-200 dark:bg-orange-950/20 dark:border-orange-900/30 dark:text-orange-400';
        case 'Delayed': return 'bg-red-100 text-red-700 border-red-400 dark:bg-red-900/40 dark:border-red-700 shadow-[0_0_20px_rgba(239,68,68,0.15)]';
        default: return 'bg-slate-100';
     }
  };

  const getEventStatusColor = (eventTime: string) => {
    if (!eventTime) return 'bg-indigo-50 border-indigo-500/20 text-indigo-950 dark:text-indigo-400';
    const [nowH, nowM] = currentTime.split(':').map(Number);
    const [evH, evM] = eventTime.split(':').map(Number);
    const nowTotal = nowH * 60 + nowM;
    const evTotal = evH * 60 + evM;
    const diff = evTotal - nowTotal;
    if (diff <= 0) return 'bg-green-500 text-white border-green-600 shadow-lg shadow-green-500/20';
    if (diff <= 30) return 'bg-red-500 text-white border-red-600 shadow-lg shadow-red-500/20 animate-pulse';
    if (diff <= 60) return 'bg-amber-500 text-white border-amber-600 shadow-lg shadow-amber-500/20';
    return 'bg-indigo-50 dark:bg-indigo-900/10 border-indigo-500/20 text-indigo-950 dark:text-indigo-400';
  };

  if (isLoading) return <div className="p-8 text-slate-500 font-bold animate-pulse">Vardiya verileri yükleniyor...</div>;

  const managerNotes = dailyNotes.filter(note => {
     const author = profiles.find(p => p.id === note.created_by);
     return author ? author.role !== 'Ekip Personeli' : true;
  });

  const staffNotes = dailyNotes.filter(note => {
     const author = profiles.find(p => p.id === note.created_by);
     return author ? author.role === 'Ekip Personeli' : false;
  });

  return (
    <div className="space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4">
      <div className="bg-primary text-white rounded-[2rem] p-6 shadow-xl shadow-primary/20 mt-2 relative overflow-hidden flex justify-between items-center">
        <div className="relative z-10 flex-1">
          <h2 className="text-xs font-bold opacity-80 uppercase tracking-widest mb-1">{new Date().toLocaleDateString('tr-TR', {day:'numeric', month:'long', weekday:'long'})}</h2>
          <div className="flex items-center gap-4 flex-wrap">
            <h1 className="text-4xl font-black tracking-tight">Vardiyam</h1>
            {isManager && (
              <Link 
                to="/" 
                className="px-4 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-full text-xs font-black uppercase tracking-widest transition-all backdrop-blur-md flex items-center gap-1.5 border border-white/20 shadow-sm hover:scale-[1.02] active:scale-95 duration-200"
              >
                Yönetim Paneli
              </Link>
            )}
          </div>
        </div>
        <div className="text-right relative z-10">
          <h2 className="text-4xl font-black tracking-tighter">{currentTime}</h2>
        </div>
        <div className="absolute -right-6 -top-6 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
      </div>

      {/* Yağmur Uyarısı */}
      {isRainy && (
         <div className="bg-blue-600 text-white p-6 rounded-[2rem] shadow-xl shadow-blue-500/20 flex items-center gap-4 animate-bounce-subtle mt-2 border-b-4 border-blue-800">
            <div className="bg-white/20 p-3 rounded-2xl">
               <DownloadCloud className="w-8 h-8 animate-pulse" />
            </div>
            <div>
               <h3 className="text-xl font-black uppercase tracking-tighter leading-tight">YAĞMUR BEKLENİYOR!</h3>
               <p className="text-xs font-bold opacity-80 uppercase tracking-widest leading-relaxed">Önümüzdeki 1 saat içerisinde yağış olasılığı yüksek. Ekipmanları korumaya alın.</p>
            </div>
         </div>
      )}

      {/* Yönetici Operasyon Notları (En Üstte) */}
      {managerNotes.length > 0 && (
         <div className="space-y-4 pt-2">
            <h3 className="font-extrabold text-slate-400 pl-4 uppercase tracking-widest text-xs">Yönetici Operasyon Notları ({managerNotes.length})</h3>
            <div className="grid gap-3">
               {managerNotes.map(note => {
                  const author = profiles.find(p => p.id === note.created_by);
                  const authorText = author 
                    ? ((author.role === 'Etkinlik Koordinatörü' || author.role === 'Etkinlik Müdürü' || author.role === 'Asistan')
                      ? 'Sistem'
                      : `${author.full_name} (${author.role})`) 
                    : 'Sistem';
                  return (
                     <div key={note.id} className="bg-amber-50 dark:bg-amber-950/5 border-2 border-amber-500/20 rounded-[2rem] p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                           <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                              <MessageSquare className="w-5 h-5" />
                              <h3 className="font-black text-xs uppercase tracking-widest">Yönetici Notu</h3>
                           </div>
                           <span className="text-[9px] font-black text-slate-400 bg-black/5 dark:bg-white/10 px-2.5 py-0.5 rounded-lg uppercase">
                              {new Date(note.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                           </span>
                        </div>
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap italic bg-white/50 dark:bg-black/20 p-4 rounded-2xl border border-amber-500/10">
                           "{note.content}"
                        </p>
                        <div className="flex items-center gap-2">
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

      {myShifts.length > 0 && (
         <div className="flex flex-col gap-2 p-2">
            {myShifts.map(s => {
               const isOff = s.name === 'OFF Vardiyası' || s.name === 'OFF' || s.name.toLowerCase().includes('off');
               const isLeave = s.name === 'Ücretli/Ücretsiz İzin' || s.name === 'Üİ Vardiyası' || s.name === 'Üİ' || s.name.toLowerCase().includes('üi') || s.name.toLowerCase().includes('izin') || s.name.toLowerCase().includes('ücretli');
               const isLeaveOrOff = isOff || isLeave;
               
               return (
                  <div key={s.id} className={`text-center text-[11px] uppercase tracking-widest font-bold ${isOff ? 'text-red-500' : isLeave ? 'text-yellow-600 dark:text-yellow-400 font-extrabold' : 'text-slate-500 dark:text-slate-400'}`}>
                    {isLeaveOrOff ? s.name : `${s.department} Dept. • ${s.start_time?.substring(0,5)} - ${s.end_time?.substring(0,5)}`}
                  </div>
               );
            })}
         </div>
      )}

      {todayEvents.length > 0 && (
         <div className="space-y-4 pt-2">
            <h3 className="font-extrabold text-slate-400 pl-4 uppercase tracking-widest text-xs">Bugünkü Saha Etkinlikleri</h3>
            <div className="grid gap-3">
                {todayEvents.map(e => {
                  const statusClasses = getEventStatusColor(e.time);
                  const isBright = statusClasses.includes('bg-indigo-50');
                  const hasActiveIssue = issues.some(i => i.event_id === e.id);
                  return (
                   <Link key={e.id} to={`/events/${e.id}`} className={`${statusClasses} border-2 p-5 rounded-[2rem] flex justify-between items-center shadow-sm transition-all duration-500 hover:scale-[1.02] active:scale-95 group relative overflow-hidden ${hasActiveIssue ? 'ring-2 ring-red-500 ring-offset-2' : ''}`}>
                      {hasActiveIssue && <div className="absolute top-0 left-0 w-full h-1.5 bg-red-600 animate-pulse z-20"></div>}
                      <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                           <span className={`text-[10px] font-black px-2.5 py-1 ${isBright ? 'bg-indigo-500/10 text-indigo-600' : 'bg-white/20 text-white'} rounded-xl uppercase tracking-wider inline-flex items-center gap-1`}><MapPin className="w-3 h-3"/> {areas.find(a => a.id === e.area_id)?.name || 'Genel Alan'}</span>
                           {(() => {
                              if (e.area_id) {
                                 const responsibleStaff = profiles.filter(u => 
                                    (u.assigned_areas || u.assignedAreas || []).includes(e.area_id)
                                 );
                                 if (responsibleStaff.length > 0) {
                                    const names = responsibleStaff
                                       .map(u => u.full_name.split(' ')[0])
                                       .join(', ');
                                    return <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${isBright ? 'bg-emerald-600/10 text-emerald-600' : 'bg-white/20 text-white'}`}>👤 {names}</span>;
                                 }
                              }
                              return null;
                           })()}
                           {hasActiveIssue && <span className="bg-red-600 text-white text-[9px] font-black px-2 py-0.5 rounded shadow-lg animate-pulse uppercase">ARIZA</span>}
                        </div>
                        <h4 className={`font-black text-xl tracking-tight ${isBright ? 'text-indigo-950 dark:text-indigo-400' : 'text-white'}`}>{e.title}</h4>
                      </div>
                      <div className="text-right flex items-center gap-3 relative z-10">
                         <span className={`font-bold flex items-center gap-1.5 ${isBright ? 'bg-white/60 dark:bg-black/20 text-indigo-700 dark:text-indigo-300' : 'bg-white/20 text-white'} px-3 py-1.5 rounded-xl`}>
                            <Clock className="w-4 h-4"/> {e.time?.substring(0,5) || '--:--'}
                         </span>
                         <ChevronRight className={`w-5 h-5 ${isBright ? 'text-indigo-300' : 'text-white/50'} group-hover:translate-x-1 transition-transform`} />
                      </div>
                   </Link>
                  );
                })}
            </div>
         </div>
      )}

      {issues.length > 0 && (
         <div className={`border-2 rounded-[2rem] p-6 shadow-xl animate-in zoom-in-95 duration-500 relative overflow-hidden mb-6 ${issues.some(i => i.status === 'Open') ? 'bg-red-50 dark:bg-red-900/10 border-red-500 shadow-red-500/10' : 'bg-amber-50 dark:bg-amber-900/10 border-amber-500 shadow-amber-500/10'}`}>
            <div className="flex items-center gap-3 mb-5">
               <div className={`${issues.some(i => i.status === 'Open') ? 'bg-red-500 animate-pulse' : 'bg-amber-500'} p-2 rounded-lg`}>
                  <AlertOctagon className="w-5 h-5 text-white" />
               </div>
               <h3 className={`text-lg font-black uppercase tracking-tighter ${issues.some(i => i.status === 'Open') ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>Teknik Arıza Akışı ({issues.length})</h3>
            </div>
            <div className="space-y-3">
               {issues.map(issue => {
                 const event = todayEvents.find(e => e.id === issue.event_id) || { title: 'Genel Arıza', area_id: null };
                 const area = areas.find(a => a.id === event?.area_id);
                 const isUrgent = issue.status === 'Open';
                 return (
                   <Link key={issue.id} to={`/events/${issue.event_id}`} className={`flex flex-col p-4 bg-white dark:bg-black/20 rounded-2xl border transition-all ${isUrgent ? 'border-red-200 dark:border-red-900/50' : 'border-amber-200 dark:border-amber-900/50'}`}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${isUrgent ? 'bg-red-600 text-white animate-pulse' : 'bg-amber-500 text-white'}`}>{isUrgent ? 'ACİL' : 'EKİP ÇALIŞIYOR'}</span>
                        <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider">{area?.name || 'GENEL ALAN'}</span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-tight">{issue.description}</h4>
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/50 flex justify-between items-center">
                         <span className="text-[10px] font-bold text-primary">{event.title}</span>
                         <span className="text-slate-400 text-[9px] font-bold">Bildirim: {new Date(issue.issue_date || issue.created_at).toLocaleTimeString('tr-TR', {hour:'2-digit', minute:'2-digit'})}</span>
                      </div>
                   </Link>
                 );
               })}
            </div>
         </div>
       )}

      {myTasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-8 shadow-sm border border-slate-100 dark:border-slate-800 text-center py-20 mt-6">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-10 h-10 text-primary" />
          </div>
          <h3 className="font-black text-2xl text-[var(--foreground)]">Görev Yok</h3>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-2">Bugün için planlanmış bir vardiya veya görev bulunmuyor. Sahadan ayrılabilirsiniz.</p>
        </div>
      ) : (
        <div className="space-y-5">
           <h3 className="font-extrabold text-slate-400 pl-4 uppercase tracking-widest text-xs">Aksiyon Akışı</h3>
           {myTasks.map(task => {
              const colorClasses = getStatusColor(task.status);
              return (
                 <div key={task.id} className={`p-5 rounded-[2rem] border-2 transition-all duration-300 relative ${colorClasses} ${task.status === 'Delayed' ? 'animate-pulse' : ''}`}>
                    {task.priority === 'Critical' && <span className="absolute -top-3 left-6 bg-red-500 text-white text-[10px] font-black px-3 py-1 rounded-full flex items-center shadow-md"><AlertCircle className="w-3 h-3 mr-1"/> KRİTİK GÖREV</span>}
                    {task.status === 'Delayed' && <span className="absolute -top-3 right-6 bg-red-600 text-white text-[10px] font-black px-3 py-1 rounded-full flex items-center shadow-md"><Clock className="w-3 h-3 mr-1"/> GECİKTİ</span>}
                    {task.status === 'Incomplete' && <span className="absolute -top-3 right-6 bg-orange-600 text-white text-[10px] font-black px-3 py-1 rounded-full flex items-center shadow-md"><AlertCircle className="w-3 h-3 mr-1"/> EKSİK GÖREV</span>}
                    <div className="flex items-center justify-between mb-4 mt-2">
                        <div>
                           <h4 className={`font-black text-xl leading-tight pr-4 ${(task.status === 'Done' || task.status === 'Incomplete') ? 'line-through opacity-70' : ''}`}>{task.title}</h4>
                           <div className="flex items-center gap-2 mt-2">
                              {(() => {
                                 let areaName = "GENEL ALAN";
                                 if (task.event_id) {
                                    const ev = todayEvents.find(e => e.id === task.event_id);
                                    const ar = areas.find(a => a.id === ev?.area_id);
                                    if (ar) areaName = ar.name;
                                 } else if (task.shift_id) {
                                    const sh = myShifts.find(s => s.id === task.shift_id);
                                    const ar = areas.find(a => a.id === sh?.area_id);
                                    if (ar) areaName = ar.name;
                                 }
                                 return (
                                    <span className="flex items-center text-[10px] font-black text-slate-500 bg-black/5 dark:bg-white/10 px-2 py-1 rounded-lg uppercase tracking-wider">
                                       <MapPin className="w-3 h-3 mr-1" /> {areaName}
                                    </span>
                                 );
                              })()}
                           </div>
                        </div>
                        <span className="flex items-center font-bold text-lg bg-white/60 dark:bg-black/20 px-3 py-1 rounded-xl shrink-0 h-fit self-start"><Clock className="w-4 h-4 mr-1.5"/> {task.target_time?.substring(0,5)}</span>
                     </div>
                    <div className="mt-5 pt-4 border-t border-black/10 dark:border-white/10 flex flex-col gap-3">
                       <div className="relative">
                          <MessageSquare className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                          <textarea className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/50 rounded-xl p-2.5 pl-9 text-xs sm:text-sm resize-none focus:ring-1 focus:ring-primary/50 text-slate-600 dark:text-slate-300 font-medium placeholder:text-slate-400 placeholder:font-medium" placeholder="Yöneticiye duruma veya operasyona dair not bırakın..." defaultValue={task.description || ''} onBlur={(e) => updateDescription(task.id, e.target.value)} rows={2} />
                       </div>
                       <div className="flex gap-3 mt-1">
                          {task.status === 'Todo' || task.status === 'Delayed' ? (
                             <Button onClick={() => setStatus(task.id, 'InProgress')} className="flex-1 h-14 rounded-2xl text-lg font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-500/30">
                                <Play className="fill-current w-5 h-5 mr-2" /> Göreve Başla
                             </Button>
                          ) : task.status === 'InProgress' ? (
                             <div className="flex gap-3 w-full">
                                <Button 
                                   onClick={() => setStatus(task.id, 'Todo')} 
                                   variant="outline" 
                                   className="flex-1 h-14 rounded-2xl text-base font-bold border-red-500/30 hover:border-red-500 text-red-500 hover:bg-red-500/10 dark:hover:bg-red-500/20 transition-all shadow-sm cursor-pointer"
                                >
                                   <AlertCircle className="w-5 h-5 mr-2" /> İptal Et
                                </Button>
                                <Button 
                                   onClick={() => setStatus(task.id, 'Done')} 
                                   className="flex-1 h-14 rounded-2xl text-base font-bold bg-green-500 hover:bg-green-600 text-white shadow-lg shadow-green-500/30 cursor-pointer"
                                >
                                   <CheckCircle2 className="w-5 h-5 mr-2" /> Tamamla
                                </Button>
                             </div>
                          ) : task.status === 'Incomplete' ? (
                             <div className="flex-1 flex items-center justify-center h-14 rounded-2xl font-extrabold text-lg text-orange-600 opacity-90">
                                <AlertCircle className="w-6 h-6 mr-2 text-orange-500" /> Eksik Tamamlandı
                             </div>
                          ) : (
                             <div className="flex-1 flex items-center justify-center h-14 rounded-2xl font-extrabold text-lg opacity-80">
                                <CheckCircle2 className="w-6 h-6 mr-2" /> Tamamlandı
                             </div>
                          )}
                       </div>
                    </div>
                 </div>
              )
           })}
        </div>
      )}
    
      {/* Saha Ekip Operasyon Notları (En Altta) */}
      {staffNotes.length > 0 && (
         <div className="space-y-4 pt-2">
            <h3 className="font-extrabold text-slate-400 pl-4 uppercase tracking-widest text-xs">Saha Operasyon Notları ({staffNotes.length})</h3>
            <div className="grid gap-3">
               {staffNotes.map(note => {
                  const author = profiles.find(p => p.id === note.created_by);
                  const authorText = author 
                    ? ((author.role === 'Etkinlik Koordinatörü' || author.role === 'Etkinlik Müdürü' || author.role === 'Asistan')
                      ? 'Sistem'
                      : `${author.full_name} (${author.role})`) 
                    : 'Sistem';
                  return (
                     <div key={note.id} className="bg-amber-50 dark:bg-amber-900/10 border-2 border-amber-500/20 rounded-[2rem] p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                           <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                              <MessageSquare className="w-5 h-5" />
                              <h3 className="font-black text-xs uppercase tracking-widest">Saha Ekip Notu</h3>
                           </div>
                           <span className="text-[9px] font-black text-slate-400 bg-black/5 dark:bg-white/10 px-2.5 py-0.5 rounded-lg uppercase">
                              {new Date(note.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                           </span>
                        </div>
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap italic bg-white/50 dark:bg-black/20 p-4 rounded-2xl border border-amber-500/10">
                           "{note.content}"
                        </p>
                        <div className="flex items-center gap-2">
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

      {/* Floating Action Buttons Group */}
      <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-4 items-end">
         {/* Canlı Sohbet Floating Butonu (FAB'ın Üstünde) */}
         <button 
            onClick={() => setIsChatOpen(true)}
            className="w-14 h-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full flex items-center justify-center shadow-xl hover:shadow-indigo-500/30 hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer border border-indigo-500 shrink-0"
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

         {/* Operasyon Notu Ekleme Floating Butonu (+ FAB) (Altta) */}
         {myNotesToday.length > 0 ? (
            <div className="flex flex-row-reverse items-center gap-3">
               <button 
                  onClick={() => setIsFabMenuOpen(!isFabMenuOpen)}
                  className={`w-14 h-14 rounded-full flex items-center justify-center shadow-xl hover:shadow-primary/30 hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer bg-primary text-white shrink-0 ${isFabMenuOpen ? 'rotate-45 bg-slate-600' : ''}`}
                  title="Operasyon Notu Menüsü"
               >
                  <Plus className="w-7 h-7" />
               </button>
               {isFabMenuOpen && (
                  <div className="flex flex-row gap-2 items-center animate-in fade-in slide-in-from-right-2 duration-200">
                     <button
                        onClick={() => {
                           setIsFabMenuOpen(false);
                           setIsMyNotesModalOpen(true);
                        }}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-widest px-4 py-2.5 rounded-2xl shadow-lg hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer flex items-center gap-2 border border-indigo-500"
                     >
                        <MessageSquare className="w-3.5 h-3.5" /> Notlarım
                     </button>
                     <button
                        onClick={() => {
                           setIsFabMenuOpen(false);
                           setNoteInput('');
                           setIsNoteModalOpen(true);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-widest px-4 py-2.5 rounded-2xl shadow-lg hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer flex items-center gap-2 border border-emerald-500"
                     >
                        <Plus className="w-3.5 h-3.5" /> Not Gönder
                     </button>
                  </div>
               )}
            </div>
         ) : (
            <button 
               onClick={() => {
                  setNoteInput('');
                  setIsNoteModalOpen(true);
               }}
               className="w-14 h-14 bg-primary text-white rounded-full flex items-center justify-center shadow-xl hover:shadow-primary/30 hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer shrink-0"
               title="Operasyon Notu Ekle"
            >
               <Plus className="w-7 h-7" />
            </button>
         )}
      </div>

      {/* Operasyon Notu Giriş Modalı */}
      {isNoteModalOpen && (
         <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-200">
            <div className="bg-[var(--card)] border-t sm:border border-[var(--border)] w-full max-w-lg rounded-t-[2rem] sm:rounded-3xl shadow-2xl animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 p-6 space-y-6 pb-8 sm:pb-6">
               <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
                  <div className="flex items-center gap-2.5 text-primary">
                     <MessageSquare className="w-5 h-5" />
                     <h3 className="font-extrabold text-lg text-slate-800 dark:text-white">Operasyon Notu Gir</h3>
                  </div>
                  <button 
                     onClick={() => setIsNoteModalOpen(false)}
                     className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full font-black text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300 transition-all cursor-pointer"
                  >
                     Kapat
                  </button>
               </div>

               <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">BUGÜNKÜ OPERASYON NOTU</label>
                  <textarea 
                     value={noteInput}
                     onChange={(e) => setNoteInput(e.target.value)}
                     className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-4 text-sm resize-none focus:ring-2 focus:ring-primary/50 text-slate-800 dark:text-slate-100 font-medium placeholder:text-slate-400" 
                     placeholder="Sahadaki operasyon akışına, ekip durumuna veya diğer önemli gelişmelere dair günlük bir not bırakın..." 
                     rows={5}
                  />
               </div>

               <div className="flex gap-3">
                  <Button 
                     onClick={async () => {
                        if (!user || !noteInput.trim()) return;
                        const { error } = await supabase.from('daily_notes').insert({
                           date: todayStr,
                           content: noteInput,
                           created_by: user.id
                        });

                        if (error) {
                           alert("Not kaydedilemedi: " + error.message);
                        } else {
                           setNoteInput('');
                           setIsNoteModalOpen(false);
                           alert("Operasyon notu başarıyla eklendi.");
                           fetchData();
                        }
                     }}
                     className="flex-1 h-12 rounded-xl text-sm font-bold bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20 cursor-pointer"
                  >
                     Notu Gönder
                  </Button>
               </div>
            </div>
         </div>
      )}

      {/* Personel Notlarım Modalı */}
      {isMyNotesModalOpen && (
         <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-200">
            <div className="bg-[var(--card)] border-t sm:border border-[var(--border)] w-full h-[85vh] sm:h-auto sm:max-h-[85vh] sm:max-w-2xl rounded-t-[2rem] sm:rounded-3xl shadow-2xl animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 p-5 sm:p-6 space-y-6 flex flex-col pb-8 sm:pb-6">
               <div className="flex items-center justify-between border-b border-[var(--border)] pb-4 shrink-0">
                  <div className="flex items-center gap-2.5 text-primary">
                     <MessageSquare className="w-5 h-5" />
                     <h3 className="font-extrabold text-lg text-slate-800 dark:text-white">Bugün Gönderdiğim Notlar ({myNotesToday.length})</h3>
                  </div>
                  <button 
                     onClick={() => {
                        setIsMyNotesModalOpen(false);
                        setEditingNoteId(null);
                     }}
                     className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full font-black text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300 transition-all cursor-pointer"
                  >
                     Kapat
                  </button>
               </div>

               <div className="space-y-4 overflow-y-auto flex-1 pr-1 pb-1">
                  {myNotesToday.length === 0 ? (
                     <p className="text-xs text-slate-400 italic text-center py-8">Bugün henüz bir not göndermediniz.</p>
                  ) : (
                     myNotesToday.map(note => {
                        const isEditing = editingNoteId === note.id;
                        return (
                           <div key={note.id} className="bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl space-y-4 transition-all">
                              <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-slate-800/50 pb-2">
                                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                    Not ID: #{note.id.substring(0, 8)}
                                 </span>
                                 <span className="text-[10px] font-black text-slate-400 bg-black/5 dark:bg-white/10 px-2 py-0.5 rounded-lg">
                                    {new Date(note.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                                 </span>
                              </div>

                              {isEditing ? (
                                 <div className="space-y-3">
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
                                          className="h-9 px-3 rounded-lg text-xs font-bold"
                                       >
                                          İptal
                                       </Button>
                                       <Button 
                                          onClick={() => handleUpdateMyNote(note.id)}
                                          className="h-9 px-4 rounded-lg text-xs font-bold bg-primary text-white"
                                       >
                                          Güncelle
                                       </Button>
                                    </div>
                                 </div>
                              ) : (
                                 <div className="space-y-3">
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed italic whitespace-pre-wrap">
                                       "{note.content}"
                                    </p>
                                    <div className="flex gap-3 justify-end pt-2 border-t border-slate-100 dark:border-slate-800/40">
                                       <button 
                                          onClick={() => {
                                             setEditingNoteId(note.id);
                                             setEditingNoteText(note.content || '');
                                          }}
                                          className="flex items-center gap-1 text-[10px] font-black uppercase text-indigo-600 hover:text-indigo-700 tracking-wider transition-colors cursor-pointer"
                                       >
                                          <Edit2 className="w-3.5 h-3.5" /> Düzenle
                                       </button>
                                       <button 
                                          onClick={() => handleDeleteMyNote(note.id)}
                                          className="flex items-center gap-1 text-[10px] font-black uppercase text-red-500 hover:text-red-600 tracking-wider transition-colors cursor-pointer"
                                       >
                                          <Trash2 className="w-3.5 h-3.5" /> Sil
                                       </button>
                                    </div>
                                 </div>
                              )}
                           </div>
                        );
                     })
                  )}
               </div>
            </div>
         </div>
      )}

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
                  <button 
                     onClick={() => setIsChatOpen(false)}
                     className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full font-black text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300 transition-all cursor-pointer"
                  >
                     Kapat
                  </button>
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
