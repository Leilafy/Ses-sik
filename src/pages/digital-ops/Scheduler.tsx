import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Calendar, Clock, Plus, Trash2, Monitor, Music } from 'lucide-react';

interface ScheduleRule {
  id: string;
  target_type: 'screen' | 'zone';
  target_id: string;
  playlist_id: string;
  start_time: string;
  end_time: string;
  days_of_week: number[];
}

interface Playlist {
  id: string;
  name: string;
  type: string;
}

export const DigitalOpsScheduler: React.FC = () => {
  const [rules, setRules] = useState<ScheduleRule[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [targets, setTargets] = useState<{id: string, name: string, type: string}[]>([]);
  const [newRule, setNewRule] = useState<Partial<ScheduleRule>>({
    target_type: 'screen',
    days_of_week: [1, 2, 3, 4, 5, 6, 7]
  });

  useEffect(() => {
    fetchRules();
    fetchPlaylists();
    fetchTargets();
  }, []);

  const fetchRules = async () => {
    const { data } = await supabase.from('schedule_rules').select('*');
    if (data) setRules(data);
  };

  const fetchPlaylists = async () => {
    const { data } = await supabase.from('playlists').select('id, name, type');
    if (data) setPlaylists(data);
  };

  const fetchTargets = async () => {
    const { data: screens } = await supabase.from('screens').select('id, name');
    const { data: zones } = await supabase.from('zones').select('id, name');
    const allTargets = [
      ...(screens?.map((s: any) => ({ ...s, type: 'screen' })) || []),
      ...(zones?.map((z: any) => ({ ...z, type: 'zone' })) || [])
    ];
    setTargets(allTargets);
  };

  const handleCreate = async () => {
    const { error } = await supabase.from('schedule_rules').insert([newRule]);
    if (!error) {
      setIsAdding(false);
      fetchRules();
    }
  };

  const deleteRule = async (id: string) => {
    await supabase.from('schedule_rules').delete().eq('id', id);
    fetchRules();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Zamanlayıcı</h1>
          <p className="text-slate-400">Otomatik yayın geçişlerini planlayın</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors font-medium text-sm"
        >
          <Plus className="w-4 h-4" />
          Plan Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {rules.map(rule => (
          <div key={rule.id} className="bg-slate-900/50 border border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-6 hover:border-slate-700 transition-colors">
            <div className="flex items-center gap-6 flex-1">
              <div className={`p-3 rounded-lg ${rule.target_type === 'screen' ? 'bg-blue-500/10 text-blue-400' : 'bg-purple-500/10 text-purple-400'}`}>
                {rule.target_type === 'screen' ? <Monitor className="w-5 h-5" /> : <Music className="w-5 h-5" />}
              </div>
              <div className="min-w-[150px]">
                <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest">{rule.target_type}</p>
                <p className="font-bold text-white text-lg">{targets.find(t => t.id === rule.target_id)?.name || 'Unknown'}</p>
              </div>
              <div className="flex flex-col">
                <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest">ZAMAN</p>
                <div className="flex items-center gap-2 text-white font-mono">
                   <Clock className="w-3 h-3 text-slate-400" />
                   <span>{rule.start_time.slice(0, 5)} - {rule.end_time.slice(0, 5)}</span>
                </div>
              </div>
              <div className="flex flex-col h-full justify-start">
                <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest">GÜNLER</p>
                <div className="flex gap-1 mt-1">
                  {['P', 'S', 'Ç', 'P', 'C', 'C', 'P'].map((day, i) => (
                    <span key={i} className={`w-5 h-5 flex items-center justify-center rounded text-[10px] font-bold ${rule.days_of_week.includes(i+1) ? 'bg-primary/20 text-primary' : 'bg-slate-800 text-slate-600'}`}>
                      {day}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex-1 text-right">
                <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest">AKTİF OLACAK PLAYLIST</p>
                <p className="text-emerald-400 font-bold">{playlists.find(p => p.id === rule.playlist_id)?.name || 'Unknown'}</p>
              </div>
            </div>
            <button 
              onClick={() => deleteRule(rule.id)}
              className="p-2 text-slate-600 hover:text-red-400 transition-colors"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        ))}

        {rules.length === 0 && (
          <div className="py-20 text-center border-2 border-dashed border-slate-800 rounded-2xl text-slate-600">
            <Calendar className="w-12 h-12 mx-auto mb-4 opacity-10" />
            <p className="text-lg">Henüz bir zamanlama kuralı tanımlanmadı.</p>
          </div>
        )}
      </div>

      {isAdding && (
         <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
           <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6">
              <h2 className="text-xl font-bold text-white mb-6">Yeni Plan Oluştur</h2>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Hedef Türü</label>
                    <div className="grid grid-cols-2 gap-2">
                       <button onClick={() => setNewRule({...newRule, target_type: 'screen'})} className={`p-2 rounded border text-sm flex items-center justify-center gap-2 ${newRule.target_type === 'screen' ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'bg-slate-800 border-slate-700 text-slate-500'}`}><Monitor className="w-4 h-4"/> Ekran</button>
                       <button onClick={() => setNewRule({...newRule, target_type: 'zone'})} className={`p-2 rounded border text-sm flex items-center justify-center gap-2 ${newRule.target_type === 'zone' ? 'bg-purple-500/20 border-purple-500 text-purple-400' : 'bg-slate-800 border-slate-700 text-slate-500'}`}><Music className="w-4 h-4"/> Zone</button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Hedef Seçimi</label>
                    <select 
                      className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white text-sm outline-none focus:ring-1 focus:ring-primary"
                      value={newRule.target_id || ''}
                      onChange={e => setNewRule({...newRule, target_id: e.target.value})}
                    >
                      <option value="">Hedef Seçin</option>
                      {targets.filter(t => t.type === newRule.target_type).map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                   <label className="block text-sm font-medium text-slate-400 mb-1">Playlist</label>
                   <select 
                    className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white text-sm outline-none focus:ring-1 focus:ring-primary"
                    value={newRule.playlist_id || ''}
                    onChange={e => setNewRule({...newRule, playlist_id: e.target.value})}
                   >
                     <option value="">Playlist Seçin</option>
                     {playlists.filter(p => p.type === (newRule.target_type === 'screen' ? 'video' : 'music')).map(p => (
                       <option key={p.id} value={p.id}>{p.name}</option>
                     ))}
                   </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Başlangıç Saati</label>
                    <input 
                      type="time" 
                      className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white text-sm outline-none focus:ring-1 focus:ring-primary"
                      onChange={e => setNewRule({...newRule, start_time: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Bitiş Saati</label>
                    <input 
                      type="time" 
                      className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2 text-white text-sm outline-none focus:ring-1 focus:ring-primary"
                      onChange={e => setNewRule({...newRule, end_time: e.target.value})}
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-6">
                  <button onClick={() => setIsAdding(false)} className="flex-1 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors text-sm font-medium">Vazgeç</button>
                  <button onClick={handleCreate} className="flex-1 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl transition-colors font-bold text-sm">Zamanlamayı Kaydet</button>
                </div>
              </div>
           </div>
         </div>
      )}
    </div>
  );
};
