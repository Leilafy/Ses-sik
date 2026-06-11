import { createContext, useContext, useState, useEffect, useRef, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

export interface NotificationSettings {
  chatNotifications: boolean;
  taskNotifications: boolean;
  issueNotifications: boolean;
  noteNotifications: boolean;
  chimeEnabled: boolean;
}

interface NotificationContextProps {
  permission: NotificationPermission;
  settings: NotificationSettings;
  profiles: any[];
  isMuted: boolean;
  toggleMuteNotifications: () => Promise<void>;
  requestPermission: () => Promise<NotificationPermission>;
  updateSettings: (settings: Partial<NotificationSettings>) => void;
  sendTestNotification: (type?: 'default' | 'issue' | 'warning30' | 'warning10', customMinutes?: number) => void;
  playChimeSound: (type?: 'default' | 'issue' | 'warning30' | 'warning10') => void;
  sendBroadcastNotification: (
    targetUserId: string,
    type?: 'default' | 'issue' | 'warning30' | 'warning10',
    customTitle?: string,
    customBody?: string
  ) => Promise<void>;
}

const defaultSettings: NotificationSettings = {
  chatNotifications: true,
  taskNotifications: true,
  issueNotifications: true,
  noteNotifications: true,
  chimeEnabled: true,
};

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const NotificationContext = createContext<NotificationContextProps | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const broadcastChannelRef = useRef<any>(null);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [profiles, setProfiles] = useState<any[]>([]);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const blockedUserIdsRef = useRef<string[]>([]);

  useEffect(() => {
    blockedUserIdsRef.current = blockedUserIds;
  }, [blockedUserIds]);
  
  // Realtime datasets for warning scheduler
  const [todayEvents, setTodayEvents] = useState<any[]>([]);
  const [todayTasks, setTodayTasks] = useState<any[]>([]);
  const [notifiedMap, setNotifiedMap] = useState<Record<string, boolean>>({});

  const [warningMinutes, setWarningMinutes] = useState<number[]>([10, 30]);

  const [settings, setSettings] = useState<NotificationSettings>(() => {
    try {
      const saved = localStorage.getItem('notification_settings');
      return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
    } catch {
      return defaultSettings;
    }
  });

  // Check initial permission status
  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  // Fetch and sync global dynamic warning minutes thresholds in real time
  useEffect(() => {
    if (!user) return;

    const fetchConfig = async () => {
      try {
        const { data } = await supabase
          .from('push_notification_config')
          .select('*')
          .eq('id', 'global')
          .single();
        if (data) {
          if (Array.isArray(data.warning_minutes)) {
            setWarningMinutes(data.warning_minutes);
          }
          if (Array.isArray(data.blocked_user_ids)) {
            setBlockedUserIds(data.blocked_user_ids);
          }
        }
      } catch (e) {
        // Safe fallback
      }
    };

    fetchConfig();

    const configSub = supabase
      .channel('frontend-config-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'push_notification_config', filter: 'id=eq.global' },
        (payload: any) => {
          const config = payload.new;
          if (config) {
            if (Array.isArray(config.warning_minutes)) {
              setWarningMinutes(config.warning_minutes);
            }
            if (Array.isArray(config.blocked_user_ids)) {
              setBlockedUserIds(config.blocked_user_ids);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(configSub);
    };
  }, [user]);

  // Fetch profiles cache to resolve sender names in real time
  useEffect(() => {
    if (!user) return;

    const fetchProfiles = async () => {
      const { data } = await supabase.from('profiles').select('*');
      if (data) setProfiles(data);
    };

    fetchProfiles();

    const profileSub = supabase
      .channel('notification-profiles-cache')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        fetchProfiles();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(profileSub);
    };
  }, [user]);

  // Fetch / Sync today's tasks and events for the scheduler
  const fetchSchedulerData = async () => {
    if (!user?.id) return;
    try {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
      
      // Fetch user's active shifts today
      const { data: shiftData } = await supabase.from('shifts').select('*').eq('date', todayStr);
      const shiftIds = shiftData?.filter(s => s.assignees?.includes(user.id)).map(s => s.id) || [];
      
      const { data: taskData } = await supabase.from('tasks').select('*');
      const { data: eventData } = await supabase.from('events').select('*');
      
      // Calculate 2-week cycle
      const refDate = new Date('2024-01-01');
      refDate.setHours(0, 0, 0, 0);
      const nowCopy = new Date(now);
      nowCopy.setHours(0, 0, 0, 0);
      const dayDiff = Math.floor((nowCopy.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
      const weeksSinceRef = Math.floor(dayDiff / 7);
      const currentCycle = (weeksSinceRef % 2) === 0 ? 1 : 2;
      const todayDay = now.getDay();
      
      if (eventData) {
        const filteredEvents = eventData.filter(e => {
          if (e.is_standard) {
            return e.day_of_week === todayDay && (e.week_cycle === 0 || e.week_cycle === currentCycle);
          }
          return e.date === todayStr;
        });
        setTodayEvents(filteredEvents);
      }
      
      if (taskData) {
        const filteredTasks = taskData.filter(t => {
          if (t.assignee_id !== user.id) return false;
          if (t.shift_id && shiftIds.includes(t.shift_id)) return true;
          if (t.event_id && eventData) {
            const ev = eventData.find(e => e.id === t.event_id);
            if (ev) {
              if (ev.is_standard) {
                return ev.day_of_week === todayDay && (ev.week_cycle === 0 || ev.week_cycle === currentCycle);
              } else {
                return ev.date === todayStr;
              }
            }
          }
          if (!t.shift_id && !t.event_id) {
            return t.created_at?.startsWith(todayStr);
          }
          return false;
        });
        setTodayTasks(filteredTasks);
      }
    } catch (e) {
      console.error("Error fetching scheduler data:", e);
    }
  };

  // Sync scheduler data in real-time
  useEffect(() => {
    if (!user?.id) return;
    fetchSchedulerData();
    
    const scheduleSub = supabase
      .channel('notification-scheduler-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => fetchSchedulerData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => fetchSchedulerData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shifts' }, () => fetchSchedulerData())
      .subscribe();
      
    return () => {
      supabase.removeChannel(scheduleSub);
    };
  }, [user?.id]);

  // Helper to register Web Push Subscription
  const subscribeToWebPush = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !user?.id) {
      console.warn('Web Push is not supported or user is not logged in.');
      return;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      
      let subscription = await registration.pushManager.getSubscription();
      
      const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;
      if (!VAPID_PUBLIC_KEY) {
        console.warn('VITE_VAPID_PUBLIC_KEY is not defined in environment variables.');
        return;
      }
      
      const convertedVapidKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedVapidKey
        });
        console.log('Successfully subscribed to Web Push:', subscription);
      } else {
        console.log('Existing push subscription found:', subscription);
      }

      // Save/upsert subscription in Supabase push_subscriptions table
      const { error } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: user.id,
          subscription: subscription.toJSON()
        },
        {
          onConflict: 'user_id, subscription'
        }
      );

      if (error) {
        console.error('Error saving push subscription in DB:', error);
      } else {
        console.log('Push subscription saved to DB successfully.');
      }
    } catch (e) {
      console.error('Error during Web Push subscription registration:', e);
    }
  };

  // Automatically subscribe to Web Push when user is logged in and has notification permissions
  useEffect(() => {
    if (user?.id && permission === 'granted') {
      subscribeToWebPush();
    }
  }, [user?.id, permission]);

  // Request browser Notification permission
  const requestPermission = async (): Promise<NotificationPermission> => {
    if (!('Notification' in window)) {
      console.warn('Bu cihaz tarayıcı bildirimlerini desteklemiyor.');
      return 'denied';
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        subscribeToWebPush();
      }
      return result;
    } catch (e) {
      console.error('Bildirim izni istenirken hata oluştu:', e);
      return 'default';
    }
  };

  // Update notification settings and save to localStorage
  const updateSettings = (newSettings: Partial<NotificationSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem('notification_settings', JSON.stringify(updated));
      return updated;
    });
  };

  // Synthesize highly distinct, professional 3.5s synthesized chime melodies using Web Audio API
  const playChimeSound = (type: 'default' | 'issue' | 'warning30' | 'warning10' = 'default') => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const now = ctx.currentTime;

      if (type === 'issue') {
        // 1. URGENT RADAR SIREN ALARM for Technical Issues (3.6 Seconds)
        // Alternates between a sharp piercing 1100Hz and a warning 850Hz square wave every 400ms, 9 times.
        // Extremely loud, distinct, and impossible to ignore.
        for (let i = 0; i < 9; i++) {
          const time = now + (i * 0.4);
          const isHigh = i % 2 === 0;
          const freq = isHigh ? 1100 : 850;
          
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq, time);
          
          gain.gain.setValueAtTime(0.20, time);
          gain.gain.setValueAtTime(0.20, time + 0.34);
          gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
          
          osc.connect(gain);
          gain.connect(ctx.destination);
          
          osc.start(time);
          osc.stop(time + 0.4);
        }

      } else if (type === 'warning30') {
        // 2. 30 MINUTES BEFORE CHIME (3.5 Seconds Chord Progression)
        // Elegant cinematic major arpeggio chord transition (C Maj -> F Maj -> G Maj)
        const playChord = (notes: number[], startOffset: number, duration: number) => {
          notes.forEach((freq, idx) => {
            const time = now + startOffset + (idx * 0.05);
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, time);
            
            gain.gain.setValueAtTime(0.06, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.05);
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            osc.start(time);
            osc.stop(time + duration);
          });
        };
        
        playChord([523.25, 659.25, 783.99], 0, 1.2);      // C Maj (0.0s - 1.2s)
        playChord([698.46, 880.00, 1046.50], 1.2, 1.2);   // F Maj (1.2s - 2.4s)
        playChord([783.99, 987.77, 1174.66], 2.4, 1.1);   // G Maj (2.4s - 3.5s)

      } else if (type === 'warning10') {
        // 3. 10 MINUTES BEFORE CHIME (3.5 Seconds Urgent Countdown Bleeps)
        // 8 rapid warning double-beep pairs using thick, loud, detuned high-gain square waves (1000Hz + 1005Hz).
        // Sound is extremely prominent, bold, and alarm-like.
        for (let i = 0; i < 8; i++) {
          const time = now + (i * 0.4);
          
          // Beep A - Detuned pair
          const osc1A = ctx.createOscillator();
          const gain1A = ctx.createGain();
          osc1A.type = 'square';
          osc1A.frequency.setValueAtTime(1000, time);
          
          const osc2A = ctx.createOscillator();
          const gain2A = ctx.createGain();
          osc2A.type = 'square';
          osc2A.frequency.setValueAtTime(1005, time);
          
          gain1A.gain.setValueAtTime(0.22, time);
          gain1A.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
          gain2A.gain.setValueAtTime(0.12, time);
          gain2A.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
          
          osc1A.connect(gain1A);
          osc2A.connect(gain2A);
          gain1A.connect(ctx.destination);
          gain2A.connect(ctx.destination);
          
          osc1A.start(time);
          osc1A.stop(time + 0.08);
          osc2A.start(time);
          osc2A.stop(time + 0.08);
          
          // Beep B - Detuned pair
          const osc1B = ctx.createOscillator();
          const gain1B = ctx.createGain();
          osc1B.type = 'square';
          osc1B.frequency.setValueAtTime(1000, time + 0.12);
          
          const osc2B = ctx.createOscillator();
          const gain2B = ctx.createGain();
          osc2B.type = 'square';
          osc2B.frequency.setValueAtTime(1005, time + 0.12);
          
          gain1B.gain.setValueAtTime(0.22, time + 0.12);
          gain1B.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
          gain2B.gain.setValueAtTime(0.12, time + 0.12);
          gain2B.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
          
          osc1B.connect(gain1B);
          osc2B.connect(gain2B);
          gain1B.connect(ctx.destination);
          gain2B.connect(ctx.destination);
          
          osc1B.start(time + 0.12);
          osc1B.stop(time + 0.2);
          osc2B.start(time + 0.12);
          osc2B.stop(time + 0.2);
        }

      } else {
        // 4. DEFAULT MELODIC CHIME for Chat / Notes (3.5 Seconds)
        // Beautiful C Major ascending bell arpeggio played twice
        const playArpeggio = (startOffset: number) => {
          const notes = [523.25, 659.25, 783.99, 1046.50];
          notes.forEach((freq, idx) => {
            const time = now + startOffset + idx * 0.15;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, time);
            
            gain.gain.setValueAtTime(0.06, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.6);
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(time);
            osc.stop(time + 0.6);
          });
        };
        
        playArpeggio(0);   // First sweep
        playArpeggio(1.5); // Second sweep (gives a rich 3.5s total experience)
      }
    } catch (e) {
      console.warn("Zil sesi çalınamadı (Web Audio API engeli olabilir):", e);
    }
  };

  // Show a native browser notification
  const triggerNotification = (title: string, body: string, type: 'default' | 'issue' | 'warning30' | 'warning10' = 'default') => {
    // If the user is currently on the blacklist (muted), completely silence and skip!
    // Read from the fresh ref to bypass React stale closures in event listeners!
    if (user && blockedUserIdsRef.current.includes(user.id)) {
      console.log('User is on the blacklist (fresh ref check), skipping foreground notification.');
      return;
    }

    // 1. Play chime if enabled
    if (settings.chimeEnabled) {
      playChimeSound(type);
    }

    // 2. Synchronize physical mobile vibration patterns with chime rhythms over 3.5 seconds
    if ('vibrate' in navigator) {
      try {
        if (type === 'issue') {
          // Intense "Wee-Woo" emergency siren: 350ms heavy vibrate, 50ms pause (x9 cycles)
          navigator.vibrate([350, 50, 350, 50, 350, 50, 350, 50, 350, 50, 350, 50, 350, 50, 350, 50, 350]);
        } else if (type === 'warning30') {
          // Lush chord sweep: 1.0s vibrate, 200ms pause, 1.0s vibrate, 200ms pause, 1.1s vibrate
          navigator.vibrate([1000, 200, 1000, 200, 1100]);
        } else if (type === 'warning10') {
          // Urgent rapid countdown square wave beeps: 8 cycles of (80ms vib, 40ms pause, 80ms vib, 200ms pause)
          navigator.vibrate([
            80, 40, 80, 200,
            80, 40, 80, 200,
            80, 40, 80, 200,
            80, 40, 80, 200,
            80, 40, 80, 200,
            80, 40, 80, 200,
            80, 40, 80, 200,
            80, 40, 80
          ]);
        } else {
          // Default pleasant arpeggio: two sweeps of (150ms vib, 100ms pause, 150ms pause, etc.)
          navigator.vibrate([
            150, 100, 150, 100, 150, 100, 150, 
            600, // pause between sweeps
            150, 100, 150, 100, 150, 100, 150
          ]);
        }
      } catch (e) {
        console.warn('Physical vibration failed:', e);
      }
    }

    // 3. Trigger native browser push window
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          icon: '/favicon.png',
          tag: 'sl-ops-notify',
        });
      } catch (e) {
        console.warn('Native bildirim gösterilemedi:', e);
      }
    }
  };

  const sendTestNotification = (type: 'default' | 'issue' | 'warning30' | 'warning10' = 'default', customMinutes?: number) => {
    let title = '🔔 Test Bildirimi';
    let body = 'Ses & Işık Operasyon bildirim altyapısı çalışıyor.';

    if (type === 'issue') {
      title = '🚨 Arıza Test Bildirimi (Acil)';
      body = 'Teknik arıza bildirim sesi ve paneli test ediliyor!';
    } else if (type === 'warning30') {
      title = '🎸 30 Dk Kala Test Bildirimi';
      body = 'Yaklaşan operasyona 30 dakika kaldı uyarısı!';
    } else if (type === 'warning10') {
      title = '⚠️ 10 Dk Kala Test Bildirimi (Kritik)';
      body = 'Görevin tamamlanmasına son 10 dakika uyarısı!';
    }

    if (customMinutes !== undefined) {
      title = `🔔 ${customMinutes} Dk Kala Geri Sayım Testi`;
      body = `Görevin tamamlanmasına son ${customMinutes} dakika kala çalacak olan uyarı test ediliyor.`;
    }

    if (Notification.permission !== 'granted') {
      requestPermission().then((res) => {
        if (res === 'granted') {
          triggerNotification(title, body, type);
        } else {
          alert('Bildirim izni verilmediği için test bildirimi gönderilemiyor.');
        }
      });
    } else {
      triggerNotification(title, body, type);
    }
  };

  const sendBroadcastNotification = async (
    targetUserId: string,
    type: 'default' | 'issue' | 'warning30' | 'warning10' = 'default',
    customTitle?: string,
    customBody?: string
  ) => {
    if (!user) return;
    
    let title = customTitle || '🔔 Uzaktan Test Bildirimi';
    let body = customBody || `${user.full_name} size uzaktan bir test uyarısı gönderdi.`;
    
    if (!customTitle && !customBody) {
      if (type === 'issue') {
        title = '🚨 Uzaktan Acil Durum Bildirimi!';
        body = `${user.full_name} acil müdahale uyarısı gönderdi!`;
      } else if (type === 'warning30') {
        title = '🎸 Uzaktan Operasyon Bildirimi (30 Dk)';
        body = `${user.full_name} operasyon hazırlığı uyarısı gönderdi.`;
      } else if (type === 'warning10') {
        title = '⚠️ Uzaktan Görev Bildirimi (10 Dk)';
        body = `${user.full_name} görevi tamamlama uyarısı gönderdi!`;
      }
    }
    
    const channel = broadcastChannelRef.current || supabase.channel('notification-broadcast', {
      config: { broadcast: { self: true } }
    });
    
    const sendPayload = {
      type: 'broadcast',
      event: 'test-notify',
      payload: {
        targetUserId,
        title,
        body,
        type,
        senderName: user.full_name
      }
    };

    if (broadcastChannelRef.current) {
      await channel.send(sendPayload);
    } else {
      await channel.subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') {
          await channel.send(sendPayload);
        }
      });
    }

    // In addition to Realtime broadcast, insert into push_notifications_queue for background offline Web Push
    try {
      const { error } = await supabase.from('push_notifications_queue').insert({
        target_user_id: targetUserId,
        title,
        body: targetUserId === 'all' ? `${body} (Gönderen: ${user.full_name})` : body,
        type
      });
      if (error) {
        console.error('Failed to queue background push in database:', error);
      } else {
        console.log('Background push queued successfully.');
      }
    } catch (e) {
      console.error('Failed to queue background push (exception):', e);
    }
  };

  const isMuted = user ? blockedUserIds.includes(user.id) : false;

  const toggleMuteNotifications = async () => {
    if (!user) return;
    try {
      const { data } = await supabase
        .from('push_notification_config')
        .select('blocked_user_ids')
        .eq('id', 'global')
        .single();
      
      const currentBlocked = data && Array.isArray(data.blocked_user_ids) ? data.blocked_user_ids : [];
      let updatedBlocked: string[];
      
      if (currentBlocked.includes(user.id)) {
        updatedBlocked = currentBlocked.filter(id => id !== user.id);
      } else {
        updatedBlocked = [...currentBlocked, user.id];
      }
      
      const { error } = await supabase
        .from('push_notification_config')
        .update({ blocked_user_ids: updatedBlocked })
        .eq('id', 'global');
        
      if (error) throw error;
      setBlockedUserIds(updatedBlocked);
    } catch (err) {
      console.error("Bildirim engelleme durumu güncellenemedi:", err);
    }
  };

  // Listen to broadcast events
  useEffect(() => {
    if (!user?.id) return;
    
    const broadcastChannel = supabase
      .channel('notification-broadcast', {
        config: { broadcast: { self: true } }
      })
      .on('broadcast', { event: 'test-notify' }, (payload: any) => {
        const { targetUserId, title, body, type, senderName } = payload.payload;
        
        if (targetUserId === 'all' || targetUserId === user.id) {
          triggerNotification(
            title,
            targetUserId === 'all' 
              ? `${body} (Gönderen: ${senderName})`
              : body,
            type
          );
        }
      })
      .subscribe();
      
    broadcastChannelRef.current = broadcastChannel;
      
    return () => {
      supabase.removeChannel(broadcastChannel);
      broadcastChannelRef.current = null;
    };
  }, [user, profiles, settings]);

  // Real-time Supabase Realtime integration for inserts
  useEffect(() => {
    if (!user?.id) return;

    const getProfileName = (id: string) => {
      const p = profiles.find((p) => p.id === id);
      if (p) {
        if (p.role === 'Etkinlik Koordinatörü' || p.role === 'Etkinlik Müdürü' || p.role === 'Asistan') {
          return 'Sistem';
        }
        return p.full_name;
      }
      return 'Bilinmeyen Kullanıcı';
    };

    // 1. Live Operation Chat Channel
    const chatChannel = supabase
      .channel('realtime-chat-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'operation_chat' },
        (payload: any) => {
          const msg = payload.new;
          if (msg.sender_id !== user.id && settings.chatNotifications) {
            const senderName = getProfileName(msg.sender_id);
            triggerNotification(`💬 Canlı Telsiz - ${senderName}`, msg.message, 'default');
          }
        }
      )
      .subscribe();

    // 2. Tasks Channel (Status changes like Delayed & Instant assignments)
    const taskChannel = supabase
      .channel('realtime-task-notifications')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks' },
        (payload: any) => {
          const { eventType } = payload;
          const task = payload.new;

          if (task && task.assignee_id === user.id && settings.taskNotifications) {
            if (eventType === 'INSERT') {
              const creatorName = task.created_by ? getProfileName(task.created_by) : 'Yönetici';
              triggerNotification(
                '⚡ Yeni Görev Atandı',
                `${creatorName} size yeni bir görev atadı: "${task.title}"`,
                'default'
              );
            } else if (eventType === 'UPDATE') {
              const oldTask = payload.old;
              if (task.status === 'Delayed' && oldTask?.status !== 'Delayed') {
                triggerNotification(
                  '⚠️ Kritik Görev Gecikti!',
                  `Sorumlu olduğunuz "${task.title}" görevi hedeflenen süreyi aştı.`,
                  'issue' // Delayed is highly urgent
                );
              }
            }
          }
        }
      )
      .subscribe();

    // 3. Issues Channel (Urgent issues - Everyone)
    const issueChannel = supabase
      .channel('realtime-issue-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'issue_reports' },
        async (payload: any) => {
          const issue = payload.new;
          if (settings.issueNotifications) {
            const reporterName = getProfileName(issue.reported_by);
            
            // Resolve area name dynamically
            let areaName = 'Belirtilmemiş Mekan';
            let areaId = issue.area_id;

            if (!areaId && issue.event_id) {
              try {
                const { data: eventData } = await supabase
                  .from('events')
                  .select('area_id')
                  .eq('id', issue.event_id)
                  .single();
                if (eventData) {
                  areaId = eventData.area_id;
                }
              } catch (e) {
                // Safe fallback
              }
            }

            if (areaId) {
              try {
                const { data: areaData } = await supabase
                  .from('areas')
                  .select('name')
                  .eq('id', areaId)
                  .single();
                if (areaData) {
                  areaName = areaData.name;
                }
              } catch (e) {
                // Safe fallback
              }
            }

            triggerNotification(
              '🚨 ARIZA BİLDİRİMİ!',
              `Mekan: ${areaName}\nBildiren: ${reporterName}\nAçıklama: "${issue.description}"`,
              'issue' // Radar warning alarm
            );
          }
        }
      )
      .subscribe();

    // 4. Daily Notes Channel (General Notes published by others)
    const noteChannel = supabase
      .channel('realtime-note-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'daily_notes' },
        (payload: any) => {
          const note = payload.new;
          if (note.created_by !== user.id && settings.noteNotifications) {
            const creatorName = getProfileName(note.created_by);
            triggerNotification(
              '📢 Yeni Operasyon Notu',
              `${creatorName}: "${note.content}"`,
              'default'
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(chatChannel);
      supabase.removeChannel(taskChannel);
      supabase.removeChannel(issueChannel);
      supabase.removeChannel(noteChannel);
    };
  }, [user, settings, profiles]);

  // Time-based Scheduler: Polls times every 30 seconds to send 30-min and 10-min alerts
  useEffect(() => {
    if (!user?.id) return;

    const checkUpcomingTimes = () => {
      const now = new Date();
      const currentHour = now.getHours();
      const currentMin = now.getMinutes();
      const currentTotalMin = currentHour * 60 + currentMin;

      // 1. Check upcoming operations (events today)
      todayEvents.forEach(event => {
        if (!event.time) return;
        const [evH, evM] = event.time.split(':').map(Number);
        const evTotalMin = evH * 60 + evM;
        const diff = evTotalMin - currentTotalMin;

        const eventThresholds = Array.from(new Set([...warningMinutes, 10, 30, 60]));
        eventThresholds.forEach(m => {
          if (diff === m) {
            const key = `event-${m}-${event.id}`;
            if (!notifiedMap[key]) {
              setNotifiedMap(prev => ({ ...prev, [key]: true }));
              triggerNotification(
                `🎸 Yaklaşan Operasyon (Son ${m === 60 ? '1 Saat' : `${m} Dk`})`,
                `"${event.title}" operasyonu ${m === 60 ? '1 saat' : `${m} dakika`} içinde saat ${event.time}'da başlayacaktır.`,
                m >= 20 ? 'warning30' : 'warning10'
              );
            }
          }
        });
      });

      // 2. Check upcoming assigned tasks today
      todayTasks.forEach(task => {
        if (task.status === 'Done' || task.status === 'Incomplete') return;
        if (!task.target_time) return;
        
        const [tH, tM] = task.target_time.split(':').map(Number);
        const tTotalMin = tH * 60 + tM;
        const diff = tTotalMin - currentTotalMin;

        warningMinutes.forEach(m => {
          if (diff === m) {
            const key = `task-${m}-${task.id}`;
            if (!notifiedMap[key]) {
              setNotifiedMap(prev => ({ ...prev, [key]: true }));
              triggerNotification(
                `⚡ Görev Süresi Yaklaşıyor (Son ${m} Dk)`,
                `Sorumlu olduğunuz "${task.title}" görevinin tamamlanmasına son ${m} dakika kaldı.`,
                m >= 20 ? 'warning30' : 'warning10'
              );
            }
          }
        });
      });
    };

    // Run check once on load or dataset change
    checkUpcomingTimes();

    const interval = setInterval(checkUpcomingTimes, 30000);
    return () => clearInterval(interval);
  }, [user?.id, todayEvents, todayTasks, notifiedMap]);

  return (
    <NotificationContext.Provider
      value={{
        permission,
        settings,
        profiles,
        isMuted,
        toggleMuteNotifications,
        requestPermission,
        updateSettings,
        sendTestNotification,
        playChimeSound,
        sendBroadcastNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
