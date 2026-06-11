import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Music, Volume2, Play, Pause, SkipForward, SkipBack, Plus, Settings, Trash2 } from 'lucide-react';

interface Zone {
  id: string;
  name: string;
  device_name: string;
  agent_id: string | null;
  is_active: boolean;
  current_playlist_id: string | null;
  volume: number;
}

interface Agent {
  id: string;
  name: string;
  status: string;
}

interface Playlist {
  id: string;
  name: string;
  type: string;
}

export const DigitalOpsZones: React.FC = () => {
  const [zones, setZones] = useState<Zone[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newZone, setNewZone] = useState({ name: '', device_name: '' });

  useEffect(() => {
    fetchZones();
    fetchAgents();
    fetchPlaylists();

    // Subscribe to zone changes for volume/status feedback
    const channel = supabase.channel('zones-realtime').on('postgres_changes', { event: '*', schema: 'public', table: 'zones' }, fetchZones).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchZones = async () => {
    const { data } = await supabase.from('zones').select('*').order('created_at', { ascending: true });
    if (data) setZones(data);
  };

  const fetchAgents = async () => {
    const { data } = await supabase.from('agents').select('*');
    if (data) setAgents(data);
  };

  const fetchPlaylists = async () => {
    const { data } = await supabase.from('playlists').select('id, name, type').eq('type', 'music');
    if (data) setPlaylists(data as Playlist[]);
  };

  const updateZone = async (id: string, updates: Partial<Zone>) => {
    await supabase.from('zones').update(updates).eq('id', id);
  };

  const handleCreate = async () => {
    const { error } = await supabase.from('zones').insert([newZone]);
    if (!error) {
      setIsAdding(false);
      setNewZone({ name: '', device_name: '' });
      fetchZones();
    }
  };

  return (
    <div className="space-y-6">
       <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Müzik Zoneleri</h1>
          <p className="text-slate-400">JRiver Zone ve ses yönetimi</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors font-medium text-sm"
        >
          <Plus className="w-4 h-4" />
          Zone Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {zones.map(zone => (
          <div key={zone.id} className="bg-slate-900/50 border border-slate-800 rounded-2xl overflow-hidden hover:border-slate-700 transition-all group">
            <div className="p-6">
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl ${zone.is_active ? 'bg-purple-500/10 text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.1)]' : 'bg-slate-800 text-slate-500'}`}>
                    <Music className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg">{zone.name}</h3>
                    <p className="text-xs text-slate-500">Device: {zone.device_name || 'Not Configured'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${zone.is_active ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-700'}`} />
                  <span className="text-[10px] text-slate-500 font-mono">LIVE</span>
                </div>
              </div>

              <div className="space-y-6">
                {/* Playlist Selection */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">Aktif Müzik Playlist</label>
                  <select 
                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    value={zone.current_playlist_id || ''}
                    onChange={(e) => updateZone(zone.id, { current_playlist_id: e.target.value })}
                  >
                    <option value="">Playlist Seçin</option>
                    {playlists.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                {/* Volume Control */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500 font-medium">SES SEVİYESİ</span>
                    <span className="text-purple-400 font-bold">{zone.volume}%</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Volume2 className="w-4 h-4 text-slate-500" />
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      value={zone.volume}
                      onChange={(e) => updateZone(zone.id, { volume: parseInt(e.target.value) })}
                      className="flex-1 accent-purple-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>

                {/* Playback Controls */}
                <div className="flex justify-between items-center p-2 bg-slate-800/20 rounded-xl">
                  <button className="p-2 text-slate-400 hover:text-white transition-colors"><SkipBack className="w-4 h-4" /></button>
                  <div className="flex gap-2">
                    <button className="w-10 h-10 bg-primary/20 hover:bg-primary/30 text-primary rounded-full flex items-center justify-center transition-all border border-primary/20">
                      <Pause className="w-4 h-4" />
                    </button>
                    <button className="w-10 h-10 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-full flex items-center justify-center transition-all">
                      <Play className="w-4 h-4" />
                    </button>
                  </div>
                  <button className="p-2 text-slate-400 hover:text-white transition-colors"><SkipForward className="w-4 h-4" /></button>
                </div>
              </div>
            </div>
            
            <div className="bg-slate-900/80 px-6 py-3 border-t border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Settings className="w-3 h-3" />
                <span>Agent: {agents.find(a => a.id === zone.agent_id)?.name || 'Unassigned'}</span>
              </div>
              <button 
                onClick={() => { if(confirm('Silsin mi?')) supabase.from('zones').delete().eq('id', zone.id).then(fetchZones) }}
                className="text-slate-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal: New Zone */}
      {isAdding && (
         <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
           <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6">
              <h2 className="text-xl font-bold text-white mb-6">Yeni Müzik Zone Ekle</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Zone Adı</label>
                  <input 
                   type="text" 
                   value={newZone.name}
                   onChange={e => setNewZone({...newZone, name: e.target.value})}
                   className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                   placeholder="Örn: Lobby Lounge"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Device/Zone Name (JRiver)</label>
                  <input 
                   type="text" 
                   value={newZone.device_name}
                   onChange={e => setNewZone({...newZone, device_name: e.target.value})}
                   className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm font-mono"
                   placeholder="Lobby"
                  />
                </div>
                <div className="flex gap-3 pt-6">
                  <button onClick={() => setIsAdding(false)} className="flex-1 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors text-sm font-medium">Vazgeç</button>
                  <button onClick={handleCreate} className="flex-1 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl transition-colors font-bold text-sm">Zonue Oluştur</button>
                </div>
              </div>
           </div>
         </div>
      )}
    </div>
  );
};
