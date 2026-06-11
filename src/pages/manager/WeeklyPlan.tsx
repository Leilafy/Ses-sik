import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { CalendarRange, Plus, Copy, ChevronLeft, ChevronRight, Clock, Trash2, Edit, FileText } from 'lucide-react';
import { exportWeeklyPlanPDF } from '../../lib/pdfExport';

const DAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

const SHIFT_CODES: Record<string, { start: string, end: string }> = {
  'A': { start: '08:00', end: '16:00' },
  'B': { start: '16:00', end: '00:00' },
  'C': { start: '00:00', end: '08:00' },
  'D': { start: '11:00', end: '19:00' },
  'E': { start: '09:00', end: '17:00' },
  'F': { start: '18:00', end: '02:00' },
  'G': { start: '10:00', end: '18:00' },
  'H': { start: '05:30', end: '13:30' },
  'I': { start: '12:00', end: '23:00' },
  'J': { start: '06:00', end: '14:00' },
  'K': { start: '14:00', end: '22:00' },
  'L': { start: '12:00', end: '20:00' },
  'M': { start: '12:00', end: '01:00' },
  'N': { start: '15:00', end: '23:00' },
  'P': { start: '20:00', end: '04:00' },
  'R': { start: '19:30', end: '03:00' },
  'T': { start: '17:00', end: '01:00' },
  'OFF': { start: '00:00', end: '00:00' },
  'Üİ': { start: '00:00', end: '00:00' }
};

