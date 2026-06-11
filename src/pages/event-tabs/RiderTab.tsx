import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Plus, Trash2, CheckCircle, AlertTriangle, XCircle, DownloadCloud } from 'lucide-react';
import { exportRiderPDF } from '../../lib/pdfExport';

export function RiderTab({ eventId }: { eventId: string }) {
  const [activeCategory, setActiveCategory] = useState<'Audio' | 'Light' | 'Visual' | 'Stage' | 'Tech' | 'Other'>('Audio');
  const categories: ('Audio' | 'Light' | 'Visual' | 'Stage' | 'Tech' | 'Other')[] = ['Audio', 'Light', 'Visual', 'Stage', 'Tech', 'Other'];
  
  const [event, setEvent] = useState<any>(null);
  const [rider, setRider] = useState<any>(null);
  const [rawItems, setRawItems] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [eventId]);

  const fetchData = async () => {
    setIsLoading(true);
    
    try {
      // Fetch Event
      const { data: eventData, error: eventErr } = await supabase.from('events').select('*').eq('id', eventId).single();
      if (eventErr) throw new Error("Etkinlik bulunamadı: " + eventErr.message);
      if (eventData) setEvent(eventData);

      // Fetch or Create Rider
      const { data: riders, error: fetchRiderErr } = await supabase.from('riders').select('*').eq('event_id', eventId);
      
      let currentRider = riders && riders.length > 0 ? riders[0] : null;
      if (fetchRiderErr) {
         console.error("Rider Fetch Error:", fetchRiderErr);
      }

      if (!currentRider) {
        const { data: newRider, error: createRiderErr } = await supabase
          .from('riders')
          .insert([{ event_id: eventId, title: 'Standart Rider', is_template: false }])
          .select()
          .maybeSingle();
        
        if (createRiderErr) throw new Error("Rider kaydı oluşturulamadı: " + createRiderErr.message);
        currentRider = newRider;
      }
      setRider(currentRider);

      if (currentRider) {
        const { data: items, error: itemsErr } = await supabase.from('rider_items').select('*').eq('rider_id', currentRider.id);
        if (itemsErr) console.error("Rider Items Fetch Error:", itemsErr);
        if (items) setRawItems(items);
      }

      const { data: inventoryData, error: invErr } = await supabase.from('inventory').select('*');
      if (invErr) console.error("Inventory Fetch Error:", invErr);
      if (inventoryData) setInventory(inventoryData);
      
    } catch (err: any) {
      console.error("Rider Tab Data Fetch Error:", err);
      alert("HATA: " + err.message + "\n\nLütfen 'riders' tablosunun veritabanında olduğundan emin olun.");
    } finally {
      setIsLoading(false);
    }
  };

  const categoryItems = rawItems?.filter(i => i.category === activeCategory) || [];

  const [isAdding, setIsAdding] = useState(false);
  const [isManual, setIsManual] = useState(false);
  const [formData, setFormData] = useState<any>({
    quantity: 1, notes: '', is_optional: false, priority: 'Medium', status: 'Pending'
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rider) {
      alert("HATA: Ana Rider kaydı bulunamadı. Lütfen sayfayı yenileyin veya veritabanı tablolarını kontrol edin.");
      return;
    }

    let finalStatus = 'Pending';
    
    if (!isManual && formData.inventory_id) {
       const invItem = inventory?.find(i => i.id === formData.inventory_id);
       if (!invItem) finalStatus = 'Missing';
       else if (invItem.quantity < (formData.quantity || 1)) finalStatus = 'Missing';
       else finalStatus = 'Available';
    } else {
       finalStatus = 'Available';
    }

    const payload = {
      rider_id: rider.id,
      category: activeCategory,
      inventory_id: isManual ? null : formData.inventory_id,
      custom_item: isManual ? formData.custom_item : null,
      quantity: formData.quantity || 1,
      notes: formData.notes || '',
      is_optional: formData.is_optional || false,
      priority: formData.priority || 'Medium',
      status: finalStatus
    };

    const { data: insertData, error: insertError } = await supabase.from('rider_items').insert([payload]).select();
    
    if (insertError) {
      console.error('Rider Item Add Error:', insertError);
      alert('Rider Kalemi Eklenemedi!\nDetay: ' + insertError.message);
      return;
    }

    if (!insertData || insertData.length === 0) {
      console.warn('Rider Item inserted but no data returned. Possible RLS issue.');
    }

    setIsAdding(false);
    setFormData({ quantity: 1, notes: '', is_optional: false, priority: 'Medium', status: 'Pending' });
    fetchData();
  };

  const setItemStatus = async (id: string, status: string) => {
    await supabase.from('rider_items').update({ status }).eq('id', id);
    fetchData();
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Bu rider kalemini silmek istediğinize emin misiniz?")) return;
    await supabase.from('rider_items').delete().eq('id', id);
    fetchData();
  };

  if (isLoading || !rider || !inventory) return <div className="p-8 text-center text-slate-500 font-medium">Rider modülü yükleniyor...</div>;

  return (
    <div className="space-y-6">
      {/* Category Tabs */}
      <div className="flex overflow-x-auto gap-4 border-b border-[var(--border)] scrollbar-hide">
        {categories.map(c => (
          <button
            key={c}
            onClick={() => setActiveCategory(c)}
            className={`py-3 px-1 font-bold text-[15px] whitespace-nowrap border-b-2 transition-all ${
              activeCategory === c 
                ? 'border-primary text-primary' 
                : 'border-transparent text-slate-500 hover:text-[var(--foreground)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Add / List UI */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-bold border-l-4 border-primary pl-3 text-xl tracking-tight text-[var(--foreground)]">{activeCategory} Kalemleri</h3>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => event && rawItems && inventory && exportRiderPDF(event, rawItems, inventory)} className="rounded-full shadow-sm"><DownloadCloud className="w-4 h-4 mr-1"/> PDF</Button>
            <Button onClick={() => setIsAdding(!isAdding)} size="sm" className="rounded-full shadow-md shadow-primary/20"><Plus className="w-4 h-4 mr-1"/> Kalem Ekle</Button>
          </div>
        </div>

        {isAdding && (
          <form onSubmit={handleAdd} className="mb-8 p-6 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-6 shadow-inner">
            {/* Giriş Tipi Sekmeleri - 3'lü Yapı */}
            <div className="flex flex-wrap gap-2 p-1 bg-[var(--background)] border border-[var(--border)] rounded-2xl w-fit">
              <button 
                type="button"
                onClick={() => { setIsManual(false); setFormData({...formData, source: 'inventory'}); }}
                className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all ${!isManual && formData.source !== 'external' ? 'bg-primary text-white shadow-lg' : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-300'}`}
              >
                Envanterden Seç
              </button>
              <button 
                type="button"
                onClick={() => { setIsManual(true); setFormData({...formData, source: 'external'}); }}
                className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all ${isManual && formData.source === 'external' ? 'bg-amber-500 text-white shadow-lg' : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-300'}`}
              >
                Şirket Dışı (Kiralık)
              </button>
              <button 
                type="button"
                onClick={() => { setIsManual(true); setFormData({...formData, source: 'manual'}); }}
                className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all ${isManual && formData.source === 'manual' ? 'bg-indigo-500 text-white shadow-lg' : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-300'}`}
              >
                Manuel Giriş
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-2">
              {isManual ? (
                <div className="lg:col-span-2">
                  <label className="text-xs font-black text-slate-500 mb-2 block uppercase tracking-widest">
                    {formData.source === 'external' ? 'Dış Tedarik / Kiralık Malzeme' : 'Manuel Kalem Adı'}
                  </label>
                  <Input 
                    required 
                    value={formData.custom_item || ''} 
                    onChange={e => setFormData({...formData, custom_item: e.target.value})} 
                    className="h-12 border-slate-300 dark:border-slate-700 font-bold !bg-white dark:!bg-slate-800" 
                    placeholder={formData.source === 'external' ? 'Örn: Kiralık L-Acoustics K2' : 'Örn: Ekstra 50mt Cat6 Kablo'} 
                  />
                </div>
              ) : (
                <div className="lg:col-span-2">
                  <label className="text-xs font-black text-slate-500 mb-2 block uppercase tracking-widest">Envanterdeki Malzeme</label>
                  <select 
                    required 
                    className="flex h-12 font-bold w-full rounded-xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-sm" 
                    value={formData.inventory_id || ''} 
                    onChange={e => setFormData({...formData, inventory_id: e.target.value})}
                  >
                    <option value="" disabled>Lütfen Malzeme Seçiniz...</option>
                    {inventory
                      .filter(i => activeCategory === 'Other' || activeCategory === 'Tech' ? true : i.category === activeCategory)
                      .map(i => (
                        <option key={i.id} value={i.id}>
                          {i.brand_model.toUpperCase()} ({i.quantity} STOK) - {i.location}
                        </option>
                      ))
                    }
                  </select>
                </div>
              )}
              
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Adet</label>
                <Input required type="number" min="1" value={formData.quantity} onChange={e => setFormData({...formData, quantity: parseInt(e.target.value)})} className="h-12 font-bold text-lg" />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Öncelik Seviyesi</label>
                <select className="flex h-12 w-full font-bold rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-sm" value={formData.priority} onChange={e => setFormData({...formData, priority: e.target.value as any})}>
                  <option value="High">Yüksek (Kritik)</option>
                  <option value="Medium">Orta</option>
                  <option value="Low">Düşük</option>
                </select>
              </div>

              <div className="lg:col-span-4">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Açıklama / Kurulum Notu</label>
                <Input value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} className="h-12" placeholder="Örn: Vokal için stand ile birlikte" />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 gap-4">
              <label className="flex items-center gap-3 text-sm font-bold cursor-pointer bg-amber-50 dark:bg-amber-900/20 text-amber-900 dark:text-amber-500 px-4 py-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50">
                <input type="checkbox" checked={formData.is_optional} onChange={e => setFormData({...formData, is_optional: e.target.checked})} className="w-5 h-5 rounded border-amber-300 text-amber-600 focus:ring-amber-500" />
                Opsiyonel (Olmasa da olur)
              </label>
              <div className="flex gap-3 w-full sm:w-auto">
                <Button type="button" variant="outline" onClick={() => setIsAdding(false)} className="flex-1 h-12 rounded-xl">İptal</Button>
                <Button type="submit" className="flex-1 h-12 rounded-xl shadow-lg shadow-primary/20 gap-2 font-bold px-8"><Plus className="w-4 h-4"/> Ekle</Button>
              </div>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {categoryItems.length === 0 && !isAdding && (
            <div className="text-center py-16 border-2 border-dashed border-[var(--border)] bg-[var(--background)] rounded-2xl text-slate-500 text-sm font-medium">
              <p className="text-lg mb-1 font-bold text-slate-600 dark:text-slate-400">Rider Boş</p>
              Bu kategoride henüz kalem tanımlanmamış.
            </div>
          )}
          {categoryItems.map(item => {
            const invObj = item.inventory_id ? inventory.find(i => i.id === item.inventory_id) : null;
            const displayName = item.custom_item ? item.custom_item : invObj?.brand_model || 'Bilinmeyen Envanter';
            
            return (
              <div key={item.id} className="relative flex flex-col sm:flex-row sm:items-center justify-between p-5 rounded-2xl border border-[var(--border)] bg-[var(--background)] hover:border-primary/40 hover:shadow-lg transition-all duration-300 gap-4 group">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-3 mb-1.5">
                    <span className="font-black text-xl text-primary bg-primary/10 px-2 py-0.5 rounded-lg">{item.quantity}x</span> 
                    <span className="font-bold text-lg text-[var(--foreground)] tracking-tight">{displayName}</span>
                    <div className="flex gap-1">
                       {item.priority === 'High' && <span className="px-2.5 py-0.5 text-[11px] uppercase tracking-wider font-extrabold rounded-full bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:border-red-800">Kritik</span>}
                       {item.is_optional && <span className="px-2.5 py-0.5 text-[11px] uppercase tracking-wider font-extrabold rounded-full bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800">Opsiyonel</span>}
                    </div>
                  </div>
                  {item.notes && <p className="text-sm text-slate-500 dark:text-slate-400 font-medium pl-14">Not: {item.notes}</p>}
                </div>

                <Button variant="ghost" size="icon" onClick={() => deleteItem(item.id)} className="absolute top-2 right-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full h-8 w-8 sm:h-10 sm:w-10">
                  <Trash2 className="w-4 h-4 sm:w-5 h-5" />
                </Button>
                
                <div className="flex items-center gap-4 border-t sm:border-t-0 border-[var(--border)] pt-4 sm:pt-0 w-full sm:w-auto overflow-x-auto pb-1 flex-shrink-0 pr-10 sm:pr-0">
                  <div className="flex items-center bg-slate-50 dark:bg-slate-900 rounded-xl p-1 border border-slate-200 dark:border-slate-800 shadow-inner">
                    <button onClick={() => setItemStatus(item.id, 'Available')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${item.status === 'Available' ? 'bg-green-500 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}>
                      <CheckCircle className="w-4 h-4" /> Stokta
                    </button>
                    <button onClick={() => setItemStatus(item.id, 'Missing')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${item.status === 'Missing' ? 'bg-amber-500 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}>
                      <AlertTriangle className="w-4 h-4" /> Eksik
                    </button>
                    <button onClick={() => setItemStatus(item.id, 'Broken')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${item.status === 'Broken' ? 'bg-red-500 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}>
                      <XCircle className="w-4 h-4" /> Arızalı
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
