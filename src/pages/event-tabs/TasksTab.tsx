import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { CircleDashed, ArrowRightCircle, CheckCircle2, Plus, Trash2, User as UserIcon, Clock } from 'lucide-react';

export function TasksTab({ eventId }: { eventId: string }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<any>({
    title: '', description: '', status: 'Todo', assignee_ids: [], target_time: ''
  });

  useEffect(() => {
    fetchData();
  }, [eventId]);

  const fetchData = async () => {
    setIsLoading(true);
    const { data: taskData } = await supabase.from('tasks').select('*').eq('event_id', eventId);
    const { data: userData } = await supabase.from('profiles').select('*');
    if (taskData) setTasks(taskData);
    if (userData) {
      const filteredUsers = userData.filter(u => 
        (u.role === 'Ekip Personeli' || 
         u.role === 'Asistan' || 
         u.role === 'Ses & Işık Müdürü' || 
         u.role === 'Ses & Işık Müdür Yardımcısı' || 
         u.role === 'Sahne Müdürü') && 
        u.active !== false
      );
      setUsers(filteredUsers);
    }
    setIsLoading(false);
  };
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim()) return;

    const assignees = formData.assignee_ids && formData.assignee_ids.length > 0 ? formData.assignee_ids : [null];
    
    const insertPayloads = assignees.map((uid: string | null) => ({
      event_id: eventId,
      title: formData.title.trim(),
      description: formData.description?.trim() || '',
      status: formData.status || 'Todo',
      assignee_id: uid,
      target_time: formData.target_time || null,
      created_by: user?.id || null
    }));

    await supabase.from('tasks').insert(insertPayloads);

    setIsAdding(false);
    setFormData({ title: '', description: '', status: 'Todo', assignee_ids: [], target_time: '' });
    fetchData();
  };

  const updateStatus = async (id: string, newStatus: string) => {
    await supabase.from('tasks').update({ status: newStatus }).eq('id', id);
    fetchData();
  };

  const deleteTask = async (id: string) => {
    if (confirm("Görevi silmek istediğinize emin misiniz?")) {
      await supabase.from('tasks').delete().eq('id', id);
      fetchData();
    }
  };

  if (isLoading || !tasks || !users) return <div className="p-8 text-center text-slate-500 font-medium animate-pulse">Görevler yükleniyor...</div>;

  const todoTasks = tasks.filter(t => t.status === 'Todo');
  const inProgressTasks = tasks.filter(t => t.status === 'InProgress');
  const doneTasks = tasks.filter(t => t.status === 'Done');

  const Column = ({ title, icon: Icon, colorClass, items }: { title: string, icon: any, colorClass: string, items: any[] }) => (
    <div className="flex-1 bg-slate-50/50 dark:bg-slate-900/30 rounded-3xl p-5 border border-[var(--border)] min-w-[300px]">
      <div className={`flex items-center gap-2 mb-6 pb-4 border-b border-[var(--border)] font-extrabold text-lg ${colorClass}`}>
        <Icon className="w-5 h-5" /> {title} <span className="ml-auto bg-[var(--background)] px-2.5 py-0.5 rounded-full text-xs border text-[var(--foreground)]">{items.length}</span>
      </div>
      <div className="space-y-4">
        {items.map(task => {
          const assignee = task.assignee_id ? users.find(u => u.id === task.assignee_id) : null;
          return (
            <div key={task.id} className="bg-[var(--card)] p-5 rounded-2xl shadow-sm border border-[var(--border)] hover:shadow-md transition-shadow group">
              <div className="flex justify-between items-start mb-2">
                <h4 className="font-bold text-[var(--foreground)] tracking-tight leading-tight pr-4">{task.title}</h4>
                <button onClick={() => deleteTask(task.id)} className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 className="w-4 h-4" /></button>
              </div>
              {task.description && <p className="text-xs text-slate-500 font-medium mb-4 line-clamp-2">{task.description}</p>}
              
              <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-[var(--border)]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-md w-fit max-w-full truncate" title={assignee?.full_name || 'Atanmadı'}>
                  <UserIcon className="w-3 h-3 shrink-0" /> {assignee?.full_name || 'Personel Atanmadı'}
                </div>
                
                {task.target_time && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-primary bg-primary/5 px-2.5 py-1.5 rounded-md w-fit">
                    <Clock className="w-3 h-3" /> {task.target_time.substring(0,5)}
                  </div>
                )}
                
                <div className="flex gap-1.5 justify-end w-full">
                  {task.status !== 'Todo' && <button onClick={() => updateStatus(task.id, 'Todo')} className="flex-1 py-1.5 flex justify-center rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 transition-colors" title="Bekliyor'a Al"><CircleDashed className="w-4 h-4" /></button>}
                  {task.status !== 'InProgress' && <button onClick={() => updateStatus(task.id, 'InProgress')} className="flex-1 py-1.5 flex justify-center rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-500 transition-colors" title="Devam Ediyor'a Al"><ArrowRightCircle className="w-4 h-4" /></button>}
                  {task.status !== 'Done' && <button onClick={() => updateStatus(task.id, 'Done')} className="flex-1 py-1.5 flex justify-center rounded-lg bg-green-50 hover:bg-green-100 dark:bg-green-900/30 dark:hover:bg-green-900/50 text-green-500 transition-colors" title="Tamamlandı İşaretle"><CheckCircle2 className="w-4 h-4" /></button>}
                </div>
              </div>
            </div>
          );
        })}
        {items.length === 0 && <div className="text-center py-8 text-slate-400 text-xs font-medium italic border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">Bu sütunda görev yok</div>}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl shadow-sm">
         <div>
            <h3 className="font-extrabold text-2xl tracking-tight text-[var(--foreground)]">Operasyon Görevleri</h3>
            <p className="text-slate-500 text-sm font-medium mt-1">Bu etkinlik için özel hazırlık ve operasyon görevleri.</p>
         </div>
         <Button onClick={() => setIsAdding(!isAdding)} className="rounded-full shadow-lg shadow-primary/20 gap-2 h-12 px-6 font-bold shrink-0"><Plus className="w-4 h-4"/> Yeni Görev</Button>
      </div>

      {isAdding && (
        <form onSubmit={handleCreate} className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-inner space-y-5 animate-in fade-in slide-in-from-top-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Görev Başlığı / Tanımı</label>
              <Input required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="h-12 font-bold focus-visible:ring-primary shadow-sm" placeholder="Örn: Sanatçı kulisine referans hoparlör kurulacak" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Anlık Durum</label>
              <select required className="flex h-12 font-bold w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-4 text-sm focus-visible:ring-primary shadow-sm" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})}>
                <option value="Todo">Bekliyor (Yapılacak)</option>
                <option value="InProgress">Devam Ediyor</option>
                <option value="Done">Tamamlandı</option>
              </select>
            </div>
            <div className="lg:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Detaylı Açıklama (Opsiyonel)</label>
              <Input value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="h-12 shadow-sm" placeholder="Görevle ilgili ekstra notlar veya dikkat edilecek hususlar..." />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Hedef Saat (Opsiyonel)</label>
              <Input type="time" value={formData.target_time} onChange={e => setFormData({...formData, target_time: e.target.value})} className="h-12 shadow-sm focus-visible:ring-primary" />
            </div>
            <div className="lg:col-span-3">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 block uppercase tracking-wider">Görevli Personel / Ekip (Çoklu Seçilebilir)</label>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-[var(--border)]">
                {users.map(u => (
                  <label key={u.id} className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all ${formData.assignee_ids.includes(u.id) ? 'bg-primary/10 border-primary text-primary' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'}`}>
                    <input 
                      type="checkbox" 
                      className="hidden" 
                      checked={formData.assignee_ids.includes(u.id)} 
                      onChange={() => {
                        const newIds = formData.assignee_ids.includes(u.id) 
                          ? formData.assignee_ids.filter((id: string) => id !== u.id)
                          : [...formData.assignee_ids, u.id];
                        setFormData({...formData, assignee_ids: newIds});
                      }} 
                    />
                    <div className={`w-4 h-4 rounded border flex items-center justify-center ${formData.assignee_ids.includes(u.id) ? 'bg-primary border-primary' : 'border-slate-300'}`}>
                      {formData.assignee_ids.includes(u.id) && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                    <span className="text-xs font-bold truncate">{u.full_name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-6 border-t border-[var(--border)]">
             <Button type="button" variant="ghost" onClick={() => setIsAdding(false)} className="px-6 h-12 rounded-xl font-bold">İptal</Button>
             <Button type="submit" className="px-8 h-12 rounded-xl shadow-md font-bold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 hover:scale-105 transition-transform">Görevi Oluştur</Button>
          </div>
        </form>
      )}

      <div className="flex overflow-x-auto gap-6 pb-6 pt-2 snap-x">
        <Column title="Yapılacaklar" icon={CircleDashed} colorClass="text-slate-500" items={todoTasks} snap-align="start" />
        <Column title="Devam Ediyor" icon={ArrowRightCircle} colorClass="text-blue-500" items={inProgressTasks} snap-align="start" />
        <Column title="Tamamlandı" icon={CheckCircle2} colorClass="text-green-500" items={doneTasks} snap-align="start" />
      </div>
    </div>
  );
}
