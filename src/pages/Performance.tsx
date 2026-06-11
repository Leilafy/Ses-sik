import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, Award, Target, Activity, DownloadCloud } from 'lucide-react';
import { StatCard } from '../components/dashboard/StatCard';
import { Button } from '../components/ui/button';
import { exportPerformancePDF } from '../lib/pdfExport';

export function Performance() {
  const [staffData, setStaffData] = useState<any[]>([]);
  const [avgCompletion, setAvgCompletion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchPerformanceData();
  }, []);

  const fetchPerformanceData = async () => {
    setIsLoading(true);
    const today = `${new Date().getFullYear()}-${(new Date().getMonth() + 1).toString().padStart(2, '0')}-${new Date().getDate().toString().padStart(2, '0')}`;
    
    const { data: profiles } = await supabase.from('profiles').select('*');
    const { data: tasks } = await supabase.from('tasks').select('*').gte('created_at', today);
    const { data: issues } = await supabase.from('issue_reports').select('*').gte('created_at', today);

    if (profiles && tasks) {
      const activeRoles = ['Ekip Personeli', 'Ses & Işık Müdürü', 'Ses & Işık Müdür Yardımcısı', 'Sahne Müdürü', 'Işık Şefi', 'Ses Şefi', 'Eğlence Müdürü', 'Eğlence Müdürü Asistanı'];
      
      const stats = profiles
        .filter(u => activeRoles.includes(u.role))
        .map(u => {
          const userTasks = tasks.filter(t => t.assignee_id === u.id);
          const tasksDone = userTasks.filter(t => t.status === 'Done').length;
          const totalUserTasks = userTasks.length;
          const reportedIssues = issues?.filter(i => i.reported_by === u.id).length || 0;
          
          const successRate = totalUserTasks > 0 ? Math.round((tasksDone / totalUserTasks) * 100) : 0;

          return {
            id: u.id,
            name: u.full_name?.split(' ')[0] || 'İsimsiz', 
            fullName: u.full_name || 'İsimsiz Personel',
            role: u.role,
            tasksCompleted: tasksDone,
            totalTasks: totalUserTasks,
            successRate: successRate,
            issuesReported: reportedIssues,
            score: (tasksDone * 10) + (reportedIssues * 5) + (successRate / 2)
          };
        })
        .filter(s => s.totalTasks > 0 || s.issuesReported > 0)
        .sort((a,b) => b.score - a.score);

      const totalDone = tasks.filter(t => t.status === 'Done').length;
      const totalAll = tasks.length;
      setAvgCompletion(totalAll > 0 ? Math.round((totalDone / totalAll) * 100) : 0);
      setStaffData(stats);
    }
    
    setIsLoading(false);
  };

  const topPerformer = staffData[0];
  const leaderName = (topPerformer && topPerformer.successRate > 50) ? topPerformer.name : 'EKİP';

  if (isLoading) return <div className="p-8 text-center animate-pulse">Performans Verileri Yükleniyor...</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-[var(--card)] p-6 rounded-3xl border border-[var(--border)] shadow-sm gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3"><TrendingUp className="text-primary w-8 h-8" /> Performans & KPI Merkezi</h1>
          <p className="text-slate-500 mt-2 font-medium">Günlük ekip verimliliği ve anlık görev başarı oranları.</p>
        </div>
        <Button onClick={() => exportPerformancePDF(staffData)} variant="outline" className="gap-2 rounded-full px-6 shadow-sm"><DownloadCloud className="w-5 h-5"/> PDF İndir</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <StatCard 
          title="Sistem Puanı Lideri" 
          value={leaderName} 
          icon={<Award className="w-6 h-6 text-yellow-500" />} 
          trend={leaderName === 'EKİP' ? 'Eşik: %50 Başarı' : `${topPerformer?.score || 0} Puan`} trendUp={true} 
        />
        <StatCard 
          title="Ortalama Görev Tamamlama" 
          value={`${avgCompletion}%`} 
          icon={<Target className="w-6 h-6 text-green-500" />} 
          trend="Genel Başarı" trendUp={avgCompletion > 70} 
        />
        <StatCard 
          title="Aktif Operasyon Hızı" 
          value="Yüksek" 
          icon={<Activity className="w-6 h-6 text-blue-500" />} 
        />
      </div>

      <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-sm">
        <h3 className="text-xl font-bold mb-8 text-[var(--foreground)] tracking-tight text-center sm:text-left">Personel Verimlilik Tablosu (Görev / Sorun Bildirimi)</h3>
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={staffData} margin={{ top: 20, right: 30, left: -10, bottom: 5 }} barGap={0} barCategoryGap={20}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" stroke="#888888" fontSize={13} tickLine={false} axisLine={false} dy={10} fontWeight="bold" />
              <YAxis stroke="#888888" fontSize={13} tickLine={false} axisLine={false} dx={-10} />
              <RechartsTooltip 
                contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', borderRadius: '16px', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)' }}
                itemStyle={{ color: 'var(--foreground)', fontWeight: 'bold' }}
                cursor={{ fill: 'var(--accent-bg)', opacity: 0.4 }}
              />
              <Bar dataKey="tasksCompleted" name="Tamamlanan Görev" fill="#aa3bff" radius={[6, 6, 0, 0]} maxBarSize={50} />
              <Bar dataKey="issuesReported" name="Bildirilen Arıza" fill="#64748b" radius={[6, 6, 0, 0]} maxBarSize={50} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
