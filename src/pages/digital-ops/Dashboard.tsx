import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Monitor, Music, Activity, CheckCircle } from 'lucide-react';

interface Stats {
  onlineScreens: number;
  totalScreens: number;
  onlineZones: number;
  totalZones: number;
  activePlaylists: number;
}

export const DigitalOpsDashboard: React.FC = () => {
  const [stats, setStats] = useState<Stats>({
    onlineScreens: 0,
    totalScreens: 0,
    onlineZones: 0,
    totalZones: 0,
    activePlaylists: 0
  });
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      const { data: screens } = await supabase.from('screens').select('id, is_active');
      const { data: zones } = await supabase.from('zones').select('id, is_active');
      const { data: playlists } = await supabase.from('playlists').select('id');

      setStats({
        onlineScreens: screens?.filter((s: any) => s.is_active).length || 0,
        totalScreens: screens?.length || 0,
        onlineZones: zones?.filter((z: any) => z.is_active).length || 0,
        totalZones: zones?.length || 0,
        activePlaylists: playlists?.length || 0
      });
    };

    const fetchLogs = async () => {
      const { data } = await supabase.from('logs').select('*').order('created_at', { ascending: false }).limit(10);
      if (data) setLogs(data);
    };

    fetchStats();
    fetchLogs();

    // Realtime subscriptions
    const screenSub = supabase.channel('stats-screens').on('postgres_changes', { event: '*', schema: 'public', table: 'screens' }, fetchStats).subscribe();
    const zoneSub = supabase.channel('stats-zones').on('postgres_changes', { event: '*', schema: 'public', table: 'zones' }, fetchStats).subscribe();
    const logSub = supabase.channel('dashboard-logs').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'logs' }, (payload: any) => {
      setLogs(prev => [payload.new, ...prev.slice(0, 9)]);
    }).subscribe();

    return () => {
      supabase.removeChannel(screenSub);
      supabase.removeChannel(zoneSub);
      supabase.removeChannel(logSub);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-white">Ops Dashboard</h1>
        <p className="text-slate-400">Canlı sistem yönetimi ve durum takibi</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Aktif Ekranlar" 
          value={`${stats.onlineScreens}/${stats.totalScreens}`} 
          icon={<Monitor className="w-6 h-6" />}
          trend={`${Math.round((stats.onlineScreens/stats.totalScreens || 0) * 100)}% Online`}
          color="blue"
        />
        <StatCard 
          title="Aktif Zoneler" 
          value={`${stats.onlineZones}/${stats.totalZones}`} 
          icon={<Music className="w-6 h-6" />}
          trend={`${stats.onlineZones} Aktif`}
          color="purple"
        />
        <StatCard 
          title="Playlist Sayısı" 
          value={stats.activePlaylists.toString()} 
          icon={<Activity className="w-6 h-6" />}
          trend="Toplam Yayın"
          color="emerald"
        />
        <StatCard 
          title="Sistem Durumu" 
          value="Stabil" 
          icon={<CheckCircle className="w-6 h-6" />}
          trend="Hata Yok"
          color="sky"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" />
            Sistem Logları (Son Olaylar)
          </h2>
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
             {logs.length === 0 && <p className="text-slate-600 text-sm italic">Henüz log kaydı yok...</p>}
             {logs.map((log) => (
               <div key={log.id} className="flex items-start gap-3 p-3 bg-slate-800/20 rounded-lg border border-slate-800/50">
                 <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${log.status === 'error' ? 'bg-red-500' : log.status === 'warning' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                 <div className="flex-1">
                   <p className="text-xs text-slate-300 leading-relaxed">{log.message}</p>
                   <div className="flex justify-between items-center mt-1">
                     <span className="text-[10px] text-slate-500 font-mono uppercase">{log.type}</span>
                     <span className="text-[10px] text-slate-600">{new Date(log.created_at).toLocaleTimeString()}</span>
                   </div>
                 </div>
               </div>
             ))}
          </div>
        </div>

        <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Monitor className="w-5 h-5 text-blue-400" />
            Hızlı Durum Özeti
          </h2>
          <div className="space-y-4">
             <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
               <p className="text-sm font-bold text-emerald-400 mb-1">Tüm Sistemler Çevrimiçi</p>
               <p className="text-xs text-slate-500">Ekranlar ve ses zoneleri belirlenen takvime uygun şekilde yayın yapmaktadır.</p>
             </div>
             
             <div className="grid grid-cols-2 gap-3">
               <div className="p-3 bg-slate-800/30 rounded-lg">
                 <p className="text-[10px] text-slate-500 font-bold uppercase mb-1">Ajan Durumu</p>
                 <div className="flex items-center gap-2">
                   <div className="w-2 h-2 rounded-full bg-emerald-500" />
                   <span className="text-xs text-slate-200">Local-Agent-01</span>
                 </div>
               </div>
               <div className="p-3 bg-slate-800/30 rounded-lg">
                 <p className="text-[10px] text-slate-500 font-bold uppercase mb-1">Server</p>
                 <div className="flex items-center gap-2">
                   <div className="w-2 h-2 rounded-full bg-emerald-500" />
                   <span className="text-xs text-slate-200">Supabase Cloud</span>
                 </div>
               </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon, trend, color }: any) => {
  const colorMap: any = {
    blue: 'text-blue-400 bg-blue-400/10',
    purple: 'text-purple-400 bg-purple-400/10',
    emerald: 'text-emerald-400 bg-emerald-400/10',
    sky: 'text-sky-400 bg-sky-400/10'
  };

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-6 hover:border-slate-700 transition-colors">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-2 rounded-lg ${colorMap[color]}`}>{icon}</div>
        <span className="text-xs font-medium text-slate-500">{trend}</span>
      </div>
      <div>
        <p className="text-sm text-slate-400">{title}</p>
        <p className="text-2xl font-bold text-white mt-1">{value}</p>
      </div>
    </div>
  );
};
