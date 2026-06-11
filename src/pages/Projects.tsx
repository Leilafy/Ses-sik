import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Briefcase, Plus, Calendar, Users, ListTodo, Paperclip, Link as LinkIcon, Trash2, CheckCircle2, ChevronDown, ChevronRight, X, ExternalLink, DownloadCloud, Edit, Clock } from 'lucide-react';
import { cn } from '../lib/utils';

export function Projects() {
  const { user } = useAuth();
  const isManager = user?.role !== 'Ekip Personeli';
  
  const [projects, setProjects] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    start_date: '',
    end_date: '',
    notes: '',
    assignee_ids: [] as string[],
    checklist: [] as any[],
    urls: [] as string[],
    attachments: [] as any[]
  });

  const [newChecklistItem, setNewChecklistItem] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    const { data: projData } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
    const { data: profData } = await supabase.from('profiles').select('*').eq('active', true);
    if (projData) setProjects(projData);
    if (profData) setProfiles(profData);
    setIsLoading(false);
  };

  const handleAddOrUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title) return;

    const payload = {
      title: formData.title,
      start_date: formData.start_date || null,
      end_date: formData.end_date || null,
      notes: formData.notes,
      assignee_ids: formData.assignee_ids,
      checklist: formData.checklist,
      urls: formData.urls,
      attachments: formData.attachments
    };

    if (editingProjectId) {
      await supabase.from('projects').update(payload).eq('id', editingProjectId);
    } else {
      await supabase.from('projects').insert([payload]);
    }

    setIsAdding(false);
    setEditingProjectId(null);
    resetForm();
    fetchData();
  };

  const resetForm = () => {
    setFormData({
      title: '',
      start_date: '',
      end_date: '',
      notes: '',
      assignee_ids: [],
      checklist: [],
      urls: [],
      attachments: []
    });
  };

  const startEdit = (project: any) => {
    setFormData({
      title: project.title,
      start_date: project.start_date || '',
      end_date: project.end_date || '',
      notes: project.notes || '',
      assignee_ids: project.assignee_ids || [],
      checklist: project.checklist || [],
      urls: project.urls || [],
      attachments: project.attachments || []
    });
    setEditingProjectId(project.id);
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProject = async (id: string) => {
    if (!confirm("Projeyi silmek istediğinize emin misiniz?")) return;
    await supabase.from('projects').delete().eq('id', id);
    fetchData();
  };

  const toggleChecklistItem = async (projectId: string, index: number) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    
    const isAssigned = !project.assignee_ids || project.assignee_ids.length === 0 || project.assignee_ids.includes(user?.id);
    if (!isAssigned && !isManager) return;

    const newChecklist = [...project.checklist];
    newChecklist[index].completed = !newChecklist[index].completed;
    
    await supabase.from('projects').update({ checklist: newChecklist }).eq('id', projectId);
    fetchData();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, isForNewProject = true, projectId?: string) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (const file of Array.from(files)) {
      const fileName = `${Date.now()}_${file.name}`;
      const { data } = await supabase.storage.from('event-attachments').upload(`projects/${fileName}`, file);
      
      if (data) {
        const url = supabase.storage.from('event-attachments').getPublicUrl(`projects/${fileName}`).data.publicUrl;
        const newAttachment = { name: file.name, url };
        
        if (isForNewProject) {
          setFormData(prev => ({ ...prev, attachments: [...prev.attachments, newAttachment] }));
        } else if (projectId) {
          const project = projects.find(p => p.id === projectId);
          const updatedAttachments = [...(project.attachments || []), newAttachment];
          await supabase.from('projects').update({ attachments: updatedAttachments }).eq('id', projectId);
          fetchData();
        }
      }
    }
  };

  const removeAttachment = async (projectId: string, index: number) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    const newAttachments = [...project.attachments];
    newAttachments.splice(index, 1);
    await supabase.from('projects').update({ attachments: newAttachments }).eq('id', projectId);
    fetchData();
  };

  const getDaysRemaining = (endDate: string) => {
    if (!endDate) return null;
    const end = new Date(endDate);
    const today = new Date();
    today.setHours(0,0,0,0);
    const diff = end.getTime() - today.getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days;
  };

  const getCountdownStyles = (days: number) => {
    if (days >= 30) return 'text-green-500 bg-green-500/10 border-green-500/20';
    if (days >= 10) return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
    return 'text-red-500 bg-red-500/10 border-red-500/20 animate-pulse';
  };

  const filteredProjects = projects.filter(p => {
    if (isManager) return true;
    if (!p.assignee_ids || p.assignee_ids.length === 0) return true;
    return p.assignee_ids.includes(user?.id);
  });

  const staffUsers = profiles.filter(u => 
    (u.role === 'Ekip Personeli' || 
     u.role === 'Asistan' || 
     u.role === 'Ses & Işık Müdürü' || 
     u.role === 'Ses & Işık Müdür Yardımcısı' || 
     u.role === 'Sahne Müdürü')
  );


  if (isLoading) return <div className="p-8 text-center animate-pulse text-slate-500 font-bold">Projeler Yükleniyor...</div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-[var(--card)] p-6 rounded-3xl border border-[var(--border)] shadow-sm">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3"><Briefcase className="text-primary w-8 h-8" /> Proje Yönetimi</h1>
          <p className="text-slate-500 mt-2 font-medium">Büyük ölçekli kurulumlar, revizyonlar ve uzun vadeli teknik hedefler.</p>
        </div>
        {isManager && (
          <Button onClick={() => { setIsAdding(!isAdding); setEditingProjectId(null); resetForm(); }} className="gap-2 rounded-full px-8 h-12 shadow-lg shadow-primary/20 bg-primary hover:bg-primary/90 text-white font-bold">
            <Plus className="w-5 h-5" /> Yeni Proje Başlat
          </Button>
        )}
      </div>

      {isAdding && isManager && (
        <form onSubmit={handleAddOrUpdateProject} className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-md space-y-6">
          <h3 className="text-xl font-bold border-b border-[var(--border)] pb-4 text-primary flex items-center gap-2">
            {editingProjectId ? <Edit className="w-5 h-5"/> : <Plus className="w-5 h-5"/>} 
            {editingProjectId ? 'Projeyi Düzenle' : 'Yeni Proje Detayları'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="text-sm font-bold block mb-2">Proje İsmi</label>
              <Input required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="h-12 text-lg font-bold" placeholder="Örn: Ana Sahne Line-Array Revizyonu" />
            </div>
            <div>
              <label className="text-sm font-bold block mb-2">Başlangıç Tarihi</label>
              <Input type="date" value={formData.start_date} onChange={e => setFormData({...formData, start_date: e.target.value})} className="h-12" />
            </div>
            <div>
              <label className="text-sm font-bold block mb-2">Tahmini Bitiş Tarihi</label>
              <Input type="date" value={formData.end_date} onChange={e => setFormData({...formData, end_date: e.target.value})} className="h-12" />
            </div>
            <div className="md:col-span-2">
              <label className="text-sm font-bold block mb-2">Görevli Personel (Boş bırakılırsa tüm ekip görür)</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-[var(--border)]">
                {staffUsers.map(p => (
                  <label key={p.id} className={cn("flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all", formData.assignee_ids.includes(p.id) ? "bg-primary text-white border-primary" : "bg-white dark:bg-slate-800 border-slate-200")}>
                    <input type="checkbox" className="hidden" checked={formData.assignee_ids.includes(p.id)} onChange={() => {
                      const newIds = formData.assignee_ids.includes(p.id) ? formData.assignee_ids.filter(id => id !== p.id) : [...formData.assignee_ids, p.id];
                      setFormData({...formData, assignee_ids: newIds});
                    }} />
                    <span className="text-[10px] font-bold truncate">{p.full_name}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="text-sm font-bold block mb-2">Proje Notları & Kapsam</label>
              <textarea className="w-full h-32 bg-[var(--background)] border border-[var(--border)] rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} placeholder="Projenin amacını ve detaylarını buraya yazın..." />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-6 border-t border-[var(--border)]">
            <Button type="button" variant="outline" onClick={() => { setIsAdding(false); setEditingProjectId(null); }} className="px-8 h-12 rounded-xl">İptal</Button>
            <Button type="submit" className="bg-primary hover:bg-primary/90 px-10 h-12 rounded-xl shadow-lg shadow-primary/20 font-bold">
               {editingProjectId ? 'Güncelle' : 'Projeyi Oluştur'}
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4">
        {filteredProjects.map(project => {
          const isExpanded = expandedProjectId === project.id;
          const assignedCount = project.assignee_ids?.length || 0;
          const completedTasks = project.checklist?.filter((c: any) => c.completed).length || 0;
          const totalTasks = project.checklist?.length || 0;
          const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
          const isAssigned = !project.assignee_ids || project.assignee_ids.length === 0 || project.assignee_ids.includes(user?.id);
          const daysLeft = getDaysRemaining(project.end_date);

          return (
            <div key={project.id} className="bg-[var(--card)] border border-[var(--border)] rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <div className="p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div className="flex-1 flex gap-4">
                   <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center shrink-0">
                      <Briefcase className="text-primary w-7 h-7" />
                   </div>
                   <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                         <h3 className="text-xl font-bold tracking-tight">{project.title}</h3>
                         {daysLeft !== null && (
                            <span className={cn("px-3 py-1 rounded-lg text-[10px] font-black border flex items-center gap-1.5 uppercase tracking-widest", getCountdownStyles(daysLeft))}>
                               <Clock className="w-3.5 h-3.5" /> Son {daysLeft} Gün
                            </span>
                         )}
                      </div>
                      <div className="flex flex-wrap gap-4 mt-2">
                         <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5"><Calendar className="w-4 h-4"/> {project.start_date ? new Date(project.start_date).toLocaleDateString('tr-TR') : 'Belirsiz'} - {project.end_date ? new Date(project.end_date).toLocaleDateString('tr-TR') : 'Belirsiz'}</span>
                         <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5"><Users className="w-4 h-4"/> {assignedCount > 0 ? `${assignedCount} Personel` : 'Tüm Ekip'}</span>
                         <span className="text-xs font-black text-primary bg-primary/10 px-2.5 py-1 rounded-lg uppercase tracking-wider">{progress}% Tamamlandı</span>
                      </div>
                   </div>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                   <Button variant="outline" onClick={() => setExpandedProjectId(isExpanded ? null : project.id)} className="flex-1 md:flex-none gap-2 rounded-xl h-11 px-6 font-bold">
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />} Detaylar
                   </Button>
                   {isManager && (
                      <>
                        <Button variant="ghost" onClick={() => startEdit(project)} className="w-11 h-11 rounded-xl text-slate-300 hover:text-primary hover:bg-primary/10"><Edit className="w-5 h-5" /></Button>
                        <Button variant="ghost" onClick={() => handleDeleteProject(project.id)} className="w-11 h-11 rounded-xl text-slate-300 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-5 h-5" /></Button>
                      </>
                   )}
                </div>
              </div>

              {isExpanded && (
                <div className="px-6 pb-8 pt-2 border-t border-[var(--border)] space-y-8 animate-in slide-in-from-top-4 duration-300">
                   <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                      {/* Left: Notes & Info */}
                      <div className="lg:col-span-2 space-y-6">
                         <div>
                            <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">Proje Kapsamı ve Notlar</h4>
                            <div className="bg-slate-50 dark:bg-slate-900/50 p-5 rounded-2xl border border-[var(--border)] text-sm font-medium leading-relaxed whitespace-pre-wrap italic text-slate-600 dark:text-slate-300">
                               {project.notes || "Bu proje için henüz bir açıklama girilmemiş."}
                            </div>
                         </div>

                         {/* Checklist Section */}
                         <div>
                            <div className="flex justify-between items-center mb-4">
                               <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><ListTodo className="w-4 h-4"/> Proje Checklist</h4>
                               {isManager && (
                                  <div className="flex gap-2">
                                     <Input size={1} value={newChecklistItem} onChange={e => setNewChecklistItem(e.target.value)} className="h-8 text-xs min-w-[200px]" placeholder="Yeni görev ekle..." />
                                     <Button size="sm" onClick={async () => {
                                        if (!newChecklistItem) return;
                                        const updatedChecklist = [...(project.checklist || []), { text: newChecklistItem, completed: false }];
                                        await supabase.from('projects').update({ checklist: updatedChecklist }).eq('id', project.id);
                                        setNewChecklistItem('');
                                        fetchData();
                                     }} className="h-8 px-3 rounded-lg"><Plus className="w-4 h-4"/></Button>
                                  </div>
                               )}
                            </div>
                            <div className="grid gap-2">
                               {project.checklist?.map((item: any, idx: number) => (
                                  <div key={idx} className={cn("flex items-center justify-between p-3.5 rounded-xl border transition-all", item.completed ? "bg-green-50/50 border-green-200 dark:bg-green-900/10 dark:border-green-900/50" : "bg-white dark:bg-slate-800 border-slate-200")}>
                                     <div className="flex items-center gap-3">
                                        <button onClick={() => toggleChecklistItem(project.id, idx)} className={cn("w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors", item.completed ? "bg-green-500 border-green-500 text-white" : "border-slate-300 hover:border-primary")}>
                                           {item.completed && <CheckCircle2 className="w-4 h-4" />}
                                        </button>
                                        <span className={cn("text-sm font-bold", item.completed ? "text-green-700 dark:text-green-400 line-through opacity-60" : "text-slate-700 dark:text-slate-200")}>{item.text}</span>
                                     </div>
                                     {isManager && (
                                        <button onClick={async () => {
                                           const newChecklist = [...project.checklist];
                                           newChecklist.splice(idx, 1);
                                           await supabase.from('projects').update({ checklist: newChecklist }).eq('id', project.id);
                                           fetchData();
                                        }} className="text-slate-300 hover:text-red-500"><X className="w-4 h-4" /></button>
                                     )}
                                  </div>
                               ))}
                               {(!project.checklist || project.checklist.length === 0) && (
                                  <div className="text-center py-8 text-slate-400 text-xs font-bold italic">Henüz bir checklist maddesi eklenmemiş.</div>
                               )}
                            </div>
                         </div>
                      </div>

                      {/* Right: Attachments & Links */}
                      <div className="space-y-6">
                         {/* URLs Section */}
                         <div>
                            <div className="flex justify-between items-center mb-4">
                               <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><LinkIcon className="w-4 h-4"/> Hızlı Linkler</h4>
                               {(isManager || isAssigned) && (
                                  <div className="flex gap-2">
                                     <Button size="sm" onClick={async () => {
                                        const url = prompt("Link URL:");
                                        if (url) {
                                           const updatedUrls = [...(project.urls || []), url];
                                           await supabase.from('projects').update({ urls: updatedUrls }).eq('id', project.id);
                                           fetchData();
                                        }
                                     }} className="h-7 w-7 rounded-lg p-0"><Plus className="w-4 h-4"/></Button>
                                  </div>
                               )}
                            </div>
                            <div className="space-y-2">
                               {project.urls?.map((url: string, idx: number) => (
                                  <div key={idx} className="flex items-center justify-between group">
                                     <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-primary font-bold text-xs hover:underline truncate bg-primary/5 px-3 py-2 rounded-lg flex-1">
                                        <ExternalLink className="w-3 h-3" /> {url.replace('https://', '').replace('http://', '')}
                                     </a>
                                     {(isManager || isAssigned) && (
                                        <button onClick={async () => {
                                           const newUrls = [...project.urls];
                                           newUrls.splice(idx, 1);
                                           await supabase.from('projects').update({ urls: newUrls }).eq('id', project.id);
                                           fetchData();
                                        }} className="ml-2 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                                     )}
                                  </div>
                               ))}
                            </div>
                         </div>

                         {/* Attachments Section */}
                         <div>
                            <div className="flex justify-between items-center mb-4">
                               <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><Paperclip className="w-4 h-4"/> Dosyalar & Ekler</h4>
                               {(isManager || isAssigned) && (
                                  <label className="cursor-pointer bg-primary/10 text-primary p-1.5 rounded-lg hover:bg-primary/20 transition-colors">
                                     <Plus className="w-4 h-4" />
                                     <input type="file" className="hidden" multiple onChange={(e) => handleFileUpload(e, false, project.id)} />
                                  </label>
                               )}
                            </div>
                            <div className="grid grid-cols-1 gap-2">
                               {project.attachments?.map((att: any, idx: number) => (
                                  <div key={idx} className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-[var(--border)] flex justify-between items-center group">
                                     <a href={att.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-primary transition-colors">
                                        <div className="w-8 h-8 bg-white dark:bg-slate-800 rounded-lg flex items-center justify-center shadow-sm"><DownloadCloud className="w-4 h-4" /></div>
                                        <span className="truncate max-w-[150px]">{att.name}</span>
                                     </a>
                                     {(isManager || isAssigned) && (
                                        <button onClick={() => removeAttachment(project.id, idx)} className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                                     )}
                                  </div>
                               ))}
                            </div>
                         </div>
                      </div>
                   </div>
                </div>
              )}
            </div>
          );
        })}
        {filteredProjects.length === 0 && (
          <div className="text-center py-20 bg-[var(--card)] border border-[var(--border)] border-dashed rounded-3xl text-slate-400 font-bold italic">
             Şu anda aktif bir proje bulunmuyor.
          </div>
        )}
      </div>
    </div>
  );
}
