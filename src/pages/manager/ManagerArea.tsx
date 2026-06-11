import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { 
  Shield, 
  Lock, 
  FileText, 
  UploadCloud, 
  Trash2, 
  Calendar, 
  Plus, 
  AlertCircle, 
  RefreshCw, 
  MessageSquarePlus,
  Clock,
  ExternalLink
} from 'lucide-react';
import { cn } from '../../lib/utils';

export function ManagerArea() {
  const { user } = useAuth();
  const isManager = user?.role !== 'Ekip Personeli';

  // State lists
  const [notes, setNotes] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Storage fallback mode indicator
  const [isNotesFallback, setIsNotesFallback] = useState(false);
  const [isFilesFallback, setIsFilesFallback] = useState(false);

  // Forms and filters
  const [noteInput, setNoteInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [feedFilter, setFeedFilter] = useState<'all' | 'today' | 'custom'>('today');
  const [customDate, setCustomDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${today.getDate().toString().padStart(2, '0')}`;
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    await fetchProfiles();
    await fetchNotes();
    await fetchFiles();
    setIsLoading(false);
  };

  const fetchProfiles = async () => {
    try {
      const { data } = await supabase.from('profiles').select('*');
      if (data) setProfiles(data);
    } catch (e) {
      console.error("Profiles could not be fetched", e);
    }
  };

  const fetchNotes = async () => {
    try {
      const { data, error } = await supabase
        .from('manager_notes')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setNotes(data);
        setIsNotesFallback(false);
      }
    } catch (e) {
      console.log("Supabase manager_notes table not found, falling back to LocalStorage.");
      setIsNotesFallback(true);
      const local = localStorage.getItem('manager_area_notes');
      if (local) {
        setNotes(JSON.parse(local));
      } else {
        // Seed default welcome notes for presentation
        const seedNotes = [
          {
            id: 'seed-note-1',
            note: 'Yönetici Alanına Hoş Geldiniz! Bu kısımda yöneticiler birbirine hızlı operasyonel notlar bırakabilir, PDF dosyaları yükleyebilir.',
            created_at: new Date(Date.now() - 3600000).toISOString(),
            date: new Date().toISOString().split('T')[0],
            sender_id: user?.id || 'system',
            sender_name: 'Sistem Yöneticisi',
            sender_role: 'Admin',
            sender_avatar: ''
          }
        ];
        localStorage.setItem('manager_area_notes', JSON.stringify(seedNotes));
        setNotes(seedNotes);
      }
    }
  };

  const fetchFiles = async () => {
    try {
      const { data, error } = await supabase
        .from('manager_files')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setFiles(data);
        setIsFilesFallback(false);
      }
    } catch (e) {
      console.log("Supabase manager_files table not found, falling back to LocalStorage.");
      setIsFilesFallback(true);
      const local = localStorage.getItem('manager_area_files');
      if (local) {
        setFiles(JSON.parse(local));
      }
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim() || !user) return;

    const noteText = noteInput.trim();
    setNoteInput('');

    const newNotePayload = {
      note: noteText,
      sender_id: user.id,
      date: new Date().toISOString().split('T')[0]
    };

    if (!isNotesFallback) {
      const { error } = await supabase.from('manager_notes').insert([newNotePayload]);
      if (error) {
        alert("Not kaydedilirken bir hata oluştu: " + error.message);
      } else {
        fetchNotes();
      }
    } else {
      // LocalStorage flow
      const newLocalNote = {
        id: `local-note-${Date.now()}`,
        note: noteText,
        created_at: new Date().toISOString(),
        date: new Date().toISOString().split('T')[0],
        sender_id: user.id,
        sender_name: user.full_name,
        sender_role: user.role,
        sender_avatar: user.avatar_url || ''
      };
      const updatedNotes = [newLocalNote, ...notes];
      localStorage.setItem('manager_area_notes', JSON.stringify(updatedNotes));
      setNotes(updatedNotes);
    }
  };

  const handleDeleteNote = async (id: string, senderId: string) => {
    if (senderId !== user?.id && user?.role !== 'Admin') {
      alert("Bu notu silmeye yetkiniz yok.");
      return;
    }

    if (!confirm("Bu notu silmek istediğinize emin misiniz?")) return;

    if (!isNotesFallback) {
      const { error } = await supabase.from('manager_notes').delete().eq('id', id);
      if (error) {
        alert("Not silinirken hata oluştu: " + error.message);
      } else {
        fetchNotes();
      }
    } else {
      const updatedNotes = notes.filter(n => n.id !== id);
      localStorage.setItem('manager_area_notes', JSON.stringify(updatedNotes));
      setNotes(updatedNotes);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles || uploadedFiles.length === 0 || !user) return;

    setIsUploading(true);

    const sanitizeStorageKey = (rawStr: string) => {
      return rawStr
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/ı/g, 'i')
        .replace(/İ/g, 'i')
        .replace(/ş/g, 's')
        .replace(/Ş/g, 's')
        .replace(/ğ/g, 'g')
        .replace(/Ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/Ü/g, 'u')
        .replace(/ö/g, 'o')
        .replace(/Ö/g, 'o')
        .replace(/ç/g, 'c')
        .replace(/Ç/g, 'c')
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9._-]/g, '');
    };

    for (const file of Array.from(uploadedFiles)) {
      const sanitizedName = sanitizeStorageKey(file.name);
      const storageKey = `${Date.now()}_${sanitizedName}`;
      const fileSizeKB = Math.round(file.size / 1024);

      try {
        // Try uploading to Supabase Storage bucket first
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('event-attachments')
          .upload(`manager-area/${storageKey}`, file);

        if (uploadError) throw uploadError;

        if (uploadData) {
          const publicUrl = supabase.storage
            .from('event-attachments')
            .getPublicUrl(`manager-area/${storageKey}`).data.publicUrl;

          const filePayload = {
            file_name: file.name,
            file_url: publicUrl,
            file_size: fileSizeKB,
            uploaded_by: user.id,
            date: new Date().toISOString().split('T')[0]
          };

          if (!isFilesFallback) {
            const { error: dbError } = await supabase.from('manager_files').insert([filePayload]);
            if (dbError) throw dbError;
          } else {
            // Local fallback inside database upload logic
            const newLocalFile = {
              id: `local-file-${Date.now()}`,
              file_name: file.name,
              file_url: publicUrl,
              file_size: fileSizeKB,
              created_at: new Date().toISOString(),
              date: new Date().toISOString().split('T')[0],
              uploaded_by: user.id,
              uploader_name: user.full_name,
              uploader_avatar: user.avatar_url || ''
            };
            const updatedFiles = [newLocalFile, ...files];
            localStorage.setItem('manager_area_files', JSON.stringify(updatedFiles));
            setFiles(updatedFiles);
          }
        }
      } catch (err: any) {
        console.warn("Storage upload failed or table missing, performing high-fidelity local file mock.", err);
        // If storage fails completely (e.g. connection/bucket error), we construct a premium local blob or simulated attachment
        const localBlobUrl = URL.createObjectURL(file);
        const newLocalFile = {
          id: `local-file-${Date.now()}`,
          file_name: file.name,
          file_url: localBlobUrl,
          file_size: fileSizeKB,
          created_at: new Date().toISOString(),
          date: new Date().toISOString().split('T')[0],
          uploaded_by: user.id,
          uploader_name: user.full_name,
          uploader_avatar: user.avatar_url || ''
        };
        const updatedFiles = [newLocalFile, ...files];
        localStorage.setItem('manager_area_files', JSON.stringify(updatedFiles));
        setFiles(updatedFiles);
      }
    }

    setIsUploading(false);
    fetchFiles();
  };

  const handleDeleteFile = async (id: string, uploadedBy: string) => {
    if (uploadedBy !== user?.id && user?.role !== 'Admin') {
      alert("Bu dosyayı silmeye yetkiniz yok.");
      return;
    }

    if (!confirm("Bu dosyayı silmek istediğinize emin misiniz?")) return;

    if (!isFilesFallback && !id.startsWith('local-')) {
      const { error } = await supabase.from('manager_files').delete().eq('id', id);
      if (error) {
        alert("Dosya silinirken hata oluştu: " + error.message);
      } else {
        fetchFiles();
      }
    } else {
      const updatedFiles = files.filter(f => f.id !== id);
      localStorage.setItem('manager_area_files', JSON.stringify(updatedFiles));
      setFiles(updatedFiles);
    }
  };

  // Helper to format date in Turkish
  const formatTurkishDate = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const formatTurkishDateTime = (isoStr: string) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    const datePart = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
    const timePart = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    
    // Check if it is today
    const today = new Date();
    if (d.toDateString() === today.toDateString()) {
      return `Bugün, ${timePart}`;
    }
    return `${datePart}, ${timePart}`;
  };

  // Filter notes based on selection
  const filteredNotes = notes.filter(n => {
    if (feedFilter === 'all') return true;
    
    const todayStr = new Date().toISOString().split('T')[0];
    const noteDate = n.date || (n.created_at ? n.created_at.split('T')[0] : '');
    
    if (feedFilter === 'today') {
      return noteDate === todayStr;
    }
    if (feedFilter === 'custom') {
      return noteDate === customDate;
    }
    return true;
  });

  if (isLoading) {
    return (
      <div className="p-8 text-center animate-pulse text-slate-500 font-bold">
        Yönetici Alanı Yükleniyor...
      </div>
    );
  }

  if (!isManager) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 space-y-6">
        <div className="w-20 h-20 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center shadow-lg border border-red-500/20">
          <Lock className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">Yetkisiz Erişim</h2>
        <p className="text-slate-500 max-w-md font-medium text-sm leading-relaxed">
          Bu alan yalnızca yöneticilere özel olarak tahsis edilmiştir. Lütfen ana panele geri dönünüz.
        </p>
        <Link to="/">
          <Button className="px-8 rounded-xl">Anasayfaya Dön</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-tr from-slate-900 via-indigo-950 to-slate-900 text-white rounded-[2rem] p-8 md:p-10 border border-slate-800 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="absolute top-0 right-0 w-80 h-80 bg-primary/10 blur-[120px] rounded-full translate-x-1/3 -translate-y-1/3 pointer-events-none"></div>
        <div className="relative z-10 space-y-3">
          <div className="flex items-center gap-3">
            <div className="bg-primary/20 text-primary p-2.5 rounded-2xl border border-primary/30 shadow-inner">
              <Shield className="w-7 h-7" />
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight flex items-center gap-2">Yönetici Özel Alanı</h1>
          </div>
          <p className="text-slate-400 font-semibold max-w-xl text-xs md:text-sm">
            Yöneticiler arası koordinasyon, dosya/PDF paylaşımı ve anlık operasyonel not bırakma paneli.
          </p>
        </div>
        
        {/* State indicator badges */}
        <div className="flex flex-col gap-2 shrink-0 relative z-10 w-full sm:w-auto">
          {(isNotesFallback || isFilesFallback) && (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-2xl text-[11px] font-bold shadow-sm uppercase tracking-wider">
              <AlertCircle className="w-3.5 h-3.5" /> Hibrit Lokal Depolama Aktif
            </div>
          )}
          <div className="flex items-center gap-2 self-start sm:self-end">
            <Link to="/my-shift">
              <Button 
                className="rounded-xl h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-2 flex items-center shadow-lg shadow-indigo-600/10 border border-indigo-600/20"
              >
                <Clock className="w-3.5 h-3.5" /> Vardiyam
              </Button>
            </Link>
            <Button 
              onClick={fetchData} 
              variant="outline" 
              className="rounded-xl h-10 px-4 border-slate-700 bg-slate-900/50 text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-bold gap-2 flex items-center"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Yenile
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: Feed and Leave Note */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Leave Note Form */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-sm">
            <h3 className="text-base font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2 mb-4">
              <MessageSquarePlus className="w-4 h-4 text-primary" /> Koordinasyon Notu Bırak
            </h3>
            <form onSubmit={handleAddNote} className="space-y-4">
              <textarea 
                required
                className="w-full min-h-[100px] rounded-2xl bg-[var(--background)] border border-[var(--border)] p-4 text-sm font-medium focus:ring-2 focus:ring-primary/20 outline-none resize-none placeholder:text-slate-400 dark:placeholder:text-slate-600" 
                value={noteInput} 
                onChange={e => setNoteInput(e.target.value)}
                placeholder="Diğer yöneticilere iletmek istediğiniz notları buraya yazın..."
              />
              <div className="flex justify-end">
                <Button type="submit" className="gap-2 rounded-xl px-6 h-11 font-bold shadow-md shadow-primary/10">
                  Notu Paylaş <Plus className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </div>

          {/* Coordination Feed (Chronological list) */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-sm flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[var(--border)] pb-4">
              <div>
                <h3 className="text-lg font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                  📝 Yönetici Not Akışı (Feed)
                </h3>
                <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold mt-1">İlgili tarih aralıklarındaki koordinasyon duyuruları.</p>
              </div>
              
              {/* Filter controls */}
              <div className="flex flex-wrap items-center gap-2 bg-[var(--background)] p-1 rounded-xl border border-[var(--border)]">
                <button
                  onClick={() => setFeedFilter('today')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                    feedFilter === 'today' ? "bg-primary text-white" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Bugün
                </button>
                <button
                  onClick={() => setFeedFilter('all')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                    feedFilter === 'all' ? "bg-primary text-white" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Tümü
                </button>
                <button
                  onClick={() => setFeedFilter('custom')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                    feedFilter === 'custom' ? "bg-primary text-white" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Özel Tarih
                </button>
              </div>
            </div>

            {/* Custom Date Input (shows only when filter === 'custom') */}
            {feedFilter === 'custom' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-[var(--border)] flex items-center gap-4 animate-in slide-in-from-top-2 duration-300">
                <Calendar className="w-5 h-5 text-primary shrink-0" />
                <div className="flex-1">
                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Hedef Tarih Seçin</label>
                  <Input 
                    type="date" 
                    value={customDate} 
                    onChange={e => setCustomDate(e.target.value)} 
                    className="h-10 mt-1 border-[var(--border)] font-bold text-xs" 
                  />
                </div>
              </div>
            )}

            {/* Feed List */}
            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
              {filteredNotes.map((note) => {
                // Find profile if notes are from Supabase
                const senderProfile = profiles.find(p => p.id === note.sender_id);
                const senderName = senderProfile?.full_name || note.sender_name || 'Yönetici';
                const senderRole = senderProfile?.role || note.sender_role || 'Yönetici';
                const senderAvatar = senderProfile?.avatar_url || note.sender_avatar;
                
                const initials = senderName.split(' ').map((n: string) => n[0]).join('').substring(0,2).toUpperCase();

                return (
                  <div key={note.id} className="p-5 bg-[var(--background)] border border-[var(--border)] rounded-2xl shadow-sm hover:border-slate-300 dark:hover:border-slate-800 transition-all flex items-start gap-4 group">
                    <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black text-xs shadow-inner overflow-hidden shrink-0">
                      {senderAvatar ? (
                        <img src={senderAvatar} alt={senderName} className="w-full h-full object-cover" />
                      ) : (
                        initials
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-extrabold text-sm text-slate-900 dark:text-white block">{senderName}</span>
                          <span className="text-[10px] font-bold text-primary uppercase tracking-widest mt-0.5 block">{senderRole}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-300" /> {formatTurkishDateTime(note.created_at)}
                          </span>
                          {(note.sender_id === user?.id || user?.role === 'Admin') && (
                            <button 
                              onClick={() => handleDeleteNote(note.id, note.sender_id)}
                              className="text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 p-1.5 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {note.note}
                      </p>
                    </div>
                  </div>
                );
              })}

              {filteredNotes.length === 0 && (
                <div className="text-center py-16 bg-slate-50 dark:bg-slate-900/30 border border-[var(--border)] border-dashed rounded-2xl text-slate-400 font-bold italic text-xs">
                  {feedFilter === 'today' && "Bugün paylaşılmış bir yönetici notu bulunmuyor."}
                  {feedFilter === 'all' && "Hiç yönetici notu bulunmuyor."}
                  {feedFilter === 'custom' && `${formatTurkishDate(customDate)} tarihli bir yönetici notu bulunmuyor.`}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: File & PDF Upload and List */}
        <div className="space-y-6">
          
          {/* File Upload Box */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-primary" /> PDF / Dosya Paylaşım Deposu
            </h3>
            
            <label className={cn(
              "border-2 border-dashed border-[var(--border)] hover:border-primary/50 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all bg-[var(--background)]/50",
              isUploading && "pointer-events-none opacity-55 border-primary animate-pulse"
            )}>
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-3">
                <UploadCloud className="w-6 h-6" />
              </div>
              <span className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                {isUploading ? "Yükleniyor..." : "Dosyaları Seç & Yükle"}
              </span>
              <span className="text-[10px] text-slate-400 mt-1.5 font-bold">PDF, Excel, Görseller (Maks. 20MB)</span>
              <input type="file" multiple className="hidden" disabled={isUploading} onChange={handleFileUpload} />
            </label>
          </div>

          {/* Files List */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-lg font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                📁 Paylaşılan Belgeler ({files.length})
              </h3>
              <p className="text-xs text-slate-400 font-semibold mt-1">Yüklenen kılavuzlar, teknik dosyalar veya çizimler.</p>
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {files.map((file) => {
                const uploaderProfile = profiles.find(p => p.id === file.uploaded_by);
                const uploaderName = uploaderProfile?.full_name || file.uploader_name || 'Yönetici';
                
                const isPdf = file.file_name.toLowerCase().endsWith('.pdf');

                return (
                  <div key={file.id} className="bg-[var(--background)] border border-[var(--border)] p-3.5 rounded-2xl flex justify-between items-center group gap-3 hover:border-slate-300 dark:hover:border-slate-800 transition-all">
                    <a 
                      href={file.file_url} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="flex items-center gap-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-primary transition-all flex-1 min-w-0"
                    >
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center shadow-sm shrink-0",
                        isPdf ? "bg-red-500/10 text-red-500" : "bg-primary/10 text-primary"
                      )}>
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="truncate block leading-tight font-extrabold text-[13px]">{file.file_name}</span>
                        <span className="text-[10px] text-slate-400 mt-1 font-semibold block uppercase tracking-wider">
                          {file.file_size} KB • {uploaderName}
                        </span>
                      </div>
                    </a>
                    
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a 
                        href={file.file_url} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="text-slate-300 hover:text-primary p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                        title="İndir / Görüntüle"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                      {(file.uploaded_by === user?.id || user?.role === 'Admin') && (
                        <button 
                          onClick={() => handleDeleteFile(file.id, file.uploaded_by)} 
                          className="text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 p-1.5 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                          title="Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {files.length === 0 && (
                <div className="text-center py-16 bg-slate-50 dark:bg-slate-900/30 border border-[var(--border)] border-dashed rounded-2xl text-slate-400 font-bold italic text-xs">
                  Henüz paylaşılan bir dosya bulunmuyor.
                </div>
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
