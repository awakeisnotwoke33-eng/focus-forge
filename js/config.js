// FocusForge – Zugang (Supabase). Ohne Key bleibt alles unsichtbar.
// Schritt-für-Schritt: docs/SUPABASE-SETUP.md
window.FOCUSFORGE_CONFIG = {
  supabaseUrl: 'https://dzvlhuqnxdadxqmiwozi.supabase.co',
  supabaseAnonKey: 'sb_publishable_VO1vvShZS66xv7p-388a8w_RjpQjNBK', // Publishable Key (browser-sicher, RLS Required)
  welcomeMail: false  // später: echte Willkommenmail via Resend
};
window.FF_SYNC_READY = () => !!(window.FOCUSFORGE_CONFIG.supabaseUrl && window.FOCUSFORGE_CONFIG.supabaseAnonKey);
