// sync.js – optional cloud access via Supabase REST (no library, no build step).
(function(){
  const cfg = () => window.FOCUSFORGE_CONFIG || {supabaseUrl:'',supabaseAnonKey:''};
  const ready = () => typeof window.FF_SYNC_READY==='function' && window.FF_SYNC_READY();
  const KEY = 'ff_access_session';

  function headers(extra){
    const h = { 'apikey': cfg().supabaseAnonKey, 'Content-Type':'application/json' };
    const s = getSession();
    if(s && s.access_token) h['Authorization'] = 'Bearer '+s.access_token;
    return Object.assign(h, extra||{});
  }
  function getSession(){ try { return JSON.parse(localStorage.getItem(KEY)||'null'); } catch(e){ return null; } }
  function setSession(v){ if(v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); }
  function isSignedIn(){ return !!(getSession() && getSession().access_token); }
  async function req(path, opts){
    if(!ready()) throw new Error('Zugang noch nicht eingerichtet');
    const r = await fetch(cfg().supabaseUrl.replace(/\/$/,'')+path, Object.assign({headers:headers()}, opts||{}));
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch(e){ data = text; }
    if(!r.ok) throw new Error((data && (data.msg||data.message||data.error_description)) || ('HTTP '+r.status));
    return data;
  }

  async function signUp(email, password){
    const data = await req('/auth/v1/signup', { method:'POST', body:JSON.stringify({email, password}) });
    // Auto-Confirm an -> Session kommt direkt zurück
    if(data && data.access_token){ setSession(data); return {ok:true, immediate:true, user:data.user}; }
    return {ok:true, immediate:false, user:data && data.user};
  }
  async function signIn(email, password){
    const data = await req('/auth/v1/token?grant_type=password', { method:'POST', body:JSON.stringify({email, password}) });
    setSession(data);
    return {ok:true, user:data.user};
  }
  async function signOut(){
    try { await req('/auth/v1/logout', {method:'POST'}); } catch(e){}
    setSession(null);
  }
  async function pushState(state){
    if(!isSignedIn()) return false;
    const uid = getSession().user && getSession().user.id;
    await req('/rest/v1/ff_state?on_conflict=user_id', {
      method:'POST',
      headers:headers({'Prefer':'resolution=merge-duplicates'}),
      body:JSON.stringify({user_id:uid, data:state, updated_at:new Date().toISOString()})
    });
    localStorage.setItem('ff_last_sync', new Date().toISOString());
    return true;
  }
  async function pullState(){
    if(!isSignedIn()) return null;
    const uid = getSession().user && getSession().user.id;
    const rows = await req('/rest/v1/ff_state?select=data&user_id=eq.'+encodeURIComponent(uid));
    if(Array.isArray(rows) && rows.length) { localStorage.setItem('ff_last_sync', new Date().toISOString()); return rows[0].data; }
    return null;
  }
  window.FFSync = { ready, isSignedIn, getSession, signUp, signIn, signOut, pushState, pullState };
})();
