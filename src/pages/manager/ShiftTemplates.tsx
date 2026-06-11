import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Plus, Trash2, ClipboardList, Clock, AlertCircle, Edit } from 'lucide-react';

export function ShiftTemplates() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<any>({
    title: '',
    department: 'Kabin Ekibi',
    tasks: []
  });

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    setIsLoading(true);
    const { data } = await supabase.from('shift_templates').select('*');
    if (data) setTemplates(data);
    setIsLoading(false);
  };

  const handleEdit = (t: any) => {
    setFormData({ title: t.title, department: t.department, tasks: [...t.tasks] });
    setEditingId(t.id);
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addTask = () => {
    if (formData.tasks && formData.tasks.length >= 8) {
       alert("Sadelik kuralı gereği bir vardiyada en fazla 8 görev olabilir.");
       return;
    }
    setFormData({
      ...formData,
      tasks: [...(formData.tasks || []), { title: '', targetTime: '12:00', priority: 'Normal' }]
    });
  };

  const updateTask = (index: number, field: string, value: string) => {
    const updatedTasks = [...(formData.tasks || [])];
    updatedTasks[index] = { ...updatedTasks[index], [field]: value } as any;
    setFormData({ ...formData, tasks: updatedTasks });
  };

  const removeTask = (index: number) => {
     const updatedTasks = [...(formData.tasks || [])];
     updatedTasks.splice(index, 1);
     setFormData({ ...formData, tasks: updatedTasks });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.tasks || formData.tasks.length === 0) return;
    
    if (editingId) {
      const { error } = await supabase.from('shift_templates').update({
        title: formData.title,
        department: formData.department,
        tasks: formData.tasks
      }).eq('id', editingId);
      
      if (error) alert("Güncelleme hatası: " + error.message);
    } else {
      const { error } = await supabase.from('shift_templates').insert([{
        title: formData.title,
        department: formData.department,
        tasks: formData.tasks
      }]);
      
      if (error) alert("Kaydetme hatası: " + error.message);
    }
    
    setIsAdding(false);
    setEditingId(null);
    setFormData({ title: '', department: 'Kabin Ekibi', tasks: [] });
    fetchTemplates();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Şablonu silmek istediğinize emin misiniz?')) {
      const { error } = await supabase.from('shift_templates').delete().eq('id', id);
      if (!error) fetchTemplates();
    }
  };

  if (isLoading) return <div className="p-8 text-slate-500 font-bold animate-pulse">Şablonlar yükleniyor...</div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-[var(--card)] p-6 rounded-2xl border border-[var(--border)] shadow-sm gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3"><ClipboardList className="text-primary w-8 h-8" /> Vardiya Şablonları</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">Tekrar eden operasyonel görev zincirleri (Max 5-8 Görev).</p>
        </div>
        <Button onClick={() => { setIsAdding(true); setEditingId(null); setFormData({ title: '', department: 'Kabin Ekibi', tasks: [] }); }} className="gap-2 rounded-full px-6 shadow-md shadow-primary/20 shrink-0">
          <Plus className="w-5 h-5 mr-1" /> Yeni Şablon
        </Button>
      </div>

      {isAdding && (
        <form onSubmit={handleSave} className="bg-[var(--card)] rounded-3xl p-8 border border-[var(--border)] shadow-xl shadow-black/5 space-y-8">
          <h3 className="text-xl font-bold flex items-center gap-2 border-b border-[var(--border)] pb-4 text-[var(--foreground)]">Yeni Operasyon Şablonu Oluştur</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block mb-2">Şablon Adı</label>
              <Input required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="h-12 text-lg font-medium" placeholder="Örn: Akşam Etkinlik Kurulumu" />
            </div>
            <div>
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block mb-2">Departman</label>
              <select required className="flex h-12 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-sm" value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})}>
                <option value="Kabin Ekibi">Kabin Ekibi</option>
                <option value="Saha Ekibi">Saha Ekibi</option>
                <option value="DJ Ekibi">DJ Ekibi</option>
              </select>
            </div>
          </div>

          <div className="border border-[var(--border)] rounded-2xl overflow-hidden bg-[var(--background)]">
            <div className="bg-[var(--card)] px-6 py-4 flex justify-between items-center border-b border-[var(--border)]">
              <h4 className="font-bold text-[var(--foreground)]">Görev Akışı</h4>
              <Button type="button" onClick={addTask} variant="outline" size="sm" className="h-9 rounded-lg shadow-sm">
                <Plus className="w-4 h-4 mr-1.5"/> Görev Ekle
              </Button>
            </div>
            <div className="p-6 space-y-4">
              {(!formData.tasks || formData.tasks.length === 0) && (
                <div className="text-center py-10 text-slate-400 dark:text-slate-500 text-sm border-2 border-dashed border-[var(--border)] rounded-xl">Önce yeni bir görev ekleyin. Personel bu saatlere göre uyarılır.</div>
              )}
              {formData.tasks?.map((task: any, i: number) => (
                <div key={i} className="flex flex-col sm:flex-row gap-4 items-center group bg-[var(--card)] border border-[var(--border)] p-2 rounded-xl">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 ml-2">{i+1}</div>
                  <Input required className="flex-1 border-none bg-transparent shadow-none" placeholder="Örn: Tesisat Bağlantısı" value={task.title} onChange={e => updateTask(i, 'title', e.target.value)} />
                  <Input required type="time" className="w-32 bg-slate-50 dark:bg-slate-900 border-none" value={task.targetTime} onChange={e => updateTask(i, 'targetTime', e.target.value)} />
                  <select className="h-10 rounded-md border-none bg-slate-50 dark:bg-slate-900 px-3 min-w-[120px]" value={task.priority} onChange={e => updateTask(i, 'priority', e.target.value)}>
                    <option value="Normal">Normal Öncelik</option>
                    <option value="Critical">Kritik Görev</option>
                  </select>
                  <Button type="button" variant="ghost" onClick={() => removeTask(i)} className="text-red-500 hover:bg-red-500 hover:text-white shrink-0 rounded-lg mr-1"><Trash2 className="w-5 h-5"/></Button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t border-[var(--border)]">
            <Button type="button" variant="outline" onClick={() => { setIsAdding(false); setEditingId(null); }} className="px-6 rounded-xl h-12">İptal</Button>
            <Button type="submit" className="px-8 rounded-xl h-12 shadow-xl shadow-primary/20 bg-primary hover:bg-primary/90">{editingId ? 'Şablonu Güncelle' : 'Şablonu Kaydet'}</Button>
          </div>
        </form>
      )}

      {(!templates || templates.length === 0) && !isAdding && (
         <div className="text-center py-24 px-4 text-slate-500 dark:text-slate-400 bg-[var(--card)]/50 border-2 border-dashed border-[var(--border)] rounded-2xl flex flex-col items-center">
             <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
                <ClipboardList className="w-10 h-10 text-slate-400" />
             </div>
             <h3 className="text-xl font-bold text-[var(--foreground)] mb-2">Şablon Bulunamadı</h3>
             <p className="max-w-md">Henüz vardiya görevi serisi tanımlanmamış.</p>
             <Button onClick={() => setIsAdding(true)} variant="outline" className="mt-6 border-primary text-primary hover:bg-primary/5">İlk Şablonu Oluştur</Button>
         </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {templates?.map(t => (
          <div key={t.id} className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-sm hover:shadow-xl transition-shadow group flex flex-col justify-between">
             <div>
               <div className="flex justify-between items-start mb-6 border-b border-[var(--border)] pb-4">
                 <div>
                   <span className="text-[10px] font-black uppercase tracking-widest bg-primary/10 text-primary px-3 py-1 rounded-full">{t.department} Vardiyası</span>
                   <h3 className="text-2xl font-bold mt-3 text-[var(--foreground)] leading-tight">{t.title}</h3>
                 </div>
                 <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-800 flex flex-col items-center justify-center shrink-0 border border-[var(--border)]">
                    <span className="text-lg font-black leading-none">{t.tasks?.length || 0}</span>
                    <span className="text-[9px] font-bold text-slate-400">GÖREV</span>
                 </div>
               </div>
               <div className="space-y-4 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 dark:before:bg-slate-800">
                 {t.tasks?.map((task: any, i: number) => (
                   <div key={i} className="flex gap-4 relative z-10 items-center">
                     <div className="w-6 h-6 rounded-full bg-white dark:bg-[#020817] border-4 border-primary/20 group-hover:border-primary flex items-center justify-center shrink-0 shadow-sm transition-colors"></div>
                     <div className="flex-1 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/30 p-2.5 rounded-xl border border-[var(--border)]">
                       <p className="font-bold text-sm text-[var(--foreground)] truncate pr-2">{task.title}</p>
                       <div className="flex opacity-80 gap-3 text-xs text-slate-500 dark:text-slate-400 font-bold items-center shrink-0">
                          {task.priority === 'Critical' && <span className="text-red-500 flex items-center bg-red-500/10 px-2 py-0.5 rounded-md"><AlertCircle className="w-3 h-3 mr-1"/> KRİTİK</span>}
                          <span className="flex items-center"><Clock className="w-3.5 h-3.5 mr-1" /> {task.targetTime}</span>
                       </div>
                     </div>
                   </div>
                 ))}
               </div>
             </div>
             
             <div className="mt-8 pt-4 border-t border-[var(--border)] flex justify-end gap-2">
               <Button onClick={() => handleEdit(t)} variant="ghost" className="text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                 <Edit className="w-4 h-4 mr-2" /> Düzenle
               </Button>
               <Button onClick={() => handleDelete(t.id)} variant="ghost" className="text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-600 transition-colors">
                 <Trash2 className="w-4 h-4 mr-2" /> Şablonu Sil
               </Button>
             </div>
          </div>
        ))}
      </div>
    </div>
  );
}
