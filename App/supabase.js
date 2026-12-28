// Подключение к проекту Supabase
// Вставьте URL проекта и Publishable key из Supabase → Project Settings → API.
const SUPABASE_URL = "https://znwnsmedsebepieekchd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_tkenoToGWGTSI-xM-Z99Sw_Hfspfi43";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
