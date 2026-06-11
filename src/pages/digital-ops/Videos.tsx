import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Plus, Trash2, Film, ExternalLink } from 'lucide-react';

interface Video {
  id: string;
  title: string;
  file_url: string;
  thumbnail_url: string;
  duration: number;
}

export const DigitalOpsVideos: React.FC = () => {
  const [videos, setVideos] = useState<Video[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newVideo, setNewVideo] = useState({ title: '', file_url: '', thumbnail_url: '' });

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    const { data } = await supabase.from('videos').select('*').order('created_at', { ascending: false });
    if (data) setVideos(data);
  };

  const handleAdd = async () => {
    const { error } = await supabase.from('videos').insert([newVideo]);
    if (!error) {
      setIsAdding(false);
      setNewVideo({ title: '', file_url: '', thumbnail_url: '' });
      fetchVideos();
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Bu videoyu silmek istediğinize emin misiniz?')) {
      const { error } = await supabase.from('videos').delete().eq('id', id);
      if (!error) fetchVideos();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Video Kütüphanesi</h1>
          <p className="text-slate-400">Yayınlanacak video içeriklerini yönetin</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors font-medium"
        >
          <Plus className="w-4 h-4" />
          Video Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {videos.map((video) => (
          <div key={video.id} className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden group hover:border-slate-700 transition-colors">
            <div className="aspect-video relative bg-slate-800">
              {video.thumbnail_url ? (
                <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-600">
                  <Film className="w-12 h-12" />
                </div>
              )}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                <a href={video.file_url} target="_blank" rel="noreferrer" className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
                  <ExternalLink className="w-5 h-5" />
                </a>
                <button 
                  onClick={() => handleDelete(video.id)}
                  className="p-2 bg-red-500/20 hover:bg-red-500/40 rounded-full text-red-400 transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4">
              <h3 className="font-semibold text-slate-100 truncate">{video.title}</h3>
              <p className="text-xs text-slate-500 mt-1">{Math.floor(video.duration / 60)}dk {video.duration % 60}sn</p>
            </div>
          </div>
        ))}
      </div>

      {isAdding && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6">
             <h2 className="text-xl font-bold text-white mb-6">Yeni Video Ekle</h2>
             <div className="space-y-4">
               <div>
                 <label className="block text-sm font-medium text-slate-400 mb-1">Video Başlığı</label>
                 <input 
                  type="text" 
                  value={newVideo.title}
                  onChange={e => setNewVideo({...newVideo, title: e.target.value})}
                  className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                  placeholder="Örn: Promo 2024 - Yaz Sezonu"
                 />
               </div>
               <div>
                 <label className="block text-sm font-medium text-slate-400 mb-1">Video URL (m3u4, mp4 vb.)</label>
                 <input 
                  type="text" 
                  value={newVideo.file_url}
                  onChange={e => setNewVideo({...newVideo, file_url: e.target.value})}
                  className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                  placeholder="https://content.example.com/video.mp4"
                 />
               </div>
               <div>
                 <label className="block text-sm font-medium text-slate-400 mb-1">Thumbnail URL</label>
                 <input 
                  type="text" 
                  value={newVideo.thumbnail_url}
                  onChange={e => setNewVideo({...newVideo, thumbnail_url: e.target.value})}
                  className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                  placeholder="Link via image hosting"
                 />
               </div>
               <div className="flex gap-3 pt-4">
                 <button onClick={() => setIsAdding(false)} className="flex-1 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors">Vazgeç</button>
                 <button onClick={handleAdd} className="flex-1 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg transition-colors font-medium">Kaydet</button>
               </div>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};
