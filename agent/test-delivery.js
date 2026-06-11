const { createClient } = require('@supabase/supabase-js');
const webpush = require('web-push');
require('dotenv').config({ path: '../.env' }); // Load root .env

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Supabase credentials missing.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Web Push VAPID configuration
const vapidPublicKey = process.env.VITE_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

if (vapidPublicKey && vapidPrivateKey) {
  webpush.setVapidDetails(
    'mailto:emirhan@sl-ops.com',
    vapidPublicKey,
    vapidPrivateKey
  );
  console.log('[TEST] Web Push VAPID keys loaded.');
} else {
  console.error('[TEST] VAPID keys missing in env.');
  process.exit(1);
}

const testDelivery = async () => {
  try {
    console.log('[TEST] Fetching active subscriptions from DB...');
    const { data: subs, error } = await supabase
      .from('push_subscriptions')
      .select('*, profiles(full_name)');
      
    if (error) {
      console.error('[TEST] Error fetching subscriptions:', error.message);
      return;
    }
    
    if (!subs || subs.length === 0) {
      console.log('[TEST] No active push subscriptions found in DB! Please click "Bildirimlere İzin Ver" in your PWA first.');
      return;
    }
    
    console.log(`[TEST] Found ${subs.length} active subscription(s). Attempting delivery...`);
    
    const pushPayload = JSON.stringify({
      title: '🚨 Test Alarmı',
      body: 'Gelişmiş bildirim altyapısı doğrudan test teslimatı.',
      type: 'issue',
      url: '/'
    });
    
    for (const sub of subs) {
      console.log(`\n----------------------------------------`);
      console.log(`Sending to User: ${sub.profiles ? sub.profiles.full_name : 'Unknown'} [ID: ${sub.user_id}]`);
      console.log(`Endpoint: ${sub.subscription.endpoint.substring(0, 80)}...`);
      
      try {
        const response = await webpush.sendNotification(sub.subscription, pushPayload);
        console.log(`[TEST SUCCESS] Response Status: ${response.statusCode}`);
        console.log(`[TEST SUCCESS] Headers:`, response.headers);
        console.log(`[TEST SUCCESS] Body:`, response.body);
      } catch (err) {
        console.error(`[TEST FAILURE] Error Name: ${err.name}`);
        console.error(`[TEST FAILURE] Status Code: ${err.statusCode}`);
        console.error(`[TEST FAILURE] Error Message: ${err.message}`);
        console.error(`[TEST FAILURE] Raw Headers:`, err.headers);
        console.error(`[TEST FAILURE] Raw Body:`, err.body);
      }
      console.log(`----------------------------------------`);
    }
  } catch (e) {
    console.error('Test script crashed:', e.message);
  }
};

testDelivery();
