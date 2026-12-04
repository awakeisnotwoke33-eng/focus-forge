// FocusForge – Zugang (Supabase). Ohne Key bleibt alles unsichtbar.
// Schritt-für-Schritt: docs/SUPABASE-SETUP.md
window.FOCUSFORGE_CONFIG = {
  supabaseUrl: '',    // z.B. https://abcdefghijklmno.supabase.co
  supabaseAnonKey: '', // der "anon / public" Key (NIEMALS den service_role Key!)
  welcomeMail: false  // später: echte Willkommenmail via Resend
};
window.FF_SYNC_READY = () => !!(window.FOCUSFORGE_CONFIG.supabaseUrl && window.FOCUSFORGE_CONFIG.supabaseAnonKey);
