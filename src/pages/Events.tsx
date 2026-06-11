import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Calendar, Plus, ChevronRight, ChevronLeft, Repeat, Edit, Trash2, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { exportWeeklyEventsPDF } from '../lib/pdfExport';

const DAYS_OF_WEEK = [
  { id: 1, name: 'Pazartesi' },
  { id: 2, name: 'Salı' },
  { id: 3, name: 'Çarşamba' },
  { id: 4, name: 'Perşembe' },
  { id: 5, name: 'Cuma' },
  { id: 6, name: 'Cumartesi' },
  { id: 0, name: 'Pazar' }
];

export function Events() {
  const { user } = useAuth();
  const isManager = user?.role === 'Admin' || user?.role === 'Ses & Işık Müdürü' || user?.role === 'Etkinlik Müdürü' || user?.role === 'Eğlence Müdürü' || user?.role === 'Eğlence Müdürü Asistanı';

  const [events, setEvents] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentWeekCycle, setCurrentWeekCycle] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'regular' | 'standard' | 'past'>('regular');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('calendar');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ title: '', date: '', time: '', type: '', area_id: 'genel-alan', artist_group_id: '', day_of_week: 1, week_cycle: 0, notes: '' });

  useEffect(() => {
    fetchData();
    calculateCurrentWeek();
  }, []);

  const calculateCurrentWeek = () => {
    const refDate = new Date('2024-01-01');
    refDate.setHours(0, 0, 0, 0);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    
    const dayDiff = Math.floor((now.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
    const weeks = Math.floor(dayDiff / 7);
    setCurrentWeekCycle((weeks % 2) === 0 ? 1 : 2);
  };

  const getWeekCycleForDate = (date: Date) => {
    const refDate = new Date('2024-01-01');
    refDate.setHours(0, 0, 0, 0);
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    
    const dayDiff = Math.floor((d.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
    const weeks = Math.floor(dayDiff / 7);
    return (weeks % 2) === 0 ? 1 : 2;
  };

  const getDailyEvents = (targetDate: Date) => {
    const dayOfWeek = targetDate.getDay();
    const weekCycle = getWeekCycleForDate(targetDate);
    const dateStr = `${targetDate.getFullYear()}-${(targetDate.getMonth() + 1).toString().padStart(2, '0')}-${targetDate.getDate().toString().padStart(2, '0')}`;

    const customEvents = events.filter(e => !e.is_standard && e.date === dateStr);
    const standardEvents = events.filter(e => {
      if (!e.is_standard) return false;
      const matchesRecurrence = e.day_of_week === dayOfWeek && (e.week_cycle === 0 || e.week_cycle === weekCycle);
      if (!matchesRecurrence) return false;
      const hasClone = customEvents.some(ce => ce.title === e.title && ce.time === e.time);
      return !hasClone;
    });

    return [...customEvents, ...standardEvents].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  };

  const fetchData = async () => {
    setIsLoading(true);
    const { data: eventList } = await supabase.from('events').select('*').order('created_at', { ascending: false });
    const { data: areaList } = await supabase.from('areas').select('*');

    if (eventList) {
      const mappedEvents = eventList.map(e => ({
        ...e,
        area_id: e.area_id || 'genel-alan'
      }));
      setEvents(mappedEvents);
    }
    if (areaList) setAreas([...areaList, { id: 'genel-alan', name: 'Genel Alan', active: true }]);
    setIsLoading(false);
  };

  const handleEdit = (e: any) => {
     const cleanNotes = (notes: string) => {
       return (notes || '').replace(/\s*__CLONED_FROM_STANDARD__\s*/g, '').trim();
     };
     setFormData({ 
        title: e.title, 
        date: e.date === 'STANDART' ? '' : (e.date || ''), 
        time: e.time || '', 
        type: e.type || '', 
        area_id: e.area_id || 'genel-alan', 
        artist_group_id: e.artist_group_id || '',
        day_of_week: e.day_of_week || 1,
        week_cycle: e.week_cycle || 0,
        notes: cleanNotes(e.notes)
      });
     setEditingId(e.id);
     setIsAdding(true);
     const todayStr = new Date().toISOString().split('T')[0];
     setActiveTab(e.is_standard ? 'standard' : (e.date && e.date < todayStr ? 'past' : 'regular'));
     window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasMarker = editingId ? events.find(ev => ev.id === editingId)?.notes?.includes('__CLONED_FROM_STANDARD__') : false;
    const eventPayload = { 
      title: formData.title,
      type: formData.type,
      time: formData.time,
      area_id: formData.area_id === 'genel-alan' ? null : (formData.area_id || null),
      artist_group_id: formData.artist_group_id || null,
      notes: formData.notes + (hasMarker ? '\n\n__CLONED_FROM_STANDARD__' : ''),
      day_of_week: activeTab === 'standard' ? formData.day_of_week : null,
      week_cycle: activeTab === 'standard' ? formData.week_cycle : 0,
      date: activeTab === 'standard' ? 'STANDART' : formData.date,
      is_standard: activeTab === 'standard',
      status: editingId ? undefined : (activeTab === 'standard' ? 'Active' : 'Draft')
    };

    if (editingId) {
      await supabase.from('events').update(eventPayload).eq('id', editingId);
    } else {
      await supabase.from('events').insert([eventPayload]);
    }

    setIsAdding(false);
    setEditingId(null);
    setFormData({ title: '', date: '', time: '', type: '', area_id: 'genel-alan', artist_group_id: '', day_of_week: 1, week_cycle: 0, notes: '' });
    fetchData();
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isManager) return;
    if (confirm('Bu etkinliği silmek istediğinize emin misiniz?')) {
      await supabase.from('events').delete().eq('id', id);
      fetchData();
    }
  };

  const handleDownloadWeeklyPDF = async () => {
    // 1. Get dates of the week containing selectedDate (Monday to Sunday)
    const current = new Date(selectedDate);
    const day = current.getDay(); // 0: Sun, 1: Mon, ...
    const distanceToMonday = day === 0 ? -6 : 1 - day; // Monday start
    
    const monday = new Date(current);
    monday.setDate(current.getDate() + distanceToMonday);
    monday.setHours(0, 0, 0, 0);

    const weekDaysData: { dateStr: string; dayName: string; events: any[] }[] = [];
    const dayNames = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      
      const dayEvents = getDailyEvents(date);

      weekDaysData.push({
        dateStr: `${date.getDate()}.${(date.getMonth() + 1).toString().padStart(2, '0')}.${date.getFullYear()}`,
        dayName: dayNames[i],
        events: dayEvents
      });
    }

    const firstDate = new Date(monday);
    const lastDate = new Date(monday);
    lastDate.setDate(monday.getDate() + 6);
    const dateRangeStr = `${firstDate.getDate()}.${(firstDate.getMonth() + 1).toString().padStart(2, '0')}.${firstDate.getFullYear()} - ${lastDate.getDate()}.${(lastDate.getMonth() + 1).toString().padStart(2, '0')}.${lastDate.getFullYear()}`;

    await exportWeeklyEventsPDF(dateRangeStr, weekDaysData, areas);
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const filteredEvents = events.filter(e => {
    if (activeTab === 'standard') return e.is_standard;
    if (activeTab === 'past') return !e.is_standard && e.date && e.date < todayStr;
    return !e.is_standard && (e.date >= todayStr || !e.date);
  });

  if (isLoading) return <div className="p-8 text-white text-center font-bold">Yükleniyor...</div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-[var(--card)] p-6 rounded-2xl border border-[var(--border)] shadow-sm gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3"><Calendar className="text-primary w-8 h-8" /> Etkinlik Takvimi</h1>
          <p className="text-slate-500 mt-2 font-medium flex items-center gap-2">
            Organizasyon ve operasyon takvimi. 
            {activeTab === 'standard' && (
              <span className={`px-3 py-1 rounded-full text-[10px] font-black ${currentWeekCycle === 1 ? 'bg-blue-500/10 text-blue-500' : 'bg-purple-500/10 text-purple-500'}`}>
                ŞU AN: {currentWeekCycle}. HAFTA DÖNGÜSÜ
              </span>
            )}
          </p>
        </div>
         <div className="flex gap-3">
           <Button onClick={handleDownloadWeeklyPDF} variant="outline" className="gap-2 rounded-full px-6 border-[var(--border)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 h-10 shadow-sm shrink-0">
             <FileText className="w-4 h-4 text-primary" /> Haftalık Rapor Al (PDF)
           </Button>
           <div className="flex bg-[var(--background)] p-1 rounded-full border border-[var(--border)] mr-2">
             <Button variant={viewMode === 'calendar' ? 'default' : 'ghost'} onClick={() => setViewMode('calendar')} size="sm" className="rounded-full h-8 text-xs font-bold">Takvim</Button>
             <Button variant={viewMode === 'list' ? 'default' : 'ghost'} onClick={() => setViewMode('list')} size="sm" className="rounded-full h-8 text-xs font-bold">Liste</Button>
           </div>
           {isManager && (
             <Button onClick={() => { setIsAdding(true); setEditingId(null); setFormData({ title: '', date: '', time: '', type: '', area_id: 'genel-alan', artist_group_id: '', day_of_week: 1, week_cycle: 0, notes: '' }); }} className="gap-2 rounded-full px-6 shadow-md shadow-primary/20 shrink-0 h-10">
               <Plus className="w-5 h-5" /> {activeTab === 'standard' ? 'Standart Ekle' : 'Yeni Planla'}
             </Button>
           )}
         </div>
      </div>

        {viewMode === 'list' && (
          <div className="flex gap-4 border-b border-[var(--border)] pb-1">
            <button onClick={() => { setActiveTab('regular'); setIsAdding(false); }} className={`px-4 py-2 font-bold text-sm transition-colors border-b-2 ${activeTab === 'regular' ? 'border-primary text-[var(--foreground)]' : 'border-transparent text-slate-500'}`}>Planlanan Özel Etkinlikler</button>
            <button onClick={() => { setActiveTab('past'); setIsAdding(false); }} className={`px-4 py-2 font-bold text-sm transition-colors border-b-2 ${activeTab === 'past' ? 'border-primary text-[var(--foreground)]' : 'border-transparent text-slate-500'}`}>Geçmiş Özel Etkinlikler</button>
            <button onClick={() => { setActiveTab('standard'); setIsAdding(false); }} className={`flex items-center gap-1.5 px-4 py-2 font-bold text-sm transition-colors border-b-2 ${activeTab === 'standard' ? 'border-primary text-primary' : 'border-transparent text-slate-500'}`}><Repeat className="w-4 h-4" /> Standart (2 Haftalık Döngü)</button>
          </div>
        )}

      {isAdding && (
        <form onSubmit={handleAdd} className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-8 shadow-lg space-y-6">
          <h3 className="font-bold text-xl">{editingId ? 'Düzenle' : 'Yeni Etkinlik'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block">Etkinlik Başlığı</label>
              <Input required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block">Tür</label>
              <Input required value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} />
            </div>
            
            {activeTab === 'standard' ? (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block">GÜN</label>
                  <select className="h-12 w-full rounded-xl bg-[var(--background)] border border-[var(--border)] px-4" value={formData.day_of_week} onChange={e => setFormData({...formData, day_of_week: Number(e.target.value)})}>
                    {DAYS_OF_WEEK.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block">HAFTA DÖNGÜSÜ</label>
                  <select className="h-12 w-full rounded-xl bg-[var(--background)] border border-[var(--border)] px-4" value={formData.week_cycle} onChange={e => setFormData({...formData, week_cycle: Number(e.target.value)})}>
                    <option value={0}>Her Hafta</option>
                    <option value={1}>1. Hafta (A)</option>
                    <option value={2}>2. Hafta (B)</option>
                  </select>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block">Tarih</label>
                <Input required type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} />
              </div>
            )}
            
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block">Saat</label>
              <Input required type="time" value={formData.time} onChange={e => setFormData({...formData, time: e.target.value})} />
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block">Mekan</label>
              <select className="h-12 w-full rounded-xl bg-[var(--background)] border border-[var(--border)] px-4" value={formData.area_id} onChange={e => setFormData({...formData, area_id: e.target.value})}>
                <option value="">Mekan Seçin</option>
                <option value="genel-alan">Genel Alan</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>

            <div className="space-y-2 lg:col-span-3">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block">Yönetici / Operasyon Notları</label>
              <textarea 
                className="w-full min-h-[120px] rounded-xl bg-[var(--background)] border border-[var(--border)] p-4 text-sm font-medium focus:ring-2 focus:ring-primary/20 outline-none" 
                value={formData.notes} 
                onChange={e => setFormData({...formData, notes: e.target.value})}
                placeholder="Etkinlik ile ilgili teknik veya operasyonel notlar..."
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setIsAdding(false)}>İptal</Button>
            <Button type="submit">Kaydet</Button>
          </div>
        </form>
      )}

       {viewMode === 'list' ? (
         <div className="grid grid-cols-1 gap-4">
           {filteredEvents.map(e => {
             const area = areas.find(a => a.id === e.area_id);
             let displayDate = e.is_standard ? (DAYS_OF_WEEK.find(d => d.id === e.day_of_week)?.name || '') : e.date;
 
             return (
               <Link key={e.id} to={`/events/${e.id}`} className="block bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 hover:border-primary/50 transition-all group relative overflow-hidden">
                 <div className="flex items-center justify-between">
                   <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold">
                         {e.is_standard ? <Repeat className="w-6 h-6" /> : <Calendar className="w-6 h-6" />}
                      </div>
                      <div>
                         <div className="flex items-center gap-2">
                           <h3 className="text-lg font-bold">{e.title}</h3>
                           {e.is_standard && (
                             <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                               e.week_cycle === 0 ? 'bg-slate-100 text-slate-500' : 
                               e.week_cycle === 1 ? 'bg-blue-100 text-blue-500' : 'bg-purple-100 text-purple-500'
                             }`}>
                               {e.week_cycle === 0 ? 'HER HAFTA' : `${e.week_cycle}. HAFTA`}
                             </span>
                           )}
                         </div>
                         <div className="text-sm text-slate-500 flex gap-4">
                            <span>{displayDate}</span>
                            <span>{e.time}</span>
                            <span>{area?.name}</span>
                         </div>
                      </div>
                   </div>
                   <div className="flex gap-2">
                      {isManager && (
                        <div className="flex items-center gap-1" onClick={(ev) => ev.preventDefault()}>
                          <Button variant="ghost" size="icon" onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); handleEdit(e); }}><Edit className="w-4 h-4"/></Button>
                          <Button variant="ghost" size="icon" onClick={(ev) => handleDelete(ev, e.id)} className="text-red-500"><Trash2 className="w-4 h-4"/></Button>
                        </div>
                      )}
                      <ChevronRight className="w-5 h-5 text-slate-400" />
                   </div>
                 </div>
               </Link>
             );
           })}
         </div>
       ) : (
         /* CALENDAR VIEW */
         <div className="bg-[var(--card)] border border-[var(--border)] rounded-[2rem] p-6 shadow-sm overflow-hidden">
           <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white capitalize">{currentMonth.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}</h3>
              <div className="flex gap-2 bg-[var(--background)] p-1.5 rounded-2xl border border-[var(--border)]">
                 <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl" onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}>
                   <ChevronLeft className="w-5 h-5" />
                 </Button>
                 <Button variant="ghost" className="h-10 px-4 rounded-xl font-bold" onClick={() => setCurrentMonth(new Date())}>Bugün</Button>
                 <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl" onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}>
                   <ChevronRight className="w-5 h-5" />
                 </Button>
              </div>
           </div>

           <div className="grid grid-cols-7 gap-2">
              {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(d => (
                <div key={d} className="text-center py-2 text-[10px] font-black uppercase tracking-widest text-slate-400">{d}</div>
              ))}
              
              {/* Calendar Grid Logic */}
              {Array.from({ length: 42 }).map((_, i) => {
                 const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
                 // Adjust for Monday start (0: Sun, 1: Mon... -> so we want 0: Mon, 6: Sun)
                 let startOffset = firstDayOfMonth.getDay() - 1;
                 if (startOffset === -1) startOffset = 6;
                 
                 const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i - startOffset + 1);
                 const today = new Date();
                 today.setHours(0, 0, 0, 0);
                 const dateCopy = new Date(date);
                 dateCopy.setHours(0, 0, 0, 0);

                 const isToday = dateCopy.getTime() === today.getTime();
                 const isPast = dateCopy.getTime() < today.getTime();
                 const isCurrentMonth = date.getMonth() === currentMonth.getMonth();
                 
                 const weekCycle = getWeekCycleForDate(date);
                 const dayEvents = getDailyEvents(date);

                 return (
                   <div 
                     key={i} 
                     onClick={() => setSelectedDate(new Date(date))}
                     className={`min-h-[60px] md:min-h-[120px] p-1 md:p-2 rounded-xl md:rounded-2xl border transition-all relative cursor-pointer ${
                       date.toDateString() === selectedDate.toDateString() ? 'ring-2 ring-primary border-primary z-10' : ''
                     } ${
                       isToday 
                       ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-500 shadow-lg shadow-amber-500/20' 
                       : isCurrentMonth 
                          ? 'bg-[var(--background)] border-[var(--border)]' 
                          : 'bg-slate-50 dark:bg-slate-900/50 border-transparent opacity-30'
                     } ${isPast && isCurrentMonth ? 'opacity-50 grayscale-[0.3]' : ''}`}
                   >
                      <div className="flex justify-between items-start mb-1 md:mb-2">
                        <span className={`text-[10px] md:text-xs font-black ${isToday ? 'text-amber-600 dark:text-amber-400 scale-110 md:scale-125' : 'text-slate-400'}`}>
                           {date.getDate()}
                        </span>
                        {isCurrentMonth && (
                          <span className={`text-[7px] md:text-[8px] font-black px-1 md:px-1.5 py-0.5 rounded ${
                            isToday ? 'bg-amber-500 text-white' : 
                            weekCycle === 1 ? 'bg-blue-500/10 text-blue-500' : 'bg-purple-500/10 text-purple-500'
                          }`}>
                             H{weekCycle}
                          </span>
                        )}
                      </div>

                      {/* Desktop View: Full List */}
                      <div className="hidden md:block space-y-1">
                         {dayEvents.map(e => (
                           <Link 
                             key={e.id} 
                             to={`/events/${e.id}`} 
                             className={`block p-1.5 rounded-lg text-[10px] font-bold leading-tight truncate shadow-sm transition-transform active:scale-95 ${
                               isToday 
                               ? 'bg-amber-600 text-white' 
                               : e.is_standard ? 'bg-indigo-500 text-white' : 'bg-emerald-500 text-white'
                             } ${isPast ? 'opacity-70' : ''}`}
                           >
                             <span className="opacity-70 mr-1">{e.time?.substring(0,5)}</span>
                             {e.title}
                           </Link>
                         ))}
                      </div>

                      {/* Mobile View: Dots */}
                      <div className="md:hidden flex flex-wrap gap-1 mt-1">
                         {dayEvents.map(e => (
                           <div key={e.id} className={`w-1.5 h-1.5 rounded-full ${e.is_standard ? 'bg-indigo-500' : 'bg-emerald-500'} ${isPast ? 'opacity-50' : ''}`} />
                         ))}
                      </div>
                   </div>
                 );
              })}
           </div>

           {/* Mobile Selected Day Detail List */}
           <div className="md:hidden mt-8 space-y-4">
              <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2">
                 <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center text-primary font-black text-sm">{selectedDate.getDate()}</div>
                 <h4 className="font-black text-slate-900 dark:text-white uppercase tracking-tighter">
                   {selectedDate.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}
                 </h4>
              </div>
              <div className="space-y-3">
                 {getDailyEvents(selectedDate).length > 0 ? (
                    getDailyEvents(selectedDate).map(e => (
                      <Link key={e.id} to={`/events/${e.id}`} className="flex items-center justify-between p-4 bg-[var(--background)] border border-[var(--border)] rounded-2xl shadow-sm">
                         <div className="flex items-center gap-3">
                            <span className="text-xs font-black text-primary bg-primary/10 px-2 py-1 rounded-lg">{e.time?.substring(0,5)}</span>
                            <span className="font-bold text-sm text-slate-900 dark:text-white">{e.title}</span>
                         </div>
                         <ChevronRight className="w-4 h-4 text-slate-400" />
                      </Link>
                    ))
                 ) : (
                    <div className="text-center py-8 text-slate-400 text-xs font-medium bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-[var(--border)]">
                       Bu tarihte planlanmış etkinlik bulunmuyor.
                    </div>
                 )}
              </div>
           </div>
         </div>
       )}
    </div>
  );
}
