import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Terminal, Plus, Play, Trash2, Cpu, Code } from 'lucide-react';

interface Macro {
  id: string;
  name: string;
  command_type: 'exe' | 'bat' | 'powershell' | 'jriver_command';
  command: string;
  target_agent_id: string | null;
}

interface Agent {
  id: string;
  name: string;
}

export const DigitalOpsMacros: React.FC = () => {
  const [macros, setMacros] = useState<Macro[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newMacro, setNewMacro] = useState<Partial<Macro>>({
    name: '',
    command_type: 'jriver_command',
    command: ''
  });

  useEffect(() => {
    fetchMacros();
    fetchAgents();
  }, []);

  const fetchMacros = async () => {
    const { data } = await supabase.from('macros').select('*').order('created_at', { ascending: false });
    if (data) setMacros(data);
  };

  const fetchAgents = async () => {
    const { data } = await supabase.from('agents').select('*');
    if (data) setAgents(data);
  };

  const handleCreate = async () => {
    const { error } = await supabase.from('macros').insert([newMacro]);
    if (!error) {
      setIsAdding(false);
      setNewMacro({ name: '', command_type: 'jriver_command', command: '' });
      fetchMacros();
    }
  };

  const deleteMacro = async (id: string) => {
    if (confirm('Silsin mi?')) {
      await supabase.from('macros').delete().eq('id', id);
      fetchMacros();
    }
  };

  const runMacro = async (macro: Macro) => {
     // Running a macro actually involves inserting into a command queue or logs for the agent to pick up
     // For this simple version, we'll log it as a 'system' log which the agent can also watch
     await supabase.from('logs').insert([{
       type: 'system',
       status: 'info',
       message: `RUN_MACRO: ${macro.name} [ID: ${macro.id}]`
     }]);
     alert('Komut ajana gönderildi (Log üzerinden)');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Makro Yönetimi</h1>
          <p className="text-slate-400">Sistem ve JRiver için özel komut makroları</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors font-medium text-sm"
        >
          <Plus className="w-4 h-4" />
          Makro Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {macros.map(macro => (
          <div key={macro.id} className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-colors group">
            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl">
                  <Terminal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white">{macro.name}</h3>
                  <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded uppercase font-mono">{macro.command_type}</span>
                </div>
              </div>
              <button 
                onClick={() => deleteMacro(macro.id)}
                className="text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all p-1"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-6">
               <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                 <Code className="w-3 h-3" />
                 <span>KOMUT</span>
               </div>
               <pre className="bg-black/40 p-3 rounded-lg text-xs font-mono text-blue-300 overflow-x-auto border border-slate-800/50">
                 {macro.command}
               </pre>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-800">
               <div className="flex items-center gap-2 text-xs text-slate-500">
                 <Cpu className="w-3 h-3" />
                 <span>Hedef: {agents.find(a => a.id === macro.target_agent_id)?.name || 'Tüm Ajanlar'}</span>
               </div>
               <button 
                onClick={() => runMacro(macro)}
                className="flex items-center gap-2 px-4 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg text-xs font-bold transition-all border border-emerald-500/20"
               >
                 <Play className="w-3 h-3 fill-current" />
                 ÇALIŞTIR
               </button>
            </div>
          </div>
        ))}
      </div>

      {isAdding && (
         <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
           <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6">
              <h2 className="text-xl font-bold text-white mb-6">Yeni Makro Tanımla</h2>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Makro Adı</label>
                    <input 
                      type="text" 
                      value={newMacro.name}
                      onChange={e => setNewMacro({...newMacro, name: e.target.value})}
                      className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                      placeholder="Örn: Sesi %50 Yap"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Komut Türü</label>
                    <select 
                      className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                      value={newMacro.command_type}
                      onChange={e => setNewMacro({...newMacro, command_type: e.target.value as any})}
                    >
                      <option value="jriver_command">JRiver Command</option>
                      <option value="exe">Executable</option>
                      <option value="powershell">PowerShell</option>
                      <option value="bat">Batch Script</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Komut İçeriği (CLI veya Macro String)</label>
                  <textarea 
                    value={newMacro.command}
                    onChange={e => setNewMacro({...newMacro, command: e.target.value})}
                    rows={4}
                    className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm font-mono"
                    placeholder="MC30.exe /Command VolumeSet 50"
                  />
                </div>

                <div>
                   <label className="block text-sm font-medium text-slate-400 mb-1">Hedef Ajan (İsteğe bağlı)</label>
                   <select 
                    className="w-full bg-slate-800 border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                    value={newMacro.target_agent_id || ''}
                    onChange={e => setNewMacro({...newMacro, target_agent_id: e.target.value || null})}
                   >
                     <option value="">Tüm Ajanlar</option>
                     {agents.map(a => (
                       <option key={a.id} value={a.id}>{a.name}</option>
                     ))}
                   </select>
                </div>

                <div className="flex gap-3 pt-6">
                  <button onClick={() => setIsAdding(false)} className="flex-1 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors text-sm font-medium">Vazgeç</button>
                  <button onClick={handleCreate} className="flex-1 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl transition-colors font-bold text-sm">Makro Kaydet</button>
                </div>
              </div>
           </div>
         </div>
      )}
    </div>
  );
};
