import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { InventoryItem } from '../db/models';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Box, Plus, Trash2, Edit, Search, AlertTriangle, ShieldCheck, DownloadCloud, ChevronDown, ChevronRight } from 'lucide-react';
import { exportInventoryPDF } from '../lib/pdfExport';
import { useAuth } from '../contexts/AuthContext';

export function Inventory() {
  const { user } = useAuth();
  const isManager = user?.role !== 'Ekip Personeli';
  const [filterQuery, setFilterQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('Tümü');
  const [rawInventory, setRawInventory] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const categories = ['Tümü', 'Audio', 'Light', 'Visual', 'Stage', 'Tech', 'Other'];

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    setIsLoading(true);
    const { data, error } = await supabase.from('inventory').select('*').order('created_at', { ascending: false });
    if (!error && data) {
      setRawInventory(data as InventoryItem[]);
    }
    setIsLoading(false);
  };
  
  const inventory = rawInventory.filter(item => {
    const matchesSearch = (item.brand_model || '').toLowerCase().includes(filterQuery.toLowerCase()) || 
                          (item.serial_no || '').toLowerCase().includes(filterQuery.toLowerCase());
    const matchesCat = activeCategory === 'Tümü' || item.category === activeCategory;
    return matchesSearch && matchesCat;
  });

  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<Partial<InventoryItem>>({
    category: 'Audio', brand_model: '', quantity: 1, location: 'Depo A', status: 'Available'
  });
  
  const [instances, setInstances] = useState<{ id: string; serial_no: string; note: string }[]>([
    { id: crypto.randomUUID(), serial_no: '', note: '' }
  ]);

  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const resetForm = () => {
    setIsAdding(false);
    setFormData({ category: 'Audio', brand_model: '', quantity: 1, location: 'Depo A', status: 'Available' });
    setInstances([{ id: crypto.randomUUID(), serial_no: '', note: '' }]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) return alert("Yetkiniz yok.");
    
    const finalSerialNo = instances.filter(s => s.serial_no.trim().length > 0).map(s => s.serial_no).join(', ');
    
    const payload = {
      category: formData.category,
      brand_model: formData.brand_model,
      quantity: formData.quantity,
      location: formData.location,
      status: formData.status,
      serial_no: finalSerialNo,
      instances
    };

    if (formData.id) {
       await supabase.from('inventory').update(payload).eq('id', formData.id);
    } else {
       await supabase.from('inventory').insert([payload]);
    }
    
    fetchInventory();
    resetForm();
  };

  const openEdit = (item: InventoryItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setFormData(item);
    
    if (item.instances && item.instances.length > 0) {
      // Map serialNo to serial_no if needed from existing data
      setInstances(item.instances.map((inst: any) => ({
        id: inst.id,
        serial_no: inst.serial_no || inst.serialNo || '',
        note: inst.note || ''
      })));
    } else {
      const legacySerials = item.serial_no ? item.serial_no.split(',').map(s => s.trim()) : [];
      const newInstances = Array.from({ length: item.quantity }).map((_, i) => ({
        id: crypto.randomUUID(),
        serial_no: legacySerials[i] || '',
        note: ''
      }));
      setInstances(newInstances);
    }
    
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isManager) return;
    if (confirm('Silsin mi?')) {
      await supabase.from('inventory').delete().eq('id', id);
      fetchInventory();
    }
  };

  const toggleStatus = async (item: InventoryItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextStatus = item.status === 'Available' ? 'Maintenance' : 'Available';
    await supabase.from('inventory').update({ status: nextStatus }).eq('id', item.id!);
    fetchInventory();
  };

  const handleUpdateInstance = async (itemId: string, instanceId: string, field: 'serial_no' | 'note', value: string) => {
    if (!isManager) return;
    const item = rawInventory.find(i => i.id === itemId);
    if (!item || !item.instances) return;
    const newInstances = item.instances.map(inst => inst.id === instanceId ? { ...inst, [field]: value } : inst);
    const finalSerialNo = newInstances.filter((s: any) => (s.serial_no || '').trim().length > 0).map((s: any) => s.serial_no).join(', ');
    
    await supabase.from('inventory').update({ instances: newInstances, serial_no: finalSerialNo }).eq('id', itemId);
    fetchInventory();
  };

  if (isLoading) return <div className="p-8 text-white">Envanter yükleniyor...</div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-[var(--card)] p-6 rounded-2xl border border-[var(--border)] shadow-sm gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3"><Box className="text-primary w-8 h-8" /> Depo & Envanter</h1>
          <p className="text-slate-500 mt-2 font-medium">Tüm ekipman ve seri numarası takibi.</p>
        </div>
        <div className="flex gap-3">
          <Button onClick={() => inventory && exportInventoryPDF(inventory)} variant="outline" className="gap-2 rounded-full px-6 shadow-sm"><DownloadCloud className="w-5 h-5"/> PDF İndir</Button>
          {isManager && (
            <Button onClick={() => { resetForm(); setIsAdding(!isAdding); }} className="gap-2 rounded-full px-6 shadow-md shadow-primary/20 shrink-0">
              <Plus className="w-5 h-5" /> Yeni Ekipman
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="flex overflow-x-auto gap-2 pb-2 sm:pb-0 w-full sm:w-auto scrollbar-hide">
          {categories.map(c => (
            <button
              key={c}
              onClick={() => setActiveCategory(c)}
              className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                activeCategory === c 
                  ? 'bg-[var(--foreground)] text-[var(--background)] shadow-md' 
                  : 'bg-[var(--card)] border border-[var(--border)] text-slate-500 hover:border-primary/50 hover:text-[var(--foreground)]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input 
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Ara..." 
            className="pl-10 h-11 rounded-xl bg-[var(--card)]"
          />
        </div>
      </div>

      {isAdding && (
        <form onSubmit={handleSave} className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-8 shadow-lg space-y-6">
          <h3 className="font-bold text-xl flex items-center gap-2 border-b border-[var(--border)] pb-4 text-[var(--foreground)]">
            {formData.id ? 'Ekipmanı Düzenle' : 'Eşya Kaydı Ekle'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 block">Marka/Model</label>
              <Input required value={formData.brand_model} onChange={e => setFormData({...formData, brand_model: e.target.value})} className="h-11" placeholder="Shure SM58" />
            </div>
            <div>
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 block">Kategori</label>
              <select required className="flex h-11 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value as any})}>
                {categories.slice(1).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 block">Miktar</label>
              <Input required type="number" min="1" value={formData.quantity} onChange={e => {
                const q = Math.max(1, parseInt(e.target.value) || 1);
                setFormData({...formData, quantity: q});
                setInstances(prev => {
                  const next = [...prev];
                  if (q > next.length) {
                    for (let i = next.length; i < q; i++) next.push({ id: crypto.randomUUID(), serial_no: '', note: '' });
                  } else {
                    next.length = q;
                  }
                  return next;
                });
              }} className="h-11" />
            </div>
            <div>
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 block">Lokasyon</label>
              <Input required value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} className="h-11" />
            </div>
          </div>
          
          <div className="lg:col-span-4 border-t border-[var(--border)] pt-4 mt-2">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 block">Seri Numaraları & Cihaz Özel Notları</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {instances.map((inst, idx) => (
                 <div key={inst.id} className="bg-slate-50 dark:bg-slate-900/50 border border-[var(--border)] rounded-xl p-4 shadow-sm">
                    <h4 className="text-xs font-black text-slate-500 mb-3 uppercase tracking-widest text-center">Ünite {idx + 1}</h4>
                    <div className="space-y-3">
                       <Input value={inst.serial_no} onChange={e => {
                           const next = [...instances];
                           next[idx].serial_no = e.target.value;
                           setInstances(next);
                         }} className="h-10 text-sm font-bold" placeholder="Seri No" />
                       <Input value={inst.note} onChange={e => {
                           const next = [...instances];
                           next[idx].note = e.target.value;
                           setInstances(next);
                         }} className="h-10 text-sm" placeholder="Notlar" />
                    </div>
                 </div>
              ))}
            </div>
          </div>
          
          <div className="flex justify-end gap-3 pt-6 border-t border-[var(--border)]">
            <Button type="button" variant="outline" onClick={resetForm} className="px-6 rounded-xl h-11">İptal</Button>
            <Button type="submit" className="px-8 rounded-xl h-11">Kaydet</Button>
          </div>
        </form>
      )}

      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 dark:bg-slate-900 border-b border-[var(--border)]">
              <tr className="text-slate-500 font-bold">
                <th className="px-6 py-4 w-10"></th>
                <th className="px-6 py-4">Ekipman</th>
                <th className="px-6 py-4">Kategori</th>
                <th className="px-6 py-4 text-center">Stok</th>
                <th className="px-6 py-4">Lokasyon</th>
                <th className="px-6 py-4 text-center">Durum</th>
                <th className="px-6 py-4 text-right">Aksiyon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {inventory.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500 font-medium">Ekipman bulunamadı.</td>
                </tr>
              )}
              {inventory.map(item => (
                <React.Fragment key={item.id}>
                  <tr 
                    onClick={() => setExpandedRow(expandedRow === item.id ? null : item.id!)}
                    className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group cursor-pointer ${expandedRow === item.id ? 'bg-primary/5' : ''}`}
                  >
                    <td className="px-6 py-4 text-slate-400">
                       {expandedRow === item.id ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-[var(--foreground)]">{item.brand_model}</div>
                      <div className="text-xs text-slate-500 truncate max-w-[200px]">{item.serial_no}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-block px-2.5 py-1 text-[10px] font-bold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{item.category}</span>
                    </td>
                    <td className="px-6 py-4 text-center font-black text-lg">{item.quantity}</td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-400 font-medium">{item.location}</td>
                    <td className="px-6 py-4 text-center">
                      <button onClick={(e) => isManager ? toggleStatus(item, e) : undefined} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                        item.status === 'Available' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {item.status === 'Available' ? <ShieldCheck className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                        {item.status === 'Available' ? 'Hazır' : 'Bakımda'}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {isManager && (
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={(e) => openEdit(item, e)} className="h-8 w-8 rounded-full"><Edit className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={(e) => handleDelete(item.id!, e)} className="h-8 w-8 rounded-full text-red-500"><Trash2 className="w-4 h-4" /></Button>
                        </div>
                      )}
                    </td>
                  </tr>
                  {expandedRow === item.id && (
                    <tr className="bg-slate-50/70 dark:bg-slate-900/40 border-b-2 border-primary/20">
                      <td colSpan={7} className="px-8 py-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                           {item.instances?.map((inst: any, idx: number) => (
                             <div key={inst.id} className="bg-[var(--card)] p-4 rounded-xl border border-[var(--border)] shadow-sm">
                                <div className="text-xs font-bold text-slate-500 border-b pb-2 mb-2">ÜNİTE {idx + 1} - {inst.serial_no || inst.serialNo || 'S/N YOK'}</div>
                                <Input value={inst.serial_no || inst.serialNo || ''} onChange={e => handleUpdateInstance(item.id!, inst.id, 'serial_no', e.target.value)} readOnly={!isManager} className="h-8 text-xs mb-2" placeholder="Seri No" />
                                <Input value={inst.note || ''} onChange={e => handleUpdateInstance(item.id!, inst.id, 'note', e.target.value)} readOnly={!isManager} className="h-8 text-xs" placeholder="Not" />
                             </div>
                           ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