export function WeeklyPlan() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [shifts, setShifts] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // ... (startOfWeek calculation)
  const startOfWeek = new Date(currentDate);
  const diff = startOfWeek.getDate() - startOfWeek.getDay() + (startOfWeek.getDay() === 0 ? -6 : 1);
  startOfWeek.setDate(diff);
  
  const weekDays = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(d.getDate() + i);
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
  });

  useEffect(() => {
    fetchData();
  }, [currentDate]);

  const fetchData = async () => {
    setIsLoading(true);
    const { data: shiftData } = await supabase.from('shifts').select('*').in('date', weekDays);
    const { data: tplData } = await supabase.from('shift_templates').select('*');
    const { data: profData } = await supabase.from('profiles').select('*');

    if (shiftData) setShifts(shiftData);
    if (tplData) setTemplates(tplData);
    if (profData) setProfiles(profData);
    setIsLoading(false);
  };

  const staffUsers = profiles.filter(u => 
    (u.role === 'Ekip Personeli' || 
     u.role === 'Asistan' || 
     u.role === 'Ses & Işık Müdürü' || 
     u.role === 'Ses & Işık Müdür Yardımcısı' || 
     u.role === 'Sahne Müdürü') && 
    u.active !== false
  ) || [];


  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState<string | null>(null); // holds date string if adding
  const [formData, setFormData] = useState({
    name: '', startTime: '09:00', endTime: '18:00', department: 'Genel', templateId: '', assignees: [] as string[]
  });

  const handleEditShift = (shift: any) => {
    setFormData({
       name: shift.name,
       startTime: shift.start_time,
       endTime: shift.end_time,
       department: shift.department,
       templateId: shift.template_id || '',
       assignees: [...(shift.assignees || [])]
    });
    setEditingShiftId(shift.id);
    setIsAdding(shift.date);
  };

  const selectShiftCode = (code: string) => {
    const times = SHIFT_CODES[code];
    if (times) {
      const shiftName = code === 'Üİ' ? 'Ücretli/Ücretsiz İzin' : `${code} Vardiyası`;
      setFormData({
        ...formData,
        name: shiftName,
        startTime: times.start,
        endTime: times.end
      });
    }
  };

  const handlePrevWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 7);
    setCurrentDate(d);
  };
  
  const handleNextWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 7);
    setCurrentDate(d);
  };

  const toggleAssignee = (id: string) => {
     if (formData.assignees.includes(id)) {
        setFormData({...formData, assignees: formData.assignees.filter(a => a !== id)});
     } else {
        setFormData({...formData, assignees: [...formData.assignees, id]});
     }
  };

  const handleSaveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdding && !editingShiftId) return;
    if (formData.assignees.length === 0) {
       alert('En az 1 personel seçmelisiniz.');
       return;
     }

    const payload = {
      name: formData.name,
      start_time: formData.startTime,
      end_time: formData.endTime,
      department: formData.department,
      template_id: formData.templateId || null,
      assignees: formData.assignees
    };

    if (editingShiftId) {
       const { error } = await supabase.from('shifts').update(payload).eq('id', editingShiftId);
       if (error) alert("Güncelleme hatası: " + error.message);
    } else {
       const { data: newShift, error } = await supabase.from('shifts').insert([{
         ...payload,
         date: isAdding!
       }]).select().single();

       if (error) {
          alert("Kaydetme hatası: " + error.message);
       } else if (newShift && formData.templateId) {
          const tpl = templates?.find(t => t.id === formData.templateId);
          if (tpl && tpl.tasks) {
             const tasksToCreate = tpl.tasks.map((task: any) => ({
                shift_id: newShift.id,
                title: task.title,
                status: 'Todo',
                target_time: task.targetTime || task.target_time,
                priority: task.priority || 'Normal'
             }));
             await supabase.from('tasks').insert(tasksToCreate);
          }
       }
    }

    setIsAdding(null);
    setEditingShiftId(null);
    setFormData({ name: '', startTime: '09:00', endTime: '18:00', department: 'Genel', templateId: '', assignees: [] });
    fetchData();
  };

  const handleDeleteShift = async (id: string) => {
     if (confirm('Bu vardiyayı iptal etmek istediğinize emin misiniz?')) {
        const { error } = await supabase.from('shifts').delete().eq('id', id);
        if (!error) fetchData();
     }
  };

  const handleCopyWeek = async () => {
     if (!confirm('Bu haftadaki tüm vardiyaları bir sonraki haftaya kopyalamak istiyor musunuz? (Çakışan tarihler yoksayılır)')) return;
     const currentWeekShifts = shifts || [];
     
     for (const shift of currentWeekShifts) {
        const oldDate = new Date(shift.date);
        oldDate.setDate(oldDate.getDate() + 7);
        const newDateStr = `${oldDate.getFullYear()}-${(oldDate.getMonth() + 1).toString().padStart(2, '0')}-${oldDate.getDate().toString().padStart(2, '0')}`;
        
        const { id: _oldId, created_at: _oldCreatedAt, ...restShift } = shift;

        const { data: newShift, error: shiftError } = await supabase.from('shifts').insert([{
           ...restShift,
           date: newDateStr
        }]).select().single();

        if (shiftError) {
           console.error("Vardiya kopyalama hatası:", shiftError.message);
           continue;
        }

        if (newShift) {
           const { data: oldTasks } = await supabase.from('tasks').select('*').eq('shift_id', shift.id);
           if (oldTasks && oldTasks.length > 0) {
              const tasksToCopy = oldTasks.map(t => {
                 const { id: _tId, created_at: _tCreatedAt, ...restTask } = t;
                 return {
                    ...restTask,
                    shift_id: newShift.id,
                    status: 'Todo'
                 };
              });
              const { error: taskError } = await supabase.from('tasks').insert(tasksToCopy);
              if (taskError) {
                 console.error("Görev kopyalama hatası:", taskError.message);
              }
           }
        }
     }
     handleNextWeek();
  };

  const handleClearWeek = async () => {
     if (!confirm('Seçili haftadaki tüm vardiyaları silmek istediğinize emin misiniz? Bu işlem geri alınamaz!')) return;
     
     setIsLoading(true);
     const { error } = await supabase.from('shifts').delete().in('date', weekDays);
     
     if (error) {
        alert("Hafta temizlenirken bir hata oluştu: " + error.message);
     }
     fetchData();
  };

  const handleDownloadPDF = () => {
    exportWeeklyPlanPDF(weekDays, shifts, profiles);
  };


  if (isLoading) return <div className="p-8 text-slate-500 font-bold animate-pulse">Haftalık plan yükleniyor...</div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-[var(--card)] p-6 rounded-2xl border border-[var(--border)] shadow-sm gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3"><CalendarRange className="text-primary w-8 h-8" /> Haftalık Plan</h1>
          <p className="text-slate-500 mt-2 font-medium">Vardiya programı ve otomatik şablon görev atamaları.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handleCopyWeek} className="rounded-xl font-bold bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 border-indigo-200 hover:bg-indigo-100">
             <Copy className="w-5 h-5 mr-2"/> Haftayı Kopyala
          </Button>
          <Button variant="outline" onClick={handleClearWeek} className="rounded-xl font-bold bg-red-50 dark:bg-red-900/20 text-red-600 border-red-200 hover:bg-red-100">
             <Trash2 className="w-5 h-5 mr-2"/> Haftayı Temizle
          </Button>
          <Button onClick={handleDownloadPDF} className="rounded-xl font-bold bg-primary hover:bg-primary/95 text-white">
             <FileText className="w-5 h-5 mr-2"/> PDF İndir
          </Button>
        </div>

      </div>

      <div className="flex justify-between items-center bg-[var(--card)] p-4 rounded-xl border border-[var(--border)] shadow-sm">
         <Button variant="ghost" onClick={handlePrevWeek}><ChevronLeft className="w-6 h-6"/></Button>
         <h2 className="font-black text-xl text-[var(--foreground)]">
            {new Date(weekDays[0]).toLocaleDateString('tr-TR', {day: 'numeric', month: 'long'})} 
            {' - '} 
            {new Date(weekDays[6]).toLocaleDateString('tr-TR', {day: 'numeric', month: 'long', year: 'numeric'})}
         </h2>
         <Button variant="ghost" onClick={handleNextWeek}><ChevronRight className="w-6 h-6"/></Button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-7 gap-4">
        {weekDays.map((dateStr) => {
           const dayObj = new Date(dateStr);
           const dayName = DAY_NAMES[dayObj.getDay()];
           const isToday = dateStr === `${new Date().getFullYear()}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}-${new Date().getDate().toString().padStart(2, '0')}`;
           const dayShifts = shifts.filter(s => s.date === dateStr) || [];

           return (
             <div key={dateStr} className={`flex flex-col bg-[var(--card)] border rounded-2xl overflow-hidden ${isToday ? 'border-primary shadow-md shadow-primary/10 ring-1 ring-primary' : 'border-[var(--border)] shadow-sm'}`}>
                <div className={`p-4 text-center border-b ${isToday ? 'bg-primary text-white' : 'bg-slate-50 dark:bg-slate-900/50 border-[var(--border)]'}`}>
                   <p className="font-extrabold text-sm uppercase opacity-90">{dayName}</p>
                   <p className="font-black text-2xl mt-1">{dayObj.getDate()}</p>
                </div>
                
                 <div className="flex-1 p-3 flex flex-col gap-3 min-h-[500px]">
                   {dayShifts.map(shift => {
                      const isOff = shift.name === 'OFF Vardiyası' || shift.name === 'OFF' || shift.name.toLowerCase().includes('off');
                      const isLeave = shift.name === 'Ücretli/Ücretsiz İzin' || shift.name === 'Üİ Vardiyası' || shift.name === 'Üİ' || shift.name.toLowerCase().includes('üi') || shift.name.toLowerCase().includes('izin') || shift.name.toLowerCase().includes('ücretli');
                      const isLeaveOrOff = isOff || isLeave;
                      
                      let cardClass = "bg-[var(--background)] border border-[var(--border)] rounded-xl p-3 relative group shadow-sm hover:border-primary/50 transition-colors";
                      let deptClass = "text-[10px] font-bold text-primary mb-1 uppercase tracking-wider";
                      let nameClass = "font-black text-[var(--foreground)] leading-tight";
                      
                      if (isOff) {
                        cardClass = "bg-red-50/70 dark:bg-red-950/10 border-red-200 dark:border-red-900/50 rounded-xl p-3 relative group shadow-sm hover:border-red-400/50 transition-colors";
                        deptClass = "text-[10px] font-bold text-red-600 dark:text-red-500 mb-1 uppercase tracking-wider";
                        nameClass = "font-black text-red-800 dark:text-red-400 leading-tight";
                      } else if (isLeave) {
                        cardClass = "bg-yellow-50/70 dark:bg-yellow-950/10 border-yellow-200 dark:border-yellow-900/50 rounded-xl p-3 relative group shadow-sm hover:border-yellow-400/50 transition-colors";
                        deptClass = "text-[10px] font-bold text-yellow-600 dark:text-yellow-500 mb-1 uppercase tracking-wider";
                        nameClass = "font-black text-yellow-800 dark:text-yellow-600 leading-tight";
                      }
                      
                      return (
                        <div key={shift.id} className={cardClass}>
                           <Button variant="ghost" className="absolute top-1 right-8 w-6 h-6 p-0 opacity-0 group-hover:opacity-100 text-slate-400 hover:text-primary hover:bg-slate-100" onClick={() => handleEditShift(shift)}><Edit className="w-3.5 h-3.5"/></Button>
                           <Button variant="ghost" className="absolute top-1 right-1 w-6 h-6 p-0 opacity-0 group-hover:opacity-100 text-red-500 hover:bg-red-50" onClick={() => handleDeleteShift(shift.id)}><Trash2 className="w-3.5 h-3.5"/></Button>
                           <p className={deptClass}>{shift.department} DPT.</p>
                           <p className={nameClass}>{shift.name}</p>
                           {!isLeaveOrOff && (
                             <p className="text-xs text-slate-500 flex items-center gap-1 mt-2 mb-3"><Clock className="w-3.5 h-3.5"/> {shift.start_time?.substring(0,5)} - {shift.end_time?.substring(0,5)}</p>
                           )}
                           
                           <div className="border-t border-[var(--border)] pt-2 flex -space-x-2 overflow-hidden mt-3">
                              {shift.assignees?.map((uid: string) => {
                                  const u = staffUsers.find(su => su.id === uid);
                                  return (
                                     <div key={uid} title={u?.full_name} className="inline-flex items-center justify-center w-7 h-7 rounded-full border-2 border-[var(--background)] bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase shadow-sm">
                                        {u?.full_name?.substring(0,2) || '??'}
                                     </div>
                                  )
                              })}
                           </div>
                        </div>
                      );
                    })}

                   {/* OFF DAY List */}
                   <div className="mt-4 pt-4 border-t border-dashed border-[var(--border)]">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span> OFF DAY / İZİNLİ
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {staffUsers.filter(u => !dayShifts.some(s => s.assignees?.includes(u.id))).map(u => (
                          <div key={u.id} className="px-2 py-1 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg text-[9px] font-bold text-slate-400 uppercase">
                            {u.full_name}
                          </div>
                        ))}
                      </div>
                   </div>

                   {isAdding === dateStr ? (
                     <form onSubmit={handleSaveShift} className="bg-primary/5 border border-primary/20 rounded-xl p-3 flex flex-col gap-2 relative mt-auto shadow-inner">
                        <div className="text-[10px] font-bold text-primary uppercase mb-1">Shift Seçin</div>
                        <div className="flex flex-wrap gap-1 mb-2">
                           {Object.keys(SHIFT_CODES).map(code => (
                             <button key={code} type="button" onClick={() => selectShiftCode(code)} className="w-7 h-7 flex items-center justify-center rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-black hover:bg-primary hover:text-white transition-colors">
                               {code}
                             </button>
                           ))}
                        </div>

                        <Input required placeholder="Vardiya Adı" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="h-8 text-xs font-bold" />
                        <div className="flex gap-2">
                           <Input required type="time" title="Başlangıç" value={formData.startTime} onChange={e => setFormData({...formData, startTime: e.target.value})} className="h-8 text-xs p-1" />
                           <Input required type="time" title="Bitiş" value={formData.endTime} onChange={e => setFormData({...formData, endTime: e.target.value})} className="h-8 text-xs p-1" />
                        </div>
                        <select value={formData.templateId} onChange={e => setFormData({...formData, templateId: e.target.value})} className="h-8 text-xs rounded-md border border-[var(--border)] px-1 bg-[var(--background)]">
                           <option value="">-- Şablonsuz --</option>
                           {templates?.map(t => <option key={t.id} value={t.id}>{t.title} ({t.tasks?.length || 0} H.)</option>)}
                        </select>
                        <div className="text-[11px] font-bold text-slate-500 mt-2 mb-1">Personel Ata ({formData.assignees.length})</div>
                        <div className="flex flex-wrap gap-1 mb-2">
                           {staffUsers
                             .filter(u => {
                               // Halihazırda başka bir vardiyada olanları gizle (düzenlediğimiz vardiya hariç)
                               const isAssignedElsewhere = dayShifts.some(s => 
                                 s.id !== editingShiftId && s.assignees?.includes(u.id)
                               );
                               return !isAssignedElsewhere;
                             })
                             .map(u => (
                             <button key={u.id} type="button" onClick={() => toggleAssignee(u.id)} className={`text-[10px] font-bold px-2 py-0.5 rounded transition-colors ${formData.assignees.includes(u.id) ? 'bg-primary border-primary text-white' : 'bg-[var(--background)] border-[var(--border)] text-slate-600 dark:text-slate-300'}`}>{u.full_name}</button>
                           ))}
                        </div>
                        <div className="flex gap-2 border-t border-[var(--border)] pt-2 mt-2">
                           <Button type="button" variant="outline" className="h-7 text-xs flex-1" onClick={() => { setIsAdding(null); setEditingShiftId(null); }}>İptal</Button>
                           <Button type="submit" className="h-7 text-xs flex-1 bg-primary">{editingShiftId ? 'Güncelle' : 'Kaydet'}</Button>
                        </div>
                     </form>
                   ) : (
                     <Button variant="ghost" className="border-2 border-dashed border-[var(--border)] hover:border-primary/50 text-slate-400 hover:text-primary hover:bg-primary/5 rounded-xl h-12 mt-auto shadow-sm" onClick={() => { setIsAdding(dateStr); setEditingShiftId(null); setFormData({ name: '', startTime: '09:00', endTime: '18:00', department: 'Genel', templateId: '', assignees: [] }); }}>
                        <Plus className="w-5 h-5"/> Vardiya
                     </Button>
                   )}
                </div>
             </div>
           )
        })}
      </div>
    </div>
  );
}
