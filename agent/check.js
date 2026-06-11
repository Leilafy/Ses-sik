const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '../.env' }); // Load root .env

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Supabase credentials missing.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const check = async () => {
  try {
    const { data: subs, error } = await supabase
      .from('push_subscriptions')
      .select('*, profiles(full_name, role)');
      
    if (error) {
      console.error('Error fetching subscriptions:', error.message);
      return;
    }
    
    console.log('=== REGISTERED PWA DEVICE SUBSCRIPTIONS ===');
    console.log(`Total Active Subscriptions: ${subs ? subs.length : 0}`);
    if (subs && subs.length > 0) {
      subs.forEach((sub, idx) => {
        console.log(`${idx + 1}. User: ${sub.profiles ? sub.profiles.full_name : 'Unknown'} [ID: ${sub.user_id}]`);
        console.log(`   Endpoint: ${sub.subscription.endpoint.substring(0, 70)}...`);
        console.log(`   Created At: ${sub.created_at}`);
        console.log('----------------------------------------');
      });
    } else {
      console.log('No devices have successfully registered/allowed notifications yet.');
    }
    console.log('==========================================\n');
    
    const { data: config, error: configError } = await supabase
      .from('push_notification_config')
      .select('*')
      .eq('id', 'global')
      .single();
      
    if (configError) {
      console.error('Error fetching push configs:', configError.message);
    } else {
      console.log('=== GLOBAL PUSH CONFIGURATION ===');
      console.log(`Mode: ${config.mode.toUpperCase()}`);
      console.log(`Blocked Users List:`, config.blocked_user_ids);
      console.log(`Test Users List:`, config.test_user_ids);
      console.log('=================================');
    }
  } catch (e) {
    console.error('Diagnostics failed:', e.message);
  }
};

check();
