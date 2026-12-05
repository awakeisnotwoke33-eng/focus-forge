// app.js
(function(){
  let currentView = 'home';
  function daysSinceFirstUse(){
    const st = Store.get();
    if(!st.firstUseDate) return 0;
    return Math.floor((Date.now()-new Date(st.firstUseDate).getTime())/86400000);
  }
  function isHealthUnlocked(){
    const st = Store.get();
    const gratCount = (st.gratitude||[]).length;
    const sessCount = (st.sessions||[]).length;
    return gratCount>=3 && sessCount>=3 && !!st.user.healthGoal;
  }
  window.isHealthUnlocked = isHealthUnlocked;
  function isUnlocked(feature){
    const st = Store.get();
    if(!st.onboarded) return false;
    const sessions = (st.sessions||[]).length;
    const days = daysSinceFirstUse();
    if(feature==='mindset') return true; // Mindset is primary (Großpunkt 2 first)
    if(feature==='insights_advanced') return days>=7;
    if(feature==='community') return days>=14;
    return true;
  }
  window.isUnlocked = isUnlocked;

  // ---- Journey: progress in the top bar, context in the dropdown ----
  const JOURNEY = [
    {view:'mindset', label:'Mindset', icon:'🌱'},
    {view:'focus', label:'Fokus', icon:'🎯'},
    {view:'tasks', label:'Aufgaben', icon:'✅'},
    {view:'diary', label:'Tagebuch', icon:'📓'},
    {view:'health', label:'Gesundheit', icon:'💚'},
    {view:'insights', label:'Insights', icon:'📊'}
  ];
  function journeyIndex(view){
    const i = JOURNEY.findIndex(s=>s.view===view);
    if(i>=0) return i;
    if(view==='home' || view==='onboarding' || view==='map') return -1;
    // auxiliary views belong to the closest journey step
    if(['methods'].includes(view)) return 1;
    if(['habits','finances','learning','creativity'].includes(view)) return 2;
    if(['selftests','shadow','alchemy','gateway'].includes(view)) return 0;
    if(['relationships','goals'].includes(view)) return 3;
    return -1;
  }
  function updateJourneyBar(view){
    const label = document.getElementById('journeyLabel');
    const fill = document.getElementById('journeyNavFill');
    const idx = journeyIndex(view);
    const step = idx>=0 ? JOURNEY[idx] : null;
    if(label) label.textContent = step ? `${step.icon} ${idx+1}/${JOURNEY.length} · ${step.label}` : '🏠 Start · Deine Reise';
    if(fill) fill.style.width = (idx>=0 ? ((idx+1)/JOURNEY.length*100) : 0)+'%';
    const ctx = document.getElementById('ddContext');
    if(ctx){
      if(!step) ctx.textContent = 'Du bist am Start. Deine Reise beginnt bei Mindset.';
      else {
        const next = JOURNEY[idx+1];
        const before = idx>0 ? JOURNEY[idx-1].label : 'Start';
        ctx.textContent = `Du bist bei: ${step.label}${next?' · Weiter: '+next.label:''} · Vorher: ${before}`;
      }
    }
  }
  window.updateJourneyBar = updateJourneyBar;
  function navigate(view){
    currentView = view;
    const st = Store.get();
    const locked = !st.onboarded;
    if(typeof updateInstallUI === 'function') updateInstallUI();
    if(typeof updateJourneyBar === 'function') updateJourneyBar(view);
    document.querySelectorAll('.dropdown-item[data-view]').forEach(b=> {
      b.classList.toggle('active', b.dataset.view===view);
    });
    if(locked && view!=='onboarding'){ view='onboarding'; currentView=view; }
    const fn = window.Views[view];
    if(fn){ try { fn(); } catch(e){ console.error(e); const m=document.getElementById('main'); if(m) m.innerHTML = '<div class="card"><h2>⚠️ Fehler</h2><p class="muted">'+String(e.message||e)+'</p><button class="btn primary" onclick="location.reload()">Neu laden</button></div>'; } }
    // (focus timer cleanup handled in views.js)
  }
  window.App = { navigate };
  window.updateTopbar = () => updateTopbar();

  // ---- Install as app (PWA) ----
  let deferredPrompt = null;
  function isIOS(){
    const ua = navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  }
  function updateInstallUI(){
    const btn = document.getElementById('installBtn');
    if(!btn) return;
    const st = Store.get();
    const eligible = st.onboarded && !st.installDismissed && !st.appInstalled && (st.sessions||[]).length>=3;
    btn.style.display = eligible ? 'block' : 'none';
  }
  window.updateInstallUI = updateInstallUI;
  function handleInstall(){
    if(deferredPrompt){
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(choice=>{
        if(choice.outcome==='accepted'){
          deferredPrompt = null;
          Store.update(s=>{ s.appInstalled = true; s.installDismissed = true; });
        } else {
          Store.update(s=>{ s.installDismissed = true; });
        }
        updateInstallUI();
      });
    } else {
      showInstallInstructions();
    }
  }
  function showInstallInstructions(){
    const ios = isIOS();
    const steps = ios
      ? '<li>Tippe auf das <strong>Teilen-Symbol</strong> (□ mit Pfeil nach oben)</li><li>Wähle <strong>„Zum Home-Bildschirm"</strong></li><li>Bestätige – fertig 🎉</li>'
      : '<li>Öffne das Menü deines Browsers (⋮)</li><li>Wähle <strong>„App installieren"</strong> oder <strong>„Zum Startbildschirm hinzufügen"</strong></li><li>Bestätige – fertig 🎉</li>';
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal"><h3>📱 FocusForge als App</h3><ol style="text-align:left;line-height:1.8;font-size:13px">${steps}</ol><p class="muted small">Danach startet die App mit einem Tap – offline und ohne Browser-Leisten.</p><button class="btn primary small" id="instOK" style="margin-top:12px">Verstanden</button></div>`;
    document.body.appendChild(overlay);
    document.getElementById('instOK')?.addEventListener('click', ()=>overlay.remove());
    overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.remove(); });
  }

  function updateTopbar(){
    document.getElementById('streakNum').textContent = Store.get().streak.current;
    document.documentElement.setAttribute('data-theme', Store.get('theme')||'dark');
  }

  function init(){
    // apply stored theme/lang
    document.documentElement.setAttribute('data-theme', Store.get('theme')||'dark');
    document.documentElement.lang = Store.get('lang')||'de';
    applyI18n();
    updateTopbar();
    updateInstallUI();
    // optional access: only visible when configured
    const accessBtn = document.getElementById('accessBtn');
    if(accessBtn && typeof window.FF_SYNC_READY==='function') accessBtn.style.display = window.FF_SYNC_READY() ? 'block' : 'none';
    // journey pill -> Gesamt/Reise
    document.getElementById('journeyBtn')?.addEventListener('click', ()=>{ AudioFX.click(); navigate('map'); });
    // dropdown menu
    const toggle = document.getElementById('menuToggle');
    const menu = document.getElementById('dropdownMenu');
    if(toggle && menu){
      toggle.addEventListener('click', (e)=>{ e.stopPropagation(); menu.style.display = menu.style.display==='none'?'block':'none'; });
      document.addEventListener('click', ()=>{ menu.style.display='none'; });
      menu.querySelectorAll('.dropdown-item').forEach(b=>{
        b.addEventListener('click', (e)=>{
          e.stopPropagation();
          const v = b.dataset.view;
          if(v){ AudioFX.click(); navigate(v); }
          else if(b.id==='ddLang'){ const order=['de','en','es']; const cur=Store.get('lang'); Store.set('lang', order[(order.indexOf(cur)+1)%order.length]); applyI18n(); navigate(currentView); updateTopbar(); }
          else if(b.id==='ddTheme'){ const cur=Store.get('theme'); const next=cur==='dark'?'light':'dark'; Store.set('theme', next); document.documentElement.setAttribute('data-theme', next); }
          else if(b.id==='installBtn'){ handleInstall(); }
          else if(b.id==='guideBtn'){ if(typeof window.showFullGuide==='function') window.showFullGuide(); }
          else if(b.id==='accessBtn'){ if(typeof window.showAccessModal==='function') window.showAccessModal(); }
          menu.style.display='none';
        });
      });
    }
    // accordion groups in dropdown (one open at a time)
    if(menu) menu.querySelectorAll('.dd-group').forEach(g=>{
      g.addEventListener('click', (e)=>{
        e.stopPropagation();
        const key = g.dataset.group;
        const items = menu.querySelector('.dd-items[data-items="'+key+'"]');
        const willOpen = !items.classList.contains('open');
        menu.querySelectorAll('.dd-items').forEach(x=> x.classList.remove('open'));
        menu.querySelectorAll('.dd-group').forEach(x=>{ x.classList.remove('open'); const c=x.querySelector('.dd-chevron'); if(c) c.textContent='▸'; });
        if(willOpen){ items.classList.add('open'); g.classList.add('open'); const c=g.querySelector('.dd-chevron'); if(c) c.textContent='▾'; }
      });
    });
    // PWA install prompt
    window.addEventListener('beforeinstallprompt', (e)=>{
      e.preventDefault();
      deferredPrompt = e;
      updateInstallUI();
    });
    window.addEventListener('appinstalled', ()=>{
      deferredPrompt = null;
      Store.update(s=>{ s.appInstalled = true; s.installDismissed = true; });
      updateInstallUI();
      toast('📱 Installiert!');
    });

    // service worker
    if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
    // ambient restore
    const amb = Store.get().settings.ambient;
    if(amb && amb!=='none') AudioFX.startAmbient(amb);
    // daily cue reminder check (every minute)
    setInterval(()=>{
      const s = Store.get();
      const t = s.settings.reminderTime || s.user.cueTime;
      if(!t || !s.settings.notifications) return;
      if(!('Notification' in window) || Notification.permission!=='granted') return;
      const now = new Date();
      const [hh,mm] = t.split(':').map(Number);
      if(now.getHours()===hh && now.getMinutes()===mm){
        const today = now.toISOString().slice(0,10);
        const todaySessions = (s.sessions||[]).filter(x=>x.startedAt && x.startedAt.slice(0,10)===today);
        if(todaySessions.length===0){
          new Notification('FocusForge', { body: 'Zeit für deine tägliche Session ⚡', icon: '' });
        }
      }
    }, 60000);
    // cookie consent banner
    const consent = localStorage.getItem('ff_cookie_consent');
    const banner = document.getElementById('cookieBanner');
    if(!consent && banner){ banner.style.display='flex'; }
    document.getElementById('cookieHomescreen')?.addEventListener('click', ()=>{ if(typeof window.showHomescreenGuide==='function') window.showHomescreenGuide(); });
    document.getElementById('cookieAccept')?.addEventListener('click', ()=>{ localStorage.setItem('ff_cookie_consent','accepted'); banner.style.display='none'; toast('✅'); });
    document.getElementById('cookieDecline')?.addEventListener('click', ()=>{ localStorage.setItem('ff_cookie_consent','declined'); banner.style.display='none'; toast('Hinweis: Daten werden nicht gespeichert.'); });
    // initial
    const st = Store.get();
    navigate(st.onboarded ? 'home' : 'onboarding');
    // daily companion message (once per day, after 00:00)
    if(typeof window.showDailyMessage === 'function') window.showDailyMessage();
    // first-run quest (only if no daily overlay is currently up)
    if(!document.querySelector('.daily-overlay') && typeof window.showStartQuest === 'function') window.showStartQuest();
    // daily reminder check
    if(st.settings.notifications) scheduleReminder();
  }
  function scheduleReminder(){
    // simple: notify after 2 hours of inactivity? skip complex; just set interval
    setInterval(()=>{
      if(document.visibilityState==='hidden' && 'Notification' in window && Notification.permission==='granted'){
        new Notification('FocusForge', { body: 'Zeit für eine 5-Minuten-Session? ⚡', icon: '' });
      }
    }, 1000*60*60*2);
  }

  window.addEventListener('DOMContentLoaded', init);
  // expose focus timer global for cleanup
  window._focusTimer = null;
})();
