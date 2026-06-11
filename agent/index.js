const { createClient } = require('@supabase/supabase-js');
const webpush = require('web-push');
require('dotenv').config({ path: '../.env' }); // Reusing root env

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
const agentId = process.env.AGENT_ID || 'local-agent-01'; // Default or from env

if (!supabaseUrl || !supabaseKey) {
  console.error('Supabase credentials missing in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

console.log(`--- DIGITAL OPS AGENT STARTED [${agentId}] ---`);

// Web Push VAPID configuration
const vapidPublicKey = process.env.VITE_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

if (vapidPublicKey && vapidPrivateKey) {
  webpush.setVapidDetails(
    'mailto:emirhan@sl-ops.com',
    vapidPublicKey,
    vapidPrivateKey
  );
  console.log('[PUSH] Web Push VAPID keys successfully configured.');
} else {
  console.warn('[PUSH] Web Push VAPID keys missing in env.');
}

// 1. HEARTBEAT SYSTEM
const sendHeartbeat = async () => {
  try {
    await supabase.from('agents').upsert({
      id: agentId,
      name: agentId,
      status: 'online',
      last_seen: new Date().toISOString()
    });
    console.log('Heartbeat sent.');
  } catch (err) {
    console.error('Heartbeat failed:', err.message);
  }
};

setInterval(sendHeartbeat, 30000); // Every 30s
sendHeartbeat();

// Helper to get profile full name
const getProfileName = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('full_name, role')
      .eq('id', userId)
      .single();
    if (error || !data) return 'Bilinmeyen Kullanıcı';
    if (data.role === 'Etkinlik Koordinatörü' || data.role === 'Etkinlik Müdürü' || data.role === 'Asistan') {
      return 'Sistem';
    }
    return data.full_name;
  } catch (e) {
    return 'Bilinmeyen Kullanıcı';
  }
};

// Helper to fetch global notification configs
const getNotificationConfig = async () => {
  try {
    const { data, error } = await supabase
      .from('push_notification_config')
      .select('*')
      .eq('id', 'global')
      .single();
    if (error || !data) {
      return { mode: 'live', blocked_user_ids: [], test_user_ids: [], warning_minutes: [10, 30] };
    }
    return {
      mode: data.mode || 'live',
      blocked_user_ids: Array.isArray(data.blocked_user_ids) ? data.blocked_user_ids : [],
      test_user_ids: Array.isArray(data.test_user_ids) ? data.test_user_ids : [],
      warning_minutes: Array.isArray(data.warning_minutes) ? data.warning_minutes : [10, 30]
    };
  } catch (e) {
    return { mode: 'live', blocked_user_ids: [], test_user_ids: [], warning_minutes: [10, 30] };
  }
};

