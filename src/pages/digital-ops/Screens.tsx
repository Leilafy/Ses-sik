import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Monitor, Plus, ExternalLink, Trash2 } from 'lucide-react';

interface Screen {
  id: string;
  name: string;
  slug: string;
  active_playlist_id: string | null;
  is_active: boolean;
  last_seen: string;
}

interface Playlist {
  id: string;
  name: string;
  type: string;
}

export const DigitalOpsScreens: React.FC = () => {
  const [screens, setScreens] = useState<Screen[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newScreen, setNewScreen] = useState({ name: '', slug: '' });

  useEffect(() => {
    fetchScreens();
    fetchPlaylists();
  }, []);

  const fetchScreens = async () => {
    const { data } = await supabase.from('screens').select('*').order('created_at', { ascending: true });
    if (data) setScreens(data);
  };

  const fetchPlaylists = async () => {
    const { data } = await supabase.from('playlists').select('id, name, type').eq('type', 'video');
    if (data) setPlaylists(data);
  };

  const handleAdd = async () => {
    const { error } = await supabase.from('screens').insert([newScreen]);
    if (!error) {
       setIsAdding(false);
       setNewScreen({ name: '', slug: '' });
       fetchScreens();
    }
  };

  const updatePlaylist = async (screenId: string, playlistId: string) => {
    const { error } = await supabase.from('screens').update({ active_playlist_id: playlistId }).eq('id', screenId);
    if (!error) fetchScreens();
  };

  const deleteScreen = async (id: string) => {
    if (confirm('Ekranı silmek istediğinize emin misiniz?')) {
      const { error } = await supabase.from('screens').delete().eq('id', id);
      if (!error) fetchScreens();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Ekran Yönetimi</h1>
          <p className="text-slate-400">TV ve Kiosk ekranlarını yönetin</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors font-medium"
        >
          <Plus className="w-4 h-4" />
          Ekran Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {screens.map((screen) => (
          <div key={screen.id} className="bg-slate-900/50 border border-slate-800 rounded-xl p-6 hover:border-slate-700 transition-colors">
            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${screen.is_active ? 'bg-emerald-500/10 text-emerald-500' : 'bg-slate-800 text-slate-500'}`}>
                  <Monitor className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">{screen.name}</h3>
                  <p className="text-xs text-slate-500">/{screen.slug}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <a 
                  href={`/watch/${screen.slug}`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button 
                  onClick={() => deleteScreen(screen.id)}
                  className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5 uppercase tracking-wider">Aktif Playlist</label>
                <select 
                  className="w-full bg-slate-800 border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                  value={screen.active_playlist_id || ''}
                  onChange={(e) => updatePlaylist(screen.id, e.target.value)}
                >
                  <option value="">Playlist Seçilmedi</option>
                  {playlists.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${screen.is_active ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-700'}`} />
                  <span className="text-xs text-slate-400">{screen.is_active ? 'Online' : 'Offline'}</span>
                </div>
                <span className="text-[10px] text-slate-500 italic">Son Görülme: {new Date(screen.last_seen).toLocaleTimeString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {isAdding && (
         <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
           <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6">
              <h2 className="text-xl font-bold text-white mb-6">Yeni Ekran Ekle</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Ekran Adı</label>
                  <input 
                   type="text" 
                   value={newScreen.name}
                   onChange={e => setNewScreen({...newScreen, name: e.target.value})}
                   className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                   placeholder="Örn: Lobby Main Entrance"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">URL Slug (Benzersiz)</label>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-mono text-sm">/watch/</span>
                    <input 
                      type="text" 
                      value={newScreen.slug}
                      onChange={e => setNewScreen({...newScreen, slug: e.target.value})}
                      className="flex-1 bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                      placeholder="lobby-main"
                    />
                  </div>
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
