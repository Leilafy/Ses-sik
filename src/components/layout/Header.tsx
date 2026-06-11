import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/button';
import { LogOut, User as UserIcon, Menu, Info, X, Shield, BookOpen, Compass, Trophy, MessageSquare, AlertOctagon, Calendar, Users, Wrench, Tv, FileText, History } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Header({ setMobileOpen }: { setMobileOpen?: (v: boolean) => void }) {
  const { user, logout } = useAuth();
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  const isStaff = user?.role === 'Ekip Personeli';
  const [activeTab, setActiveTab] = useState(isStaff ? 'overview' : 'live');

  const getInitials = (name: string) => {
    if (!name) return '??';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <>
      <header className="h-[72px] shrink-0 border-b border-[var(--border)] bg-[var(--card)]/80 backdrop-blur-md flex items-center justify-between px-4 md:px-8 sticky top-0 z-10 w-full">
        <div className="font-semibold text-xl tracking-tight text-[var(--foreground)] flex items-center gap-2">
          {setMobileOpen && (
            <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} className="lg:hidden text-slate-500 hover:text-primary">
              <Menu className="w-6 h-6" />
            </Button>
          )}
        </div>
        
        <div className="flex items-center space-x-6">
          {user && (
            <div className="flex items-center space-x-3">
              {/* Info Button */}
              <Button 
                type="button"
                variant="outline" 
                onClick={() => {
                  setActiveTab(isStaff ? 'overview' : 'live');
                  setIsInfoOpen(true);
                }} 
                title="Sistem Kullanım Kılavuzu" 
                className="rounded-full px-4 h-10 hover:bg-primary/10 text-primary border border-primary/20 bg-primary/5 hover:text-primary transition-all shadow-sm shrink-0 font-bold text-xs uppercase tracking-wider flex items-center gap-2"
              >
                <Info className="w-4 h-4 text-primary" />
                <span className="text-slate-700 dark:text-slate-200">İnfo</span>
              </Button>

              {/* Profile Card wrapper */}
              <div className="flex items-center space-x-4 bg-slate-100 dark:bg-slate-800/50 pl-4 p-1.5 rounded-full border border-slate-200 dark:border-slate-800 shadow-sm">
                <Link to="/profile" title="Profilimi Düzenle" className="flex items-center space-x-4 hover:opacity-80 transition-opacity">
                  <div className="flex flex-col text-right">
                    <span className="text-sm font-bold leading-none text-slate-900 dark:text-white">{user.full_name}</span>
                    <span className="text-[11px] font-medium text-primary mt-1 uppercase tracking-wider">{user.role}</span>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-700 flex items-center justify-center text-primary shadow-sm border border-slate-200 dark:border-slate-600 overflow-hidden shrink-0">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt={user.full_name} className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <div className="text-xs font-black uppercase text-primary">{getInitials(user.full_name)}</div>
                    )}
                  </div>
                </Link>
                <div className="pr-1 border-l border-slate-200 dark:border-slate-700 pl-2">
                  <Button variant="ghost" size="icon" onClick={logout} title="Çıkış Yap" className="rounded-full w-8 h-8 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 text-slate-600 dark:text-slate-300">
                    <LogOut className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Info System Guide Modal */}
      {isInfoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-[2.5rem] shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-300 relative">
            
            {/* Close Button */}
            <button 
              type="button" 
              onClick={() => setIsInfoOpen(false)}
              className="absolute top-6 right-6 w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition-colors z-10 border border-[var(--border)] animate-in spin-in-12 duration-200"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Modal Header */}
            <div className="p-8 pb-5 border-b border-[var(--border)] bg-gradient-to-tr from-primary/5 via-indigo-500/5 to-purple-500/5 flex items-center gap-4">
              <div className="bg-primary/10 p-3.5 rounded-2xl text-primary shadow-inner">
                <BookOpen className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-2xl font-black tracking-tight text-slate-955 dark:text-white">Sound & Light Ops</h3>
                <p className="text-[10px] font-black text-primary uppercase tracking-widest mt-1 bg-primary/10 text-primary px-2.5 py-0.5 rounded-full inline-block">
                  {isStaff ? 'Personel Sistem Kullanım Kılavuzu' : 'Yönetici Operasyon Kılavuzu'}
                </p>
              </div>
            </div>

            {/* Modal Tabs Bar */}
            <div className="flex border-b border-[var(--border)] bg-slate-50/50 dark:bg-slate-900/20 px-8 py-2 overflow-x-auto gap-2 scrollbar-none shrink-0">
              {isStaff ? (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveTab('overview')}
                    className={`px-4 py-2.5 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all ${
                      activeTab === 'overview'
                        ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    👋 Genel Bakış & Profil
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('shifts')}
                    className={`px-4 py-2.5 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all ${
                      activeTab === 'shifts'
                        ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    📅 Vardiyam & İzinler
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('tasks')}
                    className={`px-4 py-2.5 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all ${
                      activeTab === 'tasks'
                        ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    ⚡ Görevler & KPI & Arıza
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveTab('live')}
                    className={`px-3 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap ${
                      activeTab === 'live'
                        ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    📊 Canlı Yönetim
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('operations')}
                    className={`px-3 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap ${
                      activeTab === 'operations'
                        ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    📋 Operasyonlar
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('planning')}
                    className={`px-3 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap ${
                      activeTab === 'planning'
                        ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    📅 Vardiya & PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('events')}
                    className={`px-3 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap ${
                      activeTab === 'events'
                        ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    🎸 Etkinlik & Rider
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('staff')}
                    className={`px-3 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap ${
                      activeTab === 'staff'
                        ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    🛠️ Ekip & KPI & Arıza
                  </button>
                </>
              )}
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-8 space-y-6">
              
              {isStaff ? (
                // ==================== STAFF TABS CONTENTS ====================
                <>
                  {activeTab === 'overview' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="p-5 bg-gradient-to-tr from-primary/10 to-indigo-500/5 rounded-3xl border border-primary/20">
                        <h4 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2 mb-2">
                          👋 Sound & Light Saha Operasyonuna Hoş Geldiniz!
                        </h4>
                        <p className="text-slate-700 dark:text-slate-300 text-sm leading-relaxed font-medium">
                          Bu sistem; sahadaki tüm profesyonel ses, ışık ve görüntü operasyonlarımızın kusursuzca yönetmek, ekip içi koordinasyonu canlı tutmak ve her türlü teknik aksaklığı anında çözüme kavuşturmak amacıyla özel olarak geliştirilmiştir.
                        </p>
                      </div>

                      <div className="space-y-4">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <UserIcon className="w-4 h-4 text-primary" /> 1. Profil Düzenleme ve Hesap Güvenliği
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Giriş yaptıktan sonra sağ üst köşede yer alan adınızın ve fotoğrafınızın bulunduğu karta tıklayarak <strong className="text-primary">Profil Düzenleme</strong> sayfasına hızlıca gidebilirsiniz:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Profil Fotoğrafı Yükleme / Silme:</strong> Kendinize ait bir vesikalık veya net çekilmiş fotoğraf yükleyin. Sistem, fotoğrafı otomatik olarak küçültür ve veri tabanında yer kaplamayacak şekilde optimize eder.</li>
                          <li><strong>Şifre Güncelleme:</strong> Kendi şifrenizi, yeni şifrenizi iki defa girerek Supabase Auth altyapısıyla güvenle güncelleyebilirsiniz.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-primary" /> 2. Canlı Saha Telsizi (Operations Chat)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Ekranınızın sağ alt köşesinde parlayan, yeşil connectivity (bağlantı) ışığına sahip <strong className="text-primary">Mesaj Balonu</strong> butonuna tıklayarak saha telsiz odasına bağlanabilirsiniz:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li>Burası dijital bir telsiz kanalıdır. Tüm ekip üyeleri ve yöneticiler, sahadaki operasyonel gelişmeleri, ihtiyaçları veya durum güncellemelerini anlık olarak buradan paylaşır.</li>
                          <li>Herhangi bir problem veya yardıma ihtiyaç duyduğunuzda anında buradan yazabilirsiniz.</li>
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'shifts' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="space-y-4">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Compass className="w-4 h-4 text-primary" /> 1. Günlük Vardiya Takibi
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Giriş yaptıktan sonra karşınıza çıkan <strong className="text-primary">"Vardiyam"</strong> sayfası sizin kişisel operasyon merkezinizdir.
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Çalışma Saatleri & Görev Alanı:</strong> O gün saat kaçta işe başlayacağınız, hangi sahne veya etkinlikte görevli olduğunuz ve bugünkü ekip amiriniz en tepede net bir şekilde listelenir.</li>
                          <li><strong>Etkinlik Detayları:</strong> Atandığınız etkinliğe tıklayarak o sahnede kullanılacak teknik rider ekipmanlarını ve genel sahne akışını görüntüleyebilirsiniz.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-primary" /> 2. İzin ve Tatil Renk Kodlamaları (OFF & Üİ)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Haftalık vardiya planında izinleriniz özel renk kodlarıyla belirtilir. Böylece takviminiz çok daha anlaşılır olur:
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6">
                          <div className="p-4 bg-slate-100/70 dark:bg-slate-800/40 rounded-2xl border border-[var(--border)] flex items-start gap-3">
                            <span className="w-4 h-4 rounded-full bg-emerald-500 shrink-0 mt-0.5"></span>
                            <div>
                              <strong className="text-xs font-black uppercase text-slate-800 dark:text-slate-200">Haftalık İzin (OFF)</strong>
                              <p className="text-xs text-slate-500 mt-1">Haftalık yasal dinlenme gününüzü ifade eder. Takvimde yeşilimsi-gri tonda temiz bir blok olarak görünür.</p>
                            </div>
                          </div>
                          <div className="p-4 bg-yellow-50/70 dark:bg-yellow-950/20 rounded-2xl border border-yellow-200/50 dark:border-yellow-900/30 flex items-start gap-3">
                            <span className="w-4 h-4 rounded-full bg-yellow-400 shrink-0 mt-0.5 animate-pulse"></span>
                            <div>
                              <strong className="text-xs font-black uppercase text-yellow-800 dark:text-yellow-400">Ücretli / Ücretsiz İzin (Üİ)</strong>
                              <p className="text-xs text-slate-500 mt-1">İzinli, mazeretli veya raporlu olduğunuz günler yumuşak sarı renk ile parlar.</p>
                            </div>
                          </div>
                        </div>
                        <p className="text-slate-500 text-xs font-bold italic bg-slate-50 dark:bg-slate-900/30 p-4 rounded-2xl border border-[var(--border)] leading-relaxed pl-6">
                          ⚠️ <strong>Önemli Bilgi:</strong> İzin gününüz (OFF veya Üİ) olarak ayarlandığında, vardiya kartınızın altında gereksiz saat detayları (00:00 - 00:00) tamamen gizlenerek takvimin temiz kalması sağlanır.
                        </p>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Shield className="w-4 h-4 text-primary" /> 3. Operasyonel Gün Raporu ve Not İletimi
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Vardiya sırasında veya günün sonunda amirlerinize doğrudan rapor sunabilirsiniz:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li>Sağ alttaki <strong>"+" (Aksiyon)</strong> butonuna basıp <strong>"Not Gönder"</strong> deyin.</li>
                          <li>Günün özetini, teknik detayları veya karşılaştığınız durumları yazarak kaydedin.</li>
                          <li>Gönderdiğiniz notları <strong>"Notlarım"</strong> penceresinden dilediğiniz zaman güncelleyebilir veya tamamen silebilirsiniz. Yöneticileriniz bu notları kendi kontrol panellerinde anlık olarak görebilirler.</li>
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'tasks' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="space-y-4">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-primary" /> 1. Aksiyon Akışı (Görev Yönetimi)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Sorumlu olduğunuz sahnedeki tüm teknik ve rutin iş listesi (örn: ses mikseri kontrolü, kablolama, ışık yönlendirmesi) **Aksiyon Akışı** listesinde sıralanır:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Durum Kartları:</strong> Görevlerinizin durumunu **Todo** (Yapılacak), **InProgress** (Çalışılıyor) ve **Done** (Tamamlandı) kartlarına sürükleyerek veya üzerine tıklayıp seçerek güncelleyebilirsiniz.</li>
                          <li><strong>Zamanlama:</strong> Her görevin hedeflenen başlangıç ve bitiş saatleri vardır. Planlanan süreler içinde işlerin tamamlanması operasyonun aksamaması için son derece önemlidir.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <AlertOctagon className="w-4 h-4 text-primary" /> 2. Teknik Arıza Bildirimleri (Issues)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Sahada bozulan, aksayan, cızırdayan veya kaybolan ses, ışık ve görüntü ekipmanlarını anında raporlayabilirsiniz:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li>Görevli olduğunuz etkinlik sayfasındaki <strong className="text-primary">"Arıza Bildir"</strong> butonuna basın.</li>
                          <li>Arızalı olan ekipmanı seçip detaylı açıklamasını ve arızanın kritikliğini yazıp kaydedin.</li>
                          <li>Bu bildirim, yöneticilerin Dashboard ekranına acil uyarı olarak düşecek ve derhal teknik iş ataması başlatılacaktır.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Users className="w-4 h-4 text-primary" /> 3. Performans & Dinamik KPI Puanlama
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Sistem, sahadaki çalışmanızı objektif ve adil bir şekilde puanlar ve bir **KPI Puanı** oluşturur:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>KPI Artıran Eylemler:</strong> Görevlerinizi hedeflenen saatlerde eksiksiz bitirmek, arızalara anında müdahale etmek, saha notları göndererek geri bildirimde bulunmak.</li>
                          <li><strong>Gecikme Uyarıları:</strong> Zamanı geçen görevler kırmızı renkle yanarak sizi uyarır. Görevlerinizin çok fazla gecikmesi genel performans skorunu düşürecektir.</li>
                          <li>Genel sıralamadaki yerinizi dilediğiniz an sol menüdeki **Performans** sayfasından canlı olarak takip edebilirsiniz.</li>
                        </ul>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                // ==================== MANAGER TABS CONTENTS ====================
                <>
                  {activeTab === 'live' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="space-y-4">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Compass className="w-4 h-4 text-primary" /> 1. Canlı Operasyon Odası (Dashboard)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Yönetici paneli, sahadaki tüm operasyonel hareketleri saniye saniye canlı olarak takip etmenizi sağlayan kontrol merkezidir:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Canlı Personel İzleme:</strong> Sahadaki personellerin çalışma durumlarını (GÖREVDE, SAHADA, MESAİ BİTTİ) ve hangi sahneden sorumlu olduklarını canlı olarak izleyin.</li>
                          <li><strong>Canlı Görev Yüzdesi:</strong> Bugün atanmış olan checklist görevlerinin kaçının tamamlandığını, hangilerinin devam ettiğini grafiksel yüzdelerle anlık görün.</li>
                          <li><strong>Teknik Arızalar:</strong> Saha ekibi tarafından bildirilen cihaz arızalarını acil durum uyarısıyla takip edin ve teknik müdahaleyi başlatın.</li>
                          <li><strong>Canlı Telsiz Kanalı:</strong> Sağ alttaki chat paneli üzerinden tüm saha ekibiyle eş zamanlı mesajlaşın, operasyonel telsiz koordinasyonunu sağlayın.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Tv className="w-4 h-4 text-primary" /> 2. Dijital Operasyon Yönetimi (Digital Ops)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Sistemde bulunan dijital ekranları, video oynatma listelerini, ses bölgelerini ve makroları uzaktan yönetin:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Bölgeler (Zones) & Ekranlar (Screens):</strong> Tesis içindeki dijital bölge ve ekranları tanımlayın.</li>
                          <li><strong>Videolar & Playlistler (Videos & Playlists):</strong> Ekranlarda yayınlanacak video kütüphanesini ve bunların ardışık oynatma listelerini kurgulayın.</li>
                          <li><strong>Zamanlayıcı & Makrolar (Scheduler & Macros):</strong> Belirli saatlerde otomatik olarak tetiklenecek video veya ışık şovları için makro zamanlama kuralları oluşturun.</li>
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'operations' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="space-y-4">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <History className="w-4 h-4 text-primary" /> 1. İnteraktif Günlük Operasyon Yönetimi
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Operasyonlar sayfası artık sadece geçmişi görmek için değil, gelecek günlerin planlamasını yapmak için de aktif bir yönetim merkezidir:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Tarih Seçimi:</strong> En tepede yer alan interaktif takvimden dilediğiniz geçmiş veya gelecek günü seçerek o güne ait tüm operasyonu detaylandırın.</li>
                          <li><strong>Gelecek Planlama & Hazırlık:</strong> Gelecek günlerdeki etkinliklere önceden görevler, checklist maddeleri, sahne teknik rider ekipmanları ve özel operasyon notları atayarak ekibinizi gününden önce hazırlayın.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Compass className="w-4 h-4 text-primary" /> 2. Günün Etkinlikleri & Akıllı Şablon Klonlama
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Seçilen gün üzerinde planlanmış olan tüm etkinlikleri anında görüntüleyin ve yönetin:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Manuel & Şablon Ekleme:</strong> Günü planlarken isterseniz sıfırdan manuel bir etkinlik ekleyebilir, isterseniz de <strong>"Standart Şablon"</strong> seçerek sistemdeki hazır şablonları saniyeler içinde o güne kopyalayabilirsiniz.</li>
                          <li><strong>Tek Tıkla Kaynak Klonlama:</strong> Bir şablonu kopyaladığınızda, o şablona ait tüm teknik görevler, checklistler, rider ekipman listeleri ve ekli dosyalar otomatik olarak yeni oluşturulan etkinliğe kopyalanır ve ekiplerinizin ekranına anında düşer.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-primary" /> 3. Görev ve Sorumluluk Yönetimi (Gelişmiş Atama)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Seçilen güne atanmış ekibin görev dağılımını doğrudan operasyon sayfasından kontrol edin:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Detaylı Görev Düzenleme:</strong> Atanmış olan herhangi bir göreve tıklayarak ismini, detaylı açıklamasını, sorumlu mekanını (örn. Beach Club veya Genel Alan) ve hedeflenen tamamlanma saati aralıklarını anında güncelleyin.</li>
                          <li><strong>Çalışma İstatistikleri & Gün Raporu A4 PDF:</strong> Seçilen tarihteki görev tamamlama oranlarını, arızaları, personel listesini ve yönetici notlarını derleyen profesyonel **A4 Formatında Günlük Operasyon Raporu PDF'ini** tek tıkla indirin.</li>
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'planning' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="space-y-4">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-primary" /> 1. Haftalık Vardiya Planlaması (Weekly Plan)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Tüm teknik ekibin haftalık vardiya saatlerini, izinlerini ve nöbet alanlarını **'/weekly-plan'** sayfasından kolayca kurgulayın:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Saat & Alan Atama:</strong> Her personelin gün gün çalışma aralıklarını ve atanacağı sahneyi/projeyi belirleyin.</li>
                          <li><strong>İzin Yönetimi:</strong> Haftalık izinli günler için **OFF** seçeneğini, ücretli/ücretsiz mazeret izinleri için ise **Üİ** seçeneğini girin.</li>
                          <li><strong>Haftayı Kopyala:</strong> Her hafta sıfırdan plan yapmak yerine **"Haftayı Kopyala"** butonunu kullanarak geçmiş haftanın programını saniyeler içinde yeni haftaya aktarın, ardından ufak düzenlemeleri yapın.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Wrench className="w-4 h-4 text-primary" /> 2. Rutin Vardiya Görev Şablonları (Templates)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Tekrarlayan işleri otomatize ederek iş yükünüzü hafifletin:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>'/templates'</strong> sayfasında standart görev checklist'leri (örn: "Ses Mikseri Kontrolleri", "Işık Açma Rutinleri") tanımlayın.</li>
                          <li>Vardiya oluştururken bu şablonu seçtiğinizde, altındaki tüm checklist maddeleri hedeflenen saatleriyle birlikte personelin ekranına otomatik olarak atanır.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Info className="w-4 h-4 text-primary" /> 3. Sound & Light A4 PDF Çıktı Standartı
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Oluşturduğunuz haftalık vardiya planını panoya asmak veya arşive kaldırmak için mükemmel kalitede PDF olarak ihraç edin:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li>**"PDF İndir"** butonuna bastığınızda, sistem otomatik olarak yatay A4 boyutuna sığacak şekilde özel bir tablo tasarımı oluşturur.</li>
                          <li>Haftalık izinler (**OFF**) yeşilimsi-gri, ücretli/ücretsiz izinler (**Üİ**) ise özel **yumuşak sarı** renkle otomatik boyanır.</li>
                          <li>PDF çıktısında OFF ve Üİ olan günlerin saat detayları temizlenir, böylece kafa karıştırıcı olmayan, kurumsal standartta temiz bir görünüm elde edilir.</li>
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'events' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="space-y-4">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <BookOpen className="w-4 h-4 text-primary" /> 1. Projeler & Detaylı Etkinlik Kurguları
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Sahnede gerçekleştirilecek her türlü konser, tiyatro, şov veya lansmanı bir **Proje** olarak sisteme ekleyin:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li>Her projenin detayında özel **Checklist (Yapılacaklar)** listesini, **Tasks (Görev Atamalarını)** ve **Rider (Ekipman Taleplerini)** ayrıntılı olarak yapılandırın.</li>
                          <li>Etkinliklerin sahne akış saatlerini ve teknik gereksinimlerini tek panelden denetleyin.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Wrench className="w-4 h-4 text-primary" /> 2. Envanter, Rider ve Akıllı Çakışma Yönetimi
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Tüm teknik donanımınızı ve etkinlik bazlı ekipman gereksinimlerini kontrol altında tutun:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Envanter Takibi:</strong> Depodaki ses, ışık ve görüntü ekipmanlarınızı seri numaraları, marka-model bilgileri ve anlık teknik durumları (ÇALIŞIYOR, ARIZALI, BAKIMDA) ile listeye işleyin.</li>
                          <li><strong>Etkinlik Rider Yönetimi:</strong> Bir etkinlik detayına giderek orada kurulacak ses ve ışık ekipman adetlerini tanımlayın.</li>
                          <li><strong>Akıllı Çakışma Kontrolü:</strong> Aynı gün gerçekleşen iki farklı etkinlik aynı tip ekipmandan depodaki stok adedinden fazla talep ettiğinde, sistem sizi **çakışma uyarısı** ile anında uyarır ve envanter yetersiz uyarısı verir.</li>
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'staff' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="space-y-4">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Users className="w-4 h-4 text-primary" /> 1. Ekip Yönetimi & Özel Korunmuş Roller
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Ekibinize yeni personeller ekleyin, şifre ve rol atamalarını yapın:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>Personel Profil Resmi Yönetimi:</strong> Ekip listesindeki herhangi bir personele **Düzenle** dediğinizde, amir olarak personelin fotoğrafını ekleyebilir, değiştirebilir veya kaldırabilirsiniz. Fotoğraf veri tabanı optimizasyonu arka planda otomatik gerçekleşir.</li>
                          <li><strong>Kolay Kullanım (Scroll-to-Top):</strong> Personel düzenleme butonuna bastığınızda, sayfa odağınızı kaybetmemeniz için otomatik olarak en üste kaydırılır.</li>
                          <li><strong>Yönetimsel Koruma:</strong> Sistemde **'Eğlence Müdürü'** veya **'Eğlence Müdürü Asistanı'** unvanına sahip üst düzey yöneticiler, rutin vardiya veya saha checklist işlerinden otomatik olarak muaf tutulur ve vardiya listelerinden temiz kalırlar.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-primary" /> 2. KPI Performans Analitiği (Performance)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Ekibinizin sahadaki verimliliğini adil ve somut verilere göre ölçün:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li><strong>'/performance'</strong> sayfasında, her personelin toplam tamamladığı görev sayılarını, görev tamamlama zamanlamalarını ve ekibe sunduğu katkıları detaylı inceleyin.</li>
                          <li>Sistem tarafından üretilen dinamik KPI puan tablosunu analiz ederek ekibinizi ödüllendirebilir veya performansı düşük üyeler için önlemler alabilirsiniz.</li>
                        </ul>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[var(--border)]">
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                          <AlertOctagon className="w-4 h-4 text-primary" /> 3. Arıza Takip Sistemi (Issues)
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium pl-6">
                          Sahadaki personelden gelen arıza bildirimlerini tek merkezden koordine edin:
                        </p>
                        <ul className="list-disc pl-12 text-slate-600 dark:text-slate-300 text-sm space-y-1.5 font-medium">
                          <li>Arıza kayıtlarını inceleyin, önem derecelerini değerlendirin ve teknik sorumlulara atayın.</li>
                          <li>Durumunu **"Çözülüyor"** veya **"Çözüldü"** yaparak kapatın ve teknik geçmişi arşivleyin.</li>
                        </ul>
                      </div>
                    </div>
                  )}
                </>
              )}

            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-[var(--border)] bg-slate-50 dark:bg-slate-900/50 flex justify-end shrink-0">
              <Button 
                type="button" 
                onClick={() => setIsInfoOpen(false)}
                className="px-8 h-12 rounded-xl bg-primary hover:bg-primary/95 text-white font-extrabold text-xs uppercase tracking-widest shadow-md"
              >
                Anladım
              </Button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
