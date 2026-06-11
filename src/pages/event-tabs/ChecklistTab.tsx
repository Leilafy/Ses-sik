import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { CheckSquare, Square, Plus, Trash2, CheckCircle2 } from 'lucide-react';

export function ChecklistTab({ eventId }: { eventId: string }) {
  const { user } = useAuth();
  const [checklistObj, setChecklistObj] = useState<any>(null);
  const [approver, setApprover] = useState<any>(null);
  const [newItemText, setNewItemText] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchChecklist();
  }, [eventId]);

  const fetchChecklist = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from('checklists')
      .select('*')
      .eq('event_id', eventId);

    if (error) {
      console.error('Error fetching checklist:', error);
    } else if (data && data.length > 0) {
      const activeChecklist = data[0];
      setChecklistObj(activeChecklist);
      if (activeChecklist.approved_by) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', activeChecklist.approved_by)
          .single();
        setApprover(profile);
      } else {
        setApprover(null);
      }
    } else {
      // Artık otomatik madde eklenmiyor, liste boş başlıyor
      const { data: newData } = await supabase
        .from('checklists')
        .insert([{ event_id: eventId, items: [] }])
        .select()
        .single();
      if (newData) setChecklistObj(newData);
    }
    setIsLoading(false);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checklistObj || !newItemText.trim()) return;
    
    const updatedItems = [...checklistObj.items, { text: newItemText, done: false }];
    const { data, error } = await supabase
      .from('checklists')
      .update({ items: updatedItems, approved_by: null, approved_at: null })
      .eq('id', checklistObj.id)
      .select()
      .maybeSingle();
    
    if (error) {
      console.error('Checklist Add Error:', error);
      alert('Checklist Kaydetme Hatası!\nDetay: ' + error.message);
      return;
    }
    
    if (data) {
      setChecklistObj(data);
    } else {
      console.warn('Checklist updated but no data returned. Row might not exist or RLS issue.');
      fetchChecklist(); // Try to recover
    }
    
    setApprover(null);
    setNewItemText('');
  };

  const toggleItem = async (index: number) => {
    if (!checklistObj) return;
    const updatedItems = [...checklistObj.items];
    updatedItems[index].done = !updatedItems[index].done;
    
    const { data, error } = await supabase
      .from('checklists')
      .update({ items: updatedItems, approved_by: null, approved_at: null })
      .eq('id', checklistObj.id)
      .select()
      .maybeSingle();
    
    if (error) console.error('Checklist Toggle Error:', error);
    if (data) setChecklistObj(data);
    setApprover(null);
  };

  const deleteItem = async (index: number) => {
    if (!checklistObj) return;
    const updatedItems = index === -1 ? [] : checklistObj.items.filter((_item: any, i: number) => i !== index);
    const { data, error } = await supabase
      .from('checklists')
      .update({ items: updatedItems, approved_by: null, approved_at: null })
      .eq('id', checklistObj.id)
      .select()
      .maybeSingle();
    
    if (error) console.error('Checklist Delete Error:', error);
    if (data) setChecklistObj(data);
    setApprover(null);
  };

  const approveChecklist = async () => {
    if (!checklistObj || !user) return;
    
    const allDone = checklistObj.items.every((i: any) => i.done);
    if (!allDone) {
      alert("UYARI: Tüm maddeler tamamlanmadan checklist onaylanamaz!");
      return;
    }

    if (user.role === 'Admin' || user.role === 'Etkinlik Müdürü' || user.role === 'Ses & Işık Müdürü' || user.role === 'Eğlence Müdürü' || user.role === 'Eğlence Müdürü Asistanı') {
      const { data, error } = await supabase
        .from('checklists')
        .update({ approved_by: user.id, approved_at: new Date().toISOString() })
        .eq('id', checklistObj.id)
        .select()
        .maybeSingle();
      
      if (error) console.error('Checklist Approve Error:', error);
      if (data) {
        setChecklistObj(data);
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        setApprover(profile);
      }
    } else {
      alert("YETKİ HATASI: Checklist onaylama işlemi sadece Müdür seviyesindeki kullanıcılar tarafından yapılabilir.");
    }
  };

  if (isLoading || !checklistObj) return <div className="text-center p-8 text-slate-500 font-medium">Checklist modülü yükleniyor...</div>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-sm">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-extrabold text-2xl text-[var(--foreground)] tracking-tight">Saha Operasyon Kontrol Listesi</h3>
          {checklistObj.items.length > 0 && (user?.role === 'Admin' || user?.role === 'Etkinlik Müdürü' || user?.role === 'Ses & Işık Müdürü' || user?.role === 'Eğlence Müdürü' || user?.role === 'Eğlence Müdürü Asistanı') && (
            <Button 
              variant="ghost" 
              onClick={() => confirm('Tüm listeyi temizlemek istediğinize emin misiniz?') && deleteItem(-1)} 
              className="text-red-500 hover:bg-red-50 text-xs font-bold gap-2"
            >
              <Trash2 className="w-4 h-4"/> Listeyi Temizle
            </Button>
          )}
        </div>
        
        <div className="space-y-3 mb-8">
          {checklistObj.items.map((item: any, index: number) => (
            <div key={index} className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all duration-300 group ${item.done ? 'bg-green-50/50 border-green-200 dark:bg-green-900/10 dark:border-green-800/50' : 'bg-[var(--background)] border-transparent hover:border-slate-300 dark:hover:border-slate-700 shadow-sm'}`}>
              <button onClick={() => toggleItem(index)} className="flex items-center gap-4 flex-1 text-left focus:outline-none">
                {item.done ? 
                  <CheckSquare className="w-6 h-6 text-green-500 shrink-0" /> : 
                  <Square className="w-6 h-6 text-slate-300 dark:text-slate-600 shrink-0 group-hover:text-primary transition-colors" />
                }
                <span className={`font-semibold text-[15px] ${item.done ? 'text-slate-400 line-through' : 'text-[var(--foreground)] group-hover:text-primary transition-colors'}`}>{item.text}</span>
              </button>
              <button onClick={() => deleteItem(index)} className="text-slate-300 hover:text-red-500 p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 opacity-0 group-hover:opacity-100 transition-opacity focus:opacity-100">
                <Trash2 className="w-5 h-5"/>
              </button>
            </div>
          ))}
          {checklistObj.items.length === 0 && (
            <div className="text-center py-12 text-slate-400 border-2 border-dashed border-[var(--border)] rounded-2xl font-medium bg-slate-50 dark:bg-slate-900">
              Checklist sıfırlanmış. Lütfen yeni maddeler ekleyin.
            </div>
          )}
        </div>

        <form onSubmit={handleAddItem} className="flex gap-3 relative">
          <Input required value={newItemText} onChange={e => setNewItemText(e.target.value)} placeholder="Yeni bir kontrol maddesi yazın..." className="flex-1 bg-slate-50 dark:bg-slate-900/50 h-14 pl-5 rounded-2xl border-slate-300 dark:border-slate-700 font-medium shadow-inner" />
          <Button type="submit" className="px-8 h-14 rounded-2xl bg-[var(--foreground)] text-[var(--background)] hover:bg-slate-800 dark:hover:bg-slate-200 shadow-md font-bold gap-2"><Plus className="w-5 h-5"/> Listeye Ekle</Button>
        </form>
      </div>

      <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-sm flex flex-col items-center text-center justify-center relative overflow-hidden">
        <div className={`absolute -top-20 -right-20 w-64 h-64 rounded-full blur-[100px] pointer-events-none ${checklistObj.approved_by ? 'bg-green-500/20' : 'bg-slate-500/10'}`}></div>

        {checklistObj.approved_by ? (
          <div className="space-y-5 relative z-10">
            <div className="w-24 h-24 bg-green-100 text-green-600 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto shadow-inner border border-green-200 dark:border-green-800">
              <CheckCircle2 className="w-12 h-12" />
            </div>
            <div>
              <h4 className="font-extrabold text-2xl text-[var(--foreground)] tracking-tight">Onaylandı</h4>
              <p className="text-slate-500 mt-2 font-medium">Bu etkinlik için saha hazırlığı tamamlandı olarak işaretlendi.</p>
            </div>
            <div className="pt-6 border-t border-[var(--border)] w-full mt-6">
              <p className="text-xs text-slate-400 font-extrabold uppercase tracking-widest mb-1.5">Yetkili İmza</p>
              <p className="text-lg font-black tracking-tight text-primary bg-primary/10 py-2 rounded-xl border border-primary/20">
                {approver 
                  ? ((approver.role === 'Etkinlik Koordinatörü' || approver.role === 'Etkinlik Müdürü' || approver.role === 'Asistan')
                    ? 'Sistem'
                    : approver.full_name) 
                  : 'Müdür Onayı'}
              </p>
            </div>
            <Button onClick={() => supabase.from('checklists').update({ approved_by: null, approved_at: null }).eq('id', checklistObj.id).then(() => fetchChecklist())} variant="outline" className="w-full mt-6 rounded-xl border-dashed hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-900/20 h-12">Onayı Geri Al & Kilidi Aç</Button>
          </div>
        ) : (
          <div className="space-y-5 relative z-10 w-full">
            <div className="w-24 h-24 bg-slate-100 text-slate-400 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto shadow-inner border border-slate-200 dark:border-slate-700">
              <CheckSquare className="w-12 h-12" />
            </div>
            <div>
              <h4 className="font-extrabold text-2xl text-[var(--foreground)] tracking-tight">Onay Bekleniyor</h4>
              <p className="text-slate-500 mt-2 font-medium text-sm leading-relaxed">Tüm maddelerin yapıldığından emin olun. Ardından müdür onayı gereklidir.</p>
            </div>
            <div className="pt-4">
               <Button onClick={approveChecklist} className="w-full rounded-2xl shadow-xl shadow-primary/20 bg-primary hover:bg-primary/90 text-white font-extrabold h-14 text-lg transition-transform hover:-translate-y-1">Saha Onayını Ver</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
