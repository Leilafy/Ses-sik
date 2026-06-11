import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { 
  User, 
  ChevronLeft, 
  Plus, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  MapPin, 
  Target, 
  TrendingUp, 
  Trash2,
  Calendar
} from 'lucide-react';

import { useAuth } from '../contexts/AuthContext';

export function StaffDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [profile, setProfile] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState({ title: '', target_time: '', priority: 'Normal', area_id: '' });
  const [currentTimeStr, setCurrentTimeStr] = useState(new Date().getHours().toString().padStart(2, '0') + ':' + new Date().getMinutes().toString().padStart(2, '0'));

  useEffect(() => {
    if (id) {
      fetchData();
      
      const timer = setInterval(() => {
        const now = new Date();
        setCurrentTimeStr(now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0'));
      }, 30000);

      const tasksSub = supabase
        .channel('staff-detail-tasks')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `assignee_id=eq.${id}` }, () => fetchData())
        .subscribe();

      return () => {
        clearInterval(timer);
        supabase.removeChannel(tasksSub);
      };
    }
  }, [id]);

  const fetchData = async () => {
    setIsLoading(true);
    const today = `${new Date().getFullYear()}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}-${new Date().getDate().toString().padStart(2, '0')}`;

    const { data: profileData } = await supabase.from('profiles').select('*').eq('id', id).single();
    const { data: allTasks } = await supabase.from('tasks').select('*');
    const { data: shiftData } = await supabase.from('shifts').select('*').eq('date', today);
    const { data: eventData } = await supabase.from('events').select('*');
    const { data: areaData } = await supabase.from('areas').select('*');

    if (profileData) setProfile(profileData);
    if (allTasks) {
      const myTasks = allTasks.filter(t => t.assignee_id === id).sort((a,b) => (a.target_time || '23:59').localeCompare(b.target_time || '23:59'));
      setTasks(myTasks);
    }
    if (shiftData) setShifts(shiftData);
    if (eventData) setEvents(eventData);
    if (areaData) setAreas(areaData);
    
    setIsLoading(false);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    // Try to find if this person has a shift today to link it automatically
    const todayShift = shifts.find(s => s.assignees?.includes(id));

    const { error } = await supabase.from('tasks').insert([{
      assignee_id: id,
      shift_id: todayShift?.id || null,
      title: formData.title,
      target_time: formData.target_time || null,
      area_id: formData.area_id || null,
      priority: formData.priority,
      status: 'Todo',
      created_by: user?.id || null
    }]);

    if (!error) {
      setIsAdding(false);
      setFormData({ title: '', target_time: '', priority: 'Normal', area_id: '' });
      fetchData();
    } else {
      console.error("Task add error:", error);
      alert("Görev eklenirken bir hata oluştu: " + error.message);
    }
  };

  const deleteTask = async (taskId: string) => {
     if (confirm("Bu görevi silmek istediğinize emin misiniz?")) {
        await supabase.from('tasks').delete().eq('id', taskId);
        fetchData();
     }
  };

  if (isLoading) return <div className="p-8 text-center animate-pulse">Yükleniyor...</div>;
  if (!profile) return <div className="p-8 text-center text-red-500 font-bold">Personel bulunamadı.</div>;

  const completedCount = tasks.filter(t => t.status === 'Done').length;
  const successRate = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
         <Button onClick={() => navigate(-1)} variant="ghost" className="gap-2 rounded-full">
            <ChevronLeft className="w-5 h-5" /> Geri Dön
         </Button>
          <div className="flex gap-2">
            {(() => {
              const isDoing = tasks.find(t => t.status === 'InProgress');
              const currentShift = shifts.find(s => s.assignees?.includes(id));
              const isOff = currentShift ? (currentShift.name === 'OFF Vardiyası' || currentShift.name === 'OFF' || currentShift.name.toLowerCase().includes('off')) : false;
              const isLeave = currentShift ? (currentShift.name === 'Ücretli/Ücretsiz İzin' || currentShift.name === 'Üİ Vardiyası' || currentShift.name === 'Üİ' || currentShift.name.toLowerCase().includes('üi') || currentShift.name.toLowerCase().includes('izin') || currentShift.name.toLowerCase().includes('ücretli')) : false;
              
              if (isDoing) {
                return (
                  <span className="px-4 py-1.5 bg-amber-500 text-white rounded-full text-xs font-black uppercase tracking-widest shadow-lg shadow-amber-500/20 animate-pulse">
                    GÖREVDE
                  </span>
                );
              }
              if (isLeave) {
                return (
                  <span className="px-4 py-1.5 bg-yellow-500 text-white rounded-full text-xs font-black uppercase tracking-widest shadow-lg shadow-yellow-500/20">
                    İZİNLİ (Üİ)
                  </span>
                );
              }
              if (isOff) {
                return (
                  <span className="px-4 py-1.5 bg-red-500 text-white rounded-full text-xs font-black uppercase tracking-widest shadow-lg shadow-red-500/20">
                    OFF GÜNÜ
                  </span>
                );
              }
              if (currentShift) {
                const sStart = (currentShift.start_time || currentShift.startTime || '').substring(0, 5);
                const sEnd = (currentShift.end_time || currentShift.endTime || '').substring(0, 5);

                const isUpcoming = sStart < sEnd 
                   ? (currentTimeStr < sStart) 
                   : (currentTimeStr < sStart && currentTimeStr > sEnd);
                   
                const isActive = sStart < sEnd 
                   ? (currentTimeStr >= sStart && currentTimeStr <= sEnd)
                   : (currentTimeStr >= sStart || currentTimeStr <= sEnd);

                if (isUpcoming) {
                  return (
                    <span className="px-4 py-1.5 bg-slate-500 text-white rounded-full text-xs font-black uppercase tracking-widest shadow-lg">
                      MESAI BAŞLANGICI: {sStart}
                    </span>
                  );
                } else if (isActive) {
                  return (
                    <span className="px-4 py-1.5 bg-emerald-500 text-white rounded-full text-xs font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20">
                      PERSONEL SAHADA
                    </span>
                  );
                } else {
                  return (
                    <span className="px-4 py-1.5 bg-red-500/80 text-white rounded-full text-xs font-black uppercase tracking-widest shadow-lg">
                      MESAİ BİTTİ ({sEnd})
                    </span>
                  );
                }
              }
              return null;
            })()}
            <span className="px-4 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-full text-xs font-black uppercase tracking-widest text-slate-500">
               {profile.role === 'Asistan' ? 'Ekip Personeli' : profile.role}
            </span>
          </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
         {/* Sidebar: Profile Info */}
         <div className="lg:w-1/3 space-y-6">
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-[2.5rem] p-8 text-center shadow-sm">
               <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6 text-primary border-4 border-white dark:border-slate-800 shadow-xl">
                  <User className="w-12 h-12" />
               </div>
               <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mb-1">{profile.full_name}</h1>
               <p className="text-slate-400 font-medium text-sm mb-6">{profile.email}</p>
               
               <div className="grid grid-cols-2 gap-4">
                  <div className="bg-[var(--background)] p-4 rounded-3xl border border-[var(--border)]">
                     <div className="text-[10px] font-black text-slate-400 uppercase mb-1">BAŞARI</div>
                     <div className="text-xl font-black text-primary">{successRate}%</div>
                  </div>
                  <div className="bg-[var(--background)] p-4 rounded-3xl border border-[var(--border)]">
                     <div className="text-[10px] font-black text-slate-400 uppercase mb-1">GÖREV</div>
                     <div className="text-xl font-black text-slate-900 dark:text-white">{tasks.length}</div>
                  </div>
               </div>
            </div>

            <div className="bg-indigo-600 rounded-[2.5rem] p-8 text-white shadow-lg shadow-indigo-500/20">
               <h3 className="font-black text-lg mb-4 flex items-center gap-2 italic uppercase tracking-tighter">
                  <TrendingUp className="w-5 h-5" /> Performas Özeti
               </h3>
               <div className="space-y-4">
                  <div className="flex justify-between items-center bg-white/10 p-3 rounded-2xl">
                     <span className="text-xs font-bold opacity-80 uppercase tracking-wider">Bugünkü Puan</span>
                     <span className="text-lg font-black">{completedCount * 10}</span>
                  </div>
                  <p className="text-[10px] font-medium opacity-70 leading-relaxed text-center">
                     Her tamamlanan görev 10 puan kazandırır. Başarı oranı %50'nin altına düştüğünde sistem puanı liderliği düşer.
                  </p>
               </div>
            </div>
         </div>

         {/* Main Content: Tasks */}
         <div className="lg:w-2/3 space-y-6">
            <div className="flex items-center justify-between px-4">
               <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  <Target className="w-6 h-6 text-primary" /> BUGÜNKÜ GÖREVLER
               </h2>
               <Button onClick={() => setIsAdding(!isAdding)} className="rounded-full h-10 gap-2 font-bold px-6">
                  <Plus className="w-4 h-4" /> EKSTRA GÖREV EKLE
               </Button>
            </div>

            {isAdding && (
               <form onSubmit={handleAddTask} className="bg-[var(--card)] border-2 border-primary/20 rounded-[2rem] p-6 shadow-lg animate-in slide-in-from-top-4 duration-300">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div className="md:col-span-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase ml-2 mb-1 block">Görev Başlığı</label>
                        <Input 
                           required 
                           value={formData.title} 
                           onChange={e => setFormData({...formData, title: e.target.value})} 
                           placeholder="Örn: Sanatçı girişinde bekle" 
                           className="h-12 rounded-xl"
                        />
                     </div>
                     <div>
                        <label className="text-[10px] font-black text-slate-500 uppercase ml-2 mb-1 block">Hedef Saat</label>
                        <Input 
                           type="time" 
                           value={formData.target_time} 
                           onChange={e => setFormData({...formData, target_time: e.target.value})} 
                           className="h-12 rounded-xl"
                        />
                     </div>
                     <div>
                        <label className="text-[10px] font-black text-slate-500 uppercase ml-2 mb-1 block">Öncelik</label>
                        <select 
                           className="w-full h-12 bg-[var(--background)] border border-[var(--border)] rounded-xl px-4 text-sm font-bold"
                           value={formData.priority}
                           onChange={e => setFormData({...formData, priority: e.target.value})}
                        >
                           <option value="Normal">Normal</option>
                           <option value="Yüksek">Yüksek</option>
                           <option value="Kritik">Kritik</option>
                        </select>
                     </div>
                     <div className="md:col-span-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase ml-2 mb-1 block">Mekan / Alan Seçin (Opsiyonel)</label>
                        <select 
                           className="w-full h-12 bg-[var(--background)] border border-[var(--border)] rounded-xl px-4 text-sm font-bold"
                           value={formData.area_id}
                           onChange={e => setFormData({...formData, area_id: e.target.value})}
                        >
                           <option value="">-- Genel Alan --</option>
                           {areas.map(a => (
                              <option key={a.id} value={a.id}>{a.name}</option>
                           ))}
                        </select>
                     </div>
                  </div>
                  <div className="flex justify-end gap-3 mt-6">
                     <Button type="button" variant="ghost" onClick={() => setIsAdding(false)}>İptal</Button>
                     <Button type="submit">Görevi Ata</Button>
                  </div>
               </form>
            )}

            <div className="space-y-4">
               {tasks.length > 0 ? (
                  tasks.map(task => {
                     const isDone = task.status === 'Done';
                     const now = new Date();
                     const nowStr = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
                     const isDelayed = (task.status === 'Delayed') || (task.target_time && task.target_time < nowStr && !isDone);
                     
                     const event = events.find(e => e.id === task.event_id);
                     const area = areas.find(a => 
                        (a.id === task.area_id) || 
                        (a.id === event?.area_id) || 
                        (a.id === shifts.find(s => s.id === task.shift_id)?.area_id)
                     );

                     return (
                        <div key={task.id} className={`bg-[var(--card)] border border-[var(--border)] rounded-3xl p-5 shadow-sm flex items-center justify-between group transition-all ${isDone ? 'opacity-60 grayscale-[0.5]' : isDelayed ? 'border-red-500/30 bg-red-500/5' : 'hover:border-primary/40'}`}>
                           <div className="flex items-center gap-4">
                              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isDone ? 'bg-green-500/10 text-green-500' : isDelayed ? 'bg-red-500/10 text-red-500 animate-pulse' : 'bg-primary/10 text-primary'}`}>
                                 {isDone ? <CheckCircle2 className="w-6 h-6" /> : isDelayed ? <AlertCircle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
                              </div>
                              <div>
                                 <h4 className={`font-bold text-slate-900 dark:text-white ${isDone ? 'line-through' : ''}`}>{task.title}</h4>
                                 <div className="flex items-center gap-3 mt-1">
                                    {task.target_time && (
                                       <span className="flex items-center text-[10px] font-bold text-slate-400">
                                          <Clock className="w-3 h-3 mr-1" /> {task.target_time.substring(0,5)}
                                       </span>
                                    )}
                                    {area && (
                                       <span className="flex items-center text-[10px] font-bold text-slate-400">
                                          <MapPin className="w-3 h-3 mr-1" /> {area.name}
                                       </span>
                                    )}
                                    {task.priority === 'Kritik' && (
                                       <span className="bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded uppercase">Kritik</span>
                                    )}
                                 </div>
                              </div>
                           </div>
                           <button onClick={() => deleteTask(task.id)} className="p-2 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all">
                              <Trash2 className="w-5 h-5" />
                           </button>
                        </div>
                     );
                  })
               ) : (
                  <div className="bg-slate-50 dark:bg-slate-900/50 border-2 border-dashed border-[var(--border)] rounded-[2.5rem] p-12 text-center">
                     <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Calendar className="w-8 h-8 text-slate-400" />
                     </div>
                     <h3 className="font-bold text-slate-900 dark:text-white">Bugün İçin Görev Yok</h3>
                     <p className="text-slate-500 text-sm mt-1">Bu personel için henüz bir görev atanmamış.</p>
                  </div>
               )}
            </div>
         </div>
      </div>
    </div>
  );
}
