import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://amfgusrbqoxfgnzngpxv.supabase.co';
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_Hc1lvftu4pXs76aCD25Flg_rsAcIHCU';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: Platform.OS !== 'web',
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
