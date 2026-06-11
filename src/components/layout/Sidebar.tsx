import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Calendar, MapPin, Box, Users, BarChart2, AlertOctagon, Settings as SettingsIcon, ClipboardList, CalendarRange, ChevronDown, ChevronRight, Monitor, Film, Music, List, Terminal, Activity, Briefcase, History, Shield, Bell } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import logo from '../../assets/logo.png';

interface SidebarProps {
  mobileOpen?: boolean;
  setMobileOpen?: (val: boolean) => void;
}

export function Sidebar({ mobileOpen, setMobileOpen }: SidebarProps) {
  const { user } = useAuth();
  const { permission, requestPermission, isMuted, toggleMuteNotifications } = useNotifications();
  const isStaff = user?.role === 'Ekip Personeli';
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showOps, setShowOps] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const [showDeniedModal, setShowDeniedModal] = useState(false);

  const showNotificationButton = permission !== 'granted';

  const handleButtonClick = async () => {
    if (permission === 'denied') {
      setShowDeniedModal(true);
    } else {
      const res = await requestPermission();
      if (res === 'denied') {
        setShowDeniedModal(true);
      }
    }
  };

  const primaryRoutes = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    ...(!isStaff ? [{ name: 'Yönetici Alanı', path: '/manager-area', icon: Shield }] : []),
    ...(!isStaff ? [{ name: 'Bildirim Gönder', path: '/send-notification', icon: Bell }] : []),
    { name: 'Etkinlikler', path: '/events', icon: Calendar },
    { name: 'Operasyonlar', path: '/past-operations', icon: History },
    { name: 'Arıza & Bakım', path: '/issues', icon: AlertOctagon },
  ];

  const otherRoutes = [
    { name: 'Haftalık Plan', path: '/weekly-plan', icon: CalendarRange },
    { name: 'Şablonlar', path: '/templates', icon: ClipboardList },
    { name: 'Ekip', path: '/staff', icon: Users },
    { name: 'Mekanlar', path: '/venues', icon: MapPin },
    { name: 'Envanter', path: '/inventory', icon: Box },
    { name: 'Performans', path: '/performance', icon: BarChart2 },
    { name: 'Projeler', path: '/projects', icon: Briefcase },
    { name: 'Veri & Ayarlar', path: '/settings', icon: SettingsIcon },
  ];

  const opsRoutes = [
    { name: 'Ops Dashboard', path: '/digital-ops', icon: Activity },
    { name: 'Ekranlar', path: '/digital-ops/screens', icon: Monitor },
    { name: 'Videolar', path: '/digital-ops/videos', icon: Film },
    { name: 'Müzik Zoneleri', path: '/digital-ops/zones', icon: Music },
    { name: 'Playlistler', path: '/digital-ops/playlists', icon: List },
    { name: 'Zamanlayıcı', path: '/digital-ops/scheduler', icon: Calendar },
    { name: 'Makrolar', path: '/digital-ops/macros', icon: Terminal },
  ];

  const staffBasicRoutes = [
    { name: 'Vardiyam', path: '/my-shift', icon: CalendarRange },
  ];

  const staffAdvancedRoutes = [
    { name: 'Etkinlikler', path: '/events', icon: Calendar },
    { name: 'Projeler', path: '/projects', icon: Briefcase },
    { name: 'Mekanlar', path: '/venues', icon: MapPin },
    { name: 'Envanter', path: '/inventory', icon: Box },
    { name: 'Arıza & Bakım', path: '/issues', icon: AlertOctagon },
  ];

  const renderNavLink = (r: any, isSubItem = false) => (
    <NavLink
      key={r.path}
      to={r.path}
      onClick={() => setMobileOpen && setMobileOpen(false)}
      className={({ isActive }) =>
        cn(
          "flex items-center space-x-4 px-4 py-3.5 rounded-2xl transition-all duration-300 text-[15px] font-bold border border-transparent group w-full",
          isSubItem && "pl-12 py-2.5 text-[13px] rounded-xl",
          isActive 
            ? "bg-primary text-white shadow-lg shadow-primary/20" 
            : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-900/50 dark:hover:text-slate-100"
        )
      }
    >
      <r.icon className={cn(isSubItem ? "w-4 h-4" : "w-5 h-5", "transition-transform duration-300 group-hover:scale-110")} />
      <span>{r.name}</span>
    </NavLink>
  );

  return (
    <>
      {mobileOpen && setMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className={cn(
        "fixed lg:static inset-y-0 left-0 z-50 w-72 bg-[var(--card)] border-r border-[var(--border)] transition-transform duration-300 ease-in-out lg:translate-x-0 flex flex-col shadow-2xl lg:shadow-none",
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="h-24 flex items-center justify-center border-b border-[var(--border)] px-6">
           <img src={logo} alt="XO Cape Arnna" className="h-[60%] w-auto object-contain" />
        </div>
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {showNotificationButton ? (
            <button
              onClick={handleButtonClick}
              className="w-full mb-4 px-4 py-3.5 bg-rose-500/10 hover:bg-rose-500/20 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-black rounded-2xl flex items-center justify-center gap-2.5 cursor-pointer transition-all animate-pulse shadow-md shadow-rose-500/5 hover:scale-[1.02] active:scale-95 duration-300"
            >
              <Bell className="w-5 h-5 text-rose-500 animate-bounce" />
              <span className="text-xs uppercase tracking-wider font-extrabold">Bildirimlere İzin Ver</span>
            </button>
          ) : (
            <button
              onClick={toggleMuteNotifications}
              className={cn(
                "w-full mb-4 px-3 py-2 border font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 duration-300 shadow-sm text-xs",
                isMuted 
                  ? "bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/20 text-amber-600 dark:text-amber-400"
                  : "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
              )}
              title={isMuted ? "Bildirimleri tekrar etkinleştirmek için tıklayın" : "Bildirimleri sessize almak için tıklayın"}
            >
              <Bell className={cn("w-4 h-4", !isMuted && "animate-pulse")} />
              <span className="uppercase tracking-wider font-extrabold text-[10px]">
                {isMuted ? 'Bildirimleri Aç' : 'Bildirimleri Kapat'}
              </span>
            </button>
          )}
          {isStaff ? (
            <>
              {staffBasicRoutes.map(r => renderNavLink(r))}
              
              <div className="pt-4 pb-2 border-t border-[var(--border)] mt-4">
                <button 
                  onClick={() => setShowAdvanced(!showAdvanced)} 
                  className={cn(
                    "flex items-center justify-between w-full px-4 py-3.5 rounded-2xl transition-all duration-300 text-[15px] font-bold border border-transparent group",
                    showAdvanced 
                      ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white" 
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-900/50 dark:hover:text-slate-100"
                  )}
                >
                  <div className="flex items-center space-x-4">
                    <SettingsIcon className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90" />
                    <span>Gelişmiş Panel</span>
                  </div>
                  {showAdvanced ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
              
              {showAdvanced && (
                <div className="space-y-2 pt-2 animate-in slide-in-from-top-2 fade-in duration-300">
                  {staffAdvancedRoutes.map(r => renderNavLink(r))}
                </div>
              )}
            </>
          ) : (
            <>
              {primaryRoutes.map(r => renderNavLink(r))}
              
              <div className="pt-2">
                <button 
                  onClick={() => setShowOther(!showOther)} 
                  className={cn(
                    "flex items-center justify-between w-full px-4 py-3.5 rounded-2xl transition-all duration-300 text-[15px] font-bold border border-transparent group",
                    showOther 
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white" 
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-900/50 dark:hover:text-slate-100"
                  )}
                >
                  <div className="flex items-center space-x-4">
                    <List className="w-5 h-5" />
                    <span>Diğer</span>
                  </div>
                  {showOther ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                
                {showOther && (
                  <div className="space-y-1 mt-2 animate-in slide-in-from-top-2 fade-in duration-300">
                    {otherRoutes.map(r => renderNavLink(r, true))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[var(--border)] mt-4">
                <button 
                  onClick={() => setShowOps(!showOps)} 
                  className={cn(
                    "flex items-center justify-between w-full px-4 py-3.5 rounded-2xl transition-all duration-300 text-[15px] font-bold border border-transparent group",
                    showOps 
                      ? "bg-primary/10 text-primary" 
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-900/50 dark:hover:text-slate-100"
                  )}
                >
                  <div className="flex items-center space-x-4">
                    <Activity className={cn("w-5 h-5 transition-transform duration-300", showOps && "scale-110")} />
                    <span>Ops Dashboard</span>
                  </div>
                  {showOps ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                
                {showOps && (
                  <div className="space-y-1 mt-2 animate-in slide-in-from-top-2 fade-in duration-300">
                    {opsRoutes.map(r => renderNavLink(r, true))}
                  </div>
                )}
              </div>
            </>
          )}
        </nav>
      </div>

      {showDeniedModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[var(--card)] border border-[var(--border)] w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 space-y-6 animate-in zoom-in-95 duration-300 relative overflow-hidden text-center">
             <div className="w-16 h-16 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto animate-pulse">
                <Bell className="w-8 h-8" />
             </div>
             
             <div className="space-y-2">
                <h3 className="font-extrabold text-2xl text-[var(--foreground)] tracking-tight">Tarayıcı Bildirim Ayarları</h3>
                <p className="text-sm font-medium text-slate-500">Bildirim izni tarayıcı ayarlarından kapatılmış. Lütfen aşağıdaki 3 basit adımı izleyerek tekrar aktif hale getirin:</p>
             </div>
             
             <div className="text-left space-y-4 bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-[var(--border)]">
                <div className="flex gap-3.5 items-start">
                   <span className="w-5 h-5 rounded-full bg-rose-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0">1</span>
                   <div>
                      <p className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wide">Kilit Simgesine Tıklayın</p>
                      <p className="text-[11px] font-semibold text-slate-400 mt-0.5">Adres çubuğunun en solunda bulunan kilit (🔒) veya site ayarları simgesine basın.</p>
                   </div>
                </div>
                
                <div className="flex gap-3.5 items-start border-t border-[var(--border)] pt-3.5">
                   <span className="w-5 h-5 rounded-full bg-rose-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0">2</span>
                   <div>
                      <p className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wide">Bildirimlere İzin Verin</p>
                      <p className="text-[11px] font-semibold text-slate-400 mt-0.5">"Bildirimler" (Notifications) ayarını "İzin Ver" veya "Açık" olarak değiştirin.</p>
                   </div>
                </div>
                
                <div className="flex gap-3.5 items-start border-t border-[var(--border)] pt-3.5">
                   <span className="w-5 h-5 rounded-full bg-rose-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0">3</span>
                   <div>
                      <p className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wide">Sayfayı Yenileyin</p>
                      <p className="text-[11px] font-semibold text-slate-400 mt-0.5">Değişiklikleri uygulamak için aşağıdaki "Yenile & Kapat" butonuna basın.</p>
                   </div>
                </div>
             </div>
             
             <div className="flex gap-3 pt-2">
                <button 
                   onClick={() => window.location.reload()}
                   className="flex-1 h-12 rounded-xl text-xs font-black uppercase tracking-wider bg-rose-500 hover:bg-rose-600 text-white shadow-lg shadow-rose-500/20 cursor-pointer transition-colors"
                >
                   Yenile & Kapat
                </button>
                <button 
                   onClick={() => setShowDeniedModal(false)}
                   className="h-12 px-6 rounded-xl text-xs font-black uppercase tracking-wider bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                >
                   Kapat
                </button>
             </div>
          </div>
        </div>
      )}
    </>
  );
}
