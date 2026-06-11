import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Button } from '../components/ui/button';
import { ChevronLeft, Calendar, MapPin, Clock, FileText, CheckSquare, ListTodo, DownloadCloud, AlertOctagon, Paperclip, Upload, Trash2, ExternalLink } from 'lucide-react';
import { RiderTab } from './event-tabs/RiderTab';
import { ChecklistTab } from './event-tabs/ChecklistTab';
import { TasksTab } from './event-tabs/TasksTab';
import { exportEventComprehensivePDF } from '../lib/pdfExport';
import { useAuth } from '../contexts/AuthContext';

export function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const eventId = id || '';

  const [event, setEvent] = useState<any>(null);
  const [area, setArea] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'rider' | 'checklist' | 'tasks'>('overview');
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  const [attachments, setAttachments] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const { user } = useAuth();
  const isManager = user?.role === 'Admin' || user?.role === 'Ses & Işık Müdürü' || user?.role === 'Etkinlik Müdürü' || user?.role === 'Eğlence Müdürü' || user?.role === 'Eğlence Müdürü Asistanı';

  const cleanNotes = (notes: string) => {
    return (notes || '').replace(/\s*__CLONED_FROM_STANDARD__\s*/g, '').trim();
  };

  useEffect(() => {
    fetchEventData();
  }, [eventId]);

  const fetchEventData = async () => {
    setIsLoading(true);
    const { data: eventData } = await supabase.from('events').select('*').eq('id', eventId).single();
    if (eventData) {
      setEvent(eventData);
      setNoteContent(cleanNotes(eventData.notes));
      if (eventData.area_id && eventData.area_id !== 'genel-alan') {
         const { data: areaData } = await supabase.from('areas').select('*').eq('id', eventData.area_id).single();
         if (areaData) setArea(areaData);
      } else {
         setArea({ id: 'genel-alan', name: 'Genel Alan' });
      }
      
      // Fetch Attachments
      const { data: attachData } = await supabase.from('event_attachments').select('*').eq('event_id', eventId).order('created_at', { ascending: false });
      if (attachData) setAttachments(attachData);
    }
    setIsLoading(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
     const file = e.target.files?.[0];
     if (!file || !eventId || !user) return;

     setIsUploading(true);
     try {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random()}.${fileExt}`;
        const filePath = `${eventId}/${fileName}`;

        const { error: uploadError } = await supabase.storage
           .from('event-attachments')
           .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
           .from('event-attachments')
           .getPublicUrl(filePath);

        const { error: dbError } = await supabase.from('event_attachments').insert([{
           event_id: eventId,
           file_name: file.name,
           file_url: publicUrl,
           file_type: file.type,
           uploaded_by: user.id
        }]);

        if (dbError) throw dbError;
        
        fetchEventData(); // Refresh
     } catch (err: any) {
        alert("Dosya yüklenirken hata oluştu: " + err.message);
     } finally {
        setIsUploading(false);
     }
  };

  const handleDeleteAttachment = async (id: string) => {
     if (!confirm('Bu eki silmek istediğinize emin misiniz?')) return;
     
     // Note: In a real app you'd also delete from Storage, 
     // but we'll focus on DB record for now to ensure persistence.
     const { error } = await supabase.from('event_attachments').delete().eq('id', id);
     if (!error) fetchEventData();
  };

  const handleSaveNotes = async () => {
     const hasMarker = event.notes?.includes('__CLONED_FROM_STANDARD__');
     const updatedNotes = noteContent + (hasMarker ? '\n\n__CLONED_FROM_STANDARD__' : '');
     const { error } = await supabase.from('events').update({ notes: updatedNotes }).eq('id', eventId);
     if (!error) {
        setEvent({ ...event, notes: updatedNotes });
        setIsEditingNotes(false);
     } else {
        alert("Not kaydedilirken hata oluştu: " + error.message);
     }
  };

  const handleComprehensiveExport = async () => {
     if (!event) return;
     
     const { data: r } = await supabase.from('riders').select('*').eq('event_id', eventId).single();
     const { data: rItems } = r ? await supabase.from('rider_items').select('*').eq('rider_id', r.id) : { data: [] };
     const { data: inv } = await supabase.from('inventory').select('*');
     const { data: cl } = await supabase.from('checklists').select('*').eq('event_id', eventId).single();
     const { data: tks } = await supabase.from('tasks').select('*').eq('event_id', eventId);
     const { data: usrs } = await supabase.from('profiles').select('*');
     
     exportEventComprehensivePDF(event, area, rItems || [], inv || [], cl, tks || [], usrs || []);
  };

  if (isLoading || !event) return <div className="p-8 text-center animate-pulse">Etkinlik Yükleniyor...</div>;

  const tabs = [
    { id: 'overview', name: 'Genel Bakış', icon: FileText },
    { id: 'rider', name: 'Rider & Teknik', icon: ListTodo },
    { id: 'checklist', name: 'Saha Checklist', icon: CheckSquare },
    { id: 'tasks', name: 'Görevler', icon: Clock },
  ];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header section */}
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
        <div className="h-32 bg-gradient-to-r from-slate-900 to-slate-800 dark:from-slate-950 dark:to-slate-900 p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute right-0 top-0 w-64 h-64 bg-primary/20 blur-[80px] rounded-full translate-x-1/2 -translate-y-1/2 pointer-events-none" />
          
          <Link to="/events" className="inline-flex items-center text-slate-300 hover:text-white transition-colors text-sm font-semibold w-fit">
            <ChevronLeft className="w-4 h-4 mr-1" /> Etkinliklere Dön
          </Link>
          <div className="flex justify-between items-end">
            <h1 className="text-3xl font-extrabold text-white tracking-tight">{event.title} <span className="text-primary ml-2 border border-primary/50 text-xs px-2 py-1 rounded-full align-middle bg-primary/10">{event.type}</span></h1>
            <Button onClick={handleComprehensiveExport} variant="outline" className="bg-white/10 text-white border-white/20 hover:bg-white/20 px-4 rounded-xl shadow-lg backdrop-blur-sm gap-2">
              <DownloadCloud className="w-4 h-4" /> Kapsamlı Rapor (PDF)
            </Button>
          </div>
        </div>
        
        <div className="p-6 border-b border-[var(--border)]">
          <div className="flex flex-wrap gap-6 text-sm font-medium text-[var(--foreground)]">
            <div className="flex items-center gap-2"><Calendar className="w-4 h-4 text-primary" /> {event.date === 'STANDART' ? 'Standart' : new Date(event.date).toLocaleDateString('tr-TR')}</div>
            <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-primary" /> {event.time?.substring(0,5)}</div>
            <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-primary" /> {area?.name || 'Mekan Seçilmedi'}</div>
          </div>
        </div>

        {/* Tabs nav */}
        <div className="flex overflow-x-auto px-6 gap-6 scrollbar-hide">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 py-4 border-b-2 font-bold transition-all text-sm whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'border-primary text-primary' 
                  : 'border-transparent text-slate-500 hover:text-[var(--foreground)] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <tab.icon className="w-4 h-4" /> {tab.name}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content Area */}
      <div className="mt-6">
        {activeTab === 'overview' && (
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-sm space-y-8 animate-in fade-in slide-in-from-bottom-4">
             <div className="flex items-center gap-3 border-b border-[var(--border)] pb-4">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary"><Calendar className="w-6 h-6" /></div>
                <div>
                   <h2 className="text-2xl font-extrabold text-[var(--foreground)]">Etkinlik Özeti</h2>
                   <p className="text-slate-500 font-medium text-sm">Zamanlama, mekan ve genel operasyon notları.</p>
                </div>
             </div>
             
             <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-slate-50/50 dark:bg-slate-900/30 p-5 rounded-2xl border border-[var(--border)]">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Tarih / Saat</h3>
                   <p className="text-lg font-bold text-[var(--foreground)]">{event.date === 'STANDART' ? 'Standart' : new Date(event.date).toLocaleDateString('tr-TR')} <span className="text-primary">{event.time?.substring(0,5)}</span></p>
                </div>
                <div className="bg-slate-50/50 dark:bg-slate-900/30 p-5 rounded-2xl border border-[var(--border)]">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Konsept Türü</h3>
                   <p className="text-lg font-bold text-[var(--foreground)]">{event.type}</p>
                </div>
                <div className="bg-slate-50/50 dark:bg-slate-900/30 p-5 rounded-2xl border border-[var(--border)]">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Bağlı Mekan / Alan</h3>
                   <p className="text-lg font-bold text-[var(--foreground)] truncate" title={area?.name}>{area?.name || 'Belirtilmedi'}</p>
                </div>
                <div className="bg-slate-50/50 dark:bg-slate-900/30 p-5 rounded-2xl border border-[var(--border)]">
                   <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Etkinlik Durumu</h3>
                   <span className="inline-block mt-0.5 px-3 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full text-xs font-bold">{event.status === 'Upcoming' ? 'Yaklaşan' : event.status === 'Active' ? 'Aktif (Sahada)' : event.status === 'Completed' ? 'Tamamlandı' : event.status}</span>
                </div>
             </div>

               <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-8 pt-8 border-t border-[var(--border)]">
                 <div className="flex-1">
                    <div className="flex items-center justify-between mb-4">
                       <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">Yönetici / Operasyon Notları</h3>
                       {isManager && !isEditingNotes && (
                          <Button variant="ghost" size="sm" onClick={() => setIsEditingNotes(true)} className="h-7 text-[10px] font-black uppercase tracking-widest border border-primary/20 text-primary hover:bg-primary/5 rounded-lg px-4 transition-all">Düzenle</Button>
                       )}
                    </div>
                    
                    {isEditingNotes ? (
                       <div className="space-y-4">
                          <textarea 
                             className="w-full bg-slate-50 dark:bg-slate-900/50 border-2 border-primary/20 rounded-2xl p-6 text-slate-700 dark:text-slate-300 font-medium leading-relaxed min-h-[220px] focus:ring-4 focus:ring-primary/10 outline-none transition-all shadow-inner"
                             value={noteContent}
                             onChange={(e) => setNoteContent(e.target.value)}
                             placeholder="Operasyon veya konsept notlarını buraya girin..."
                          />
                          <div className="flex justify-end gap-3">
                             <Button variant="ghost" onClick={() => { setIsEditingNotes(false); setNoteContent(cleanNotes(event.notes)); }} className="font-bold rounded-xl px-6">İptal</Button>
                             <Button onClick={handleSaveNotes} className="bg-primary text-white font-bold px-8 rounded-xl shadow-lg shadow-primary/30 h-11">Değişiklikleri Kaydet</Button>
                          </div>
                       </div>
                    ) : (
                       <div className="bg-slate-50 dark:bg-slate-900/40 p-8 rounded-3xl border border-[var(--border)] text-slate-700 dark:text-slate-300 font-medium leading-relaxed whitespace-pre-wrap shadow-sm">
                          {cleanNotes(event.notes) || 'Bu etkinlik için herhangi bir operasyon veya konsept notu girilmemiştir.'}
                       </div>
                    )}
                 </div>

                 {/* Attachments Section */}
                 <div className="xl:w-[380px] space-y-6">
                    <div className="flex items-center justify-between mb-2">
                       <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2"><Paperclip className="w-4 h-4" /> Ekler & Dosyalar</h3>
                       <label className={`cursor-pointer inline-flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md shadow-primary/20 hover:bg-primary/90 transition-all ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}>
                          <Upload className="w-3.5 h-3.5" /> {isUploading ? 'Yükleniyor...' : 'Dosya Ekle'}
                          <input type="file" className="hidden" onChange={handleFileUpload} disabled={isUploading} />
                       </label>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-900/40 border border-[var(--border)] rounded-3xl p-5 min-h-[160px] shadow-sm space-y-3">
                       {attachments.length === 0 ? (
                          <div className="flex flex-col items-center justify-center py-8 text-slate-400">
                             <Paperclip className="w-8 h-8 mb-2 opacity-20" />
                             <p className="text-xs font-bold uppercase tracking-wider">Henüz ek dosya yok</p>
                          </div>
                       ) : (
                          attachments.map(file => (
                             <div key={file.id} className="flex items-center justify-between p-3 bg-[var(--background)] border border-[var(--border)] rounded-xl group hover:border-primary/40 transition-colors shadow-sm gap-3">
                                <a 
                                   href={file.file_url} 
                                   target="_blank" 
                                   rel="noopener noreferrer"
                                   className="flex-1 flex items-center gap-3 overflow-hidden"
                                >
                                   <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary shrink-0">
                                      {file.file_type?.includes('image') ? <ExternalLink className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                                   </div>
                                   <div className="overflow-hidden">
                                      <p className="text-sm font-bold text-[var(--foreground)] truncate" title={file.file_name}>{file.file_name}</p>
                                      <p className="text-[10px] font-medium text-slate-500">{new Date(file.created_at).toLocaleDateString('tr-TR')}</p>
                                   </div>
                                </a>
                                <div className="flex items-center shrink-0">
                                   <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      onClick={(e) => {
                                         e.preventDefault();
                                         e.stopPropagation();
                                         handleDeleteAttachment(file.id);
                                      }} 
                                      className="h-9 w-9 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                                   >
                                      <Trash2 className="w-4 h-4" />
                                   </Button>
                                </div>
                             </div>
                          ))
                       )}
                    </div>

                    <div className="bg-red-50 dark:bg-red-900/10 border-2 border-red-500/20 p-6 rounded-3xl flex flex-col items-center gap-4 shadow-sm">
                       <AlertOctagon className="w-10 h-10 text-red-500 animate-pulse" />
                       <div className="text-center">
                          <h4 className="font-black text-red-600 dark:text-red-400">Teknik Arıza mı var?</h4>
                          <p className="text-[11px] font-bold text-red-500/70 uppercase tracking-wider">Hızlıca müdahale ekibine bildir</p>
                       </div>
                       <Button 
                          onClick={async () => {
                            const desc = prompt("Arıza/Sorun detayını yazın:");
                            if (desc) {
                              const { error } = await supabase.from('issue_reports').insert([{
                                description: `[${event.title}] ${desc}`,
                                event_id: eventId,
                                status: 'Open',
                                issue_date: new Date().toISOString(),
                                reported_by: user?.id || null
                              }]);
                              if (!error) {
                                alert("Arıza başarıyla iletildi ve tüm ekibe bildirim gönderildi!");
                              } else {
                                alert("Arıza bildirilirken hata oluştu: " + error.message);
                              }
                            }
                          }}
                          className="w-full bg-red-600 hover:bg-red-700 text-white font-black rounded-xl h-12 shadow-lg shadow-red-500/30"
                       >
                          ARIZA BİLDİR
                       </Button>
                    </div>
                 </div>
               </div>
          </div>
        )}
        {activeTab === 'rider' && <RiderTab eventId={eventId} />}
        {activeTab === 'checklist' && <ChecklistTab eventId={eventId} />}
        {activeTab === 'tasks' && <TasksTab eventId={eventId} />}
      </div>

    </div>
  );
}
