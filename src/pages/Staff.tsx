import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Users, Plus, Trash2, Briefcase, X, Edit, UserCircle2, RefreshCw, Camera } from 'lucide-react';
import type { Role } from '../db/models';

export function Staff() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [jobPositions, setJobPositions] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeShifts, setActiveShifts] = useState<any[]>([]);
  const [activeTasks, setActiveTasks] = useState<any[]>([]);
  const [currentTimeStr, setCurrentTimeStr] = useState(new Date().getHours().toString().padStart(2, '0') + ':' + new Date().getMinutes().toString().padStart(2, '0'));
  
  const [isAdding, setIsAdding] = useState(false);
  const [isManagingRoles, setIsManagingRoles] = useState(false);
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const staffFileRef = useRef<HTMLInputElement | null>(null);
  
  const [formData, setFormData] = useState<any>({
    name: '', email: '', password: '', role: 'Ekip Personeli', active: true, jobPositions: [], assignedAreas: [], avatarUrl: null, avatar_url: null
  });

  const roles: Role[] = [
    'Admin', 
    'Ses & Işık Müdürü', 
    'Ses & Işık Müdür Yardımcısı',
    'Etkinlik Müdürü', 
    'Etkinlik Müdür Yardımcısı',
    'Sahne Müdürü',
    'Etkinlik Koordinatörü',
    'Ekip Personeli',
    'Eğlence Müdürü',
    'Eğlence Müdürü Asistanı',
    'Asistan'
  ];

  const isManager = currentUser?.role === 'Admin' || 
                    currentUser?.role === 'Ses & Işık Müdürü' || 
                    currentUser?.role === 'Ses & Işık Müdür Yardımcısı' ||
                    currentUser?.role === 'Etkinlik Müdürü' ||
                    currentUser?.role === 'Etkinlik Müdür Yardımcısı' ||
                    currentUser?.role === 'Sahne Müdürü' ||
                    currentUser?.role === 'Etkinlik Koordinatörü' ||
                    currentUser?.role === 'Eğlence Müdürü' ||
                    currentUser?.role === 'Eğlence Müdürü Asistanı' ||
                    currentUser?.role === 'Asistan';

  useEffect(() => {
    fetchData();
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTimeStr(now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0'));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const { data: profiles } = await supabase.from('profiles').select('*');
      const { data: posList } = await supabase.from('job_positions').select('*');
      const { data: areaList } = await supabase.from('areas').select('*');
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
      const { data: shiftList } = await supabase.from('shifts').select('*').eq('date', todayStr);
      const { data: taskList } = await supabase.from('tasks').select('*').eq('status', 'InProgress');

      if (profiles) setUsers(profiles);
      if (posList) setJobPositions(posList);
      if (areaList) setAreas(areaList);
      if (shiftList) setActiveShifts(shiftList);
      if (taskList) setActiveTasks(taskList);
    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStaffPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Lütfen geçerli bir görsel seçin.');
      return;
    }

    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const max_size = 250;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > max_size) {
              height *= max_size / width;
              width = max_size;
            }
          } else {
            if (height > max_size) {
              width *= max_size / height;
              height = max_size;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
            setFormData({
              ...formData,
              avatarUrl: compressedBase64,
              avatar_url: compressedBase64
            });
          }
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      alert(`Fotoğraf yüklenirken hata oluştu: ${err.message}`);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const assigned_areas = formData.assignedAreas || formData.assigned_areas || [];
      const job_positions = formData.jobPositions || formData.job_positions || [];
      const avatarVal = formData.avatarUrl || formData.avatar_url || null;

      if (formData.id) {
        const { error } = await supabase.from('profiles').update({
          full_name: formData.name,
          role: formData.role,
          active: formData.active,
          job_positions: job_positions,
          assigned_areas: assigned_areas,
          avatar_url: avatarVal
        }).eq('id', formData.id);
        
        if (error) throw error;
        alert("Personel bilgileri güncellendi.");
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: formData.email,
          password: formData.password,
          options: {
            data: {
              full_name: formData.name,
              role: formData.role,
              username: formData.email.split('@')[0]
            }
          }
        });

        if (signUpError) throw signUpError;

        if (data.user) {
          await supabase.from('profiles').update({
            job_positions: job_positions,
            assigned_areas: assigned_areas,
            avatar_url: avatarVal
          }).eq('id', data.user.id);
          
          alert("Yeni personel başarıyla oluşturuldu.");
        }
      }
      
      setIsAdding(false);
      setTimeout(() => fetchData(), 500);
    } catch (err: any) {
      alert("Hata: " + err.message);
    }
  };

  if (isLoading) return <div className="p-8 text-slate-500 font-bold animate-pulse text-center">Veriler Yükleniyor...</div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-[var(--card)] p-8 rounded-[2rem] border border-[var(--border)] shadow-xl gap-4">
        <div>
          <h1 className="text-4xl font-black tracking-tighter flex items-center gap-3 text-slate-900 dark:text-white">
            <div className="bg-primary/10 p-3 rounded-2xl"><Users className="text-primary w-8 h-8" /></div>
            Ekip Yönetimi
          </h1>
          <div className="flex items-center gap-4 mt-2">
            <p className="text-slate-500 font-medium">Operasyonel personel ve unvan tanımları.</p>
            <button onClick={() => fetchData()} className="text-[10px] bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md text-slate-500 flex items-center gap-1 hover:bg-slate-200 transition-colors">
              <RefreshCw className="w-3 h-3"/> YENİLE
            </button>
          </div>
        </div>
        {isManager && (
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setIsManagingRoles(!isManagingRoles)} className="h-12 rounded-2xl px-6 font-bold border-2 border-dashed">
              Unvanları Yönet
            </Button>
            <Button onClick={() => { setFormData({ name: '', email: '', password: '', role: 'Ekip Personeli', active: true, jobPositions: [], assignedAreas: [], avatarUrl: null, avatar_url: null }); setIsAdding(true); }} className="h-12 rounded-2xl px-8 font-black shadow-lg shadow-primary/25">
              <Plus className="w-5 h-5 mr-2 stroke-[3]" /> YENİ PERSONEL
            </Button>
          </div>
        )}
      </div>

      {isManagingRoles && (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-[2rem] p-8 shadow-lg space-y-6">
          <h3 className="font-black text-2xl flex items-center gap-2"><Briefcase className="text-blue-500" /> Unvan Listesi</h3>
          <form onSubmit={async (e) => {
            e.preventDefault();
            if(!newRoleTitle.trim()) return;
            await supabase.from('job_positions').insert([{ title: newRoleTitle }]);
            setNewRoleTitle('');
            fetchData();
          }} className="flex gap-3">
             <Input value={newRoleTitle} onChange={e => setNewRoleTitle(e.target.value)} placeholder="Yeni Unvan Ekle..." className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-900 border-2" />
             <Button type="submit" className="h-14 px-10 rounded-2xl font-bold">EKLE</Button>
          </form>
          <div className="flex flex-wrap gap-2 pt-2">
             {jobPositions.map(jp => (
                <div key={jp.id} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-3 rounded-2xl text-sm font-bold flex items-center gap-3">
                   {jp.title}
                   <button onClick={async () => { if(confirm('Silinsin mi?')) { await supabase.from('job_positions').delete().eq('id', jp.id); fetchData(); } }} className="text-slate-300 hover:text-red-500">×</button>
                </div>
             ))}
          </div>
        </div>
      )}

      {isAdding && (
        <form onSubmit={handleAdd} className="bg-[var(--card)] border-2 border-primary/20 rounded-[2.5rem] p-10 shadow-2xl space-y-8">
           <div className="flex justify-between items-center">
              <h3 className="font-black text-3xl text-slate-900 dark:text-white">{formData.id ? 'Personel Düzenle' : 'Yeni Personel Kaydı'}</h3>
              <Button type="button" variant="ghost" onClick={() => setIsAdding(false)} className="rounded-full w-12 h-12"><X className="w-8 h-8 text-slate-400"/></Button>
           </div>

           {/* Profil Fotoğrafı Düzenleme Alanı */}
           <div className="flex flex-col items-center justify-center space-y-3 pb-6 border-b-2 border-slate-100 dark:border-slate-800">
              <div className="relative shrink-0">
                 <div className="w-24 h-24 rounded-full border-4 border-white dark:border-slate-800 shadow-xl overflow-hidden bg-gradient-to-tr from-primary/20 to-indigo-500/20 flex items-center justify-center relative">
                    {(formData.avatarUrl || formData.avatar_url) ? (
                      <img src={formData.avatarUrl || formData.avatar_url} alt="Personel Foto" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-2xl font-black text-primary uppercase">
                        {formData.name ? formData.name.split(' ').map((n:string) => n[0]).join('').substring(0, 2).toUpperCase() : '??'}
                      </div>
                    )}
                 </div>
                 <div className="absolute -bottom-1 -right-1 flex gap-1 bg-white dark:bg-slate-800 p-1 rounded-full shadow-lg border border-slate-200 dark:border-slate-700">
                    <button 
                      type="button" 
                      onClick={() => staffFileRef.current?.click()} 
                      title="Fotoğraf Yükle" 
                      className="w-8 h-8 rounded-full bg-primary hover:bg-primary/90 text-white flex items-center justify-center transition-colors shadow-inner"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                    {(formData.avatarUrl || formData.avatar_url) && (
                      <button 
                        type="button" 
                        onClick={() => setFormData({...formData, avatarUrl: null, avatar_url: null})} 
                        title="Fotoğrafı Kaldır" 
                        className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-950/20 hover:bg-red-100 text-red-500 flex items-center justify-center transition-colors border border-red-100 dark:border-red-900/50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                 </div>
                 <input 
                   type="file" 
                   ref={staffFileRef} 
                   onChange={handleStaffPhotoChange} 
                   accept="image/*" 
                   className="hidden" 
                 />
              </div>
              <span className="text-xs font-black uppercase text-slate-400">PROFİL FOTOĞRAFI</span>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-xs font-black uppercase text-slate-400 ml-1">AD SOYAD</label>
                <Input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Örn: Ahmet Yılmaz" className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-900 border-2 text-lg font-bold" />
              </div>

              {!formData.id && (
                <>
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase text-slate-400 ml-1">E-POSTA ADRESİ</label>
                    <Input required type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="ahmet@sistem.com" className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-900 border-2 text-lg font-bold" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase text-slate-400 ml-1">GİRİŞ ŞİFRESİ</label>
                    <Input required type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} placeholder="••••••" className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-900 border-2 text-lg font-bold" />
                  </div>
                </>
              )}

              <div className="space-y-2">
                <label className="text-xs font-black uppercase text-slate-400 ml-1">SİSTEM YETKİSİ</label>
                <select className="h-14 w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 px-5 font-black text-sm" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                  {roles.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t-2 border-slate-100 dark:border-slate-800">
              <div className="space-y-4">
                <p className="text-xs font-black uppercase text-slate-400 ml-1">ATANACAK UNVANLAR</p>
                <div className="flex flex-wrap gap-2">
                   {jobPositions.map(jp => {
                     const currentIds = formData.jobPositions || formData.job_positions || [];
                     const isSelected = currentIds.includes(jp.id);
                     return (
                      <button 
                        type="button" 
                        key={jp.id}
                        onClick={() => {
                          const next = isSelected ? currentIds.filter((id:any) => id !== jp.id) : [...currentIds, jp.id];
                          setFormData({...formData, jobPositions: next, job_positions: next});
                        }} 
                        className={`px-4 py-2 rounded-xl border-2 text-[10px] font-black transition-all ${isSelected ? 'bg-primary border-primary text-white shadow-lg' : 'bg-transparent border-slate-200 dark:border-slate-800 text-slate-500'}`}
                      >
                        {jp.title.toUpperCase()}
                      </button>
                     );
                   })}
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-xs font-black uppercase text-slate-400 ml-1">SORUMLU OLDUĞU ALANLAR</p>
                <div className="flex flex-wrap gap-2">
                   {areas.map(area => {
                     const currentIds = formData.assignedAreas || formData.assigned_areas || [];
                     const isSelected = currentIds.includes(area.id);
                     return (
                      <button 
                        type="button" 
                        key={area.id}
                        onClick={() => {
                          const next = isSelected ? currentIds.filter((id:any) => id !== area.id) : [...currentIds, area.id];
                          setFormData({...formData, assignedAreas: next, assigned_areas: next});
                        }} 
                        className={`px-4 py-2 rounded-xl border-2 text-[10px] font-black transition-all ${isSelected ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg' : 'bg-transparent border-slate-200 dark:border-slate-800 text-slate-500'}`}
                      >
                        {area.name.toUpperCase()}
                      </button>
                     );
                   })}
                </div>
              </div>
           </div>

           <div className="flex justify-end gap-4 pt-6">
              <Button type="button" variant="ghost" onClick={() => setIsAdding(false)} className="h-14 px-10 rounded-2xl font-bold">Vazgeç</Button>
              <Button type="submit" className="h-14 px-16 rounded-2xl font-black text-lg shadow-xl shadow-primary/30">KAYDET</Button>
           </div>
        </form>
      )}

      {/* Staff Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {users
          .filter(u => u.role !== 'Admin' && u.role !== 'Etkinlik Koordinatörü' && u.role !== 'Etkinlik Müdürü')
          .sort((a, b) => {
            const roleRank: Record<string, number> = {
              'Etkinlik Koordinatörü': 1,
              'Etkinlik Müdürü': 2,
              'Etkinlik Müdür Yardımcısı': 3,
              'Asistan': 4,
              'Eğlence Müdürü': 5,
              'Eğlence Müdürü Asistanı': 6,
              'Ses & Işık Müdürü': 7,
              'Ses & Işık Müdür Yardımcısı': 8,
              'Sahne Müdürü': 9,
              'Ekip Personeli': 10
            };
            return (roleRank[a.role] || 99) - (roleRank[b.role] || 99);
          })
          .map(u => (
          <div key={u.id} className="bg-[var(--card)] border border-[var(--border)] rounded-[2.5rem] p-8 shadow-sm flex flex-col items-center text-center group relative hover:border-primary/50 transition-all duration-500">
            <div className="absolute top-6 right-6 flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
               <Button variant="secondary" size="icon" onClick={() => { 
                  setFormData({
                    id: u.id,
                    name: u.full_name || u.name,
                    role: u.role,
                    active: u.active,
                    jobPositions: u.job_positions || [],
                    assignedAreas: u.assigned_areas || [],
                    avatarUrl: u.avatar_url,
                    avatar_url: u.avatar_url
                  }); 
                  setIsAdding(true); 
                  // Smoothly scroll to the top of the scroll container
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
               }} className="w-11 h-11 rounded-2xl shadow-xl bg-white dark:bg-slate-800"><Edit className="w-5 h-5 text-primary" /></Button>
               {currentUser?.id !== u.id && (
                  <Button variant="destructive" size="icon" onClick={async () => { if(confirm('Silinsin mi?')) { await supabase.rpc('admin_delete_user', { target_uid: u.id }); fetchData(); } }} className="w-11 h-11 rounded-2xl shadow-xl"><Trash2 className="w-5 h-5" /></Button>
               )}
            </div>
            
            <div className={`w-28 h-28 rounded-[2rem] flex items-center justify-center mb-6 p-1 border-4 ${u.active ? 'border-green-500/20' : 'border-red-500/20'}`}>
               <div className="w-full h-full rounded-[1.8rem] bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 font-black text-4xl overflow-hidden shadow-inner">
                  {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : <UserCircle2 className="w-14 h-14 opacity-20" />}
               </div>
               
               {/* Durum Rozeti */}
               {(() => {
                 const activeShift = activeShifts.find(s => s.user_id === u.id);
                 const hasTask = activeTasks.some(t => t.assigned_to === u.id);
                 
                 if (hasTask) {
                   return (
                     <div className="absolute -bottom-2 px-3 py-1 bg-amber-500 text-white text-[9px] font-black rounded-full shadow-lg border-2 border-white dark:border-slate-900 animate-pulse">
                       GÖREVDE
                     </div>
                   );
                 }
                 
                 if (activeShift) {
                      const sStart = (activeShift.start_time || activeShift.startTime || '').substring(0, 5);
                      const sEnd = (activeShift.end_time || activeShift.endTime || '').substring(0, 5);
                      
                      const isUpcoming = sStart < sEnd 
                        ? (currentTimeStr < sStart) 
                        : (currentTimeStr < sStart && currentTimeStr > sEnd);
                        
                      const isActive = sStart < sEnd 
                        ? (currentTimeStr >= sStart && currentTimeStr <= sEnd)
                        : (currentTimeStr >= sStart || currentTimeStr <= sEnd);
                      
                      if (isUpcoming) {
                        return (
                          <div className="absolute -bottom-2 px-3 py-1 bg-slate-500 text-white text-[9px] font-black rounded-full shadow-lg border-2 border-white dark:border-slate-900">
                            BAŞLANGIÇ: {sStart}
                          </div>
                        );
                      } else if (isActive) {
                        return (
                          <div className="absolute -bottom-2 px-3 py-1 bg-emerald-500 text-white text-[9px] font-black rounded-full shadow-lg border-2 border-white dark:border-slate-900">
                            PERSONEL SAHADA
                          </div>
                        );
                      } else {
                        return (
                          <div className="absolute -bottom-2 px-3 py-1 bg-red-500/80 text-white text-[9px] font-black rounded-full shadow-lg border-2 border-white dark:border-slate-900">
                            MESAİ BİTTİ ({sEnd})
                          </div>
                        );
                      }
                   }
                 return null;
               })()}
            </div>
            
            <h3 className="text-2xl font-black text-slate-900 dark:text-white leading-tight tracking-tight">{u.full_name || u.name}</h3>
            <p className="text-[11px] font-black text-slate-400 mt-1 uppercase tracking-widest">@{u.username}</p>
            
            {(() => {
               const displayRole = u.role === 'Asistan' ? 'Ekip Personeli' : u.role;
               return (
                 <div className={`mt-5 px-5 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-sm ${
                    displayRole.includes('Ses & Işık') ? 'bg-indigo-500 text-white shadow-indigo-500/20' :
                    displayRole === 'Etkinlik Koordinatörü' ? 'bg-red-500 text-white shadow-red-500/20' :
                    displayRole === 'Sahne Müdürü' ? 'bg-green-600 text-white shadow-green-500/20' :
                    displayRole.includes('Etkinlik Müdürü') ? 'bg-amber-500 text-white shadow-amber-500/20' :
                    displayRole.includes('Eğlence Müdürü') ? 'bg-pink-600 text-white shadow-pink-500/20' :
                    'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                 }`}>
                   {displayRole}
                 </div>
               );
            })()}
            
            <div className="mt-5 flex flex-wrap gap-2 justify-center min-h-[40px]">
               {(u.job_positions || u.jobPositions || []).map((jpId:any) => {
                  const found = jobPositions.find(p => p.id === jpId);
                  return (
                    <span key={jpId} className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-tighter">
                      {found ? found.title : '??'}
                    </span>
                  );
               })}
               {(u.job_positions || u.jobPositions || []).length === 0 && <span className="text-[11px] text-slate-400 italic font-medium">Unvan atanmamış</span>}
            </div>

            {/* Sorumlu Alanlar */}
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 w-full">
               <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Sorumlu Olduğu Alanlar</p>
               <div className="flex flex-wrap gap-1 justify-center">
                  {(u.assigned_areas || u.assignedAreas || []).map((areaId:any) => {
                     const found = areas.find(a => a.id === areaId);
                     return (
                       <span key={areaId} className="px-2 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg text-[9px] font-black uppercase">
                         {found ? found.name : '??'}
                       </span>
                     );
                  })}
                  {(u.assigned_areas || u.assignedAreas || []).length === 0 && <span className="text-[10px] text-slate-400 italic">Alan atanmamış</span>}
               </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