// Dispatch Web Push Notifications to targets
const sendWebPushes = async ({ target_user_id, title, body, type, excludeUserId = null }) => {
  console.log(`[PUSH] Dispatching Web Push: Target: ${target_user_id}, Title: ${title}, Type: ${type}`);

  if (!vapidPublicKey || !vapidPrivateKey) {
    console.warn('[PUSH] Cannot dispatch Web Push: VAPID keys are missing.');
    return;
  }

  try {
    // 1. Fetch config (mode & blacklist/test group)
    const config = await getNotificationConfig();
    console.log(`[PUSH CONFIG] Mode: ${config.mode.toUpperCase()} | Blocked Users: ${config.blocked_user_ids.length} | Test Users: ${config.test_user_ids.length}`);

    // 2. Fetch relevant subscriptions
    let query = supabase.from('push_subscriptions').select('*');
    
    if (target_user_id !== 'all') {
      query = query.eq('user_id', target_user_id);
    }
    
    const { data: subs, error } = await query;
    if (error) throw error;

    if (!subs || subs.length === 0) {
      console.log('[PUSH] No active push subscriptions found for this target.');
      return;
    }

    // 3. Filter subscriptions based on premium filters & mode
    const filteredSubs = subs.filter(sub => {
      // 3.1 Exclude specific user ID (e.g. sender)
      if (excludeUserId && sub.user_id === excludeUserId) return false;

      // 3.2 Check Blocked / Blacklisted Users (Kara Liste)
      if (config.blocked_user_ids.includes(sub.user_id)) {
        console.log(`[PUSH FILTER] Skipping User [${sub.user_id}] - USER IS BLOCKED.`);
        return false;
      }

      // 3.3 Check Test Mode Filter
      if (config.mode === 'test') {
        if (!config.test_user_ids.includes(sub.user_id)) {
          console.log(`[PUSH FILTER] Skipping User [${sub.user_id}] - NOT A TEST ACCOUNT in Test Mode.`);
          return false;
        }
      }

      return true;
    });

    if (filteredSubs.length === 0) {
      console.log('[PUSH] All target subscriptions were filtered out by notification settings.');
      return;
    }

    // 3.4 Deduplicate by subscription endpoint to prevent sending duplicate notifications to the same device!
    const uniqueSubs = [];
    const seenEndpoints = new Set();
    for (const sub of filteredSubs) {
      const endpoint = sub.subscription?.endpoint;
      if (endpoint && !seenEndpoints.has(endpoint)) {
        seenEndpoints.add(endpoint);
        uniqueSubs.push(sub);
      }
    }

    if (uniqueSubs.length === 0) {
      console.log('[PUSH] All target subscriptions were filtered out or deduplicated.');
      return;
    }

    console.log(`[PUSH] Dispatching to ${uniqueSubs.length} authorized unique device subscriptions...`);

    const pushPayload = JSON.stringify({
      title,
      body,
      type,
      url: '/'
    });

    const promises = uniqueSubs.map(sub => {
      return webpush.sendNotification(sub.subscription, pushPayload)
        .then(() => {
          console.log(`[PUSH] Web Push sent successfully to User [${sub.user_id}]`);
        })
        .catch(err => {
          console.error(`[PUSH] Failed to send to User [${sub.user_id}]:`, err.message);
          // If subscription is expired or invalid (410 or 404), auto-delete it from DB
          if (err.statusCode === 410 || err.statusCode === 404) {
            console.log(`[PUSH] Deleting expired subscription ID [${sub.id}]`);
            return supabase.from('push_subscriptions').delete().eq('id', sub.id);
          }
        });
    });

    await Promise.all(promises);
  } catch (err) {
    console.error('[PUSH] Web Push dispatch failed:', err.message);
  }
};

// 2. LISTEN TO MANUAL PUSH QUEUE
const pushQueueChannel = supabase
  .channel('agent-push-queue')
  .on('postgres_changes', { 
    event: 'INSERT', 
    schema: 'public', 
    table: 'push_notifications_queue' 
  }, async (payload) => {
    const record = payload.new;
    console.log(`[PUSH QUEUE] Processing manual insert: ID: ${record.id}`);
    
    // Process notification
    await sendWebPushes({
      target_user_id: record.target_user_id,
      title: record.title,
      body: record.body,
      type: record.type
    });
    
    // Delete processed message from database queue
    try {
      await supabase.from('push_notifications_queue').delete().eq('id', record.id);
      console.log(`[PUSH QUEUE] Cleaned queue message ${record.id}`);
    } catch (e) {
      console.error(`[PUSH QUEUE] Cleanup failed for ID ${record.id}:`, e.message);
    }
  })
  .subscribe();

// Resilient Backup Polling Fallback (Checks queue every 4 seconds)
// This guarantees delivery even if Supabase Realtime fails, publication is missing, or WebSocket disconnects!
const pollPushQueue = async () => {
  try {
    const { data: records, error } = await supabase
      .from('push_notifications_queue')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(10);
      
    if (error || !records || records.length === 0) return;
    
    console.log(`[POLL QUEUE] Backup Poll picked up ${records.length} unprocessed items. Processing...`);
    for (const record of records) {
      await sendWebPushes({
        target_user_id: record.target_user_id,
        title: record.title,
        body: record.body,
        type: record.type
      });
      
      await supabase.from('push_notifications_queue').delete().eq('id', record.id);
      console.log(`[POLL QUEUE] Backup cleaned processed queue item: ID: ${record.id}`);
    }
  } catch (e) {
    // Fail silently
  }
};

setInterval(pollPushQueue, 4000); // Polling every 4 seconds

