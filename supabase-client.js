import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Supabase dashboard > Project Settings > API
const SUPABASE_URL = 'https://tmsdgtzeljwtlyasajtb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_3a3E6xXmYeGHBPGSDTRYww_-zkVibvl';

// If keys aren't set yet, the site still works with its default text.
export const supabase = SUPABASE_URL.includes('YOUR-PROJECT')
  ? null
  : createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
