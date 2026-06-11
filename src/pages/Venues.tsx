import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { MapPin, Plus, Trash2, Edit } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function Venues() {
  const { user } = useAuth();
  const isManager = user?.role !== 'Ekip Personeli';
  const [venues, setVenues] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<any>({ name: '', type: '', capacity: 0, tech_specs: '', notes: '' });

  useEffect(() => {
    fetchVenues();
  }, []);

  const fetchVenues = async () => {
    setIsLoading(true);
    const { data, error } = await supabase.from('areas').select('*').order('created_at', { ascending: true });
    if (!error && data) {
      setVenues(data);
    }
    setIsLoading(false);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) return alert("Yetkiniz yok.");
    
    if (formData.id) {
       await supabase.from('areas').update(formData).eq('id', formData.id);
    } else {
       await supabase.from('areas').insert([{ ...formData, active: true }]);
    }
    setIsAdding(false);
    setFormData({ name: '', type: '', capacity: 0, tech_specs: '', notes: '' });
    fetchVenues();
  };

  const handleEdit = (v: any) => {
    setFormData(v);
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!isManager) return;
    if (confirm('Silsin mi?')) {
      await supabase.from('areas').delete().eq('id', id);
      fetchVenues();
    }
  };

  if (isLoading) return <div className="p-8 text-white">Mekanlar yükleniyor...</div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center bg-[var(--card)] p-6 rounded-2xl border border-[var(--border)] shadow-sm">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3"><MapPin className="text-primary w-8 h-8" /> Mekan Yönetimi</h1>
          <p className="text-slate-500 mt-2 font-medium">Operasyon alanları ve altyapı bilgileri.</p>
        </div>
        {isManager && (
          <Button onClick={() => { setIsAdding(!isAdding); setFormData({ name: '', type: '', capacity: 0, tech_specs: '', notes: '' }); }} className="gap-2 rounded-full px-6 shadow-md shadow-primary/20">
            <Plus className="w-5 h-5" /> Yeni Mekan Ekle
          </Button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleAdd} className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-8 shadow-lg space-y-6">
          <h3 className="font-bold text-xl flex items-center gap-2 border-b border-[var(--border)] pb-4 text-[var(--foreground)]">
            <MapPin className="text-primary w-5 h-5" /> {formData.id ? 'Mekanı Düzenle' : 'Yeni Mekan Oluştur'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Mekan Adı</label>
              <Input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Mekan Türü</label>
              <Input required value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Kapasite</label>
              <Input required type="number" value={formData.capacity} onChange={e => setFormData({...formData, capacity: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Altyapı</label>
              <Input value={formData.tech_specs || ''} onChange={e => setFormData({...formData, tech_specs: e.target.value})} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border)]">
            <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>İptal</Button>
            <Button type="submit">{formData.id ? 'Kaydet' : 'Mekanı Oluştur'}</Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {venues.map(v => (
          <div key={v.id} className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm flex flex-col group hover:border-primary/40 transition-all">
            <div className="flex justify-between items-start mb-5">
              <div className="bg-primary/10 p-3 rounded-xl text-primary"><MapPin className="w-6 h-6" /></div>
              {isManager && (
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="icon" onClick={() => handleEdit(v)}><Edit className="w-4 h-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(v.id)} className="text-red-500"><Trash2 className="w-4 h-4" /></Button>
                </div>
              )}
            </div>
            <h3 className="text-xl font-bold mb-1">{v.name}</h3>
            <div className="text-xs font-bold text-primary mb-4">{v.type}</div>
            <div className="text-sm border-t border-[var(--border)] pt-4 space-y-2">
               <div className="flex justify-between"><span>Kapasite:</span><span className="font-bold">{v.capacity} Kişi</span></div>
               <div className="flex justify-between"><span>Altyapı:</span><span className="font-medium text-slate-500 text-right truncate overflow-hidden ml-2">{v.tech_specs || v.techSpecs || '-'}</span></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