// 3. AUTOMATIC BROADCAST FOR CHAT MESSAGES
const chatChannel = supabase
  .channel('agent-chat-push')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'operation_chat'
  }, async (payload) => {
    const msg = payload.new;
    const senderName = await getProfileName(msg.sender_id);
    
    console.log(`[AUTO PUSH] Chat message from ${senderName}: "${msg.message}"`);
    
    await sendWebPushes({
      target_user_id: 'all',
      title: `💬 Canlı Telsiz - ${senderName}`,
      body: msg.message,
      type: 'default'
    });
  })
  .subscribe();

// 4. AUTOMATIC BROADCAST FOR ASSIGNED / CRITICAL TASKS
const taskChannel = supabase
  .channel('agent-task-push')
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'tasks'
  }, async (payload) => {
    const { eventType } = payload;
    const task = payload.new;
    if (!task) return;

    if (eventType === 'INSERT') {
      const creatorName = task.created_by ? await getProfileName(task.created_by) : 'Yönetici';
      console.log(`[AUTO PUSH] Task assigned to User [${task.assignee_id}]: "${task.title}"`);
      
      if (task.assignee_id) {
        await sendWebPushes({
          target_user_id: task.assignee_id,
          title: '⚡ Yeni Görev Atandı',
          body: `${creatorName} size yeni bir görev atadı: "${task.title}"`,
          type: 'default'
        });
      }
    } else if (eventType === 'UPDATE') {
      const oldTask = payload.old;
      if (task.status === 'Delayed' && oldTask?.status !== 'Delayed') {
        console.log(`[AUTO PUSH] Task [${task.title}] is DELAYED for User [${task.assignee_id}]`);
        
        if (task.assignee_id) {
          await sendWebPushes({
            target_user_id: task.assignee_id,
            title: '⚠️ Kritik Görev Gecikti!',
            body: `Sorumlu olduğunuz "${task.title}" görevi hedeflenen süreyi aştı.`,
            type: 'issue' // Delayed tasks get emergency rhythm
          });
        }
      }
    }
  })
  .subscribe();

// 5. AUTOMATIC BROADCAST FOR URGENT TECHNICAL ISSUES
const issueChannel = supabase
  .channel('agent-issue-push')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'issue_reports'
  }, async (payload) => {
    const issue = payload.new;
    const reporterName = await getProfileName(issue.reported_by);
    console.log(`[AUTO PUSH] Technical Issue reported by ${reporterName}: "${issue.description}"`);

    // Fetch venue/area name dynamically
    let areaName = 'Belirtilmemiş Mekan';
    let areaId = issue.area_id;

    // Resolve event area if direct area_id is missing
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

    await sendWebPushes({
      target_user_id: 'all',
      title: '🚨 ARIZA BİLDİRİMİ!',
      body: `Mekan: ${areaName}\nBildiren: ${reporterName}\nAçıklama: "${issue.description}"`,
      type: 'issue' // Urgent radar alert
    });
  })
  .subscribe();

// 6. AUTOMATIC BROADCAST FOR DAILY NOTES
const noteChannel = supabase
  .channel('agent-note-push')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'daily_notes'
  }, async (payload) => {
    const note = payload.new;
    const creatorName = await getProfileName(note.created_by);
    console.log(`[AUTO PUSH] Daily Note added by ${creatorName}`);

    await sendWebPushes({
      target_user_id: 'all',
      title: '📢 Yeni Operasyon Notu',
      body: `${creatorName}: "${note.content}"`,
      type: 'default'
    });
  })
  .subscribe();

// 7. JRIVER COMMAND EXECUTION (Structure)
const executeJRiver = (command) => {
  console.log(`[JRIVER] Executing: ${command}`);
};

// 8. LISTEN TO ZONE CHANGES
const zoneChannel = supabase
  .channel('agent-zones')
  .on('postgres_changes', { 
    event: 'UPDATE', 
    schema: 'public', 
    table: 'zones',
    filter: `agent_id=eq.${agentId}`
  }, (payload) => {
    const { volume, current_playlist_id } = payload.new;
    console.log(`Zone update received: Vol: ${volume}, Playlist: ${current_playlist_id}`);
    
    if (payload.old.volume !== volume) {
      executeJRiver(`VolumeSet ${volume}`);
    }
  })
  .subscribe();

