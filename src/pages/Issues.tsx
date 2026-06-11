import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { AlertOctagon, Plus, Trash2, Wrench, CheckCircle, DownloadCloud, MapPin } from 'lucide-react';
import { exportIssuesPDF } from '../lib/pdfExport';

export function Issues() {
  const { user } = useAuth();
  const isManager = user?.role !== 'Ekip Personeli';
  
  const [issues, setIssues] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState({ description: '', inventory_id: '', area_id: '' });
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [tempNote, setTempNote] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    const { data: issueData } = await supabase.from('issue_reports').select('*').order('created_at', { ascending: false });
    const { data: invData } = await supabase.from('inventory').select('*');
    const { data: areaData } = await supabase.from('areas').select('*');
    if (issueData) setIssues(issueData);
    if (invData) setInventory(invData);
    if (areaData) setAreas(areaData);
    setIsLoading(false);
  };

  const startEditNote = (issue: any) => {
    setEditingNoteId(issue.id);
    setTempNote(issue.notes || '');
  };

  const saveNote = async (id: string) => {
    await supabase.from('issue_reports').update({ notes: tempNote }).eq('id', id);
    setEditingNoteId(null);
    setTempNote('');
    fetchData();
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    await supabase.from('issue_reports').insert([{
      description: formData.description,
      inventory_id: formData.inventory_id || null,
      area_id: formData.area_id || null,
      reported_by: user.id,
      status: 'Open',
      issue_date: new Date().toISOString()
    }]);
    
    // Auto flag inventory
    if (formData.inventory_id) {
      await supabase.from('inventory').update({ status: 'Maintenance' }).eq('id', formData.inventory_id);
    }
    
    setIsAdding(false);
    setFormData({ description: '', inventory_id: '', area_id: '' });
    fetchData();
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from('issue_reports').update({ status }).eq('id', id);
    fetchData();
  };

  const deleteIssue = async (id: string) => {
    if (confirm("Arıza kaydını silmek istediğinize emin misiniz?")) {
      await supabase.from('issue_reports').delete().eq('id', id);
      fetchData();
    }
  };

  if (isLoading) return <div className="p-8 text-center animate-pulse">Arıza Kayıtları Yükleniyor...</div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 bg-[var(--card)] p-6 rounded-3xl border border-[var(--border)] shadow-sm">
        <div className="flex-1">
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-3"><AlertOctagon className="text-primary w-7 h-7 md:w-8 md:h-8" /> Arıza & Bakım Merkezi</h1>
          <p className="text-slate-500 mt-2 font-medium text-sm md:text-base">Saha ve depo ekipmanlarındaki tüm teknik sorunların canlı takibi.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
          <Button onClick={() => issues && inventory && exportIssuesPDF(issues, inventory)} variant="outline" className="gap-2 rounded-xl h-11 px-6 shadow-sm font-bold order-2 sm:order-1 flex-1 sm:flex-none justify-center"><DownloadCloud className="w-5 h-5"/> PDF İndir</Button>
          <Button onClick={() => setIsAdding(!isAdding)} className="gap-2 rounded-xl px-8 h-12 shadow-lg shadow-primary/20 bg-red-600 hover:bg-red-700 text-white font-bold order-1 sm:order-2 flex-1 sm:flex-none justify-center">
            <Plus className="w-5 h-5" /> Arıza Bildir
          </Button>
        </div>
      </div>

      {isAdding && (
         <form onSubmit={handleAdd} className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-md space-y-6">
           <h3 className="text-xl font-bold border-b border-[var(--border)] pb-4 text-red-500 flex items-center gap-2"><Plus className="w-5 h-5"/> Yeni Arıza Bildirimi Oluştur</h3>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="text-sm font-bold block mb-2 text-slate-700 dark:text-slate-300">Sorun / Arıza Açıklaması</label>
                <Input required value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="h-14 border-red-200 dark:border-red-900 focus-visible:ring-red-500 bg-red-50 dark:bg-red-900/10 text-lg font-medium" placeholder="Meydana gelen sorunu detaylıca açıklayın..." />
              </div>
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                     <label className="text-sm font-bold block mb-2 text-slate-700 dark:text-slate-300">İlgili Ekipman (Opsiyonel)</label>
                     <select className="flex h-14 font-medium w-full rounded-2xl border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-sm" value={formData.inventory_id} onChange={e => setFormData({...formData, inventory_id: e.target.value})}>
                        <option value="">Ekipman Bağlanmadı</option>
                        {inventory?.map(i => <option key={i.id} value={i.id}>{i.brand_model}</option>)}
                     </select>
                  </div>
                  <div>
                     <label className="text-sm font-bold block mb-2 text-slate-700 dark:text-slate-300">Konum / Mekan</label>
                     <select className="flex h-14 font-medium w-full rounded-2xl border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-sm" value={formData.area_id} onChange={e => setFormData({...formData, area_id: e.target.value})}>
                        <option value="">Mekan Seçilmedi (Genel Saha)</option>
                        {areas?.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                     </select>
                  </div>
               </div>
           </div>
           <div className="flex justify-end gap-3 pt-6 border-t border-[var(--border)]">
              <Button type="button" variant="outline" onClick={() => setIsAdding(false)} className="px-8 h-12 rounded-xl">İptal</Button>
              <Button type="submit" className="bg-red-500 hover:bg-red-600 px-8 h-12 rounded-xl shadow-lg shadow-red-500/20 font-bold gap-2">Kaydet & Bildir</Button>
           </div>
         </form>
      )}

      <div className="grid grid-cols-1 gap-4">
        {issues?.length === 0 && !isAdding && (
           <div className="text-center py-16 border-2 border-dashed border-[var(--border)] rounded-3xl text-slate-500 font-medium">
             Şu anda kayıtlı açık veya çözülmüş bir arıza kaydı bulunmuyor. Her şey yolunda görünüyor.
           </div>
        )}
        {issues?.map(i => {
           const inv = i.inventory_id ? inventory?.find(x => x.id === i.inventory_id) : null;
           return (
             <div key={i.id} className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-sm hover:shadow-md transition-shadow group">
               <div className="flex-1 w-full">
                  <div className="flex flex-wrap gap-2 items-center mb-3">
                     <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                       i.status === 'Open' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-800' :
                       i.status === 'Solving' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800' : 
                       'bg-green-100 text-green-700 dark:bg-green-900/30 border border-green-200 dark:border-green-800'
                     }`}>
                       {i.status === 'Open' ? 'Açık / Acil' : i.status === 'Solving' ? 'İşlemde' : 'Kapandı'}
                     </span>
                     <span className="text-slate-400 text-[10px] font-bold bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full whitespace-nowrap">{new Date(i.issue_date || i.created_at).toLocaleDateString('tr-TR')}</span>
                  </div>
                  <h4 className="text-lg md:text-xl font-bold text-[var(--foreground)] tracking-tight leading-tight">{i.description}</h4>
                  <div className="flex flex-wrap gap-2 mt-3">
                     {inv && <span className="text-[10px] md:text-xs text-primary font-bold flex items-center gap-1.5 bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/20"><Wrench className="w-3 h-3 md:w-3.5 md:h-3.5"/> {inv.brand_model}</span>}
                     {i.area_id && (
                        <span className="text-[10px] md:text-xs text-slate-500 font-bold flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700"><MapPin className="w-3 h-3 md:w-3.5 md:h-3.5"/> {areas.find(a => a.id === i.area_id)?.name || 'Mekan Bilgisi Yok'}</span>
                     )}
                  </div>
                  
                  {editingNoteId === i.id ? (
                    <div className="mt-4 flex flex-col gap-2 w-full animate-in zoom-in-95 duration-200">
                      <textarea 
                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl p-4 text-sm font-medium text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-primary/50 shadow-inner"
                        value={tempNote}
                        onChange={e => setTempNote(e.target.value)}
                        placeholder="Arıza ile ilgili teknik gelişmeleri veya notları buraya girin..."
                        rows={3}
                      />
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setEditingNoteId(null)} className="rounded-lg font-bold">İptal</Button>
                        <Button size="sm" onClick={() => saveNote(i.id)} className="rounded-lg shadow-md font-bold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900">Notu Kaydet</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 w-full border-t border-[var(--border)] pt-4">
                      <div className="flex justify-between items-center mb-1">
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Teknik Saha Notu</p>
                        {isManager && (
                          <button onClick={() => startEditNote(i)} className="text-xs text-primary font-bold hover:underline shrink-0 px-2 py-1 hover:bg-primary/10 rounded-md transition-colors">Düzenle</button>
                        )}
                      </div>
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 p-4 rounded-xl border border-[var(--border)]">
                        <p className="text-sm text-[var(--foreground)] font-medium whitespace-pre-wrap leading-relaxed">{i.notes || <span className="text-slate-400 italic font-normal text-xs">Bu arıza kaydı için herhangi bir ekstra teknik not girilmemiştir. Eklemek için düzenle'ye tıklayın.</span>}</p>
                      </div>
                    </div>
                  )}
               </div>
               
               <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0 scrollbar-hide shrink-0 self-start">
                  {i.status !== 'Closed' && isManager && (
                    <>
                       <Button variant="outline" size="sm" onClick={() => updateStatus(i.id, 'Solving')} className="h-10 text-amber-600 border-amber-200 hover:bg-amber-50 dark:hover:bg-amber-900/20 dark:border-amber-900/50 rounded-xl font-bold">İşleme Al</Button>
                       <Button variant="outline" size="sm" onClick={() => updateStatus(i.id, 'Closed')} className="h-10 text-green-600 border-green-200 hover:bg-green-50 dark:hover:bg-green-900/20 dark:border-green-900/50 rounded-xl font-bold"><CheckCircle className="w-4 h-4 mr-1"/> Çözüldü Olarak Kapat</Button>
                    </>
                  )}
                  {isManager && (
                    <Button variant="ghost" size="icon" onClick={() => deleteIssue(i.id)} className="h-10 w-10 text-slate-300 hover:text-red-500 rounded-full shrink-0"><Trash2 className="w-5 h-5" /></Button>
                  )}
               </div>
             </div>
           )
        })}
      </div>
    </div>
  );
}
