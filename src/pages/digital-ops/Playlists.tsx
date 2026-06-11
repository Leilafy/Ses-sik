import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Plus, List, Trash2, GripVertical, Music, Film, CheckCircle2 } from 'lucide-react';

interface Playlist {
  id: string;
  name: string;
  type: 'video' | 'music';
}

interface PlaylistItem {
  id: string;
  playlist_id: string;
  video_id: string | null;
  music_path: string | null;
  order_index: number;
  videos?: { title: string };
}

interface Video {
  id: string;
  title: string;
}

export const DigitalOpsPlaylists: React.FC = () => {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newPlaylist, setNewPlaylist] = useState({ name: '', type: 'video' as 'video' | 'music' });

  useEffect(() => {
    fetchPlaylists();
    fetchVideos();
  }, []);

  useEffect(() => {
    if (selectedPlaylist) {
      fetchItems(selectedPlaylist.id);
    }
  }, [selectedPlaylist]);

  const fetchPlaylists = async () => {
    const { data } = await supabase.from('playlists').select('*').order('created_at', { ascending: false });
    if (data) setPlaylists(data);
  };

  const fetchVideos = async () => {
    const { data } = await supabase.from('videos').select('id, title');
    if (data) setVideos(data);
  };

  const fetchItems = async (playlistId: string) => {
    const { data } = await supabase
      .from('playlist_items')
      .select('*, videos(title)')
      .eq('playlist_id', playlistId)
      .order('order_index', { ascending: true });
    if (data) setItems(data);
  };

  const handleCreate = async () => {
    const { data, error } = await supabase.from('playlists').insert([newPlaylist]).select();
    if (!error && data) {
      setIsAdding(false);
      setNewPlaylist({ name: '', type: 'video' });
      fetchPlaylists();
      setSelectedPlaylist(data[0]);
    }
  };

  const addItem = async () => {
    if (!selectedPlaylist) return;
    const newItem = {
      playlist_id: selectedPlaylist.id,
      order_index: items.length,
      video_id: selectedPlaylist.type === 'video' ? (videos[0]?.id || null) : null,
      music_path: selectedPlaylist.type === 'music' ? 'C:\\Music\\Track.mp3' : null,
    };
    const { error } = await supabase.from('playlist_items').insert([newItem]);
    if (!error) fetchItems(selectedPlaylist.id);
  };

  const removeItem = async (id: string) => {
    const { error } = await supabase.from('playlist_items').delete().eq('id', id);
    if (!error && selectedPlaylist) fetchItems(selectedPlaylist.id);
  };

  const updateItem = async (id: string, updates: Partial<PlaylistItem>) => {
    const { error: _error } = await supabase.from('playlist_items').update(updates).eq('id', id);
    // Silent update or optimistic UI
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Sidebar: Playlist List */}
      <div className="space-y-4">
        <div className="flex justify-between items-center bg-slate-900/50 p-4 rounded-xl border border-slate-800">
          <h2 className="text-xl font-bold text-white">Playlistler</h2>
          <button 
            onClick={() => setIsAdding(true)}
            className="p-2 bg-primary hover:bg-primary/90 rounded-lg text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {playlists.map(p => (
            <button
              key={p.id}
              onClick={() => setSelectedPlaylist(p)}
              className={`w-full flex items-center justify-between p-4 rounded-xl border transition-all ${
                selectedPlaylist?.id === p.id 
                ? 'bg-primary/10 border-primary text-white' 
                : 'bg-slate-900/30 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-3">
                {p.type === 'video' ? <Film className="w-4 h-4" /> : <Music className="w-4 h-4" />}
                <span className="font-medium">{p.name}</span>
              </div>
              {selectedPlaylist?.id === p.id && <CheckCircle2 className="w-4 h-4 text-primary" />}
            </button>
          ))}
        </div>
      </div>

      {/* Main: Playlist Editor */}
      <div className="md:col-span-2">
        {selectedPlaylist ? (
          <div className="bg-slate-800/20 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
              <div>
                <h3 className="text-xl font-bold text-white">{selectedPlaylist.name}</h3>
                <p className="text-sm text-slate-500 uppercase tracking-tighter">{selectedPlaylist.type} Playlist Düzenle</p>
              </div>
              <button 
                onClick={addItem}
                className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors border border-emerald-500/20 font-medium"
              >
                <Plus className="w-4 h-4" />
                Öğe Ekle
              </button>
            </div>

            <div className="p-6 space-y-3">
              {items.length === 0 && (
                <div className="text-center py-12 text-slate-600">
                  <List className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>Bu playlist henüz boş.</p>
                </div>
              )}
              {items.map((item, index) => (
                <div key={item.id} className="flex items-center gap-4 bg-slate-900/50 border border-slate-800 p-4 rounded-xl group hover:border-slate-700 transition-colors">
                  <div className="text-slate-600 cursor-grab hover:text-slate-400">
                    <GripVertical className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-mono text-slate-500 w-6">#{index + 1}</div>
                  
                  <div className="flex-1">
                    {selectedPlaylist.type === 'video' ? (
                      <select 
                        className="w-full bg-slate-800 border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-1 focus:ring-primary outline-none"
                        value={item.video_id || ''}
                        onChange={(e) => updateItem(item.id, { video_id: e.target.value })}
                      >
                        <option value="">Video Seçin</option>
                        {videos.map(v => (
                          <option key={v.id} value={v.id}>{v.title}</option>
                        ))}
                      </select>
                    ) : (
                      <input 
                        type="text" 
                        className="w-full bg-slate-800 border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-1 focus:ring-primary outline-none font-mono"
                        placeholder="C:\Music\Track.mp3"
                        value={item.music_path || ''}
                        onChange={(e) => updateItem(item.id, { music_path: e.target.value })}
                      />
                    )}
                  </div>

                  <button 
                    onClick={() => removeItem(item.id)}
                    className="p-2 text-slate-500 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="h-64 flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-2xl text-slate-600">
            <List className="w-12 h-12 mb-4 opacity-20" />
            <p>Düzenlemek için bir playlist seçin.</p>
          </div>
        )}
      </div>

      {/* Modal: New Playlist */}
      {isAdding && (
         <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
           <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6">
              <h2 className="text-xl font-bold text-white mb-6">Yeni Playlist Oluştur</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Playlist Adı</label>
                  <input 
                   type="text" 
                   value={newPlaylist.name}
                   onChange={e => setNewPlaylist({...newPlaylist, name: e.target.value})}
                   className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                   placeholder="Örn: Akşam Lounge"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Tür</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button 
                      onClick={() => setNewPlaylist({...newPlaylist, type: 'video'})}
                      className={`p-3 rounded-lg border flex items-center gap-2 justify-center transition-all ${newPlaylist.type === 'video' ? 'bg-primary/20 border-primary text-primary' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
                    >
                      <Film className="w-4 h-4" /> Video
                    </button>
                    <button 
                      onClick={() => setNewPlaylist({...newPlaylist, type: 'music'})}
                      className={`p-3 rounded-lg border flex items-center gap-2 justify-center transition-all ${newPlaylist.type === 'music' ? 'bg-primary/20 border-primary text-primary' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
                    >
                      <Music className="w-4 h-4" /> Müzik
                    </button>
                  </div>
                </div>
                <div className="flex gap-3 pt-4">
                  <button onClick={() => setIsAdding(false)} className="flex-1 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors">Vazgeç</button>
                  <button onClick={handleCreate} className="flex-1 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg transition-colors font-medium">Oluştur</button>
                </div>
              </div>
           </div>
         </div>
      )}
    </div>
  );
};