// 9. LISTEN TO SYSTEM MACROS (VIA LOGS OR NEW TABLE)
const logChannel = supabase
  .channel('agent-macros')
  .on('postgres_changes', { 
    event: 'INSERT', 
    schema: 'public', 
    table: 'logs',
    filter: "type=eq.system"
  }, (payload) => {
    const msg = payload.new.message;
    if (msg.startsWith('RUN_MACRO:')) {
      console.log('Macro execution requested:', msg);
    }
  })
  .subscribe();

// 10. PERIODIC COUNTDOWN CHECKER FOR TASKS AND EVENTS (Runs every 60 seconds)
const sentWarnings = new Set();

const checkUpcomingWarnings = async () => {
  try {
    const config = await getNotificationConfig();
    const warningMinutes = Array.isArray(config.warning_minutes) ? config.warning_minutes : [10, 30];

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
    const currentHour = now.getHours();
    const currentMin = now.getMinutes();
    const currentTotalMin = currentHour * 60 + currentMin;

    // 10.1 Check Tasks (Countdown alerts sent ONLY to assignee)
    const { data: tasks } = await supabase
      .from('tasks')
      .select('*')
      .neq('status', 'Done')
      .neq('status', 'Incomplete');

    if (tasks && tasks.length > 0) {
      for (const task of tasks) {
        if (!task.target_time || !task.assignee_id) continue;

        const [tH, tM] = task.target_time.split(':').map(Number);
        const tTotalMin = tH * 60 + tM;
        const diff = tTotalMin - currentTotalMin;

        if (warningMinutes.includes(diff)) {
          const key = `task-${task.id}-${diff}`;
          if (!sentWarnings.has(key)) {
            sentWarnings.add(key);
            console.log(`[COUNTDOWN] Sending task warning push to Assignee [${task.assignee_id}] for Task: "${task.title}" (Son ${diff} Dk)`);
            
            await sendWebPushes({
              target_user_id: task.assignee_id,
              title: `⚡ Görev Süresi Yaklaşıyor (Son ${diff} Dk)`,
              body: `DİKKAT: Sorumlu olduğunuz "${task.title}" görevinin tamamlanmasına son ${diff} dakika kaldı.`,
              type: diff >= 20 ? 'warning30' : 'warning10'
            });
          }
        }
      }
    }

    // 10.2 Check Events (Countdown alerts sent to ALL)
    const { data: events } = await supabase
      .from('events')
      .select('*')
      .neq('status', 'Completed')
      .neq('status', 'Cancelled');

    if (events && events.length > 0) {
      for (const event of events) {
        if (!event.time) continue;
        if (event.date !== 'STANDART' && event.date !== todayStr) continue;

        const [evH, evM] = event.time.split(':').map(Number);
        const evTotalMin = evH * 60 + evM;
        const diff = evTotalMin - currentTotalMin;

        const eventThresholds = Array.from(new Set([...warningMinutes, 10, 30, 60]));
        if (eventThresholds.includes(diff)) {
          const key = `event-${event.id}-${diff}`;
          if (!sentWarnings.has(key)) {
            sentWarnings.add(key);
            console.log(`[COUNTDOWN] Sending event warning push to ALL for Event: "${event.title}" (Son ${diff} Dk)`);
            
            await sendWebPushes({
              target_user_id: 'all',
              title: `🎸 Yaklaşan Operasyon (Son ${diff === 60 ? '1 Saat' : `${diff} Dk`})`,
              body: `"${event.title}" operasyonu ${diff === 60 ? '1 saat' : `${diff} dakika`} içinde saat ${event.time}'da başlayacaktır.`,
              type: diff >= 20 ? 'warning30' : 'warning10'
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('[COUNTDOWN CHECKER ERROR]:', err.message);
  }
};

// Check every 60 seconds
setInterval(checkUpcomingWarnings, 60000);
// Trigger instant run on boot
setTimeout(checkUpcomingWarnings, 5000);

process.on('SIGINT', async () => {
  console.log('Closing agent...');
  await supabase.from('agents').update({ status: 'offline' }).eq('id', agentId);
  process.exit();
});
