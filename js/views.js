// views.js
(function(){
  const main = () => document.getElementById('main');
  const esc = (s) => String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function html(s){ main().innerHTML = s; applyI18n(); }
  let finSelectedAccount = 'all';

  // ---------- Onboarding ----------
  function onboarding(){
    const st = Store.get();
    const emojis = ['🦊','🐯','🦉','🐬','🐙','🦄','🐝','🐼','🦁','🐸'];
    html(`
      <section class="view onboarding">
        <div class="card hero-card">
          <h1 data-i18n="onboard.title">Willkommen bei FocusForge</h1>
          <p class="muted" data-i18n="onboard.sub">Besiege Prokrastination – bewusst und unterbewusst. Lass uns in 60 Sekunden starten.</p>
          <p class="muted small" style="margin-top:8px">🔒 Deine Daten bleiben in deinem Browser. Kein Account nötig.</p>
          <div class="field">
            <label data-i18n="onboard.name">Wie heißt du?</label>
            <input id="obName" type="text" value="${esc(st.user.name)}" placeholder="Name" />
          </div>
          <div class="field">
            <label data-i18n="onboard.emoji">Wähle deinen Avatar</label>
            <div class="emoji-grid" id="obEmojis">
              ${emojis.map(e=>`<button class="emoji-btn ${st.user.emoji===e?'selected':''}" data-emoji="${e}">${e}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>⏰ Tägliche Erinnerung (optional)</label>
            <input id="obCueTime" type="time" value="${esc(st.user.cueTime||'')}" />
            <p class="muted small">Um diese Zeit erinnert dich die App (Browser-Benachrichtigung).</p>
          </div>
          <p class="muted small">Profil, Ziele und WhatsApp-Opt-in kannst du später in den Einstellungen ergänzen.</p>
          <button id="obFinish" class="btn primary big" data-i18n="onboard.finish">Los geht’s</button>
          <button id="obSkip" class="btn ghost small" style="margin-top:8px">Überspringen</button>
        </div>
      </section>
    `);
    document.querySelectorAll('#obEmojis .emoji-btn').forEach(b=>{
      b.onclick=()=>{ document.querySelectorAll('#obEmojis .emoji-btn').forEach(x=>x.classList.remove('selected')); b.classList.add('selected'); Store.update(s=>{s.user.emoji=b.dataset.emoji;}); };
    });
    document.querySelectorAll('.profile-btn').forEach(b=>{
      b.onclick=()=>{ document.querySelectorAll('.profile-btn').forEach(x=>x.classList.remove('selected')); b.classList.add('selected'); Store.update(s=>{s.user.profile=b.dataset.profile;}); };
    });
    document.getElementById('obFinish').onclick=()=>{
      const name = document.getElementById('obName').value.trim();
      const cueTime = document.getElementById('obCueTime').value.trim();
      Store.update(s=>{ s.user.name=name; s.user.cueTime=cueTime; s.onboarded=true; if(cueTime) s.settings.reminderTime=cueTime; if(!s.firstUseDate) s.firstUseDate=new Date().toISOString(); });
      if(cueTime) requestNotifPermission();
      AudioFX.success();
      Confetti.burst();
      toast(t('msg.saved'));
      App.navigate('home');
    };
    document.getElementById('obSkip')?.addEventListener('click', ()=>{
      Store.update(s=>{ s.onboarded=true; if(!s.firstUseDate) s.firstUseDate=new Date().toISOString(); });
      App.navigate('home');
    });
  }

  // ---------- Home ----------
  function greeting(){
    const h = new Date().getHours();
    if(h<5) return t('home.greeting.night');
    if(h<12) return t('home.greeting.morning');
    if(h<18) return t('home.greeting.afternoon');
    if(h<22) return t('home.greeting.evening');
    return t('home.greeting.night');
  }
  function todayKey(){ const d=new Date(); return d.toISOString().slice(0,10); }
  function home(){
    const st = Store.get();
    const openTasks = st.tasks.filter(t=>!t.done);
    // pick one thing: highest priority open, else first
    let one = null;
    if(openTasks.length){
      const prioRank = {high:0,med:1,low:2};
      one = [...openTasks].sort((a,b)=> (prioRank[a.priority]??1)-(prioRank[b.priority]??1) || (a.createdAt-b.createdAt))[0];
    }
    const todaySessions = st.sessions.filter(s=> s.startedAt && s.startedAt.slice(0,10)===todayKey());
    const todayMin = todaySessions.reduce((a,s)=>a+(s.duration||0),0);
    const weekStart = new Date(); weekStart.setDate(weekStart.getDate()-weekStart.getDay());
    const weekWins = st.wins.filter(w=> new Date(w.date) >= weekStart).length;
    // habit strength: days with a session in the last 14
    const daySet = new Set();
    const cutoff = Date.now() - 14*86400000;
    st.sessions.forEach(s=>{ if(s.startedAt && new Date(s.startedAt).getTime()>=cutoff) daySet.add(s.startedAt.slice(0,10)); });
    const habitStrength = Math.round((daySet.size/14)*100);
    const weekKey = getWeekKey();
    const shieldAvailable = (st.streak.freezeWeek===weekKey) ? (st.streak.freezesUsed<1) : true;
    // vision anchor + changed-goal trace
    const visionLabels = {'1j':'In 1 Jahr','3j':'In 3 Jahren','10j':'In 10 Jahren','life':'Lifetime'};
    const visionKeys = ['1j','3j','10j','life'];
    const filledV = visionKeys.filter(k=> (st.visions||{})[k]);
    const activeVisionKey = filledV.length ? filledV[new Date().getDate() % filledV.length] : null;
    const changedGoals = (st.goals||[]).filter(g=> g.status==='changed' || g.status==='drift');
    // 3-day guidance: Begleitung, kein Tor
    const start = st.firstUseDate ? new Date(st.firstUseDate) : new Date();
    const guidanceDay = Math.min(3, Math.floor((Date.now()-start.getTime())/86400000)+1);
    const seenDays = st.guidanceSeenDays||[];
    const showGuidance = st.onboarded && guidanceDay<=3 && !seenDays.includes(guidanceDay);
    const profile = st.user.profile;
    const recommended = window.METHODS.filter(m=>m.bestFor.includes(profile)).slice(0,3);
    html(`
      <section class="view home">
        <div class="hero">
          <h1>${greeting()}${st.user.name? ', '+esc(st.user.name):''} ${esc(st.user.emoji)}</h1>
          <p class="muted">${esc(t('home.subtitle'))}</p>
        </div>

        ${showGuidance ? (() => {
          const G = {
            1:{tag:'TAG 1 · ORIENTIERUNG', title:'Hier bist du. Mehr musst du heute nicht wissen.', body:'Dein nächster Schritt steht gleich darunter. Alles andere kann warten.', next:'Verstanden', view:null},
            2:{tag:'TAG 2 · WARUM JOURNALING WIRKT', title:'Aufschreiben macht sichtbar, was war.', body:(st.journal||[]).length ? `Gestern hast du geschrieben: „${esc((st.journal||[]).slice(-1)[0].text||'').slice(0,90)}" – nicht zum Analysieren, sondern damit du es siehst.` : 'Du musst nichts analysieren. Ein Satz reicht – damit du siehst, was war.', next:'Zum Tagebuch', view:'diary'},
            3:{tag:'TAG 3 · ROUTINE', title:'Routine ist kein Zwang. Sie ist Ruhe.', body:'Ein fester Ablauf nimmt dir Entscheidungen ab. Weniger Reibung, mehr Fokus – genau das ist das Start-Ritual.', next:'Start-Ritual ansehen', view:'habits'}
          }[guidanceDay];
          return `<div class="card guidance-card">
            <div class="dm-eyebrow">${G.tag} · ${guidanceDay}/3</div>
            <h3>${esc(G.title)}</h3>
            <p class="muted small">${G.body}</p>
            <div class="row" style="margin-top:10px">
              <button class="btn primary small" id="guidanceOk">${esc(G.next)}</button>
              <button class="btn ghost small" id="guidanceMap">Sieh dich um →</button>
            </div>
          </div>`;
        })() : ''}

        <div class="card one-thing">
          <div class="one-thing-label" data-i18n="home.oneThing">Dein nächster Schritt</div>
          ${one ? `
            <div class="one-thing-title">${esc(one.title)}</div>
            ${one.nextAction?`<div class="one-thing-next">→ ${esc(one.nextAction)}</div>`:''}
            <div class="one-thing-actions">
              <button class="btn primary" id="homeStart5" data-i18n="home.oneThing.cta">Jetzt 5 Min. starten</button>
              <button class="btn ghost" id="homeStartFocus">🎯 Fokus-Session</button>
              <button class="btn ghost" id="homeMarkDone">✅ ${t('tasks.done')}</button>
            </div>
          ` : `
            <div class="muted" data-i18n="home.oneThing.empty">Noch keine Aufgabe. Leg los – füge eine hinzu.</div>
            <button class="btn primary" id="homeAddTask">+ ${t('tasks.add')}</button>
          `}
        </div>

        ${st.sessions.length>=1 ? `
        <div class="card identity-card">
          <div class="identity-emoji">${esc(st.user.emoji||'🦊')}</div>
          <div>
            <div class="identity-title">Du bist jemand, der anfängt.</div>
            <div class="muted small">${st.sessions.length} Sessions · ${st.streak.current} Tage Streak · ${st.tasks.filter(t=>t.done).length} Aufgaben erledigt</div>
          </div>
        </div>` : ''}
        ${(() => {
          const today = todayKey();
          const todaySessions = st.sessions.filter(s=> s.startedAt && s.startedAt.slice(0,10)===today);
          const cueTime = st.user.cueTime || st.settings.reminderTime;
          if(cueTime && todaySessions.length===0){
            return `<div class="card cue-card">
              <strong>⏰ Zeit für deine tägliche Session</strong>
              <p class="muted small">Du hast heute noch nicht fokussiert. Ein winziger Schritt zählt.</p>
              <button class="btn primary small" id="cueStartBtn">Jetzt 5 Min.</button>
            </div>`;
          }
          if(st.streak.current===0 && st.sessions.length>0){
            return `<div class="card cue-card">
              <strong>💙 Schön, dass du wieder da bist</strong>
              <p class="muted small">Eine Pause ist kein Scheitern. Ein winziger Schritt reicht – ich fang mit dir an.</p>
            </div>`;
          }
          if(st.streak.lastShieldDate===today){
            return `<div class="card cue-card" style="border-color:var(--accent)">
              <strong>🛡️ Dein Schutz-Tag hat heute gegriffen</strong>
              <p class="muted small">Dein Streak bleibt bei ${st.streak.current}. Kein Drama – morgen ist ein neuer Tag.</p>
            </div>`;
          }
          if(shieldAvailable && st.sessions.length>0){
            return `<div class="card" style="border-color:var(--accent)">
              <strong>🛡️ 1 Schutz-Tag diese Woche</strong>
              <p class="muted small">Wenn du einen Tag nicht kannst, greift er automatisch. Du musst nichts tun – er ist einfach für dich da.</p>
            </div>`;
          }
          return '';
        })()}
        ${(() => {
          const last = st.lastExportDate;
          const daysSinceExport = last ? Math.floor((Date.now()-new Date(last).getTime())/86400000) : 999;
          if(st.sessions.length>=5 && daysSinceExport>=7){
            return `<div class="card cue-card"><strong>💾 Backup empfohlen</strong><p class="muted small">Du hast ${st.sessions.length} Sessions. Exportiere deine Daten, um sie nicht zu verlieren.</p><button class="btn ghost small" onclick="App.navigate('insights')">Exportieren</button></div>`;
          }
          return '';
        })()}
        ${(() => {
          const gCount = (st.gratitude||[]).length;
          const sCount = (st.sessions||[]).length;
          const healthDone = (st.sleepLog||[]).length + (st.hydration||[]).length + (st.movementLog||[]).length > 0;
          const steps = [
            {n:1, v:'mindset', i:'🌱', label:'Dankbarkeit', done:gCount>=3, progress:Math.min(gCount,3), total:3},
            {n:2, v:'focus', i:'🎯', label:'Fokus', done:sCount>=3, progress:Math.min(sCount,3), total:3},
            {n:3, v:'tasks', i:'✅', label:'Eine Aufgabe', done:(st.tasks||[]).length>=1, progress:Math.min((st.tasks||[]).length,1), total:1},
            {n:4, v:'diary', i:'📓', label:'Tagebuch', done:(st.journal||[]).length>=1, progress:Math.min((st.journal||[]).length,1), total:1},
            {n:5, v:'health', i:'💚', label:'Gesundheit', done:healthDone, progress:healthDone?1:0, total:1},
            {n:6, v:'insights', i:'📊', label:'Sehen (Insights)', done:sCount>=5, progress:Math.min(sCount,5), total:5}
          ];
          const doneCount = steps.filter(s=>s.done).length;
          return `<div class="card journey-card">
            <div style="display:flex;justify-content:space-between;align-items:center"><h3>🧭 Deine Reise</h3><span class="muted small">${doneCount} von ${steps.length}</span></div>
            <div class="journey-steps">
              ${steps.map(s=>`
                <button class="journey-step ${s.done?'done':''}" data-journey="${s.v}">
                  <div class="js-num">${s.done?'✅':s.n}</div>
                  <div class="js-icon">${s.i}</div>
                  <div class="js-info">
                    <div class="js-label">${esc(s.label)}</div>
                    <div class="js-bar"><div class="js-fill" style="width:${(s.progress/s.total*100)}%"></div></div>
                  </div>
                </button>
              `).join('')}
            </div>
            <p class="muted small" style="margin-top:8px">Schritt für Schritt. Ein winziger Schritt zählt.</p>
          </div>`;
        })()}

        ${(() => {
          const goals = st.goals||[];
          const main = goals.find(g=>g.main) || goals[0];
          const side = goals.filter(g=>g!==main).slice(0,3);
          return `<div class="card goal-snapshot">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <h3>🎯 Meine Ziele</h3>
              <button class="btn ghost small" id="goalSnapshotMenu">⋯</button>
            </div>
            ${main ? `<div class="snap-main"><span class="tag">HAUPTZIEL</span><strong>${esc(main.title)}</strong></div>${main.why?`<p class="snap-why">WARUM: ${esc(main.why)}</p>`:''}` : `<p class="muted small">Noch kein Hauptziel. Eins reicht – den Rest macht der Tag.</p>`}
            ${side.length ? `<div class="snap-sides">${side.map(g=>`<span class="snap-side">${esc(g.title)}</span>`).join('')}</div>` : ''}
            <div id="goalSnapTools" style="display:none;margin-top:10px">
              <div class="row">
                <input id="snapSideInput" type="text" placeholder="Sidequest (max 3)" style="flex:1" />
                <button class="btn small" id="snapSideSave">+</button>
              </div>
              <div class="row" style="margin-top:8px">
                <input id="snapWhyInput" type="text" placeholder="WARUM des Hauptziels" value="${esc(main?.why||'')}" style="flex:1" />
                <button class="btn small" id="snapWhySave">Warum speichern</button>
              </div>
              <button class="btn ghost small" id="snapEdit" style="margin-top:8px">Hauptziel ändern →</button>
            </div>
          </div>`;
        })()}

        <div class="card home-vision-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <h3>🌅 Deine Longtime-Vision</h3>
            <button class="btn ghost small" onclick="App.navigate('goals')">Alle ansehen →</button>
          </div>
          ${activeVisionKey ? `
            <p class="home-vision-line"><span class="muted small">${visionLabels[activeVisionKey]}:</span> „${esc(st.visions[activeVisionKey])}"</p>
            <p class="muted small" style="margin-top:6px">Noch auf Kurs? Schau hin, was du festgelegt hast.</p>
            <div class="row" style="margin-top:8px">
              <button class="btn primary small" id="visionOnTrack">✓ Ja, auf Kurs</button>
              <button class="btn ghost small" onclick="App.navigate('goals')">↻ Prüfen</button>
            </div>
          ` : `
            <p class="muted small">Du hast noch keine Langzeit-Vision. 1 Jahr, 3 Jahre, 10 Jahre, Lifetime – schreib sie auf.</p>
            <button class="btn primary small" onclick="App.navigate('goals')" style="margin-top:8px">Visionen schreiben →</button>
          `}
          ${changedGoals.length ? `<div class="vision-change-trace">↻ ${changedGoals.length} ${changedGoals.length===1?'Ziel hat':'Ziele haben'} sich geändert oder stockt. <button class="link-btn" onclick="App.navigate('goals')">Nachsehen →</button></div>` : ''}
        </div>

        <div class="stats-grid">
          <div class="stat-card hero-stat"><div class="stat-val">${habitStrength}%</div><div class="stat-label">Gewohnheits-Stärke (14T)</div></div>
          <div class="stat-card"><div class="stat-val" id="streakVal">${st.streak.current}</div><div class="stat-label">${t('home.streak')} ${shieldAvailable?'🛡️':''}</div></div>
          <div class="stat-card"><div class="stat-val">${todayMin}</div><div class="stat-label" data-i18n="home.focusTime">Fokuszeit heute</div></div>
          <div class="stat-card"><div class="stat-val">${weekWins}</div><div class="stat-label" data-i18n="home.wins">Wins diese Woche</div></div>
          <div class="stat-card"><div class="stat-val">${openTasks.length}</div><div class="stat-label">Offene Aufgaben</div></div>
        </div>

        <div class="card mood-card">
          <div class="row">
            <div>
              <div class="label" data-i18n="home.mood">Stimmung</div>
              <div class="emoji-scale" id="moodScale">
                ${['😫','😕','😐','🙂','😄'].map((e,i)=>`<button class="scale-btn" data-mood="${i+1}">${e}</button>`).join('')}
              </div>
            </div>
            <div>
              <div class="label" data-i18n="home.energy">Energie</div>
              <div class="emoji-scale" id="energyScale">
                ${['🪫','🔋','⚡','🔥','🚀'].map((e,i)=>`<button class="scale-btn" data-energy="${i+1}">${e}</button>`).join('')}
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <h3 data-i18n="home.quick">Schnellstart</h3>
          <div class="quick-grid">
            ${recommended.map(m=>`
              <button class="quick-btn" data-method="${m.id}">
                <span class="quick-icon">${m.icon}</span>
                <span class="quick-name">${esc(methodName(m))}</span>
                <span class="quick-dur">${m.dur} min</span>
              </button>
            `).join('')}
            <button class="quick-btn" data-method="fivemin"><span class="quick-icon">⏱️</span><span class="quick-name">${esc(methodName(window.methodById('fivemin')))}</span><span class="quick-dur">5 min</span></button>
          </div>
        </div>

        <div class="card quote-card">
          <blockquote id="dailyQuote"></blockquote>
        </div>
        <div class="card challenge-card">
          <h3>🎯 ${t('home.quick')} – Tages-Challenge</h3>
          <p id="dailyChallenge" class="muted"></p>
          <button class="btn primary small" id="challengeBtn">Annehmen</button>
        </div>

        <div class="card honest-card">
          <div class="label" data-i18n="home.honest">Ehrlich: Heute prokrastiniert?</div>
          <div class="row">
            <button class="btn ghost" id="honestYes" data-i18n="home.honest.yes">Ja, leider</button>
            <button class="btn ghost" id="honestNo" data-i18n="home.honest.no">Nein, ich war dran</button>
          </div>
          <div id="honestResp" class="muted small"></div>
        </div>
      </section>
    `);
    // handlers
    document.querySelectorAll('[data-journey]').forEach(b=> b.addEventListener('click', ()=>{
      AudioFX.click();
      const v = b.dataset.journey;
      App.navigate(v);
      if(v==='mindset') setTimeout(()=> document.getElementById('gratitudeAnchor')?.scrollIntoView({behavior:'smooth', block:'start'}), 80);
    }));
    document.getElementById('goalSnapshotMenu')?.addEventListener('click', ()=>{
      const box = document.getElementById('goalSnapTools');
      box.style.display = box.style.display==='none'?'block':'none';
    });
    document.getElementById('snapEdit')?.addEventListener('click', ()=>{ App.navigate('goals'); });
    document.getElementById('snapWhySave')?.addEventListener('click', ()=>{
      const why = (document.getElementById('snapWhyInput')?.value||'').trim();
      Store.update(s=>{
        const g = (s.goals||[]).find(x=>x.main) || s.goals?.[0];
        if(g) g.why = why;
      });
      AudioFX.success();
      toast('✍️ Warum gespeichert');
      home();
    });
    document.getElementById('snapSideSave')?.addEventListener('click', ()=>{
      const title = document.getElementById('snapSideInput').value.trim();
      if(!title){ toast('⚠️'); return; }
      const goalsNow = Store.get().goals||[];
      if(goalsNow.filter(g=>!g.main).length>=3){ toast('⚠️ Max 3 Sidequests'); return; }
      Store.update(s=>{
        if(!s.goals) s.goals=[];
        s.goals.push({id:Date.now(), title, vision:'Sidequest', category:'sinn', targetDate:'', status:'active', created:todayKey(), checkIns:[], history:[], main:false});
      });
      AudioFX.success();
      toast('🎯 Sidequest angelegt');
      home();
    });
    const startFocus = (methodId, task) => {
      Store.set('_pendingFocus', { method: methodId, taskId: task?task.id:null, duration: window.methodById(methodId).dur });
      App.navigate('focus');
    };
    document.getElementById('homeStart5')?.addEventListener('click', ()=>{ AudioFX.click(); startFocus('fivemin', one); });
    document.getElementById('homeStartFocus')?.addEventListener('click', ()=>{ AudioFX.click(); startFocus(one?'nextaction':'fivemin', one); });
    document.getElementById('homeMarkDone')?.addEventListener('click', ()=>{ if(one){ markTaskDone(one.id); } });
    document.getElementById('homeAddTask')?.addEventListener('click', ()=>{ App.navigate('tasks'); });
    document.getElementById('cueStartBtn')?.addEventListener('click', ()=>{ AudioFX.click(); Store.set('_pendingFocus', { method:'fivemin', taskId: null, duration:5 }); App.navigate('focus'); });
    document.getElementById('guidanceOk')?.addEventListener('click', ()=>{
      const view = {1:null, 2:'diary', 3:'habits'}[guidanceDay];
      Store.update(s=>{ if(!s.guidanceSeenDays) s.guidanceSeenDays=[]; if(!s.guidanceSeenDays.includes(guidanceDay)) s.guidanceSeenDays.push(guidanceDay); });
      if(view) App.navigate(view); else home();
    });
    document.getElementById('guidanceMap')?.addEventListener('click', ()=>{ App.navigate('map'); });
    document.getElementById('visionOnTrack')?.addEventListener('click', ()=>{ showOnTrackReflection(); });
    // daily quote rotation
    const quotes = (Store.get('lang')==='en') ? [
      'The best time was yesterday. The second best is now.',
      'You do not have to be great to start, but you have to start to be great.',
      'Small steps every day beat big leaps once a month.',
      'Done is better than perfect.',
      'Focus on the next 5 minutes, not the whole mountain.',
      'Your future self will thank you for starting today.'
    ] : [
      'Der beste Zeitpunkt war gestern. Der zweitbeste ist jetzt.',
      'Du musst nicht großartig sein, um zu beginnen – aber beginnen, um großartig zu werden.',
      'Kleine Schritte jeden Tag schlagen große Sprünge einmal im Monat.',
      'Fertig ist besser als perfekt.',
      'Konzentriere dich auf die nächsten 5 Minuten, nicht auf den ganzen Berg.',
      'Dein zukünftiges Ich wird es dir danken, dass du heute begonnen hast.'
    ];
    const q = quotes[new Date().getDate() % quotes.length];
    const qEl = document.getElementById('dailyQuote'); if(qEl) qEl.textContent = '„'+q+'“';
    const challenges = (Store.get('lang')==='en') ? [
      'Complete one 5-minute focus session.',
      'Add one task with a tiny next step.',
      'Log one win today.',
      'Do your hardest task first (eat the frog).',
      'Park 3 distractions instead of chasing them.'
    ] : [
      'Schließe eine 5-Minuten-Fokus-Session ab.',
      'Füge eine Aufgabe mit winzigem nächsten Schritt hinzu.',
      'Logge heute einen Win.',
      'Erledige zuerst deine schwerste Aufgabe (Eat the Frog).',
      'Parke 3 Ablenkungen statt ihnen nachzujagen.'
    ];
    const ch = challenges[new Date().getDate() % challenges.length];
    const chEl = document.getElementById('dailyChallenge'); if(chEl) chEl.textContent = ch;
    document.getElementById('challengeBtn')?.addEventListener('click', ()=>{ Store.update(s=>{ s.wins.push({id:Date.now(), text:'Challenge: '+ch, date:new Date().toISOString()}); }); AudioFX.success(); Confetti.burst(); toast('🎯'); });
    document.querySelectorAll('.quick-btn').forEach(b=> b.addEventListener('click', ()=>{ AudioFX.click(); startFocus(b.dataset.method, one); }));
    // mood/energy (store last)
    let moodVal=null, energyVal=null;
    document.querySelectorAll('#moodScale .scale-btn').forEach(b=> b.addEventListener('click', ()=>{ document.querySelectorAll('#moodScale .scale-btn').forEach(x=>x.classList.remove('selected')); b.classList.add('selected'); moodVal=+b.dataset.mood; Store.update(s=>{ s._lastMood=moodVal; }); toast('💙'); }));
    document.querySelectorAll('#energyScale .scale-btn').forEach(b=> b.addEventListener('click', ()=>{ document.querySelectorAll('#energyScale .scale-btn').forEach(x=>x.classList.remove('selected')); b.classList.add('selected'); energyVal=+b.dataset.energy; Store.update(s=>{ s._lastEnergy=energyVal; }); toast('⚡'); }));
    document.getElementById('honestYes')?.addEventListener('click', ()=>{ document.getElementById('honestResp').textContent = t('home.honest.response.yes'); Store.update(s=>{ s.wins.push({id:Date.now(), text:'Ehrlich reflektiert', date:new Date().toISOString()}); }); });
    document.getElementById('honestNo')?.addEventListener('click', ()=>{ document.getElementById('honestResp').textContent = t('home.honest.response.no'); Confetti.burst(); });
  }

  function markTaskDone(id){
    Store.update(s=>{
      const tk = s.tasks.find(t=>t.id===id);
      if(tk){ tk.done=true; tk.completedAt=new Date().toISOString(); }
      s.xp += 10; recalcLevel(s);
      s.wins.push({id:Date.now(), text: (tk?tk.title:'Task')+' ✓', date:new Date().toISOString()});
    });
    AudioFX.success(); Confetti.burst();
    toast(t('msg.taskAdded')? 'Erledigt! 🎉' : 'Done!');
    home();
  }

  function recalcLevel(s){
    const newLevel = 1 + Math.floor(s.xp/100);
    if(newLevel > s.level){ s.level=newLevel; toast('Level up! '+newLevel+' 🎉'); }
    else s.level=newLevel;
  }

  // ---------- Methods ----------
  function methods(){
    const st = Store.get();
    const profile = st.user.profile;
    html(`
      <section class="view methods">
        <div class="hero">
          <h1 data-i18n="methods.title">Methoden-Bibliothek</h1>
          <p class="muted" data-i18n="methods.sub">18 wissenschaftlich fundierte Wege aus der Prokrastination. Wähle passend zu dir.</p>
        </div>
        <div class="method-grid">
          ${window.METHODS.map(m=>{
            const rec = m.bestFor.includes(profile);
            return `
            <article class="method-card ${rec?'recommended':''}" style="--accent:${m.color}">
              <div class="method-icon">${m.icon}</div>
              <h3>${esc(methodName(m))}</h3>
              <p class="muted small">${esc(methodDesc(m))}</p>
              <div class="method-meta">
                <span>⏱ ${m.dur} min</span>
                ${rec?`<span class="rec-badge">★ für dich</span>`:''}
              </div>
              <button class="btn primary small" data-method="${m.id}" data-i18n="methods.try">Jetzt ausprobieren</button>
            </article>`;
          }).join('')}
        </div>
      </section>
    `);
    document.querySelectorAll('[data-method]').forEach(b=> b.addEventListener('click', ()=>{
      AudioFX.click();
      Store.set('_pendingFocus', { method: b.dataset.method, taskId: null, duration: window.methodById(b.dataset.method).dur });
      App.navigate('focus');
    }));
  }

  // ---------- Tasks ----------
  function tasks(filter='all'){
    const st = Store.get();
    let list = st.tasks;
    if(filter==='open') list = list.filter(t=>!t.done);
    if(filter==='done') list = list.filter(t=>t.done);
    html(`
      <section class="view tasks">
        <div class="hero">
          <h1 data-i18n="tasks.title">Aufgaben</h1>
          <p class="muted" data-i18n="tasks.sub">Definiere den kleinsten nächsten Schritt. Das ist der Schlüssel.</p>
        </div>
        <div class="card add-task-card">
          <input id="taskTitle" type="text" data-i18n-placeholder="tasks.placeholder" placeholder="Was willst du erledigen?" />
          <input id="taskNext" type="text" data-i18n-placeholder="tasks.nextAction.ph" placeholder="Nächster kleinster Schritt" />
          <div class="row">
            <select id="taskPrio">
              <option value="high">${t('tasks.priority.high')}</option>
              <option value="med" selected>${t('tasks.priority.med')}</option>
              <option value="low">${t('tasks.priority.low')}</option>
            </select>
            <input id="taskTag" type="text" data-i18n-placeholder="tasks.tag" placeholder="Tag" style="max-width:140px" />
            <button id="addTaskBtn" class="btn primary">${t('common.add')}</button>
          </div>
        </div>
        <div class="filter-row">
          ${['all','open','done'].map(f=>`<button class="filter-btn ${filter===f?'active':''}" data-filter="${f}" data-i18n="tasks.filter.${f}">${f}</button>`).join('')}
        </div>
        <div class="task-list">
          ${list.length===0 ? `<div class="empty muted" data-i18n="tasks.empty">Noch keine Aufgaben.</div>` : list.map(tk=>`
            <div class="task-item ${tk.done?'done':''}">
              <button class="check-btn" data-toggle="${tk.id}">${tk.done?'✅':'⬜'}</button>
              <div class="task-body">
                <div class="task-title">${esc(tk.title)}</div>
                ${tk.nextAction?`<div class="task-next">→ ${esc(tk.nextAction)}</div>`:''}
                <div class="task-meta">
                  <span class="prio prio-${tk.priority}">${t('tasks.priority.'+tk.priority)}</span>
                  ${tk.tag?`<span class="tag">${esc(tk.tag)}</span>`:''}
                  ${tk.breakdown && tk.breakdown.length?`<span class="badge">${tk.breakdown.length} Teile</span>`:''}
                </div>
                ${tk.breakdown && tk.breakdown.length?`<ul class="breakdown">${tk.breakdown.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`:''}
              </div>
              <div class="task-actions">
                <button class="icon-btn" data-breakdown="${tk.id}" title="Break down">🧩</button>
                <button class="icon-btn" data-delete="${tk.id}" title="Delete">🗑️</button>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    `);
    document.getElementById('addTaskBtn').onclick = ()=>{
      const title = document.getElementById('taskTitle').value.trim();
      if(!title){ toast('⚠️'); return; }
      const next = document.getElementById('taskNext').value.trim();
      const prio = document.getElementById('taskPrio').value;
      const tag = document.getElementById('taskTag').value.trim();
      Store.update(s=>{ s.tasks.unshift({id:Date.now(), title, nextAction:next, priority:prio, tag, done:false, createdAt:Date.now(), breakdown:[]}); });
      AudioFX.click();
      toast(t('msg.taskAdded'));
      tasks(filter);
    };
    document.querySelectorAll('[data-toggle]').forEach(b=> b.onclick=()=>{
      const id=+b.dataset.toggle;
      const tk = Store.get().tasks.find(t=>t.id===id);
      if(!tk) return;
      if(!tk.done){
        Store.update(s=>{ const t=s.tasks.find(x=>x.id===id); t.done=true; t.completedAt=new Date().toISOString(); s.xp+=10; recalcLevel(s); s.wins.push({id:Date.now(),text:t.title+' ✓',date:new Date().toISOString()}); });
        AudioFX.success(); Confetti.burst();
      } else {
        Store.update(s=>{ const t=s.tasks.find(x=>x.id===id); t.done=false; t.completedAt=null; });
      }
      tasks(filter);
    });
    document.querySelectorAll('[data-delete]').forEach(b=> b.onclick=()=>{
      const id=+b.dataset.delete;
      if(!confirm('Delete?')) return;
      Store.update(s=>{ s.tasks = s.tasks.filter(t=>t.id!==id); });
      toast(t('msg.deleted'));
      tasks(filter);
    });
    document.querySelectorAll('[data-breakdown]').forEach(b=> b.onclick=()=>{
      const id=+b.dataset.breakdown;
      const tk = Store.get().tasks.find(t=>t.id===id);
      const input = prompt('Teilaufgaben (kommagetrennt):', (tk.breakdown||[]).join(', '));
      if(input===null) return;
      const parts = input.split(',').map(x=>x.trim()).filter(Boolean);
      Store.update(s=>{ const t=s.tasks.find(x=>x.id===id); t.breakdown=parts; });
      toast(t('msg.saved'));
      tasks(filter);
    });
    document.querySelectorAll('.filter-btn').forEach(b=> b.onclick=()=> tasks(b.dataset.filter));
  }

  // ---------- Focus ----------
  let focusTimer = null, focusRemaining = 0, focusTotal = 0, focusRunning = false, focusMethod = null, focusTaskId = null, focusStartedAt = null, focusPausedAt=null, focusAccumulated=0;
  function focus(){
    const pending = Store.get()._pendingFocus || { method:'fivemin', taskId:null, duration:5 };
    Store.set('_pendingFocus', null);
    focusMethod = pending.method || 'fivemin';
    focusTaskId = pending.taskId || null;
    const m = window.methodById(focusMethod);
    focusTotal = (pending.duration || m.dur) * 60;
    focusRemaining = focusTotal;
    focusRunning = false; focusAccumulated = 0; focusStartedAt = null;
    const st = Store.get();
    const tasks = st.tasks.filter(t=>!t.done);
    html(`
      <section class="view focus">
        <div class="hero">
          <h1 data-i18n="focus.title">Fokus-Session</h1>
        </div>
        <div class="focus-layout">
          <div class="card focus-setup">
            <div class="field">
              <label data-i18n="focus.method">Methode</label>
              <select id="focusMethod">
                ${window.METHODS.map(m=>`<option value="${m.id}" ${m.id===focusMethod?'selected':''}>${m.icon} ${esc(methodName(m))}</option>`).join('')}
              </select>
              <p class="field-hint" id="methodHint">${esc(methodDesc(window.methodById(focusMethod)))}</p>
            </div>
            <div class="field">
              <label data-i18n="focus.duration">Dauer (Min)</label>
              <input id="focusDur" type="number" min="1" max="120" value="${Math.round(focusTotal/60)}" />
              <div class="dur-presets">
                ${[2,5,10,15,25,45].map(v=>`<button class="dur-preset ${Math.round(focusTotal/60)===v?'selected':''}" data-dur="${v}">${v}′</button>`).join('')}
              </div>
              <p class="field-hint">${t('hint.duration')}</p>
            </div>
            <div class="field">
              <label data-i18n="focus.task">Aufgabe (optional)</label>
              <select id="focusTask">
                <option value="">—</option>
                ${tasks.map(t=>`<option value="${t.id}" ${t.id===focusTaskId?'selected':''}>${esc(t.title)}</option>`).join('')}
                <option value="__new">＋ Neues Ziel</option>
              </select>
              <div id="newTaskBox" style="display:none;margin-top:8px">
                <div class="row">
                  <input id="newTaskTitle" type="text" placeholder="Was willst du jetzt angehen?" style="flex:1" />
                  <button class="btn small" id="newTaskSave">Anlegen</button>
                </div>
                <p class="field-hint">Sprunghaft? Gut. Das hier wird dein One Thing für diese Session – nicht für immer.</p>
              </div>
              <p class="field-hint">${t('hint.task')}</p>
            </div>
            <div class="field">
              <label data-i18n="focus.intent">Implementierungs-Intention (Wenn … dann …)</label>
              <input id="focusIntent" type="text" data-i18n-placeholder="focus.intent.ph" placeholder="Wenn ich mich an den Schreibtisch setze, dann öffne ich zuerst …" />
              <p class="field-hint">${t('hint.intent')}</p>
            </div>
            <div class="field">
              <label data-i18n="focus.mood.before">Stimmung vorher</label>
              <div class="emoji-scale" id="moodBefore">
                ${['😫','😕','😐','🙂','😄'].map((e,i)=>`<button class="scale-btn" data-val="${i+1}">${e}</button>`).join('')}
              </div>
              <p class="field-hint">${t('hint.mood')}</p>
            </div>
          </div>

          <div class="card focus-timer-card">
            ${(() => {
              const s = Store.get();
              if(s.visionImage) return `<div class="session-vision" id="sessionVision"><img src="${esc(s.visionImage)}" alt="Deine Vision" /><span>Du machst das für dieses Bild.</span></div>`;
              const keys = ['1j','3j','10j','life'];
              const labels = {'1j':'In 1 Jahr','3j':'In 3 Jahren','10j':'In 10 Jahren','life':'Lifetime'};
              const filled = keys.filter(k=> (s.visions||{})[k]);
              if(!filled.length) return '';
              const k = filled[new Date().getDate() % filled.length];
              return `<div class="session-vision-text" id="sessionVision"><span class="sv-label">${labels[k]}</span><span>„${esc(s.visions[k])}"</span></div>`;
            })()}
            <div class="companion" id="companion">${esc(Store.get().user.emoji||'🦊')}</div>
            <div class="method-banner" id="methodBanner">${window.methodById(focusMethod).icon} ${esc(methodName(window.methodById(focusMethod)))}</div>
            <div class="breathe" id="breathe">${t('focus.breathe')}</div>
            <div class="timer-ring">
              <svg viewBox="0 0 200 200" class="ring-svg">
                <circle cx="100" cy="100" r="90" class="ring-bg"/>
                <circle cx="100" cy="100" r="90" class="ring-fg" id="ringFg" stroke-dasharray="565.5" stroke-dashoffset="0"/>
              </svg>
              <div class="timer-text" id="timerText">${fmtTime(focusRemaining)}</div>
            </div>
            <div class="timer-controls">
              <button class="btn primary big" id="startBtn">${t('common.start')}</button>
              <button class="btn ghost" id="pauseBtn">${t('common.pause')}</button>
              <button class="btn ghost" id="stopBtn">${t('common.stop')}</button>
            </div>
            <div class="ambient-row">
              <label>🎵</label>
              <select id="ambientSelect">
                <option value="none">${t('ambient.none')}</option>
                <option value="rain">${t('ambient.rain')}</option>
                <option value="brown">${t('ambient.brown')}</option>
                <option value="ocean">${t('ambient.ocean')}</option>
              </select>
            </div>
          </div>

          <div class="card parking-card">
            <h3 data-i18n="focus.parking">Ablenkungs-Parkplatz</h3>
            <p class="field-hint" style="margin-bottom:10px">${t('hint.parking')}</p>
            <div class="parking-input">
              <input id="parkInput" type="text" data-i18n-placeholder="focus.parking.ph" placeholder="Gedanke notieren…" />
              <button id="parkBtn" class="btn small">Parken</button>
            </div>
            <ul id="parkList" class="park-list"></ul>
          </div>
        </div>
      </section>
    `);
    // ambient init
    document.getElementById('ambientSelect').value = Store.get().settings.ambient || 'none';
    document.getElementById('ambientSelect').onchange = (e)=>{ Store.update(s=>{s.settings.ambient=e.target.value;}); AudioFX.startAmbient(e.target.value); };
    // if ambient already set, start
    if(Store.get().settings.ambient && Store.get().settings.ambient!=='none') AudioFX.startAmbient(Store.get().settings.ambient);

    document.getElementById('focusMethod').onchange = (e)=>{
      focusMethod = e.target.value;
      const m = window.methodById(focusMethod);
      document.getElementById('focusDur').value = m.dur;
      document.getElementById('methodBanner').innerHTML = m.icon+' '+esc(methodName(m));
      const hint = document.getElementById('methodHint');
      if(hint) hint.textContent = methodDesc(m);
      focusTotal = m.dur*60; focusRemaining = focusTotal; updateTimerUI();
      document.querySelectorAll('.dur-preset').forEach(x=> x.classList.toggle('selected', +x.dataset.dur===m.dur));
    };
    // inline: new task straight from the focus session
    document.getElementById('focusTask').onchange = (e)=>{
      const box = document.getElementById('newTaskBox');
      if(box) box.style.display = e.target.value==='__new' ? 'block' : 'none';
    };
    document.getElementById('newTaskSave')?.addEventListener('click', ()=>{
      const title = document.getElementById('newTaskTitle').value.trim();
      if(!title){ toast('⚠️'); return; }
      const id = Date.now();
      Store.update(s=>{
        if(!s.tasks) s.tasks=[];
        s.tasks.unshift({id, title, nextAction:'3 Atemzüge, dann los', priority:'med', tag:'Session', done:false, createdAt:id, breakdown:[]});
      });
      const sel = document.getElementById('focusTask');
      const opt = document.createElement('option');
      opt.value = String(id); opt.textContent = title; opt.selected = true;
      sel.insertBefore(opt, sel.querySelector('option[value="__new"]'));
      sel.value = String(id);
      focusTaskId = id;
      document.getElementById('newTaskBox').style.display='none';
      AudioFX.success();
      toast('✅ Neues Ziel für diese Session');
    });
    document.getElementById('focusDur').onchange = (e)=>{
      const v = Math.max(1, Math.min(120, +e.target.value||5));
      e.target.value = v; focusTotal = v*60; if(!focusRunning){ focusRemaining = focusTotal; updateTimerUI(); }
      document.querySelectorAll('.dur-preset').forEach(b=> b.classList.toggle('selected', +b.dataset.dur===v));
    };
    document.querySelectorAll('.dur-preset').forEach(b=>{
      b.addEventListener('click', ()=>{
        const v = +b.dataset.dur;
        document.getElementById('focusDur').value = v;
        focusTotal = v*60;
        if(!focusRunning){ focusRemaining = focusTotal; updateTimerUI(); }
        document.querySelectorAll('.dur-preset').forEach(x=> x.classList.toggle('selected', x===b));
        AudioFX.click();
      });
    });

    document.getElementById('startBtn').onclick = ()=> startFocusSession();
    document.getElementById('pauseBtn').onclick = ()=> pauseFocusSession();
    document.getElementById('stopBtn').onclick = ()=> stopFocusSession(true);

    // parking
    renderParkList();
    document.getElementById('parkBtn').onclick = ()=>{
      const v = document.getElementById('parkInput').value.trim();
      if(!v) return;
      Store.update(s=>{ s.distractions.unshift({id:Date.now(), text:v, date:new Date().toISOString()}); });
      document.getElementById('parkInput').value='';
      renderParkList();
      AudioFX.click();
    };
    updateTimerUI();
    if(typeof showSessionGuide === 'function') showSessionGuide();
  }

  function fmtTime(sec){
    const m = Math.floor(sec/60); const s = sec%60;
    return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }
  function updateTimerUI(){
    document.getElementById('timerText').textContent = fmtTime(focusRemaining);
    const pct = focusTotal>0 ? (focusRemaining/focusTotal) : 1;
    const circ = 2*Math.PI*90;
    document.getElementById('ringFg').setAttribute('stroke-dashoffset', String(circ*(1-pct)));
  }
  function startFocusSession(){
    if(focusRunning) return;
    focusMethod = document.getElementById('focusMethod').value;
    const selTask = document.getElementById('focusTask').value;
    focusTaskId = (selTask && selTask!=='__new') ? selTask : null;
    const dur = +document.getElementById('focusDur').value || 5;
    focusTotal = dur*60;
    if(focusRemaining<=0 || focusRemaining>focusTotal) focusRemaining = focusTotal;
    focusRunning = true;
    focusStartedAt = Date.now() - (focusTotal-focusRemaining)*1000;
    AudioFX.chime();
    document.getElementById('breathe').style.display='none';
    focusTimer = setInterval(tickFocus, 1000);
    document.getElementById('startBtn').textContent = t('common.running')||'Läuft…';
    document.getElementById('startBtn').disabled = true;
  }
  function tickFocus(){
    const elapsed = Math.floor((Date.now()-focusStartedAt)/1000);
    focusRemaining = Math.max(0, focusTotal - elapsed);
    updateTimerUI();
    if(focusRemaining<=0){ clearInterval(focusTimer); focusTimer=null; focusRunning=false; completeFocusSession(); }
  }
  function pauseFocusSession(){
    if(!focusRunning){ // resume
      if(focusRemaining<=0) return;
      focusRunning=true;
      focusStartedAt = Date.now() - (focusTotal-focusRemaining)*1000;
      focusTimer = setInterval(tickFocus,1000);
      document.getElementById('pauseBtn').textContent = t('common.pause');
      return;
    }
    clearInterval(focusTimer); focusTimer=null; focusRunning=false;
    document.getElementById('pauseBtn').textContent = t('common.resume');
  }
  function stopFocusSession(aborted){
    if(focusTimer){ clearInterval(focusTimer); focusTimer=null; }
    focusRunning=false;
    AudioFX.stopAmbient();
    // if aborted early, still maybe log? only log if completed
    if(!aborted) completeFocusSession();
    else { toast('⏹️'); App.navigate('home'); }
  }
  function completeFocusSession(){
    const durMin = Math.round((focusTotal - focusRemaining)/60) || Math.round(focusTotal/60);
    const moodAfter = null;
    Store.update(s=>{
      if(!s.firstUseDate) s.firstUseDate=new Date().toISOString();
      s.sessions.push({id:Date.now(), method:focusMethod, duration:durMin, completed:true, startedAt:new Date().toISOString(), taskId:focusTaskId, moodBefore: s._lastMood||null, moodAfter });
      s.xp += 5 + Math.floor(durMin/5); recalcLevel(s);
      if(focusTaskId){ const tk=s.tasks.find(t=>t.id==focusTaskId); if(tk){ /* not auto-done */ } }
      updateStreak(s);
    });
    checkBadges();
    AudioFX.success(); Confetti.burst();
    toast(t('focus.completed'));
    App.navigate('insights');
    setTimeout(()=> showMoodModal(), 400);
  }
  function updateStreak(s){
    const today = todayKey();
    if(s.streak.lastDate === today) return;
    // check yesterday
    const yest = new Date(); yest.setDate(yest.getDate()-1); const yKey = yest.toISOString().slice(0,10);
    if(s.streak.lastDate === yKey){ s.streak.current += 1; }
    else if(s.streak.lastDate === null){ s.streak.current = 1; }
    else {
      // missed days: allow one freeze per week
      const weekKey = getWeekKey();
      if(s.streak.freezeWeek !== weekKey){ s.streak.freezesUsed=0; s.streak.freezeWeek=weekKey; }
      if(s.streak.freezesUsed < 1){
        s.streak.freezesUsed += 1; s.streak.current += 1; // grace
        s.streak.lastShieldDate = today;
      } else {
        s.streak.current = 1;
      }
    }
    s.streak.lastDate = today;
    if(s.streak.current > s.streak.longest) s.streak.longest = s.streak.current;
  }
  function getWeekKey(){ const d=new Date(); const y=d.getFullYear(); const w=Math.ceil(((d-new Date(y,0,1))/86400000 + new Date(y,0,1).getDay()+1)/7); return y+'-W'+w; }
  function renderParkList(){
    const list = document.getElementById('parkList'); if(!list) return;
    const items = Store.get().distractions.slice(0,20);
    list.innerHTML = items.map(d=>`<li>${esc(d.text)} <span class="muted small">${new Date(d.date).toLocaleTimeString()}</span></li>`).join('');
  }

  // ---------- Insights ----------
  function insights(){
    const st = Store.get();
    const totalMin = st.sessions.reduce((a,s)=>a+(s.duration||0),0);
    // habit strength: days active in last 14
    const daySet = new Set();
    const cutoff = Date.now() - 14*86400000;
    st.sessions.forEach(s=>{ if(s.startedAt && new Date(s.startedAt).getTime()>=cutoff) daySet.add(s.startedAt.slice(0,10)); });
    const habitStrength = Math.round((daySet.size/14)*100);
    const doneTasks = st.tasks.filter(t=>t.done).length;
    const weekStart = new Date(); weekStart.setDate(weekStart.getDate()-weekStart.getDay()); weekStart.setHours(0,0,0,0);
    const weekSessions = st.sessions.filter(s=> new Date(s.startedAt) >= weekStart);
    const weekMin = weekSessions.reduce((a,s)=>a+(s.duration||0),0);
    const weekTasks = st.tasks.filter(t=>t.done && t.completedAt && new Date(t.completedAt)>=weekStart).length;
    html(`
      <section class="view insights">
        <div class="hero">
          <h1 data-i18n="insights.title">Insights</h1>
          <p class="muted" data-i18n="insights.sub">Deine Daten. Dein Fortschritt. Keine Scham, nur Klarheit.</p>
        </div>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-val">${st.streak.current}</div><div class="stat-label" data-i18n="insights.streak">Aktueller Streak</div></div>
          <div class="stat-card"><div class="stat-val">${st.streak.longest}</div><div class="stat-label" data-i18n="insights.longest">Längster Streak</div></div>
          <div class="stat-card"><div class="stat-val">${st.sessions.length}</div><div class="stat-label" data-i18n="insights.sessions">Sessions</div></div>
          <div class="stat-card"><div class="stat-val">${totalMin}</div><div class="stat-label" data-i18n="insights.minutes">Fokusminuten</div></div>
          <div class="stat-card"><div class="stat-val">${doneTasks}</div><div class="stat-label" data-i18n="insights.tasks">Erledigte Aufgaben</div></div>
          <div class="stat-card"><div class="stat-val">${st.wins.length}</div><div class="stat-label" data-i18n="insights.wins">Wins</div></div>
          <div class="stat-card"><div class="stat-val">Lv ${st.level}</div><div class="stat-label">Level (${st.xp} XP)</div></div>
          <div class="stat-card"><div class="stat-val">${st.badges.length}</div><div class="stat-label" data-i18n="insights.badges">Abzeichen</div></div>
          <div class="stat-card"><div class="stat-val">${habitStrength}%</div><div class="stat-label">Gewohnheits-Stärke (14T)</div></div>
        </div>

        <div class="card">
          <h3 data-i18n="insights.weekly">Wochenrückblick</h3>
          <div class="weekly-grid">
            <div><strong>${weekMin}</strong> Min Fokus</div>
            <div><strong>${weekSessions.length}</strong> Sessions</div>
            <div><strong>${weekTasks}</strong> Aufgaben erledigt</div>
            <div><strong>${st.wins.filter(w=>new Date(w.date)>=weekStart).length}</strong> Wins</div>
          </div>
          <div class="muted small">Methoden diese Woche: ${[...new Set(weekSessions.map(s=>s.method))].map(id=>window.methodById(id)?.icon).join(' ')||'—'}</div>
        </div>

        <div class="card">
          <h3>🔍 Pattern Report (Daten zu Einsicht)</h3>
          ${(() => {
            const sessions = st.sessions||[];
            if(sessions.length < 3) return '<p class="muted small">Noch zu wenig Daten. Nach 3+ Sessions erscheint hier dein Pattern Report.</p>';
            // day-of-week analysis
            const dayCounts = [0,0,0,0,0,0,0];
            const dayNames = ['So','Mo','Di','Mi','Do','Fr','Sa'];
            sessions.forEach(s=>{ if(s.startedAt){ const d=new Date(s.startedAt).getDay(); dayCounts[d]++; } });
            const maxDay = dayCounts.indexOf(Math.max(...dayCounts));
            // time-of-day analysis
            const hourCounts = {};
            sessions.forEach(s=>{ if(s.startedAt){ const h=new Date(s.startedAt).getHours(); hourCounts[h]=(hourCounts[h]||0)+1; } });
            const peakHour = Object.entries(hourCounts).sort((a,b)=>b[1]-a[1])[0];
            // method effectiveness
            const methodStats = {};
            sessions.forEach(s=>{
              if(!methodStats[s.method]) methodStats[s.method]={total:0, done:0};
              methodStats[s.method].total++;
              if(s.completed) methodStats[s.method].done++;
            });
            const bestMethod = Object.entries(methodStats).sort((a,b)=> (b[1].done/b[1].total)-(a[1].done/a[1].total))[0];
            const bestMethodName = bestMethod ? (window.methodById(bestMethod[0]) ? window.methodName(window.methodById(bestMethod[0])) : bestMethod[0]) : '—';
            const bestMethodRate = bestMethod ? Math.round(bestMethod[1].done/bestMethod[1].total*100) : 0;
            // mood correlation
            const moodSessions = sessions.filter(s=>s.moodBefore);
            const avgMood = moodSessions.length ? (moodSessions.reduce((a,s)=>a+s.moodBefore,0)/moodSessions.length).toFixed(1) : '—';
            const avgMoodAfter = moodSessions.filter(s=>s.moodAfter).length ? (moodSessions.filter(s=>s.moodAfter).reduce((a,s)=>a+s.moodAfter,0)/moodSessions.filter(s=>s.moodAfter).length).toFixed(1) : '—';
            // streak info
            const totalMin = sessions.reduce((a,s)=>a+(s.duration||0),0);
            return `
              <div class="pattern-grid">
                <div class="pattern-item"><strong>Peak-Tag:</strong> ${dayNames[maxDay]} (${dayCounts[maxDay]} Sessions)</div>
                <div class="pattern-item"><strong>Peak-Stunde:</strong> ${peakHour ? peakHour[0]+':00 Uhr' : '—'} (${peakHour ? peakHour[1] : 0}×)</div>
                <div class="pattern-item"><strong>Beste Methode:</strong> ${esc(bestMethodName)} (${bestMethodRate}% Abschluss)</div>
                <div class="pattern-item"><strong>Stimmung:</strong> Vor Session ${avgMood}/5 → Nach Session ${avgMoodAfter}/5</div>
                <div class="pattern-item"><strong>Gesamt:</strong> ${sessions.length} Sessions · ${totalMin} Min · ${st.tasks.filter(t=>t.done).length} Aufgaben erledigt</div>
              </div>
              <p class="muted small" style="margin-top:8px">Diese Muster werden genauer, je mehr Daten du sammelst. Weiter so!</p>
            `;
          })()}
        </div>

        <div class="card">
          <h3 data-i18n="insights.badges">Abzeichen</h3>
          <div class="badge-grid">
            ${badgeDefs().map(b=>{
              const unlocked = st.badges.includes(b.id);
              return `<div class="badge-item ${unlocked?'unlocked':'locked'}" title="${esc(t(b.key))}">
                <div class="badge-icon">${b.icon}</div>
                <div class="badge-name">${esc(t(b.key))}</div>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <h3>Letzte Sessions</h3>
          <ul class="session-list">
            ${st.sessions.slice(-10).reverse().map(s=>`
              <li><span>${window.methodById(s.method)?.icon||'🎯'}</span> ${esc(window.methodById(s.method)?methodName(window.methodById(s.method)):s.method)} · ${s.duration} min · ${new Date(s.startedAt).toLocaleString()}</li>
            `).join('') || '<li class="muted">Noch keine Sessions.</li>'}
          </ul>
        </div>

        <div class="card data-card">
          <button class="btn ghost" id="exportBtn" data-i18n="insights.export">Daten exportieren</button>
          <button class="btn ghost" id="importBtn" data-i18n="insights.import">Daten importieren</button>
          <button class="btn danger" id="resetBtn" data-i18n="insights.reset">Alles zurücksetzen</button>
          <textarea id="dataArea" rows="4" placeholder="JSON…"></textarea>
        </div>
      </section>
    `);
    document.getElementById('exportBtn').onclick = ()=>{
      const data = Store.export();
      document.getElementById('dataArea').value = data;
      // download
      const blob = new Blob([data], {type:'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href=url; a.download='focusforge-backup.json'; a.click();
      URL.revokeObjectURL(url);
      Store.update(s=>{ s.lastExportDate = new Date().toISOString(); });
      toast(t('msg.exported'));
    };
    document.getElementById('importBtn').onclick = ()=>{
      const val = document.getElementById('dataArea').value.trim();
      if(!val){ toast('⚠️'); return; }
      if(Store.import(val)){ toast(t('msg.imported')); insights(); }
      else toast('❌');
    };
    document.getElementById('resetBtn').onclick = ()=>{
      if(!confirm('Wirklich alles löschen?')) return;
      Store.reset(); toast(t('msg.reset')); location.reload();
    };
  }

  function badgeDefs(){
    return [
      {id:'firstSession', icon:'🌱', key:'badge.firstSession'},
      {id:'streak3', icon:'🔥', key:'badge.streak3'},
      {id:'streak7', icon:'🔥🔥', key:'badge.streak7'},
      {id:'tenTasks', icon:'✅', key:'badge.tenTasks'},
      {id:'hundredMin', icon:'⏱️', key:'badge.hundredMin'},
      {id:'nightOwl', icon:'🦉', key:'badge.nightOwl'},
      {id:'earlyBird', icon:'🐦', key:'badge.earlyBird'},
    ];
  }
  function checkBadges(){
    const s = Store.get();
    const unlock = (id)=>{ if(!s.badges.includes(id)){ s.badges.push(id); toast('🏅 '+t('badge.'+id.replace(/([A-Z])/g,'$1').toLowerCase? 'badge.'+id : 'badge.'+id)); Confetti.burst(); } };
    // simpler mapping
    const add = (id)=>{ if(!s.badges.includes(id)){ s.badges.push(id); toast('🏅 '+t('badge.'+id)); Confetti.burst(); } };
    if(s.sessions.length>=1) add('firstSession');
    if(s.streak.current>=3) add('streak3');
    if(s.streak.current>=7) add('streak7');
    const doneTasks = s.tasks.filter(t=>t.done).length;
    if(doneTasks>=10) add('tenTasks');
    const totalMin = s.sessions.reduce((a,x)=>a+(x.duration||0),0);
    if(totalMin>=100) add('hundredMin');
    const last = s.sessions[s.sessions.length-1];
    if(last){ const h=new Date(last.startedAt).getHours(); if(h>=22||h<4) add('nightOwl'); if(h>=5&&h<8) add('earlyBird'); }
    Store.set('badges', s.badges);
  }

  // ---------- Settings ----------
  function settings(){
    const st = Store.get();
    const s = st.settings;
    html(`
      <section class="view settings">
        <div class="hero"><h1 data-i18n="settings.title">Einstellungen</h1></div>
        <div class="card">
          <div class="setting-row">
            <label data-i18n="settings.lang">Sprache</label>
            <select id="setLang">
              <option value="de" ${st.lang==='de'?'selected':''}>Deutsch</option>
              <option value="en" ${st.lang==='en'?'selected':''}>English</option>
              <option value="es" ${st.lang==='es'?'selected':''}>Español</option>
            </select>
          </div>
          <div class="setting-row">
            <label data-i18n="settings.sound">Sound-Effekte</label>
            <input type="checkbox" id="setSound" ${s.sound?'checked':''} />
          </div>
          <div class="setting-row">
            <label data-i18n="settings.ambient">Umgebungsgeräusch</label>
            <select id="setAmbient">
              <option value="none" ${s.ambient==='none'?'selected':''}>${t('ambient.none')}</option>
              <option value="rain" ${s.ambient==='rain'?'selected':''}>${t('ambient.rain')}</option>
              <option value="brown" ${s.ambient==='brown'?'selected':''}>${t('ambient.brown')}</option>
              <option value="ocean" ${s.ambient==='ocean'?'selected':''}>${t('ambient.ocean')}</option>
            </select>
          </div>
          <div class="setting-row">
            <label data-i18n="settings.notifications">Erinnerungen</label>
            <input type="checkbox" id="setNotif" ${s.notifications?'checked':''} />
          </div>
          <div class="setting-row">
            <label data-i18n="settings.pomodoro">Pomodoro (Arbeit/Pause)</label>
            <input id="setPomoW" type="number" value="${s.pomodoroWork}" style="width:60px" /> / 
            <input id="setPomoB" type="number" value="${s.pomodoroBreak}" style="width:60px" />
          </div>
          <div class="setting-row">
            <label data-i18n="settings.reduced">Reduzierte Bewegung</label>
            <input type="checkbox" id="setReduced" ${s.reducedMotion?'checked':''} />
          </div>
          <div class="setting-row">
            <label>Theme</label>
            <select id="setTheme">
              <option value="dark" ${st.theme==='dark'?'selected':''}>Dark</option>
              <option value="light" ${st.theme==='light'?'selected':''}>Light</option>
            </select>
          </div>
          <div class="setting-row">
            <label>WhatsApp-Community Link</label>
            <input id="setWaLink" type="text" value="${esc(s.waGroupLink||'')}" placeholder="https://chat.whatsapp.com/..." style="min-width:240px" />
          </div>


          <div class="setting-row">
            <label>Tägliche Erinnerung (Uhrzeit)</label>
            <input id="setReminderTime" type="time" value="${esc(s.reminderTime||st.user.cueTime||'')}" />
          </div>
          <div class="setting-row">
            <label>Prokrastinations-Typ</label>
            <select id="setProfile">
              ${['perfectionist','overwhelmed','distracted','bored','fearful','energy'].map(p=>`<option value="${p}" ${st.user.profile===p?'selected':''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="setting-row">
            <label>Wochenziel</label>
            <input id="setGoal" type="text" value="${esc(st.user.goal||'')}" placeholder="Was willst du diese Woche erreichen?" style="min-width:240px" />
          </div>
          <div class="setting-row">
            <label>Telefon (WhatsApp-Opt-in)</label>
            <input id="setPhone" type="tel" value="${esc(st.user.phone||'')}" placeholder="+49 ..." />
          </div>
          <div class="setting-row" style="display:flex;align-items:center;gap:8px">
            <input id="setWaOptin" type="checkbox" ${st.user.waOptin?'checked':''} style="width:auto" />
            <label for="setWaOptin" style="margin:0">WhatsApp-Community beitreten</label>
          </div>
          <button class="btn primary" id="saveSettings">${t('common.save')}</button>
        </div>
        <div class="card">
          <h3 data-i18n="settings.data">Daten</h3>
          <button class="btn ghost" onclick="App.navigate('insights')">${t('insights.export')}</button>
        </div>
      </section>
    `);
    document.getElementById('saveSettings').onclick = ()=>{
      const lang = document.getElementById('setLang').value;
      Store.set('lang', lang);
      const theme = document.getElementById('setTheme').value;
      Store.set('theme', theme);
      document.documentElement.setAttribute('data-theme', theme);
      Store.update(s=>{
        s.settings.sound = document.getElementById('setSound').checked;
        if(s.settings.sound) s.settings.soundOptIn = true;
        s.settings.ambient = document.getElementById('setAmbient').value;
        s.settings.notifications = document.getElementById('setNotif').checked;
        s.settings.pomodoroWork = +document.getElementById('setPomoW').value||25;
        s.settings.pomodoroBreak = +document.getElementById('setPomoB').value||5;
        s.settings.reducedMotion = document.getElementById('setReduced').checked;
        s.settings.waGroupLink = document.getElementById('setWaLink').value.trim();
        s.settings.reminderTime = document.getElementById('setReminderTime').value.trim();

        s.user.profile = document.getElementById('setProfile').value;
        s.user.goal = document.getElementById('setGoal').value.trim();
        s.user.phone = document.getElementById('setPhone').value.trim();
        s.user.waOptin = document.getElementById('setWaOptin').checked;
        s.user.cueTime = s.settings.reminderTime;
      });
      if(document.getElementById('setNotif').checked) requestNotifPermission();
      applyI18n();
      toast(t('msg.saved'));
      updateTopbar();
    };
    document.getElementById('setLang').onchange = (e)=>{ Store.set('lang', e.target.value); applyI18n(); updateTopbar(); };
    document.getElementById('setTheme').onchange = (e)=>{ Store.set('theme', e.target.value); document.documentElement.setAttribute('data-theme', e.target.value); };
  }

  function requestNotifPermission(){
    if('Notification' in window && Notification.permission==='default'){
      Notification.requestPermission();
    }
  }

  // ---------- Mindset view ----------
  function mindset(){
    const st = Store.get();
    const today = todayKey();
    const todayEntry = (st.gratitude||[]).find(g=>g.date===today);
    const prompts = (st.lang==='en') ? [
      'What went well today?',
      'What are you grateful for right now?',
      'What did you learn from a recent mistake?',
      'What is one strength you used today?',
      'What would your best possible self do today?',
      'What are you looking forward to?'
    ] : [
      'Was ist heute gut gelaufen?',
      'Wofür bist du gerade dankbar?',
      'Was hast du aus einem Fehler gelernt?',
      'Welche Stärke hast du heute genutzt?',
      'Was würde dein bestmögliches Ich heute tun?',
      'Worauf freust du dich?'
    ];
    const prompt = prompts[new Date().getDate() % prompts.length];
    html(`
      <section class="view mindset">
        <div class="hero">
          <h1>🌱 Mindset & Dankbarkeit</h1>
          <p class="muted">Kleine tägliche Rituale, die den Blick verschieben – von dem, was fehlt, zu dem, was wirkt.</p>
        </div>
        <div class="card">
          <h3>Impuls des Tages</h3>
          <p class="muted" style="font-style:italic">„${esc(prompt)}"</p>
        </div>
        <div class="card" id="gratitudeAnchor">
          <h3>Dankbarkeits-Journal (heute)</h3>
          ${todayEntry ? `
            <ul class="wins-list">${todayEntry.items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>
            ${(todayEntry.releases||(todayEntry.release?[todayEntry.release]:[])).map(r=>`<p class="muted small" style="margin-top:6px">💬 Losgeworden: „${esc(r)}"</p>`).join('')}
            <p class="muted small">Gespeichert. Morgen ein neuer Eintrag.</p>
            <button class="add-thought-btn" id="addThoughtBtn">＋ Noch einen Gedanken ergänzen</button>
            <div id="addThoughtBox" style="display:none;margin-top:8px">
              <div class="row">
                <input id="addThoughtInput" type="text" placeholder="Was geht dir noch durch den Kopf?" style="flex:1" />
                <button class="btn small" id="addThoughtSave">＋</button>
              </div>
            </div>
          ` : `
            <p class="muted small">3 Dinge, die heute gut gelaufen sind:</p>
            <input id="g1" type="text" placeholder="1." />
            <input id="g2" type="text" placeholder="2." style="margin-top:8px" />
            <input id="g3" type="text" placeholder="3." style="margin-top:8px" />
            <div class="release-block">
              <p class="muted small" style="margin-top:12px">💬 Was musst du dir JETZT von der Seele reden? (optional)</p>
              <input id="gRelease" type="text" placeholder="Ein Gedanke reicht …" />
            </div>
            <div class="row" style="margin-top:12px">
              <button class="btn primary" id="saveGratitude">Speichern</button>
              <button class="btn ghost small" id="gratitudeNothing">Nichts</button>
            </div>
          `}
          <div class="chain-row">
            <button class="btn ghost small" id="chainGoals">→ Meine Ziele</button>
            <button class="btn primary small" id="chainFocus">→ 5 Min. Fokus</button>
          </div>
        </div>
        <div class="card">
          <h3>Identität</h3>
          <p>Du bist jemand, der <strong>anfängt</strong> und <strong>dankbar ist</strong>. ${st.sessions.length} Sessions, ${st.wins.length} Wins.</p>
        </div>
        <div class="card">
          <h3>Letzte Einträge</h3>
          <ul class="wins-list">
            ${(st.gratitude||[]).slice(-7).reverse().map(g=>`<li><strong>${g.date}</strong>: ${g.items.join(', ')}</li>`).join('') || '<li class="muted">Noch keine Einträge.</li>'}
          </ul>
        </div>

        <div class="card">
          <h3>🌱 Weiter das Mindset entwickeln</h3>
          <p class="muted small">Was beschäftigt dich am meisten? Wähle die Themen, die für dich relevant sind. (Multiple-Choice)</p>
          <div class="mindset-topics">
            ${['Selbstwert & Selbstvertrauen','Angst & Sorgen','Perfektionismus','Prokrastination (Mindset)','Beziehungen & Einsamkeit','Sinn & Lebenszweck','Stress & Burnout','Selbstkritik / Innerer Kritiker','Grenzen setzen','Selbstmitgefühl','Emotionale Regulation','Wachstum & Entwicklung'].map(topic=>`
              <label class="topic-chip ${ (st.user.mindsetTopics||[]).includes(topic)?'selected':'' }">
                <input type="checkbox" value="${esc(topic)}" ${ (st.user.mindsetTopics||[]).includes(topic)?'checked':'' } style="display:none" />
                ${esc(topic)}
              </label>
            `).join('')}
          </div>
          <button class="btn primary small" id="saveTopics" style="margin-top:12px">Themen speichern</button>
          <p class="muted small" style="margin-top:8px">Basierend auf deiner Auswahl schlagen wir dir passende Methoden und Selbsttests vor.</p>
        </div>

        ${(() => {
          const topics = st.user.mindsetTopics||[];
          if(!topics.length) return '';
          const BRIDGES = {
            'Selbstwert & Selbstvertrauen': { why:'Geringer Selbstwert lässt dich Erfolge nicht sehen – und neue Schritte zu groß wirken.', how:'Dankbarkeit + kleine Wins machen Fortschritt sichtbar. Dein Gehirn lernt: „Ich wirke."', tools:[['Dankbarkeits-Journal','mindset'],['Wins-Journal','method'],['Tagebuch','diary'],['Selbstwert-Test','selftests']] },
            'Angst & Sorgen': { why:'Sorgen kreisen, weil sie keinen Ort haben. Unausgesprochene Angst wirkt größer als sie ist.', how:'Raus aus dem Kopf, rein ins Papier – dann wird aus Sorge ein konkreter nächster Schritt.', tools:[['Ablenkungs-Parkplatz','focus'],['Tagebuch','diary'],['Angst-Test','selftests'],['Atem-Anker','method']] },
            'Perfektionismus': { why:'Perfektionismus ist oft maskierte Angst vor Ablehnung. Er lässt dich nicht anfangen.', how:'„Fertig > perfekt" + Selbstmitgefühl senken die Einstiegshürde.', tools:[['Done > Perfect','method'],['Permission Slip','method'],['Schattenarbeit','shadow'],['Perfektionismus-Test','selftests']] },
            'Prokrastination (Mindset)': { why:'Der Engpass ist nicht Zeit, sondern der erste Schritt – und das Gefühl dahinter.', how:'5-Minuten-Regel + Implementation Intention + Energy Audit:', tools:[['5-Minuten-Regel','focus'],['Implementierungs-Intention','method'],['Energie-Audit','method'],['Fokus-Session','focus']] },
            'Beziehungen & Einsamkeit': { why:'Verbindung ist kein Zufall, sondern eine Gewohnheit – sie braucht kleine, regelmäßige Signale.', how:'Beziehungs-Journal + soziale Batterie machen connection sichtbar und machbar.', tools:[['Beziehungen','relationships'],['Dankbarkeits-Journal','mindset'],['Bindungsstil-Test','selftests']] },
            'Sinn & Lebenszweck': { why:'Sinn entsteht nicht beim Nachdenken, sondern beim Handeln, das zu dir passt.', how:'Werte-Klarheit + Five Questions + Dankbarkeit zeigen, was wirklich trägt.', tools:[['Warum & Werte','method'],['Dankbarkeits-Journal','mindset'],['Five Questions (Gateway)','gateway'],['Tagebuch','diary']] },
            'Stress & Burnout': { why:'Stress wird oft erst bemerkt, wenn der Körper schon "Nein" sagt.', how:'Frühwarnsystem: Mood-Scale, Schlaf-Tracker und Stress-Test machen Muster sichtbar.', tools:[['Schlaf-Tracker','health'],['Stress-Test','selftests'],['Tagebuch','diary'],['Atem-Anker','method']] },
            'Selbstkritik / Innerer Kritiker': { why:'Der innere Kritiker gilt oft als Motivator – er ist meistens ein alter Schutzmechanismus.', how:'Schattenarbeit + Selbstmitgefühl verwandeln die Stimme von „Du musst" zu „Du darfst".', tools:[['Schatten-Dialog','shadow'],['Permission Slip','method'],['Selbstwert-Test','selftests'],['Dankbarkeits-Journal','mindset']] },
            'Grenzen setzen': { why:'Ohne Grenzen wird Energie zum Geschenk an andere – und du bleibst als letzter übrig.', how:'Kleine Neins + NVC-Übungen + Beziehungs-Journal trainieren die Grenze.', tools:[['Schattenarbeit','shadow'],['Kommunikations-Übungen','relationships'],['Beziehungen','relationships'],['Resilienz-Test','selftests']] },
            'Selbstmitgefühl': { why:'Selbstmitgefühl ist kein „Weich sein" – es ist die Grundlage für echte Veränderung.', how:'Schuld-Spirale durchbrechen: Verpassen zulassen, Schutz-Tag, sanfter Comeback.', tools:[['Schattenarbeit','shadow'],['Schutz-Tag (Home)','home'],['Schlaf-Tracker','health'],['Selbstwert-Test','selftests']] },
            'Emotionale Regulation': { why:'Gefühle sind Gäste. Wer sie bekämpft, verstärkt sie – wer sie benennt, beruhigt sie.', how:'Mood-Scale + Mood-after-Session + Atem-Anker bauen einen Kanal statt eines Staus.', tools:[['Mood-Scale (Home)','home'],['Fokus-Session','focus'],['Atem-Anker','method'],['Achtsamkeits-Test','selftests']] },
            'Wachstum & Entwicklung': { why:'Wachstum fühlt sich oft zu langsam an, weil wir den Fortschritt nicht sehen.', how:'Pattern Report + Gewohnheits-Stärke + Habits machen den Millimeter sichtbar.', tools:[['Pattern Report','insights'],['Gewohnheits-Stärke','home'],['Habit Tracker','habits'],['Tagebuch','diary']] }
          };
          return `<div class="card bridge-card">
            <h3>🌉 Deine Logikbrücken (aus deiner Auswahl)</h3>
            <p class="muted small">Für jedes gewählte Thema: warum es hängt, was hilft – und wo du direkt ansetzen kannst.</p>
            ${topics.map(tp=>{
              const b = BRIDGES[tp]; if(!b) return '';
              return `<div class="bridge-item">
                <div class="bridge-topic">${esc(tp)}</div>
                <div class="bridge-row"><span class="bridge-tag">WARUM</span><span>${esc(b.why)}</span></div>
                <div class="bridge-row"><span class="bridge-tag">WIE</span><span>${esc(b.how)}</span></div>
                <div class="bridge-tools">${b.tools.map(([name,view])=>`<button class="bridge-tool" data-view="${view}">${esc(name)} →</button>`).join('')}</div>
              </div>`;
            }).join('')}
          </div>`;
        })()}

        <div class="card" style="background:linear-gradient(135deg,#2a1a3e,var(--card));border-color:#a78bfa">
          <h3>📋 Selbsttests (Selbsterkenntnis)</h3>
          <p class="muted small">Coaching-orientierte Selbsttests – keine medizinische Beratung. Sie helfen dir, dich selbst besser zu verstehen.</p>
          <button class="btn primary small" onclick="App.navigate('selftests')" style="margin-top:8px">Zu den Selbsttests →</button>
        </div>

        <p class="muted small" style="text-align:center;margin-top:16px">Bei Fragen oder Unterstützung: <a href="mailto:brotjohn@proton.me" style="color:var(--accent)">brotjohn@proton.me</a> · WhatsApp: 01738561859</p>
      </section>
    `);
    const saveGratitudeWithRelease = (release)=>{
      const g1=document.getElementById('g1'), g2=document.getElementById('g2'), g3=document.getElementById('g3');
      const items = [g1?.value, g2?.value, g3?.value].map(x=>(x||'').trim()).filter(Boolean);
      let rel = (release===undefined) ? ((document.getElementById('gRelease')?.value)||'').trim() : release;
      if(items.length===0 && rel===undefined){ toast('⚠️'); return; }
      if(items.length===0 && rel==='') rel = 'Nichts – und das ist okay';
      Store.update(s=>{
        if(!s.gratitude) s.gratitude=[];
        s.gratitude = s.gratitude.filter(g=>g.date!==today);
        s.gratitude.push({date:today, items, prompt, release:rel||null});
        s.xp += 3; recalcLevel(s);
        s.wins.push({id:Date.now(), text:'Dankbarkeit geloggt', date:new Date().toISOString()});
      });
      AudioFX.success(); Confetti.burst();
      toast('💙 Gespeichert');
      mindset();
    };
    document.getElementById('addThoughtBtn')?.addEventListener('click', ()=>{
      const box = document.getElementById('addThoughtBox');
      box.style.display = box.style.display==='none'?'block':'none';
      if(box.style.display==='block') document.getElementById('addThoughtInput')?.focus();
    });
    document.getElementById('addThoughtSave')?.addEventListener('click', ()=>{
      const text = (document.getElementById('addThoughtInput')?.value||'').trim();
      if(!text){ toast('⚠️'); return; }
      Store.update(s=>{
        const g = (s.gratitude||[]).find(x=>x.date===today);
        if(!g) return;
        g.releases = g.releases || (g.release ? [g.release] : []);
        g.releases.push(text);
      });
      AudioFX.success();
      toast('💙 Gedanke abgelegt');
      mindset();
    });
    document.getElementById('saveGratitude')?.addEventListener('click', ()=> saveGratitudeWithRelease());
    document.getElementById('gratitudeNothing')?.addEventListener('click', ()=> saveGratitudeWithRelease(''));
    document.getElementById('chainGoals')?.addEventListener('click', ()=>{ App.navigate('goals'); });
    document.getElementById('chainFocus')?.addEventListener('click', ()=>{
      Store.set('_pendingFocus', { method:'fivemin', taskId:null, duration:5 });
      App.navigate('focus');
    });
    // topic chip selection
    document.querySelectorAll('.topic-chip').forEach(chip=>{
      chip.addEventListener('click', ()=>{
        const cb = chip.querySelector('input');
        cb.checked = !cb.checked;
        chip.classList.toggle('selected', cb.checked);
      });
    });
    document.getElementById('saveTopics')?.addEventListener('click', ()=>{
      const selected = [];
      document.querySelectorAll('.topic-chip input:checked').forEach(cb=> selected.push(cb.value));
      Store.update(s=>{ s.user.mindsetTopics = selected; });
      AudioFX.success();
      toast('🌱 Themen gespeichert');
      mindset(); // re-render -> bridges expand immediately
    });
    document.querySelectorAll('.bridge-tool').forEach(b=>{
      b.addEventListener('click', ()=>{
        AudioFX.click();
        App.navigate(b.dataset.view);
        if(b.textContent.includes('Dankbarkeits-Journal')) setTimeout(()=> document.getElementById('gratitudeAnchor')?.scrollIntoView({behavior:'smooth', block:'start'}), 80);
      });
    });
  }

  // ---------- Diary view (Tagebuch) ----------
  function diary(){
    const st = Store.get();
    const today = todayKey();
    const now = new Date();
    const dateStr = now.toLocaleDateString('de-DE', { weekday:'long', day:'2-digit', month:'long', year:'numeric' });
    const timeStr = now.toLocaleTimeString('de-DE', { hour:'2-digit', minute:'2-digit' });
    // mood options (WhatsApp-style feelings/properties)
    const moods = [
      {e:'😄',l:'Freude'},{e:'😊',l:'Zufrieden'},{e:'😌',l:'Entspannt'},{e:'😍',l:'Verliebt'},{e:'🤩',l:'Begeistert'},{e:'😎',l:'Cool'},{e:'🥰',l:'Dankbar'},{e:'😇',l:'Friedlich'},{e:'🙏',l:'Demütig'},{e:'💪',l:'Stolz'},
      {e:'😔',l:'Traurig'},{e:'😢',l:'Niedergeschlagen'},{e:'😟',l:'Besorgt'},{e:'😰',l:'Ängstlich'},{e:'😤',l:'Frustriert'},{e:'😠',l:'Wütend'},{e:'😒',l:'Genervt'},{e:'🤯',l:'Überfordert'},{e:'😴',l:'Müde'},{e:'🥱',l:'Erschöpft'},
      {e:'🤔',l:'Nachdenklich'},{e:'😐',l:'Neutral'},{e:'😶',l:'Leer'},{e:'🫠',l:'Schmelzend'},{e:'🤪',l:'Verrückt'},{e:'🥳',l:'Feiernd'},{e:'🫶',l:'Geliebt'},{e:'😮',l:'Überrascht'},{e:'🤫',l:'Still'},{e:'🌅',l:'Hoffnungsvoll'}
    ];
    const todayEntry = (st.journal||[]).find(j=>j.date===today);
    const selectedMood = todayEntry ? todayEntry.mood : null;
    // calendar (current month)
    const y = now.getFullYear(), m = now.getMonth();
    const firstDay = new Date(y, m, 1);
    const lastDay = new Date(y, m+1, 0).getDate();
    // monday-first offset
    let startOffset = (firstDay.getDay()+6)%7;
    const entryDays = new Set();
    (st.journal||[]).forEach(j=>{ if(j.date && j.date.startsWith(`${y}-${String(m+1).padStart(2,'0')}`)) entryDays.add(+j.date.slice(-2)); });
    (st.gratitude||[]).forEach(g=>{ if(g.date && g.date.startsWith(`${y}-${String(m+1).padStart(2,'0')}`)) entryDays.add(+g.date.slice(-2)); });
    let calCells = '';
    for(let i=0;i<startOffset;i++) calCells += '<div class="cal-cell empty"></div>';
    for(let d=1; d<=lastDay; d++){
      const isToday = d===now.getDate();
      const hasEntry = entryDays.has(d);
      const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      calCells += `<div class="cal-cell ${isToday?'today':''} ${hasEntry?'has-entry':''}" data-date="${dateStr}" style="cursor:pointer">${d}</div>`;
    }
    // unified timeline
    const dates = new Set();
    (st.gratitude||[]).forEach(g=>dates.add(g.date));
    (st.journal||[]).forEach(j=>dates.add(j.date));
    (st.wins||[]).forEach(w=>dates.add((w.date||'').slice(0,10)));
    (st.sessions||[]).forEach(s=>{ if(s.startedAt) dates.add(s.startedAt.slice(0,10)); });
    const sortedDates = [...dates].filter(Boolean).sort().reverse().slice(0,14);
    html(`
      <section class="view diary">
        <div class="hero">
          <h1>📓 Tagebuch</h1>
          <p class="muted">Tagebuch: Dankbarkeit, Wins, Sessions und freie Gedanken an einem Ort.</p>
        </div>
        <div class="card diary-header-card">
          <div class="diary-date">Heute ist der ${esc(dateStr)}</div>
          <div class="diary-time">🕐 ${esc(timeStr)} Uhr</div>
          <div class="calendar">
            <div class="cal-title">${now.toLocaleDateString('de-DE',{month:'long',year:'numeric'})}</div>
            <div class="cal-grid">
              <div class="cal-hdr">Mo</div><div class="cal-hdr">Di</div><div class="cal-hdr">Mi</div><div class="cal-hdr">Do</div><div class="cal-hdr">Fr</div><div class="cal-hdr">Sa</div><div class="cal-hdr">So</div>
              ${calCells}
            </div>
          </div>
        </div>
        <div class="card">
          <h3>Wie fühlst du dich? (${moods.length} Lagen)</h3>
          <div class="mood-grid">
            ${moods.map((mo,i)=>`<button class="mood-tile ${selectedMood===mo.e?'selected':''}" data-mood="${esc(mo.e)}" title="${esc(mo.l)}">${mo.e}<span class="mood-label">${esc(mo.l)}</span></button>`).join('')}
          </div>
        </div>
        <div class="card">
          <h3>Heutige Fragen (3 von 50)</h3>
          <p class="muted small" style="margin-bottom:8px">Drei zufällige Fragen für heute. Antworten werden gespeichert.</p>
          ${(() => {
            const pool = [
              'Wofür hattest du heute am meisten Grund dankbar zu sein?',
              'Hast du deine Gesundheitsziele erreicht?',
              'Bist du zufrieden mit der sozialen Komponente deines Tages?',
              'Was hat dich heute überrascht?',
              'Was würdest du heute anders machen?',
              'Welche Stärke hast du heute genutzt?',
              'Was hat dir heute Energie gegeben?',
              'Was hat dir heute Energie genommen?',
              'Wann warst du heute im Flow?',
              'Was hast du heute gelernt?',
              'Wem hast du heute geholfen?',
              'Wer hat dir heute geholfen?',
              'Was war dein größter Erfolg heute?',
              'Was war deine größte Herausforderung heute?',
              'Hast du heute etwas für deine Gesundheit getan?',
              'Hast du heute genug Wasser getrunken?',
              'Hast du heute genug geschlafen?',
              'Hast du heute jemanden angelächelt?',
              'Was hat dich heute zum Lachen gebracht?',
              'Was hat dich heute traurig gemacht?',
              'Was hat dich heute wütend gemacht?',
              'Was hast du heute aufgeschoben und warum?',
              'Was hast du heute erledigt, worauf du stolz bist?',
              'Was ist heute gut gelaufen, das du nicht erwartet hast?',
              'Was war heute dein "One Thing"?',
              'Hast du heute deine Prioritäten respektiert?',
              'Was hast du heute für jemand anderen getan?',
              'Was hast du heute für dich selbst getan?',
              'Wie war deine Stimmung heute im Vergleich zu gestern?',
              'Was brauchst du morgen, um gut zu starten?',
              'Was war heute dein Moment der Stille?',
              'Hast du heute etwas Neues ausprobiert?',
              'Was würdest du einem Freund über heute erzählen?',
              'Was hat dich heute inspiriert?',
              'Was hast du heute losgelassen?',
              'Was möchtest du morgen loslassen?',
              'Was war heute dein größter "Aha"-Moment?',
              'Hast du heute deine Grenzen respektiert?',
              'Was hat dich heute geerdet?',
              'Was hat dich heute aus der Bahn geworfen?',
              'Wie hast du heute mit Stress umgegangen?',
              'Was war heute dein liebster Moment?',
              'Was hast du heute verschoben, das du morgen angehen willst?',
              'Was war heute dein "Warum"?',
              'Hast du heute jemandem zugehört?',
              'Was hat dich heute motiviert?',
              'Was hat dich heute demotiviert?',
              'Was war heute deine größte Erkenntnis?',
              'Was nimmst du von heute mit in morgen?'
            ];
            // seeded random based on date
            let seed = 0;
            for(let i=0;i<today.length;i++) seed += today.charCodeAt(i);
            const shuffled = [...pool].sort((a,b) => {
              const ha = (seed * 31 + a.charCodeAt(0)) % pool.length;
              const hb = (seed * 31 + b.charCodeAt(0)) % pool.length;
              return ha - hb;
            });
            const selected = shuffled.slice(0,3);
            const answers = st.diaryAnswers || {};
            const todayAnswers = answers[today] || {};
            return selected.map((q,qi)=>`
              <div class="diary-question">
                <p class="dq-text">${esc(q)}</p>
                <textarea class="dq-answer" data-q="${qi}" rows="2" placeholder="Deine Antwort…">${esc(todayAnswers[qi]||'')}</textarea>
              </div>
            `).join('');
          })()}
          <button class="btn primary small" id="saveDiaryAnswers" style="margin-top:8px">Antworten speichern</button>
        </div>

        <div class="card">
          <h3>Heutiger Eintrag</h3>
          <textarea id="journalText" rows="3" placeholder="Was beschäftigt dich heute?">${esc((st.journal||[]).find(j=>j.date===today)?.text||'')}</textarea>
          <button class="btn primary" id="saveJournal" style="margin-top:12px">Speichern</button>
        </div>
        ${sortedDates.map(d=>{
          const g = (st.gratitude||[]).find(x=>x.date===d);
          const j = (st.journal||[]).find(x=>x.date===d);
          const dayWins = (st.wins||[]).filter(w=> (w.date||'').slice(0,10)===d);
          const daySessions = (st.sessions||[]).filter(s=> s.startedAt && s.startedAt.slice(0,10)===d);
          const dayMin = daySessions.reduce((a,s)=>a+(s.duration||0),0);
          return `
          <div class="card diary-day">
            <h3>${d}${d===today?' (heute)':''}</h3>
            ${j?`<p class="diary-text">${j.mood?`<span class="mood-emoji">${esc(j.mood)}</span> `:''}${esc(j.text)}</p>`:''}
            ${g?`<div class="muted small">💙 Dankbar: ${g.items.map(esc).join(', ')}</div>`:''}
            ${dayWins.length?`<div class="muted small">🏆 ${dayWins.map(w=>esc(w.text)).join(' · ')}</div>`:''}
            ${daySessions.length?`<div class="muted small">🎯 ${daySessions.length} Sessions · ${dayMin} Min</div>`:''}
          </div>`;
        }).join('') || '<div class="empty muted">Noch keine Einträge. Fang heute an.</div>'}
      </section>
    `);
    // mood selection state
    let chosenMood = selectedMood;
    document.querySelectorAll('.mood-tile').forEach(b=>{
      b.addEventListener('click', ()=>{
        document.querySelectorAll('.mood-tile').forEach(x=>x.classList.remove('selected'));
        b.classList.add('selected');
        chosenMood = b.dataset.mood;
      });
    });
    // calendar day click -> show that day's entries
    document.querySelectorAll('.cal-cell[data-date]').forEach(cell=>{
      cell.addEventListener('click', ()=>{
        const d = cell.dataset.date;
        if(!d) return;
        const g = (st.gratitude||[]).find(x=>x.date===d);
        const j = (st.journal||[]).find(x=>x.date===d);
        const dayWins = (st.wins||[]).filter(w=> (w.date||'').slice(0,10)===d);
        const daySessions = (st.sessions||[]).filter(s=> s.startedAt && s.startedAt.slice(0,10)===d);
        const dayMin = daySessions.reduce((a,s)=>a+(s.duration||0),0);
        const a = (st.diaryAnswers||{})[d]||{};
        let html = `<h3>${d}</h3>`;
        if(j) html += `<p>${esc(j.mood||'')} ${esc(j.text)}</p>`;
        if(g) html += `<p class="muted small">💙 Dankbar: ${g.items.map(esc).join(', ')}</p>`;
        if(dayWins.length) html += `<p class="muted small">🏆 ${dayWins.map(w=>esc(w.text)).join(' · ')}</p>`;
        if(daySessions.length) html += `<p class="muted small">🎯 ${daySessions.length} Sessions · ${dayMin} Min</p>`;
        const ansEntries = Object.entries(a);
        if(ansEntries.length) html += `<div class="muted small">${ansEntries.map(([k,v])=>`<div>• ${esc(v)}</div>`).join('')}</div>`;
        if(!j && !g && !dayWins.length && !daySessions.length && !ansEntries.length) html += '<p class="muted small">Keine Einträge an diesem Tag.</p>';
        // show in modal
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `<div class="modal"><button class="btn ghost small" id="calClose" style="float:right">✕</button>${html}</div>`;
        document.body.appendChild(overlay);
        document.getElementById('calClose')?.addEventListener('click', ()=>overlay.remove());
        overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.remove(); });
      });
    });

    document.getElementById('saveJournal')?.addEventListener('click', ()=>{
      const text = document.getElementById('journalText').value.trim();
      Store.update(s=>{
        if(!s.journal) s.journal=[];
        s.journal = s.journal.filter(j=>j.date!==today);
        if(text || chosenMood) s.journal.push({date:today, text, mood: chosenMood});
        s.xp += 2; recalcLevel(s);
      });
      AudioFX.success();
      toast('📓 Gespeichert');
      diary();
    });
    document.getElementById('saveDiaryAnswers')?.addEventListener('click', ()=>{
      const answers = {};
      document.querySelectorAll('.dq-answer').forEach(ta=>{
        answers[ta.dataset.q] = ta.value.trim();
      });
      Store.update(s=>{
        if(!s.diaryAnswers) s.diaryAnswers={};
        s.diaryAnswers[today] = answers;
        s.xp += 3; recalcLevel(s);
      });
      AudioFX.success();
      toast('✅ Antworten gespeichert');
    });
  }

  // ---------- Health view (Großpunkt 3) ----------
  function health(){
    const st = Store.get();
    const goals = [
      {id:'alltag', icon:'🌅', name:'Gesunder Alltag & Routinen', desc:'Morgenroutine, Schlaf, Bewegungspausen, Bildschirmfreie Zeit, Hydration, Sonnenlicht.'},
      {id:'training', icon:'❤️', name:'Gesundheitstraining & Herz', desc:'Herzfrequenz-Zonen, Ausdauer, Kraft, Mobilität, Atemtraining, Erholung.'},
      {id:'ernaehrung', icon:'🥗', name:'Gesunde Ernährung / Konsum', desc:'Mahlzeiten-Struktur, Hydration, Zucker-Bewusstsein, Alkohol-Bewusstsein, Fasten.'}
    ];
    const selected = st.user.healthGoal;
    const alltagEx = ['Morgenroutine (10 Min.)','Schlafroutine (feste Zeit)','Bewegungspause (2 Min. alle 60 Min.)','Bildschirmfreie Stunde vor dem Schlaf','2L Wasser am Tag','15 Min. Tageslicht am Morgen'];
    const trainingEx = ['Zone-2-Cardio (20 Min.)','Ganzkörper-Kraft (15 Min.)','Mobilität (5 Min.)','Box Breathing (4-4-4-4)','Erholungstag (kein Training)'];
    const ernaehrungEx = ['3 Mahlzeiten (kein Snacking)','2L Wasser','Zucker-Bewusstsein (Etiketten lesen)','Alkohol-Bewusstsein (Zähler)','Intermittierendes Fasten (optional)'];
    const exMap = {alltag:alltagEx, training:trainingEx, ernaehrung:ernaehrungEx};
    const ex = selected ? (exMap[selected]||[]) : [];
    const gCount = (st.gratitude||[]).length;
    const sCount = (st.sessions||[]).length;
    const baseBuilt = gCount>0 && sCount>0;
    const BODY_Q = [
      {k:'schlaf', label:'Wie ist dein Schlaf gerade?'},
      {k:'energie', label:'Wie ist deine Tagesenergie?'},
      {k:'bewegung', label:'Bewegt sich dein Körper genug?'},
      {k:'essen', label:'Fühlt sich dein Essen stimmig an?'},
      {k:'stress', label:'Nimmt dir Stress gerade Energie?'},
      {k:'atmen', label:'Atmest du gerade eher flach oder tief?'}
    ];
    html(`
      <section class="view health">
        <div class="hero">
          <h1>💚 Gesundheit</h1>
          <p class="muted">Großpunkt 3: Gesunder Alltag, Training & Herz, Ernährung.</p>
        </div>
        ${baseBuilt ? `<div class="card framework-card">
          <div class="dm-eyebrow">DAS MAINFRAMEWORK</div>
          <h3>Dankbarkeit verändert das Nervensystem. Klarheit folgt. Gesundheit ist das Ergebnis – nicht die Aufgabe.</h3>
          <p class="muted small">Du hast schon ${gCount} ${gCount===1?'Dankbarkeitseintrag':'Dankbarkeitseinträge'} und ${sCount} ${sCount===1?'Session':'Sessions'} für dich gemacht. Das kann deiner Gesundheit helfen – bevor du hier irgendwas tracken musstest. Micromanagement ist optional. Ein Anfang ist schon da.</p>
        </div>` : `<div class="card"><p class="muted small">Starte mit Dankbarkeit und einer Fokus-Session. Danach zeigt sich hier, was dein Nervensystem schon getan hat.</p></div>`}
        <div class="card">
          <h3>Dein Gesundheitsziel</h3>
          <p class="muted small">Wähle einen Schwerpunkt (du kannst ihn später ändern).</p>
          <div class="health-goal-grid">
            ${goals.map(g=>`
              <button class="health-goal-btn ${selected===g.id?'selected':''}" data-goal="${g.id}">
                <div class="hg-icon">${g.icon}</div>
                <div class="hg-name">${esc(g.name)}</div>
                <div class="hg-desc">${esc(g.desc)}</div>
              </button>
            `).join('')}
          </div>
        </div>
        ${selected ? `
        <div class="card">
          <h3>Übungen: ${esc(goals.find(g=>g.id===selected).name)}</h3>
          <ul class="health-ex-list">
            ${ex.map(e=>`<li><label><input type="checkbox" /> ${esc(e)}</label></li>`).join('')}
          </ul>
          <p class="muted small">Hake ab, was du heute gemacht hast. (Lokal gespeichert, keine Bewertung.)</p>
        </div>
        ` : '<div class="card"><p class="muted">Wähle oben ein Ziel, um Übungen zu sehen.</p></div>'}

        <div class="card">
          <h3>😴 Schlaf-Tracker</h3>
          <p class="muted small">Logge deinen Schlaf. Muster erkennen, Qualität verbessern.</p>
          <div class="row" style="margin-top:8px">
            <div class="field" style="flex:1"><label>Schlafenszeit</label><input id="sleepBed" type="time" value="${esc((st.sleepLog||[]).find(s=>s.date===todayKey())?.bed||'')}" /></div>
            <div class="field" style="flex:1"><label>Aufwachzeit</label><input id="sleepWake" type="time" value="${esc((st.sleepLog||[]).find(s=>s.date===todayKey())?.wake||'')}" /></div>
          </div>
          <div class="field">
            <label>Schlafqualität (1-5)</label>
            <div class="emoji-scale" id="sleepQuality">
              ${['😫','😕','😐','🙂','😄'].map((e,i)=>`<button class="scale-btn ${((st.sleepLog||[]).find(s=>s.date===todayKey())?.quality===(i+1))?'selected':''}" data-q="${i+1}">${e}</button>`).join('')}
            </div>
          </div>
          <button class="btn primary small" id="saveSleep">Speichern</button>
          <div class="muted small" style="margin-top:8px">Durchschnitt: ${(() => { const logs=(st.sleepLog||[]).slice(-7); if(!logs.length) return '—'; const avg=logs.reduce((a,s)=>a+(s.quality||0),0)/logs.length; return avg.toFixed(1)+' / 5'; })()}</div>
        </div>

        <div class="card">
          <h3>💧 Hydration-Tracker</h3>
          <p class="muted small">Ziel: 2 Liter pro Tag. Tippe auf + für jedes Glas (250ml).</p>
          <div style="display:flex;align-items:center;gap:12px;margin-top:8px">
            <button class="btn ghost" id="hydMinus">−</button>
            <div class="stat-val" id="hydCount">${(st.hydration||[]).find(h=>h.date===todayKey())?.glasses||0}</div>
            <button class="btn primary" id="hydPlus">+</button>
            <span class="muted small">Gläser (250ml)</span>
          </div>
          <div class="js-bar" style="margin-top:8px"><div class="js-fill" id="hydBar" style="width:${Math.min(100,((st.hydration||[]).find(h=>h.date===todayKey())?.glasses||0)/8*100)}%"></div></div>
        </div>

        <div class="card">
          <h3>🏃 Bewegungs-Reminder</h3>
          <p class="muted small">Mikro-Bewegungen alle 60 Minuten. Hake ab, was du heute gemacht hast.</p>
          <ul class="health-ex-list">
            ${['2 Min. Dehnen','10 Kniebeugen','1 Min. Atemübung (Box Breathing)','10 Min. Spaziergang','Schulter/Nacken lockern','Augen entspannen (20-20-20)'].map(e=>`<li><label><input type="checkbox" class="move-check" data-move="${esc(e)}" ${((st.movementLog||[]).find(m=>m.date===todayKey())?.moves||[]).includes(e)?'checked':''} /> ${esc(e)}</label></li>`).join('')}
          </ul>
          <p class="muted small" style="margin-top:8px">Bewegung ist keine Strafe – sie ist ein Geschenk an deinen Körper.</p>
        </div>
        <div class="card resource-card">
          <h3>🗺️ Experten-Ressourcen (kuratiert)</h3>
          <p class="muted small">Keine Werbung, keine Affiliates, kein Tracking. Nur Quellen, die etwas beitragen – fachlich prüfbar.</p>
          <div class="resource-list">
            ${(window.FF_RESOURCES||[]).map(r=>`
              <a class="resource-item" href="${esc(r.url)}" target="_blank" rel="noopener">
                <div class="resource-head"><strong>${esc(r.name)}</strong><span class="tag">${esc(r.area)}</span></div>
                <p class="resource-when">${esc(r.when)}</p>
                <p class="muted small">${esc(r.note)}</p>
              </a>
            `).join('')}
          </div>
        </div>
        <div class="card body-check-card">
          <h3>🫱 Körper-Check (freiwillig)</h3>
          <p class="muted small">Gibt es etwas, das dir gerade Energie nimmt? Kein Test, keine Diagnose – nur ein Spiegel für dich selbst. Du kennst deinen Körper besser als jede App.</p>
          ${st.healthScreen ? `
            <p class="muted small" style="margin-top:8px">Deine Reflexion vom ${esc(st.healthScreen.date)}:</p>
            <div class="body-check-result">${Object.entries(st.healthScreen.answers||{}).map(([k,v])=>`
              <div class="body-row"><span>${esc(BODY_Q.find(q=>q.k===k)?.label||k)}</span><strong>${esc(v)}</strong></div>
            `).join('')}</div>
            <button class="btn ghost small" id="bodyReset" style="margin-top:10px">Neu reflektieren</button>
          ` : `
            <div class="body-check-q">${BODY_Q.map(q=>`
              <div class="field">
                <label>${esc(q.label)}</label>
                <select class="body-answer" data-q="${q.k}">
                  <option value="—">—</option>
                  <option value="kaum">kaum</option>
                  <option value="manchmal">manchmal</option>
                  <option value="öfter">öfter</option>
                </select>
              </div>
            `).join('')}</div>
            <button class="btn primary small" id="bodySave" style="margin-top:8px">Reflexion speichern</button>
          `}
        </div>
        <div class="card">
          <h3>Gesundheits-Journey</h3>
          <p class="muted small">Dankbarkeit → Klarheit → Fokus → Gesundheit als Wirkung. Du bist schon mittendrin.</p>
        </div>
      </section>
    `);
    document.querySelectorAll('.health-goal-btn').forEach(b=> b.addEventListener('click', ()=>{
      Store.update(s=>{ s.user.healthGoal = b.dataset.goal; });
      AudioFX.success(); Confetti.burst();
      toast('💚 Gesundheitsziel gesetzt');
      health();
    }));
    // sleep quality selection
    document.querySelectorAll('#sleepQuality .scale-btn').forEach(b=>{
      b.addEventListener('click', ()=>{
        document.querySelectorAll('#sleepQuality .scale-btn').forEach(x=>x.classList.remove('selected'));
        b.classList.add('selected');
      });
    });
    document.getElementById('saveSleep')?.addEventListener('click', ()=>{
      const bed = document.getElementById('sleepBed').value;
      const wake = document.getElementById('sleepWake').value;
      const qBtn = document.querySelector('#sleepQuality .scale-btn.selected');
      const quality = qBtn ? +qBtn.dataset.q : 0;
      Store.update(s=>{
        if(!s.sleepLog) s.sleepLog=[];
        s.sleepLog = s.sleepLog.filter(x=>x.date!==todayKey());
        s.sleepLog.push({date:todayKey(), bed, wake, quality});
      });
      AudioFX.success();
      toast('😴 Schlaf geloggt');
      health();
    });
    // hydration
    const updateHyd = (delta) => {
      Store.update(s=>{
        if(!s.hydration) s.hydration=[];
        let entry = s.hydration.find(h=>h.date===todayKey());
        if(!entry){ entry={date:todayKey(), glasses:0}; s.hydration.push(entry); }
        entry.glasses = Math.max(0, (entry.glasses||0)+delta);
      });
      const g = (Store.get().hydration||[]).find(h=>h.date===todayKey())?.glasses||0;
      document.getElementById('hydCount').textContent = g;
      document.getElementById('hydBar').style.width = Math.min(100, g/8*100)+'%';
    };
    document.getElementById('hydPlus')?.addEventListener('click', ()=>{ updateHyd(1); AudioFX.click(); });
    document.getElementById('hydMinus')?.addEventListener('click', ()=>{ updateHyd(-1); AudioFX.click(); });
    // movement checkboxes
    document.querySelectorAll('.move-check').forEach(cb=>{
      cb.addEventListener('change', ()=>{
        Store.update(s=>{
          if(!s.movementLog) s.movementLog=[];
          let entry = s.movementLog.find(m=>m.date===todayKey());
          if(!entry){ entry={date:todayKey(), moves:[]}; s.movementLog.push(entry); }
          if(cb.checked){ if(!entry.moves.includes(cb.dataset.move)) entry.moves.push(cb.dataset.move); }
          else { entry.moves = entry.moves.filter(m=>m!==cb.dataset.move); }
        });
        AudioFX.click();
      });
    });
    document.getElementById('bodySave')?.addEventListener('click', ()=>{
      const answers = {};
      document.querySelectorAll('.body-answer').forEach(sel=>{
        if(sel.value!=='—') answers[sel.dataset.q] = sel.value;
      });
      if(!Object.keys(answers).length){ toast('⚠️'); return; }
      Store.update(s=>{ s.healthScreen = {date:todayKey(), answers}; });
      AudioFX.success();
      toast('🫱 Reflexion gespeichert');
      health();
    });
    document.getElementById('bodyReset')?.addEventListener('click', ()=>{
      Store.update(s=>{ s.healthScreen = null; });
      health();
    });
  }

  // ---------- Gateway view ----------
  function gateway(){
    const st = Store.get();
    const waves = [
      { name:'Wave I – Discovery', subtitle:'Focus 10: Körper schläft, Geist wach', tracks:[
        {t:'Orientation', d:'Energie-Konversions-Box, Affirmation, Resonant Tuning, Focus 3. Die Grundwerkzeuge: Box für Sorgen, Affirmation für Intention, Resonant Tuning für Energie.'},
        {t:'Intro to Focus 10', d:'Einführung in Focus 10: Mind awake, body asleep. 10-Punkte-Entspannung, Erinnerungstechniken, Körpergleichgewicht.'},
        {t:'Advanced Focus 10', d:'REBAL (Resonant Energy Balloon): Schutzschild und Energiemagnet. Erinnerungs- und Abruftechniken. Körpergleichgewicht.'},
        {t:'Release and Recharge', d:'Loslassen und Aufladen: Selbst auferlegte Grenzen (Ängste, Blocks) erkennen, auflösen und durch reine Energie ersetzen.'},
        {t:'Exploration Sleep', d:'Schlaf als Gateway: Traumbewusstsein, nicht-physische Erfahrung während des Schlafs. Offenheit und Neugier.'},
        {t:'Free Flow 10', d:'Freier Fluss in Focus 10: Eigene Exploration mit allen gelernten Werkzeugen. Offenheit, Dankbarkeit, Eigenverantwortung.'}
      ]},
      { name:'Wave II – Threshold', subtitle:'Focus 12: Erweiterte Wahrnehmung', tracks:[
        {t:'Intro to Focus 12', d:'Einführung in Focus 12: Erweiterte Wahrnehmung, subtile Nuancen, "Knowing" als Wahrnehmungsform.'},
        {t:'Problem Solving', d:'Problemlösung in Focus 12: Frage stellen, loslassen, Antwort empfangen. Synchronizitäten, Symbole, Gefühle.'},
        {t:'One-Month Patterning', d:'Monats-Musterung: Manifestation durch Intention. Im Präsens formulieren, Emotion einbringen, loslassen.'},
        {t:'Color Breathing', d:'Farbatmung: Grün (beruhigen), Rot (stärken), Violett (heilen). Energie-Richtung durch Farbresonanz.'},
        {t:'Energy Bar Tool (EBT)', d:'Energiebalken-Werkzeug: Persönlicher Kraftstab. Sammeln und richten nicht-physischer Energie. Limitlose Anwendung.'},
        {t:'Living Body Map (LBM)', d:'Lebendige Körperkarte: Mentale Karte des Körpers (weiß→rot→blau→gelb→orange). Heilungsenergie durch EBT.'}
      ]},
      { name:'Wave III – Freedom', subtitle:'OBE-Praxis: Trennung vom Körper', tracks:[
        {t:'Liftoff', d:'Abheben: Zentrierung im nicht-physischen Energiefeld. Aufzug-Gefühl. Vertrauen in sichere Rückkehr.'},
        {t:'Remote Viewing', d:'Fernwahrnehmung: Experimente mit entfernten Personen/Orten. Wahrnehmung schulen (Formen, Farben, Texturen).'},
        {t:'Vectors', d:'Vektoren: Räumliche Orientierung im nicht-physischen Raum. Uhr-Ziffernblatt als Referenz. 2D/3D-Bewegung.'},
        {t:'Five Questions', d:'Fünf Fragen an das höhere Selbst: Wer bin ich? Wo war ich vor diesem Leben? Mein Zweck? Welche Aktion? Wichtigste Botschaft?'},
        {t:'Energy Food', d:'Energie-Nahrung: Methode zum Auffüllen erschöpfter Energie in C-1. Encoding des Prozesses.'},
        {t:'First-Stage Separation', d:'Erste Trennung: Log-rolling, Pole, Backing away, Flowing, Floating. Fünf Methoden der Dissoziation.'}
      ]},
      { name:'Wave IV – Adventure', subtitle:'Focus 12: Kontrolle & Kommunikation', tracks:[
        {t:'One-Year Patterning', d:'Jahres-Musterung: Langfristige Zielsetzung mit Focus-12-Energie. Was willst du in einem Jahr sein?'},
        {t:'Five Messages', d:'Fünf Botschaften: Empfangen von nonverbaler Kommunikation. Offenheit, Analyse erst nach der Session.'},
        {t:'Free Flow 12', d:'Freier Fluss in Focus 12: Selbstgesteuerte Exploration. Beacon-Guidepost als Referenzpunkt. Werkzeuge anwenden.'},
        {t:'NVC I', d:'Nonverbale Kommunikation (Einführung): Primäre Interaktionsform in nicht-physischen Realitäten. Vibrationen, Licht, Emotion.'},
        {t:'NVC II', d:'NVC vertiefen: Affirmation nonverbal senden. Empfangen von NVC anderer. Praxis, Praxis, Praxis.'},
        {t:'Compoint', d:'Kommunikationspunkt: Persönlicher Ort für Informationsaustausch. Garten, Hütte, Computerstation – was zu dir passt.'}
      ]},
      { name:'Wave V – Exploring', subtitle:'MetaMusic: Selbstgesteuerte Exploration', tracks:[
        {t:'Mission 10', d:'Mission in Focus 10: Selbstgesteuerte Exploration ohne verbale Führung. Eigene Werkzeuge, eigene Ziele.'},
        {t:'Mission 12', d:'Mission in Focus 12: Patterning, Problemlösung, Fragen stellen, neue Konzepte erkunden.'},
        {t:'Mission Day', d:'Tages-Mission: 15-Minuten-Patterning für einen erfolgreichen Tag. Morgens durchführen.'},
        {t:'Mission Night', d:'Nacht-Mission: Patterning für den Schlaf. Träume erinnern, Probleme lösen, OBE, Remote Viewing.'},
        {t:'Horizons', d:'Horizonte: Hemi-Sync-Signale wecken Erinnerungen und Gefühle. Kein Ziel nötig – einfach erleben und reflektieren.'},
        {t:'Pathways', d:'Pfade: Bewegung zwischen Focus-Levels. Wechsel der Bewusstseinszustände erkunden. Hemi-Sync führt zurück zu C-1.'}
      ]},
      { name:'Wave VI – Prospecting', subtitle:'MetaMusic: Tiefe Exploration', tracks:[
        {t:'Metamorphosite', d:'Metamorphose: Veränderung manifestieren. Patterning für gewünschte Lebensveränderungen. Hemi-Sync unterstützt.'},
        {t:'Bio-Body', d:'Körper-Erforschung: Körper-Rhythmen und -Funktionen erforschen. LBM und EBT nutzen. Physische Balance.'},
        {t:'Null Point', d:'Nullpunkt: Neutrale Phase der Körperpolarität. Bewusste Wahl der Erkundungsrichtung. Fenster für jede Richtung.'},
        {t:'Plus Polarity', d:'Polaritätswechsel: Von negativ zu positiv. Erweiterte Wahrnehmung nicht-physischer Energie. Subtile Veränderungen.'},
        {t:'Near Reaches', d:'Nahe Reichweiten: Schätze in Zeit/Raum-Realität. Jenseits des Nullpunkts.'},
        {t:'Far Reaches', d:'Ferne Reichweiten: Jenseits von Zeit und Raum. Unendliche nicht-physische Energiesysteme. Alle Werkzeuge einsetzen.'}
      ]},
      { name:'Wave VII – Odyssey', subtitle:'Focus 21: Die Brücke', tracks:[
        {t:'Odyssey 1 – Sensing Locale 1', d:'Energiekörper (zweiter Körper): Feld um den physischen Körper. Kontrolle lernen. Vibrierend, lebendig.'},
        {t:'Odyssey 2 – Expansion in Locale 1', d:'Ausdehnung: Energiekörper wie Blase ausdehnen. Leichter werden, weiter entfernen vom physischen Körper.'},
        {t:'Odyssey 3 – Point of Departure', d:'Abflug: 180°-Rotation, Trennung vom physischen Körper. Verschiedene Wahrnehmungsweisen. Erwartungen loslassen.'},
        {t:'Odyssey 4 – Nonphysical Friends', d:'Nicht-physische Freunde: Gateway Affirmation. Hilfe und Unterstützung anfordern. Vertrauen durch direkten Kontakt.'},
        {t:'Odyssey 5 – Movement to Locale 2 / Intro Focus 21', d:'Bewegung zu Locale 2: Focus 21 (Brücke zu anderen Energiesystemen). Subtile Veränderungen beobachten.'},
        {t:'Odyssey 6 – Free Flow Journey in Focus 21', d:'Freier Fluss in Focus 21: Höhepunkt. Unbegrenzte Möglichkeiten. Weisheit und Hilfe anfordern. Unerschöpflich.'}
      ]},
      { name:'Wave VIII – Union', subtitle:'Focus 27: Jenseits des Erdsystems', tracks:[
        {t:'Special Tour', d:'Einführung in Focus 27 und jenseits. Tour durch unbekannte Bewusstseinsbereiche.'},
        {t:'(8 Übungen über 4 CDs)', d:'Wave VIII erforscht Focus 27 und andere unerforschte Bewusstseinsbereiche jenseits des Erdsystems. 4 CDs, 8 Übungen. Jede vertieft die Verbindung zu erweiterten Realitäten.'}
      ]}
    ];
    const ytPlaylist = 'https://www.youtube.com/playlist?list=PLP64-L2Fx7UHRO09LBdgCc4VvDKEdCWqg';
    const ytChannel = 'https://www.youtube.com/@Hemi-Sync';
    html(`
      <section class="view gateway">
        <div class="hero">
          <h1>🌀 Gateway Experience</h1>
          <p class="muted">Das Tor zu erweiterten Bewusstseinszuständen. Robert Monroe's Hemi-Sync® – ein Audio-Programm, das beide Gehirnhälften synchronisiert und dich in fokussierte Bewusstseinszustände führt.</p>
        </div>

        <div class="card" style="text-align:center">
          <h3>🎧 Alle Waves & Sessions (komplett)</h3>
          <p class="muted small" style="margin-bottom:12px">Wave I–VIII der Gateway Experience, kostenlos auf YouTube. Kopfhörer empfohlen (Stereo = Hemi-Sync®).</p>
          <a href="${ytPlaylist}" target="_blank" rel="noopener" class="btn primary big" style="display:inline-block;text-decoration:none">▶️ Playlist öffnen (Waves 1–8)</a>
          <p class="muted small" style="margin-top:10px">Channel: <a href="${ytChannel}" target="_blank" rel="noopener" style="color:var(--accent)">@Hemi-Sync</a></p>
        </div>

        <div class="card">
          <h3>📋 Alle Waves & Tracks (Klick für Beschreibung)</h3>
          <p class="muted small" style="margin-bottom:12px">Jede Wave baut auf der vorherigen auf. Klicke auf einen Track, um die Beschreibung zu sehen. Alle kostenlos auf YouTube (Playlist-Link oben).</p>
          ${waves.map((w,wi)=>`
            <div class="wave-block">
              <div style="display:flex;align-items:center;gap:8px">
                <input type="checkbox" class="wave-check" data-wave="${wi}" ${ (st.user.gatewayProgress||{})[wi]?'checked':'' } style="width:auto" title="Wave gehört" />
                <button class="wave-toggle" data-wave="${wi}" style="flex:1">${esc(w.name)} <span class="muted small">– ${esc(w.subtitle)}</span> <span class="wave-arrow">▸</span></button>
              </div>
              <div class="wave-tracks" id="waveTracks${wi}" style="display:none">
                ${w.tracks.map((tr,ti)=>`
                  <div class="track-item">
                    <button class="track-toggle" data-track="${wi}-${ti}">${ti+1}. ${esc(tr.t)} <span class="track-arrow">▸</span></button>
                    <div class="track-desc" id="trackDesc${wi}-${ti}" style="display:none">${esc(tr.d)}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>

        ${(() => {
          const gp = st.user.gatewayProgress || {};
          const done = Object.values(gp).filter(Boolean).length;
          const total = waves.length;
          return `<div class="card">
            <h3>📊 Fortschritt</h3>
            <div class="js-bar" style="margin:8px 0"><div class="js-fill" style="width:${(done/total*100)}%"></div></div>
            <p class="muted small">${done} von ${total} Waves gehört. ${done===total ? '🎉 Alle Waves abgeschlossen!' : 'Weiter so – jeder Wave baut auf dem vorherigen auf.'}</p>
          </div>`;
        })()}

        <div class="card">
          <h3>Was ist die Gateway Experience?</h3>
          <p>Robert Monroe (1915–1995) entdeckte, dass bestimmte Schallfrequenzen (Hemi-Sync®) die linke und rechte Gehirnhälfte synchronisieren können. Das Ergebnis: ein Zustand, in dem der Verstand wach und alert ist, während der Körper tief entspannt ist.</p>
          <p style="margin-top:8px">Die Gateway Experience ist ein 8-Wave-Programm, das dich Schritt für Schritt durch "Focus Levels" führt:</p>
          <ul class="health-ex-list" style="margin-top:8px">
            <li><strong>Focus 10</strong> – Körper schläft, Geist wach</li>
            <li><strong>Focus 12</strong> – Erweiterte Wahrnehmung, innere Bilder</li>
            <li><strong>Focus 15</strong> – "No Time" – jenseits linearer Zeit</li>
            <li><strong>Focus 21</strong> – "Other Energy Systems" – Begegnung mit nicht-physischen Bewusstseinsformen</li>
            <li><strong>Focus 23/25/27</strong> – Jenseits des Physischen (für Fortgeschrittene)</li>
          </ul>
        </div>

        <div class="card">
          <h3>🌀 Die Parallele zu Magie</h3>
          <p>Magie – in ihrem ursprünglichsten Sinn – ist nicht Hokuspokus. Sie ist die <strong>bewusste Anwendung von Aufmerksamkeit und Intention</strong>, um die Realität zu gestalten. Genau das trainiert die Gateway Experience:</p>
          <ul class="health-ex-list" style="margin-top:8px">
            <li><strong>Intention als Kraft:</strong> Jede Session beginnt mit einer klaren Absicht. Fokus + Intention = Wirkung.</li>
            <li><strong>Bewusstsein als Werkzeug:</strong> Wenn der Körper schläft und der Geist wach ist, hast du Zugang zu Ebenen, die im Wachzustand verschlossen sind.</li>
            <li><strong>Resonanz:</strong> Wie ein Instrument, das in Schwingung versetzt wird, kann auch Bewusstsein in Resonanz mit anderen Systemen treten.</li>
            <li><strong>Kindliches Bewusstsein:</strong> Kinder glauben noch an Magie, weil sie noch nicht gelernt haben, dass "es nicht funktioniert". Die Gateway Experience bringt dich zurück in diesen Zustand – offen, neugierig, ohne limitierende Überzeugungen.</li>
          </ul>
          <p style="margin-top:8px" class="muted small">"The only difference between a magician and a scientist is that the magician knows that his thoughts affect reality." – Robert Monroe (sinngemäß)</p>
        </div>

        <div class="card">
          <h3>👶 Das kindliche Bewusstsein</h3>
          <p>Kinder sind natural in einem Zustand, den die Gateway Experience wiederherstellt:</p>
          <ul class="health-ex-list" style="margin-top:8px">
            <li><strong>Staunen:</strong> Alles ist neu, alles ist möglich.</li>
            <li><strong>Präsenz:</strong> Keine Sorgen über gestern oder morgen – nur der Moment.</li>
            <li><strong>Vertrauen:</strong> Das Universum ist freundlich, nicht feindlich.</li>
            <li><strong>Playfulness:</strong> Lernen durch Spiel, nicht durch Zwang.</li>
          </ul>
          <p style="margin-top:8px">Die Gateway Experience ist wie ein Rückflug in diesen Zustand – aber mit dem Verstand eines Erwachsenen. Du behältst deine Klarheit und gewinnst die Offenheit zurück.</p>
        </div>

        <div class="card">
          <h3>💡 Tipps für den Einstieg</h3>
          <ul class="health-ex-list">
            <li>Kopfhörer (Stereo) sind Pflicht – Hemi-Sync® braucht getrennte Kanäle.</li>
            <li>Bequem liegen oder sitzen, Augen schließen.</li>
            <li>Nicht beim ersten Mal erwarten, dass "etwas passiert" – es ist ein Training.</li>
            <li>Wave I (Discovery) zuerst – nicht überspringen.</li>
            <li>Nach jeder Session kurz notieren, was du erlebt hast (Tagebuch!).</li>
            <li>Regelmäßigkeit > Intensität. 20 Min. täglich schlägt 2 Std. einmal im Monat.</li>
          </ul>
        </div>

        <div class="card">
          <h3>🔗 Verbindung zu FocusForge</h3>
          <p>Die Gateway Experience ergänzt FocusForge perfekt:</p>
          <ul class="health-ex-list" style="margin-top:8px">
            <li><strong>Fokus-Sessions</strong> trainieren den gleichen "wachen Geist, entspannter Körper"-Zustand.</li>
            <li><strong>Dankbarkeits-Journal</strong> im Tagebuch spiegelt die "What Went Well"-Übung aus der positiven Psychologie wider.</li>
            <li><strong>Identitäts-Narrativ</strong> ("Du bist jemand, der anfängt") stärkt das kindliche Vertrauen in sich selbst.</li>
            <li><strong>Atem-Anker</strong> (Box Breathing) ist ein Mini-Gateway in den Körper.</li>
          </ul>
        </div>
      </section>
    `);
    // wave/track toggle handlers
    document.querySelectorAll('.wave-toggle').forEach(b=>{
      b.addEventListener('click', ()=>{
        const wi = b.dataset.wave;
        const tracks = document.getElementById('waveTracks'+wi);
        const arrow = b.querySelector('.wave-arrow');
        if(tracks.style.display==='none'){ tracks.style.display='block'; arrow.textContent='▾'; }
        else { tracks.style.display='none'; arrow.textContent='▸'; }
      });
    });
    document.querySelectorAll('.wave-check').forEach(cb=>{
      cb.addEventListener('change', ()=>{
        Store.update(s=>{
          if(!s.user.gatewayProgress) s.user.gatewayProgress={};
          s.user.gatewayProgress[cb.dataset.wave] = cb.checked;
        });
        toast(cb.checked ? '✅ Wave als gehört markiert' : '↩️ Markierung entfernt');
      });
    });
    document.querySelectorAll('.track-toggle').forEach(b=>{
      b.addEventListener('click', ()=>{
        const id = b.dataset.track;
        const desc = document.getElementById('trackDesc'+id);
        const arrow = b.querySelector('.track-arrow');
        if(desc.style.display==='none'){ desc.style.display='block'; arrow.textContent='▾'; }
        else { desc.style.display='none'; arrow.textContent='▸'; }
      });
    });
  }

  // ---------- Shadow Work view ----------
  function shadow(){
    html(`
      <section class="view shadow">
        <div class="hero">
          <h1>🌑 Schattenarbeit</h1>
          <p class="muted">Carl Gustav Jung: "Man wird nicht erleuchtet, indem man sich Lichtgestalten vorstellt, sondern indem man die Dunkelheit bewusst macht."</p>
        </div>

        <div class="card">
          <h3>Was ist der Schatten?</h3>
          <p>Der Schatten ist der Teil deiner Persönlichkeit, den du nicht sein willst. Alles, was du verdrängst, leugnest oder ablehnst – Wut, Neid, Angst, Triebe, aber auch Kreativität, Macht und Lebendigkeit. Er ist nicht dein Feind. Er ist der <strong>Hüter deiner Ganzheit</strong>.</p>
          <p style="margin-top:8px" class="muted small">"Gott finden, indem man den Schatten integriert – nicht auf Knien eine Lichtgestalt anbetet." Der wahre Weg zur Ganzheit führt durch die Dunkelheit, nicht um sie herum.</p>
        </div>

        <div class="card">
          <h3>Der Schatten enthält Gold</h3>
          <p>Nicht alles im Schatten ist "schlecht". Oft verbergen sich dort:</p>
          <ul class="health-ex-list" style="margin-top:8px">
            <li><strong>Verborgene Talente:</strong> Fähigkeiten, die du dir nie erlaubt hast zu zeigen.</li>
            <li><strong>Kreativität:</strong> Der "wilde" Teil, der nicht in Formen passt.</li>
            <li><strong>Macht & Stärke:</strong> Energie, die du als "zu viel" oder "zu gefährlich" abtust.</li>
            <li><strong>Vulnerabilität:</strong> Die Weichheit, die du als Schwäche versteckst.</li>
            <li><strong>Sexualität:</strong> Lebensenergie, die oft tabuisiert wird.</li>
          </ul>
        </div>

        <div class="card">
          <h3>Schatten vs. Spirituelles Bypassing</h3>
          <p>"Spirituelles Bypassing" bedeutet: die Dunkelheit überspringen und nur das Licht suchen. Meditation, Positivität und "gute Vibes" als Flucht vor dem Schmerz. Das funktioniert nicht – der Schatten wartet immer.</p>
          <p style="margin-top:8px"><strong>Integration statt Bypassing:</strong> Den Schatten nicht bekämpfen, sondern kennenlernen. Ihn fragen: "Was willst du mir sagen?" Dann akzeptieren, nicht verurteilen.</p>
        </div>

        <div class="card">
          <h3>Techniken der Schattenarbeit</h3>
          <ul class="health-ex-list">
            <li><strong>Trigger-Journaling:</strong> Was triggert dich stark? Schreibe es auf. Der Trigger zeigt auf einen Schattenanteil.</li>
            <li><strong>Dialog:</strong> Schreibe einen Dialog mit deinem Schatten. "Wer bist du? Was willst du?"</li>
            <li><strong>Projektion zurückholen:</strong> Was stört dich an anderen? Das ist oft dein eigener Schatten, projiziert nach außen.</li>
            <li><strong>Akzeptanz-Übung:</strong> "Ich erlaube mir, [Eigenschaft] zu sein." Ohne "aber".</li>
            <li><strong>Schatten-Meditation:</strong> Schließe die Augen. Stell dir deinen Schatten als Person vor. Was sagt er/sie?</li>
          </ul>
        </div>

        <div class="card">
          <h3>Der Prozess: 4 Schritte</h3>
          <ol class="health-ex-list">
            <li><strong>Erkennen:</strong> Was verdränge ich? Wo reagiere ich übermäßig?</li>
            <li><strong>Akzeptieren:</strong> "Das bin auch ich." Ohne Urteil.</li>
            <li><strong>Verstehen:</strong> Warum habe ich das verdrängt? Was hat es mir geschützt?</li>
            <li><strong>Integrieren:</strong> Den Schattenanteil als Teil von mir annehmen. Nicht eliminieren – integrieren.</li>
          </ol>
        </div>

        <div class="card">
          <h3>🌑 Schatten-Journal (heute)</h3>
          <p class="muted small">Was hat dich heute getriggert? Was hast du verdrängt? Schreibe es auf – ohne Urteil.</p>
          <textarea id="shadowText" rows="4" placeholder="Heute hat mich ... getriggert, weil ..."></textarea>
          <button class="btn primary" id="saveShadow" style="margin-top:12px">Speichern</button>
          <div id="shadowHistory" style="margin-top:12px"></div>
        </div>

        <div class="card">
          <h3>💬 Schatten-Dialog</h3>
          <p class="muted small">Führe einen Dialog mit deinem Schatten. Stelle Fragen, höre zu. Der Schatten antwortet mit Gegenfragen und Spiegeln.</p>
          <div id="shadowChat" class="shadow-chat"></div>
          <div class="row" style="margin-top:8px">
            <input id="shadowChatInput" type="text" placeholder="Frage deinen Schatten..." />
            <button class="btn primary small" id="shadowChatSend">Senden</button>
          </div>
          <button class="btn ghost small" id="shadowChatClear" style="margin-top:8px">Chat leeren</button>
        </div>

        <div class="card">
          <h3>🔗 Verbindung zu FocusForge</h3>
          <ul class="health-ex-list">
            <li><strong>Tagebuch:</strong> Schatten-Einträge im Tagebuch festhalten – Muster erkennen.</li>
            <li><strong>Methoden:</strong> "Permission Slip" und "Done > Perfect" sind Schattenarbeit – Perfektionismus ist oft maskierte Angst.</li>
            <li><strong>Gateway:</strong> Die Gateway Experience führt dich in Zustände, in denen der Schatten zugänglich wird.</li>
            <li><strong>Identität:</strong> "Du bist jemand, der anfängt" – auch mit seinen Schatten.</li>
          </ul>
        </div>
      </section>
    `);
    // load shadow history
    const sh = (Store.get().shadow||[]);
    const histEl = document.getElementById('shadowHistory');
    if(histEl && sh.length){
      histEl.innerHTML = '<h4 style="margin-bottom:6px">Letzte Einträge</h4>' + sh.slice(-5).reverse().map(s=>`<div class="muted small" style="background:var(--bg2);padding:8px;border-radius:8px;margin-bottom:4px"><strong>${s.date}</strong>: ${esc(s.text)}</div>`).join('');
    }
    document.getElementById('saveShadow')?.addEventListener('click', ()=>{
      const text = document.getElementById('shadowText').value.trim();
      if(!text){ toast('⚠️'); return; }
      Store.update(s=>{
        if(!s.shadow) s.shadow=[];
        s.shadow.push({date:todayKey(), text});
        s.xp += 5; recalcLevel(s);
        s.wins.push({id:Date.now(), text:'Schattenarbeit geloggt', date:new Date().toISOString()});
      });
      AudioFX.success(); Confetti.burst();
      toast('🌑 Gespeichert');
      shadow();
    });

    // Shadow chat
    const chatEl = document.getElementById('shadowChat');
    const chatInput = document.getElementById('shadowChatInput');
    const chatHistory = Store.get().shadowChat || [];
    const renderChat = () => {
      if(!chatEl) return;
      chatEl.innerHTML = chatHistory.map(m=>`<div class="chat-msg ${m.role}">${esc(m.text)}</div>`).join('') || '<p class="muted small">Stelle eine Frage an deinen Schatten...</p>';
      chatEl.scrollTop = chatEl.scrollHeight;
    };
    renderChat();
    const shadowResponses = [
      'Warum fragst du das? Was fürchtest du wirklich?',
      'Das klingt nach einem Teil von dir, den du nicht ansehen willst. Was ist darunter?',
      'Interessant. Was würde passieren, wenn du das akzeptierst?',
      'Ich bin nicht dein Feind. Ich bin das, was du nicht sein willst. Warum nicht?',
      'Du projizierst. Was an anderen stört dich an dir selbst?',
      'Was schützt dich diese Eigenschaft? Was hast du verloren, als du sie verdrängt hast?',
      'Gut. Und was ist das Gegenteil davon? Ist das wirklich "gut"?',
      'Du sagst das, aber was fühlst du wirklich?',
      'Wenn ich ein Teil von dir bin, was sage ich dir über dich selbst?',
      'Akzeptiere mich nicht – versteh mich. Was ist mein Zweck?'
    ];
    document.getElementById('shadowChatSend')?.addEventListener('click', ()=>{
      const text = chatInput.value.trim();
      if(!text) return;
      chatHistory.push({role:'user', text});
      // shadow responds
      const resp = shadowResponses[Math.floor(Math.random()*shadowResponses.length)];
      chatHistory.push({role:'shadow', text: resp});
      Store.update(s=>{ s.shadowChat = chatHistory; });
      chatInput.value='';
      renderChat();
    });
    chatInput?.addEventListener('keydown', e=>{ if(e.key==='Enter'){ document.getElementById('shadowChatSend')?.click(); } });
    document.getElementById('shadowChatClear')?.addEventListener('click', ()=>{
      chatHistory.length=0;
      Store.update(s=>{ s.shadowChat=[]; });
      renderChat();
    });
  }

  // ---------- True Alchemy view ----------
  function alchemy(){
    html(`
      <section class="view alchemy">
        <div class="hero">
          <h1>⚗️ Wahre Alchemie</h1>
          <p class="muted">Alchemie ist keine Blei-zu-Gold-Magie. Sie ist innere Transformation: das Rohe wird zum Kostbaren, nicht durch Flucht, sondern durch Durchschreiten.</p>
        </div>

        <div class="card">
          <h3>Was ist "Wahre" Alchemie?</h3>
          <p>Die historische Alchemie suchte nach dem Stein der Weisen – der Substanz, die Blei zu Gold verwandelt. Carl Jung interpretierte die Alchemie als <strong>Symbol des Individuationsprozesses</strong>: die Transformation des Unbewussten in Bewusstsein, des Rohesten in das Kostbarste.</p>
          <p style="margin-top:8px">Dein "Blei" – deine Ängste, Schmerzen, negativen Muster – wird nicht durch Wegzaubern zu Gold. Es wird Gold, wenn du es <strong>durchschreitest</strong>, verstehst und integrierst.</p>
        </div>

        <div class="card">
          <h3>Die 4 Stufen der Alchemie</h3>
          <div class="alchemy-stages">
            <div class="stage">
              <div class="stage-icon">⬛</div>
              <div class="stage-name">Nigredo – Die Schwärzung</div>
              <div class="stage-desc">Die Dunkelheit. Depression, Verlust, Konfrontation mit dem Schatten. Die "prima materia" – das rohe Material, das transformiert werden muss. Nicht überspringen!</div>
            </div>
            <div class="stage">
              <div class="stage-icon">⬜</div>
              <div class="stage-name">Albedo – Die Weiße</div>
              <div class="stage-desc">Klarheit. Die Dunkelheit wird bewusst. Reinigung, Verstehen, erste Einsichten. Das Blei beginnt zu glänzen.</div>
            </div>
            <div class="stage">
              <div class="stage-icon">🟡</div>
              <div class="stage-name">Citrinitas – Die Gelbwerdung</div>
              <div class="stage-desc">Erwachen. Weisheit, Intuition, Zugang zu tieferen Ebenen. Die Sonne geht auf – Erkenntnis wird lebendig.</div>
            </div>
            <div class="stage">
              <div class="stage-icon">🔴</div>
              <div class="stage-name">Rubedo – Die Rötung (Vollendung)</div>
              <div class="stage-desc">Integration. Ganzheit. Der Stein der Weisen – nicht als Objekt, sondern als Zustand. Du bist, was du suchtest.</div>
            </div>
          </div>
        </div>

        <div class="card">
          <h3>Prima Materia – Dein Rohstoff</h3>
          <p>Die Alchemisten suchten nach der "prima materia" – der ersten Substanz, aus der alles entsteht. Jung identifizierte sie mit dem <strong>Unbewussten</strong>, besonders dem Schatten. Dein "Blei" ist:</p>
          <ul class="health-ex-list" style="margin-top:8px">
            <li>Deine stärksten Ängste und Unsicherheiten</li>
            <li>Deine verdrängten Triebe und Wünsche</li>
            <li>Deine schmerzhaftesten Erfahrungen</li>
            <li>Deine "negativen" Eigenschaften (die du nicht sein willst)</li>
          </ul>
          <p style="margin-top:8px" class="muted small">Genau diese Dinge sind der Rohstoff für deine Transformation. Ohne sie kein Gold.</p>
        </div>

        <div class="card">
          <h3>Transmutations-Übung</h3>
          <p class="muted small">Identifiziere dein "Blei" und transformiere es:</p>
          <div class="field">
            <label>Mein "Blei" (negatives Muster, Angst, Schmerz):</label>
            <input id="alchemyLead" type="text" placeholder="z.B. Angst vor Ablehnung" />
          </div>
          <div class="field">
            <label>Was ist das dahinterliegende "Gold" (Stärke, Bedürfnis, Wahrheit)?</label>
            <input id="alchemyGold" type="text" placeholder="z.B. Der Wunsch nach Verbindung" />
          </div>
          <button class="btn primary" id="saveAlchemy" style="margin-top:8px">Transmutation loggen</button>
          <div id="alchemyHistory" style="margin-top:12px"></div>
          <div id="alchemyPatterns" style="margin-top:12px"></div>
        </div>

        <div class="card">
          <h3>Die Alchemie des Alltags</h3>
          <p>Alchemie passiert nicht nur in Meditation. Sie passiert, wenn:</p>
          <ul class="health-ex-list" style="margin-top:8px">
            <li>Du einen Fehler machst und daraus lernst (Nigredo → Albedo)</li>
            <li>Du einen Konflikt führst und danach klarer bist (Albedo → Citrinitas)</li>
            <li>Du aus einem Verlust etwas Wertvolles gewinnst (Citrinitas → Rubedo)</li>
            <li>Du deine Angst nutzt, um mutiger zu werden (Blei → Gold)</li>
          </ul>
        </div>

        <div class="card">
          <h3>🔧 Das Underlaying Framework (persönliche Transmutation)</h3>
          <p class="muted small">Die Praxis der Alchemie hat viele Ebenen und Stufen, die man nur im <strong>Machen und Erfahren</strong> wirklich begreift. Lesen und Verstehen ist der Anfang – aber die Transformation geschieht im Tun. Jede Stufe (Nigredo → Albedo → Citrinitas → Rubedo) wird erst durch eigene Erfahrung wirklich. Dieses Framework ist dein persönlicher Kompass: nicht als starre Anleitung, sondern als lebendiges Gerüst, das sich mit dir entwickelt. Wenn du es bewusst nutzt, wird aus Theorie gelebte Weisheit.</p>
          <p class="muted small" style="margin-top:8px">Die Stufen sind nicht linear – du wirst zwischen ihnen hin- und herpendeln. Das ist normal. Jede Rückkehr in die Nigredo ist eine neue Chance, tiefer zu gehen.</p>
        </div>

        <div class="card">
          <h3>🔗 Verbindung zu FocusForge</h3>
          <ul class="health-ex-list">
            <li><strong>Schattenarbeit:</strong> Die Schattenarbeit ist die Nigredo – die Konfrontation mit der Dunkelheit.</li>
            <li><strong>Gateway:</strong> Die Gateway Experience ist die Citrinitas – das Erwachen zu tieferen Ebenen.</li>
            <li><strong>Prokrastination:</strong> Prokrastination ist "Blei" – die Transformation darin ist, die Angst zu durchschreiten.</li>
            <li><strong>Dankbarkeit:</strong> Dankbarkeit ist die Rubedo – das Gold, das nach der Transformation bleibt.</li>
          </ul>
        </div>
      </section>
    `);
    const ah = (Store.get().alchemy||[]);
    const histEl = document.getElementById('alchemyHistory');
    if(histEl && ah.length){
      histEl.innerHTML = '<h4 style="margin-bottom:6px">Letzte Transmutationen</h4>' + ah.slice(-5).reverse().map(a=>`<div class="muted small" style="background:var(--bg2);padding:8px;border-radius:8px;margin-bottom:4px"><strong>${a.date}</strong>: ${esc(a.lead)} → ${esc(a.gold)}</div>`).join('');
    }
    // Pattern recognition
    const patternEl = document.getElementById('alchemyPatterns');
    if(patternEl && ah.length>=3){
      // find recurring leads and golds
      const leadCounts = {};
      const goldCounts = {};
      ah.forEach(a=>{
        const l = a.lead.toLowerCase().trim();
        const g = a.gold.toLowerCase().trim();
        leadCounts[l] = (leadCounts[l]||0)+1;
        goldCounts[g] = (goldCounts[g]||0)+1;
      });
      const topLeads = Object.entries(leadCounts).sort((a,b)=>b[1]-a[1]).slice(0,3);
      const topGolds = Object.entries(goldCounts).sort((a,b)=>b[1]-a[1]).slice(0,3);
      patternEl.innerHTML = `
        <h4 style="margin-bottom:6px">🔍 Mustererkennung (${ah.length} Einträge)</h4>
        <p class="muted small">Häufigstes "Blei": ${topLeads.map(([l,c])=>`"${esc(l)}" (${c}×)`).join(', ')}</p>
        <p class="muted small">Häufigstes "Gold": ${topGolds.map(([g,c])=>`"${esc(g)}" (${c}×)`).join(', ')}</p>
        <p class="muted small" style="margin-top:6px">Wenn ein Muster wiederholt auftaucht, ist es ein Zeichen, dass dieses Thema tiefer bearbeitet werden will.</p>
      `;
    }
    document.getElementById('saveAlchemy')?.addEventListener('click', ()=>{
      const lead = document.getElementById('alchemyLead').value.trim();
      const gold = document.getElementById('alchemyGold').value.trim();
      if(!lead || !gold){ toast('⚠️'); return; }
      Store.update(s=>{
        if(!s.alchemy) s.alchemy=[];
        s.alchemy.push({date:todayKey(), lead, gold});
        s.xp += 5; recalcLevel(s);
        s.wins.push({id:Date.now(), text:'Transmutation: '+lead+'→'+gold, date:new Date().toISOString()});
      });
      AudioFX.success(); Confetti.burst();
      toast('⚗️ Transmutation geloggt');
      alchemy();
    });
  }

  // ---------- Self-Tests view ----------
  function selftests(){
    const tests = [
      { id:'adhd', name:'ADHS-Selbsttest', desc:'Aufmerksamkeitsdefizit-/Hyperaktivitäts-Screening (keine Diagnose).', questions:[
        'Ich habe Schwierigkeiten, bei Aufgaben konzentriert zu bleiben.',
        'Ich vergesse häufig Dinge oder verliere Gegenstände.',
        'Ich fange Aufgaben an, aber beende sie selten.',
        'Ich bin leicht abgelenkt durch äußere Reize.',
        'Ich habe Schwierigkeiten, Anweisungen zu befolgen.',
        'Ich bin unruhig oder zappelig.',
        'Ich unterbreche andere häufig.',
        'Ich habe Schwierigkeiten, still zu sitzen.',
        'Ich handle impulsiv, ohne nachzudenken.',
        'Ich habe Schwierigkeiten, Aufgaben in der richtigen Reihenfolge zu erledigen.',
        'Ich vermeide Aufgaben, die viel mentale Anstrengung erfordern.',
        'Ich habe Schwierigkeiten, Zeit einzuschätzen.'
      ], bands:[
        {max:12, label:'Wenig Hinweise auf ADHS', advice:'Deine Aufmerksamkeit scheint stabil. Bei Unsicherheit: professionelle Abklärung.'},
        {max:24, label:'Leichte Hinweise', advice:'Einige Symptome vorhanden. Selbstmanagement-Strategien können helfen. Bei Bedarf: Fachperson konsultieren.'},
        {max:36, label:'Deutliche Hinweise', advice:'Mehrere Symptome vorhanden. Eine professionelle Abklärung wird empfohlen.'}
      ]},
      { id:'anxiety', name:'Angst-Selbsttest (GAD-7 Stil)', desc:'Generalisierte Angststörung – Screening.', questions:[
        'Ich fühle mich nervös, ängstlich oder angespannt.',
        'Ich kann Sorgen nicht kontrollieren oder stoppen.',
        'Ich mache mir zu viele Sorgen über verschiedene Dinge.',
        'Ich habe Schwierigkeiten zu entspannen.',
        'Ich bin so unruhig, dass ich nicht stillsitzen kann.',
        'Ich werde schnell verärgert oder gereizt.',
        'Ich habe Angst, dass etwas Schlimmes passieren könnte.'
      ], bands:[
        {max:4, label:'Minimale Angst', advice:'Keine signifikanten Symptome. Weiter so.'},
        {max:9, label:'Leichte Angst', advice:'Leichte Symptome. Entspannungstechniken und Selbstfürsorge können helfen.'},
        {max:14, label:'Mittlere Angst', advice:'Deutliche Symptome. Professionelle Unterstützung empfohlen.'},
        {max:21, label:'Schwere Angst', advice:'Signifikante Symptome. Bitte konsultiere eine Fachperson.'}
      ]},
      { id:'depression', name:'Depression-Selbsttest (PHQ-9 Stil)', desc:'Depressive Symptome – Screening.', questions:[
        'Ich habe wenig Interesse oder Freude an Aktivitäten.',
        'Ich fühle mich niedergeschlagen, depressiv oder hoffnungslos.',
        'Ich habe Schwierigkeiten einzuschlafen, durchzuschlafen oder schlafe zu viel.',
        'Ich fühle mich müde oder energielos.',
        'Ich habe wenig Appetit oder esse zu viel.',
        'Ich fühle mich schlecht über mich selbst oder als Versager.',
        'Ich habe Schwierigkeiten, mich zu konzentrieren.',
        'Ich bewege mich sehr langsam oder bin sehr unruhig.',
        'Ich habe Gedanken, dass ich lieber tot wäre oder mir Schaden zufügen möchte.'
      ], bands:[
        {max:4, label:'Minimal', advice:'Keine signifikanten Symptome.'},
        {max:9, label:'Leicht', advice:'Leichte Symptome. Selbstfürsorge und Bewegung können helfen.'},
        {max:14, label:'Mittel', advice:'Deutliche Symptome. Professionelle Unterstützung empfohlen.'},
        {max:19, label:'Mäßig schwer', advice:'Signifikante Symptome. Bitte konsultiere eine Fachperson.'},
        {max:27, label:'Schwer', advice:'Schwere Symptome. Bitte suche professionelle Hilfe.'}
      ]},
      { id:'perfectionism', name:'Perfektionismus-Test', desc:'Wie stark beeinflusst Perfektionismus dein Leben?', questions:[
        'Ich setze mir unrealistisch hohe Standards.',
        'Ich bin sehr selbstkritisch, wenn ich Fehler mache.',
        'Ich verschiebe Aufgaben, weil sie nicht perfekt sein werden.',
        'Ich vergleiche mich ständig mit anderen.',
        'Ich fühle mich nie "gut genug".',
        'Ich habe Angst vor Kritik.',
        'Ich arbeite übermäßig lange an Details.',
        'Ich vermeide neue Dinge aus Angst vor Fehlern.',
        'Ich bin unzufrieden, auch wenn ich gut abgeschnitten habe.',
        'Mein Selbstwert hängt von meinen Leistungen ab.'
      ], bands:[
        {max:10, label:'Geringer Perfektionismus', advice:'Du hast gesunde Standards. Weiter so.'},
        {max:20, label:'Moderater Perfektionismus', advice:'Perfektionismus beeinflusst dich. "Done > Perfect" üben.'},
        {max:30, label:'Hoher Perfektionismus', advice:'Starker Perfektionismus. Selbstmitgefühl und "Good enough" trainieren. Coaching kann helfen.'}
      ]},
      { id:'burnout', name:'Burnout-Test', desc:'Erschöpfung und Ausbrennen – Screening.', questions:[
        'Ich fühle mich emotional erschöpft.',
        'Ich bin morgens schon müde, bevor der Tag beginnt.',
        'Ich habe das Gefühl, nichts mehr zu leisten.',
        'Ich habe das Gefühl, dass meine Arbeit sinnlos ist.',
        'Ich bin zynisch oder desillusioniert.',
        'Ich habe Schwierigkeiten, mich zu konzentrieren.',
        'Ich vernachlässige meine Gesundheit (Schlaf, Essen, Bewegung).',
        'Ich fühle mich von allem überfordert.',
        'Ich habe das Gefühl, dass niemand versteht, wie ich mich fühle.',
        'Ich habe das Gefühl, dass ich versage.'
      ], bands:[
        {max:10, label:'Kein Burnout', advice:'Du bist in Balance. Weiter so.'},
        {max:20, label:'Frühe Anzeichen', advice:'Erste Anzeichen von Erschöpfung. Pausen einlegen, Grenzen setzen.'},
        {max:30, label:'Burnout-Gefahr', advice:'Deutliche Anzeichen. Professionelle Unterstützung und Veränderungen empfohlen.'}
      ]},
      { id:'stress', name:'Stress-Level-Test', desc:'Wie gestresst bist du aktuell?', questions:[
        'Ich habe zu viel zu tun und zu wenig Zeit.',
        'Ich kann nicht abschalten, auch in der Freizeit.',
        'Ich habe körperliche Symptome (Kopfschmerzen, Verspannungen, Magen).',
        'Ich schlafe schlecht.',
        'Ich bin leicht reizbar.',
        'Ich habe das Gefühl, die Kontrolle zu verlieren.',
        'Ich habe keine Zeit für mich selbst.',
        'Ich vernachlässige soziale Kontakte.',
        'Ich fühle mich überfordert.',
        'Ich habe das Gefühl, dass ich nie genug mache.'
      ], bands:[
        {max:10, label:'Niedriger Stress', advice:'Du managst Stress gut. Weiter so.'},
        {max:20, label:'Moderater Stress', advice:'Stress ist spürbar. Entspannungstechniken und Priorisierung helfen.'},
        {max:30, label:'Hoher Stress', advice:'Hoher Stresslevel. Pausen, Grenzen und ggf. professionelle Hilfe empfohlen.'}
      ]},
      { id:'selfworth', name:'Selbstwert-Test', desc:'Wie ist dein Verhältnis zu dir selbst?', questions:[
        'Ich bin mit mir selbst zufrieden.',
        'Ich akzeptiere meine Fehler und Schwächen.',
        'Ich glaube, dass ich wertvoll bin, unabhängig von Leistungen.',
        'Ich kann Komplimente annehmen.',
        'Ich vergleiche mich nicht ständig mit anderen.',
        'Ich bin stolz auf mich, auch ohne äußere Bestätigung.',
        'Ich erlaube mir, "nein" zu sagen.',
        'Ich behandle mich selbst mit Freundlichkeit.',
        'Ich vertraue meinen Fähigkeiten.',
        'Ich fühle mich würdig, geliebt zu werden.'
      ], bands:[
        {max:10, label:'Niedriger Selbstwert', advice:'Selbstwert kann gestärkt werden. Selbstmitgefühl und Selbstfürsorge üben. Coaching kann helfen.'},
        {max:20, label:'Moderater Selbstwert', advice:'Du hast ein solides Selbstwertgefühl. Weiter an dir arbeiten.'},
        {max:30, label:'Hoher Selbstwert', advice:'Starker Selbstwert. Du hast eine gesunde Beziehung zu dir selbst.'}
      ]},
      { id:'sleep', name:'Schlafqualität-Test', desc:'Wie gut schläfst du?', questions:[
        'Ich schlafe in weniger als 30 Minuten ein.',
        'Ich schlafe durch, ohne aufzuwachen.',
        'Ich wache ausgeruht auf.',
        'Ich habe eine regelmäßige Schlafenszeit.',
        'Ich schlafe 7-9 Stunden.',
        'Ich vermeide Bildschirme 1 Stunde vor dem Schlaf.',
        'Ich habe eine dunkle, ruhige Schlafumgebung.',
        'Ich fühle mich tagsüber nicht übermäßig müde.',
        'Ich habe keine Schlafstörungen (Schnarchen, Apnoe).',
        'Ich bin mit meiner Schlafqualität zufrieden.'
      ], bands:[
        {max:10, label:'Schlechte Schlafqualität', advice:'Schlafhygiene verbessern: feste Zeiten, dunkler Raum, Bildschirmfreiheit. Bei anhaltenden Problemen: Fachperson.'},
        {max:20, label:'Mittlere Schlafqualität', advice:'Einige Verbesserungsmöglichkeiten. Schlafhygiene optimieren.'},
        {max:30, label:'Gute Schlafqualität', advice:'Du schläfst gut. Weiter so.'}
      ]},
      { id:'socialanxiety', name:'Soziale Angst-Test', desc:'Wie stark beeinflusst soziale Angst dein Leben?', questions:[
        'Ich fürchte mich vor sozialen Situationen.',
        'Ich vermeide soziale Kontakte.',
        'Ich sorge mich um die Meinung anderer.',
        'Ich habe körperliche Symptome in sozialen Situationen (Herzklopfen, Schwitzen).',
        'Ich übe soziale Situationen im Voraus durch.',
        'Ich fühle mich in Gruppen unwohl.',
        'Ich habe Schwierigkeiten, Gespräche zu beginnen.',
        'Ich fürchte mich vor dem Sprechen in der Öffentlichkeit.',
        'Ich vermeide Augenkontakt.',
        'Ich fühle mich nach sozialen Interaktionen erschöpft.'
      ], bands:[
        {max:10, label:'Geringe soziale Angst', advice:'Du bist sozial komfortabel. Weiter so.'},
        {max:20, label:'Moderate soziale Angst', advice:'Soziale Situationen kosten dich Energie. Graduelle Exposition und Selbstmitgefühl helfen.'},
        {max:30, label:'Hohe soziale Angst', advice:'Deutliche soziale Angst. Professionelle Unterstützung (z.B. KVT) empfohlen.'}
      ]},
      { id:'resilience', name:'Resilienz-Test', desc:'Wie gut gehst du mit Rückschlägen um?', questions:[
        'Ich erhole mich schnell von Rückschlägen.',
        'Ich sehe Herausforderungen als Chancen.',
        'Ich kann mich an veränderte Situationen anpassen.',
        'Ich habe ein starkes soziales Netzwerk.',
        'Ich finde Sinn in schwierigen Situationen.',
        'Ich bin optimistisch über die Zukunft.',
        'Ich kann meine Emotionen regulieren.',
        'Ich lerne aus Fehlern.',
        'Ich habe gesunde Bewältigungsstrategien.',
        'Ich fühle mich kontrollfähig.'
      ], bands:[
        {max:10, label:'Niedrige Resilienz', advice:'Resilienz kann trainiert werden. Selbstfürsorge, soziale Verbindungen und Bewältigungsstrategien aufbauen.'},
        {max:20, label:'Moderate Resilienz', advice:'Du hast eine solide Basis. Weiter stärken durch Reflexion und Verbindung.'},
        {max:30, label:'Hohe Resilienz', advice:'Starke Resilienz. Du gehst gut mit Herausforderungen um.'}
      ]},
      { id:'attachment', name:'Bindungsstil-Test', desc:'Wie gestaltest du Beziehungen?', questions:[
        'Ich fühle mich in Beziehungen sicher und geborgen.',
        'Ich mache mir Sorgen, dass Partner mich verlassen.',
        'Ich bin unabhängig und brauche wenig Nähe.',
        'Ich suche ständig Bestätigung in Beziehungen.',
        'Ich kann gut mit Konflikten umgehen.',
        'Ich habe Angst vor Nähe.',
        'Ich vertraue anderen leicht.',
        'Ich bin eifersüchtig oder besitzergreifend.',
        'Ich kann alleine gut sein.',
        'Ich fühle mich in Beziehungen kontrolliert oder eingeengt.'
      ], bands:[
        {max:10, label:'Sicherer Bindungsstil', advice:'Du hast eine sichere Basis in Beziehungen. Weiter so.'},
        {max:20, label:'Ambivalenter/Vermeidender Stil', advice:'Einige Unsicherheiten in Beziehungen. Selbstreflexion und Kommunikation helfen.'},
        {max:30, label:'Unsicherer Bindungsstil', advice:'Deutliche Unsicherheiten. Professionelle Unterstützung kann helfen.'}
      ]},
      { id:'mindfulness', name:'Achtsamkeits-Test', desc:'Wie achtsam bist du im Alltag?', questions:[
        'Ich bin im gegenwärtigen Moment präsent.',
        'Ich bemerke meine Gedanken, ohne mich von ihnen mitreißen zu lassen.',
        'Ich esse bewusst und langsam.',
        'Ich bemerke meine körperlichen Empfindungen.',
        'Ich handle bewusst, nicht automatisch.',
        'Ich bin nicht in der Vergangenheit oder Zukunft verloren.',
        'Ich kann Emotionen beobachten, ohne sie zu bewerten.',
        'Ich bin aufmerksam bei alltäglichen Aktivitäten.',
        'Ich bemerke die Schönheit um mich herum.',
        'Ich atme bewusst und tief.'
      ], bands:[
        {max:10, label:'Geringe Achtsamkeit', advice:'Achtsamkeit kann trainiert werden. Beginne mit 5 Minuten täglich.'},
        {max:20, label:'Moderate Achtsamkeit', advice:'Du hast eine solide Basis. Weiter üben.'},
        {max:30, label:'Hohe Achtsamkeit', advice:'Du bist sehr achtsam. Weiter so.'}
      ]},
      { id:'worklife', name:'Work-Life-Balance-Test', desc:'Wie ausgewogen ist dein Leben?', questions:[
        'Ich habe genug Zeit für Familie und Freunde.',
        'Ich kann Arbeit und Freizeit trennen.',
        'Ich mache regelmäßig Pausen.',
        'Ich habe Hobbys und Interessen außerhalb der Arbeit.',
        'Ich fühle mich nicht von der Arbeit überwältigt.',
        'Ich kann "nein" zu Überstunden sagen.',
        'Ich mache Urlaub und erhole mich.',
        'Ich habe eine gesunde Beziehung zu Technologie.',
        'Ich bin mit meiner Work-Life-Balance zufrieden.',
        'Ich habe Zeit für Selbstfürsorge.'
      ], bands:[
        {max:10, label:'Schlechte Balance', advice:'Work-Life-Balance verbessern: Grenzen setzen, Prioritäten, Pausen.'},
        {max:20, label:'Mittlere Balance', advice:'Einige Verbesserungsmöglichkeiten. Balance bewusst gestalten.'},
        {max:30, label:'Gute Balance', advice:'Du hast eine gesunde Balance. Weiter so.'}
      ]}
    ];
    // state for current test
    let currentTest = null;
    let testAnswers = {};
    html(`
      <section class="view selftests">
        <div class="hero">
          <h1>📋 Selbsttests (Selbsterkenntnis)</h1>
          <p class="muted">Coaching-orientierte Selbsttests – <strong>keine medizinische Beratung</strong>. Sie helfen dir, dich selbst besser zu verstehen. Bei anhaltenden Beschwerden: professionelle Hilfe suchen.</p>
        </div>
        <div class="card" style="background:linear-gradient(135deg,#3a1a1a,var(--card));border-color:#ef4444">
          <p class="muted small">⚠️ <strong>Wichtiger Hinweis:</strong> Diese Tests sind Selbsteinschätzungen, keine Diagnosen. Sie ersetzen keine medizinische oder psychologische Beratung. Bei gesundheitlichen Beschwerden wende dich an einen Arzt oder Therapeuten.</p>
        </div>
        <div id="testList" class="card">
          <h3>Verfügbare Tests</h3>
          <div class="test-grid">
            ${tests.map(t=>`<button class="test-btn" data-test="${t.id}">${esc(t.name)}<span class="muted small" style="display:block;margin-top:4px">${esc(t.desc)}</span></button>`).join('')}
          </div>
        </div>
        <div id="testArea" style="display:none"></div>
        <div id="testResult" style="display:none"></div>
      </section>
    `);
    // store tests globally for access
    window._selfTests = tests;
    document.querySelectorAll('.test-btn').forEach(b=>{
      b.addEventListener('click', ()=>{
        const test = tests.find(t=>t.id===b.dataset.test);
        if(!test) return;
        currentTest = test;
        testAnswers = {};
        document.getElementById('testList').style.display='none';
        const area = document.getElementById('testArea');
        area.style.display='block';
        area.innerHTML = `
          <div class="card">
            <h3>${esc(test.name)}</h3>
            <p class="muted small">${esc(test.desc)}</p>
            ${test.questions.map((q,qi)=>`
              <div class="test-q">
                <p class="tq-text">${qi+1}. ${esc(q)}</p>
                <div class="tq-options">
                  ${[0,1,2,3].map(v=>`<label class="tq-opt"><input type="radio" name="q${qi}" value="${v}" /> ${['Nie','Selten','Oft','Immer'][v]}</label>`).join('')}
                </div>
              </div>
            `).join('')}
            <button class="btn primary" id="submitTest" style="margin-top:12px">Auswerten</button>
            <button class="btn ghost small" id="backToTests" style="margin-top:12px;margin-left:8px">Zurück</button>
          </div>
        `;
        document.getElementById('backToTests')?.addEventListener('click', ()=>{
          document.getElementById('testArea').style.display='none';
          document.getElementById('testResult').style.display='none';
          document.getElementById('testList').style.display='block';
          currentTest=null;
        });
        document.getElementById('submitTest')?.addEventListener('click', ()=>{
          // collect answers
          let total = 0;
          let allAnswered = true;
          test.questions.forEach((q,qi)=>{
            const sel = document.querySelector(`input[name="q${qi}"]:checked`);
            if(!sel){ allAnswered=false; return; }
            total += +sel.value;
          });
          if(!allAnswered){ toast('⚠️ Bitte alle Fragen beantworten'); return; }
          // find band
          const band = test.bands.find(b=> total<=b.max) || test.bands[test.bands.length-1];
          const resultEl = document.getElementById('testResult');
          resultEl.style.display='block';
          resultEl.innerHTML = `
            <div class="card">
              <h3>Ergebnis: ${esc(test.name)}</h3>
              <div class="stat-card" style="margin:12px 0"><div class="stat-val">${total}</div><div class="stat-label">von ${test.questions.length*3} Punkten</div></div>
              <p><strong>${esc(band.label)}</strong></p>
              <p class="muted small" style="margin-top:8px">${esc(band.advice)}</p>
              <p class="muted small" style="margin-top:12px">⚠️ Keine medizinische Diagnose. Bei anhaltenden Beschwerden: Fachperson konsultieren.</p>
              <button class="btn ghost small" id="retryTest" style="margin-top:8px">Nochmal</button>
              <button class="btn ghost small" id="backToTests2" style="margin-top:8px;margin-left:8px">Zurück zur Übersicht</button>
            </div>
          `;
          document.getElementById('retryTest')?.addEventListener('click', ()=>{
            resultEl.style.display='none';
            // re-render test
            const btn = document.querySelector(`.test-btn[data-test="${test.id}"]`);
            if(btn) btn.click();
          });
          document.getElementById('backToTests2')?.addEventListener('click', ()=>{
            document.getElementById('testArea').style.display='none';
            document.getElementById('testResult').style.display='none';
            document.getElementById('testList').style.display='block';
            currentTest=null;
          });
          // save result
          Store.update(s=>{
            if(!s.selfTests) s.selfTests={};
            s.selfTests[test.id] = {score:total, date:todayKey(), band:band.label};
          });
          AudioFX.success();
        });
      });
    });
  }

  // ---------- Relationships view ----------
  function relationships(){
    const st = Store.get();
    const today = todayKey();
    const rels = st.relationships||[];
    const todayRel = rels.find(r=>r.date===today);
    const commEx = ['Aktives Zuhören (5 Min.)','Grenzen setzen (sagen was du brauchst)','Konflikt ansprechen (Ich-Botschaft)','Dankbarkeit ausdrücken (jemandem sagen, dass er/sie wichtig ist)','Qualitätszeit (30 Min. ohne Handy)','Empathie-Übung (Perspektive wechseln)','Verzeihen (einen Groll loslassen)','Ehrliches Feedback geben'];
    html(`
      <section class="view relationships">
        <div class="hero">
          <h1>🤝 Beziehungen & Soziales</h1>
          <p class="muted">Die #1 Lebensbereich nach Gesundheit. Beziehungen machen uns menschlich.</p>
        </div>
        <div class="card">
          <h3>Soziale Batterie</h3>
          <p class="muted small">Wie voll ist deine soziale Batterie heute?</p>
          <div class="emoji-scale" id="socialBattery" style="justify-content:center;margin:12px 0">
            ${['🪫','🔋','⚡','🔥','🚀'].map((e,i)=>`<button class="scale-btn ${todayRel?.battery===(i+1)?'selected':''}" data-bat="${i+1}">${e}</button>`).join('')}
          </div>
          <p class="muted small">Introvertiert? Extrovertiert? Beides ist okay. Höre auf deine Batterie.</p>
        </div>
        <div class="card">
          <h3>Beziehungs-Journal (heute)</h3>
          <p class="muted small">Für wen bist du heute dankbar? Was war eine schöne Interaktion?</p>
          <textarea id="relText" rows="3" placeholder="Heute war ich dankbar für...">${esc(todayRel?.text||'')}</textarea>
          <button class="btn primary small" id="saveRel" style="margin-top:8px">Speichern</button>
        </div>
        <div class="card">
          <h3>Kommunikations-Übungen</h3>
          <p class="muted small">Hake ab, was du heute gemacht hast.</p>
          <ul class="health-ex-list">
            ${commEx.map(e=>`<li><label><input type="checkbox" class="comm-check" data-comm="${esc(e)}" ${((rels.find(r=>r.date===today)?.comms)||[]).includes(e)?'checked':''} /> ${esc(e)}</label></li>`).join('')}
          </ul>
        </div>
        <div class="card">
          <h3>Letzte Einträge</h3>
          <ul class="wins-list">
            ${rels.slice(-7).reverse().map(r=>`<li><strong>${r.date}</strong>: ${esc(r.text||'—')} ${r.battery?['','🪫','🔋','⚡','🔥','🚀'][r.battery]:''}</li>`).join('') || '<li class="muted">Noch keine Einträge.</li>'}
          </ul>
        </div>
      </section>
    `);
    // social battery
    document.querySelectorAll('#socialBattery .scale-btn').forEach(b=>{
      b.addEventListener('click', ()=>{
        document.querySelectorAll('#socialBattery .scale-btn').forEach(x=>x.classList.remove('selected'));
        b.classList.add('selected');
      });
    });
    document.getElementById('saveRel')?.addEventListener('click', ()=>{
      const text = document.getElementById('relText').value.trim();
      const batBtn = document.querySelector('#socialBattery .scale-btn.selected');
      const battery = batBtn ? +batBtn.dataset.bat : 0;
      Store.update(s=>{
        if(!s.relationships) s.relationships=[];
        s.relationships = s.relationships.filter(r=>r.date!==today);
        s.relationships.push({date:today, text, battery, comms: (s.relationships.find(r=>r.date===today)?.comms)||[]});
        s.xp += 3; recalcLevel(s);
      });
      AudioFX.success();
      toast('🤝 Gespeichert');
      relationships();
    });
    // comm checkboxes
    document.querySelectorAll('.comm-check').forEach(cb=>{
      cb.addEventListener('change', ()=>{
        Store.update(s=>{
          if(!s.relationships) s.relationships=[];
          let entry = s.relationships.find(r=>r.date===today);
          if(!entry){ entry={date:today, text:'', battery:0, comms:[]}; s.relationships.push(entry); }
          if(cb.checked){ if(!entry.comms.includes(cb.dataset.comm)) entry.comms.push(cb.dataset.comm); }
          else { entry.comms = entry.comms.filter(c=>c!==cb.dataset.comm); }
        });
        AudioFX.click();
      });
    });
  }

  // ---------- Habit Tracker view ----------
  function habits(){
    const st = Store.get();
    const today = todayKey();
    const habitList = st.habits||[];
    const hasRitual = habitList.some(h=>h.name==='Start-Ritual');
    html(`
      <section class="view habits">
        <div class="hero">
          <h1>✅ Habit Tracker</h1>
          <p class="muted">Tägliche Gewohnheiten – granular, nicht nur Streaks. Jeder Tag zählt.</p>
        </div>
        <div class="card ritual-card">
          <div class="ritual-top">
            <div class="ritual-icon">🕯️</div>
            <div style="flex:1">
              <h3>Start-Ritual – zuerst</h3>
              <p class="muted small">Wasser trinken, 3 Atemzüge, „Ich beginne jetzt". Das rekonfiguriert dein Nervensystem – 3 Minuten, und der Fokus kommt von selbst.</p>
            </div>
          </div>
          <div class="row" style="margin-top:12px">
            <button class="btn primary small" id="addRitualHabit">${hasRitual?'✓ In deinen Gewohnheiten':'Als Habit hinzufügen'}</button>
            <button class="icon-btn" id="ritualAddTask" title="Aufgabe erstellen">+</button>
          </div>
          <div id="ritualTaskBox" style="display:none;margin-top:10px">
            <div class="row">
              <input id="ritualTaskInput" type="text" placeholder="Was willst du angehen?" style="flex:1" />
              <button class="btn small" id="ritualTaskSave">Aufgabe</button>
            </div>
          </div>
        </div>
        <div class="card">
          <h3>Neue Gewohnheit</h3>
          <div class="row">
            <input id="habitName" type="text" placeholder="z.B. 10 Min. lesen" style="flex:1" />
            <select id="habitFreq">
              <option value="daily">Täglich</option>
              <option value="weekdays">Werktags</option>
              <option value="weekly">Wöchentlich</option>
            </select>
            <button class="btn primary small" id="addHabit">+</button>
          </div>
        </div>
        <div class="card">
          <h3>Heute (${today})</h3>
          ${habitList.length===0 ? '<p class="muted small">Noch keine Gewohnheiten. Füge oben eine hinzu.</p>' : `
          <ul class="habit-list">
            ${habitList.map((h,hi)=>{
              const todayDone = (h.log||[]).includes(today);
              const streak = calcHabitStreak(h);
              return `<li class="habit-item ${todayDone?'done':''}">
                <button class="habit-check ${todayDone?'checked':''}" data-habit="${hi}">${todayDone?'✓':''}</button>
                <div class="habit-info">
                  <div class="habit-name">${esc(h.name)}</div>
                  <div class="muted small">${h.freq==='daily'?'Täglich':h.freq==='weekdays'?'Werktags':'Wöchentlich'} · Streak: ${streak} Tage · ${ (h.log||[]).length } Gesamt</div>
                </div>
                <button class="icon-btn" data-delhabit="${hi}" title="Löschen">🗑️</button>
              </li>`;
            }).join('')}
          </ul>
          `}
        </div>
        <div class="card">
          <h3>Letzte 7 Tage</h3>
          <div class="habit-calendar">
            ${(() => {
              const days = [];
              for(let i=6;i>=0;i--){
                const d = new Date(); d.setDate(d.getDate()-i);
                const key = d.toISOString().slice(0,10);
                const dayName = d.toLocaleDateString('de-DE',{weekday:'short'});
                const doneCount = habitList.filter(h=>(h.log||[]).includes(key)).length;
                const total = habitList.length;
                days.push({key, dayName, doneCount, total});
              }
              return days.map(d=>`
                <div class="habit-day ${d.doneCount===d.total && d.total>0?'full':''}">
                  <div class="hd-name">${d.dayName}</div>
                  <div class="hd-count">${d.doneCount}/${d.total}</div>
                  <div class="hd-bar"><div class="hd-fill" style="width:${d.total?Math.round(d.doneCount/d.total*100):0}%"></div></div>
                </div>
              `).join('');
            })()}
          </div>
        </div>
      </section>
    `);
    function calcHabitStreak(h){
      const log = h.log||[];
      let streak=0;
      const d = new Date();
      for(let i=0;i<365;i++){
        const key = d.toISOString().slice(0,10);
        if(log.includes(key)){ streak++; d.setDate(d.getDate()-1); }
        else break;
      }
      return streak;
    }
    document.getElementById('addHabit')?.addEventListener('click', ()=>{
      const name = document.getElementById('habitName').value.trim();
      if(!name){ toast('⚠️'); return; }
      const freq = document.getElementById('habitFreq').value;
      Store.update(s=>{
        if(!s.habits) s.habits=[];
        s.habits.push({name, freq, log:[], created:today});
      });
      AudioFX.success();
      toast('✅ Gewohnheit hinzugefügt');
      habits();
    });
    document.querySelectorAll('.habit-check').forEach(b=>{
      b.addEventListener('click', ()=>{
        const hi = +b.dataset.habit;
        Store.update(s=>{
          const h = s.habits[hi];
          if(!h.log) h.log=[];
          if(h.log.includes(today)){ h.log = h.log.filter(d=>d!==today); }
          else { h.log.push(today); }
        });
        AudioFX.click();
        habits();
      });
    });
    document.querySelectorAll('[data-delhabit]').forEach(b=>{
      b.addEventListener('click', ()=>{
        if(!confirm('Löschen?')) return;
        Store.update(s=>{ s.habits.splice(+b.dataset.delhabit,1); });
        toast('🗑️');
        habits();
      });
    });
    // Start-Ritual: add as habit
    document.getElementById('addRitualHabit')?.addEventListener('click', ()=>{
      if(hasRitual){ toast('✓ Bereits dabei'); return; }
      Store.update(s=>{
        if(!s.habits) s.habits=[];
        s.habits.unshift({name:'Start-Ritual', freq:'daily', log:[], created:today});
      });
      AudioFX.success();
      toast('🕯️ Start-Ritual oben angelegt');
      habits();
    });
    // Start-Ritual: small + -> create task inline
    document.getElementById('ritualAddTask')?.addEventListener('click', ()=>{
      const box = document.getElementById('ritualTaskBox');
      box.style.display = box.style.display==='none'?'block':'none';
      if(box.style.display==='block') document.getElementById('ritualTaskInput')?.focus();
    });
    document.getElementById('ritualTaskSave')?.addEventListener('click', ()=>{
      const title = document.getElementById('ritualTaskInput').value.trim();
      if(!title){ toast('⚠️'); return; }
      Store.update(s=>{
        if(!s.tasks) s.tasks=[];
        s.tasks.unshift({id:Date.now(), title, nextAction:'Erst 3 Atemzüge, dann los', priority:'high', tag:'Ritual', done:false, createdAt:Date.now(), breakdown:[]});
      });
      AudioFX.success();
      toast('✅ Aufgabe erstellt – sie ist jetzt dein One Thing');
      habits();
    });
  }

  // ---------- Finances view ----------
  function finances(){
    const st = Store.get();
    const today = todayKey();
    const thisMonth = today.slice(0,7);
    const accounts = st.accounts||[];
    if(finSelectedAccount!=='all' && !accounts.some(a=>a.id===finSelectedAccount)) finSelectedAccount='all';
    const inScope = e => finSelectedAccount==='all' ? true : e.accountId===finSelectedAccount;
    const entries = (st.finances||[]).filter(inScope);
    const subs = (st.subscriptions||[]).filter(inScope);
    const cur = accounts.find(a=>a.id===finSelectedAccount);
    const curBalance = cur ? ((st.accountBalances||{})[cur.id]||0) : 0;
    const monthEntries = entries.filter(e=>e.date.startsWith(thisMonth));
    const income = monthEntries.filter(e=>e.type==='income').reduce((a,e)=>a+e.amount,0);
    const expense = monthEntries.filter(e=>e.type==='expense').reduce((a,e)=>a+e.amount,0);
    const balance = income - expense;
    const budget = st.startBudget||0;
    const subTotal = subs.reduce((a,x)=>a+(x.amount||0),0);
    const remaining = budget - subTotal;
    const catMap = {};
    monthEntries.filter(e=>e.type==='expense').forEach(e=>{ catMap[e.category||'Sonstiges']=(catMap[e.category||'Sonstiges']||0)+e.amount; });
    const cats = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);
    const viewName = finSelectedAccount==='all' ? 'Gesamt' : (cur ? cur.name : 'Gesamt');
    const ids = ['all', ...accounts.map(a=>a.id)];
    html(`
      <section class="view finances">
        <div class="hero">
          <h1>💰 Finanzen</h1>
          <p class="muted">Gesamt oder einzelne Konten – du entscheidest, was du siehst.</p>
        </div>
        <div class="account-switcher" id="accountSwitcher">
          <div class="account-chips">
            <button class="account-chip ${finSelectedAccount==='all'?'selected':''}" data-account="all">Gesamt</button>
            ${accounts.map(a=>`<button class="account-chip ${finSelectedAccount===a.id?'selected':''}" data-account="${a.id}">${esc(a.icon||'🏦')} ${esc(a.name)}</button>`).join('')}
            <button class="account-chip" id="addAccountBtn">＋ Konto</button>
          </div>
          <div class="account-nav">
            <button class="icon-btn" id="accountPrev" title="Zurück">←</button>
            <button class="icon-btn" id="accountNext" title="Weiter">→</button>
          </div>
        </div>
        <div id="newAccountBox" class="card" style="display:none">
          <div class="row">
            <input id="newAccountName" type="text" placeholder="Name (z.B. Bargeld)" style="flex:1" />
            <select id="newAccountIcon">
              <option value="🏦">🏦 Konto</option>
              <option value="💵">💵 Bargeld</option>
              <option value="💳">💳 Karte</option>
              <option value="🏠">🏠 Sparkonto</option>
            </select>
            <input id="newAccountBalance" type="number" step="0.01" placeholder="Startbetrag" style="width:110px" />
            <button class="btn primary small" id="newAccountSave">Anlegen</button>
          </div>
        </div>
        ${cur ? `<div class="card account-card">
          <h3>${esc(cur.icon||'🏦')} ${esc(cur.name)}</h3>
          <p class="muted small">Aktueller Stand: <strong>${curBalance.toFixed(2)} €</strong></p>
          <div class="row">
            <input id="editBalance" type="number" step="0.01" value="${curBalance}" style="flex:1" />
            <button class="btn small" id="saveBalance">Stand setzen</button>
            <button class="btn ghost small" id="delAccount">Löschen</button>
          </div>
        </div>` : ''}
        <div class="card">
          <h3>${esc(viewName)} · ${thisMonth}</h3>
          <div class="weekly-grid">
            <div><strong style="color:var(--success)">+${income.toFixed(2)} €</strong><br/><span class="muted small">Einnahmen</span></div>
            <div><strong style="color:var(--danger)">-${expense.toFixed(2)} €</strong><br/><span class="muted small">Ausgaben</span></div>
            <div><strong style="color:${balance>=0?'var(--success)':'var(--danger)'}">${balance.toFixed(2)} €</strong><br/><span class="muted small">Saldo</span></div>
          </div>
        </div>
        ${finSelectedAccount==='all' ? `
        <div class="card">
          <h3>💰 Startbudget</h3>
          <p class="muted small">Was steht dir im Monat zur Verfügung? Einmal eintragen – der Rest rechnet sich selbst.</p>
          <div class="row" style="margin-top:8px">
            <input id="startBudget" type="number" step="0.01" value="${budget||''}" placeholder="z.B. 1800" style="flex:1" />
            <button class="btn primary small" id="saveBudget">Speichern</button>
          </div>
        </div>` : ''}
        <div class="card">
          <h3>🔁 Abos & monatliche Kosten</h3>
          <p class="muted small">Fixkosten, die jeden Monat kommen – sinnvoll sortiert.</p>
          <div class="row" style="margin-top:8px">
            <input id="subName" type="text" placeholder="Was?" style="flex:1" />
            <input id="subAmount" type="number" step="0.01" placeholder="€/Monat" style="width:110px" />
            <select id="subCat">
              <option value="wohnen">Wohnen</option>
              <option value="strom">Strom</option>
              <option value="handy">Handy/Internet</option>
              <option value="streaming">Streaming</option>
              <option value="fitness">Fitness</option>
              <option value="versicherung">Versicherung</option>
              <option value="sonstiges">Sonstiges</option>
            </select>
            <button class="btn primary small" id="addSub">+</button>
          </div>
          ${subs.length ? `
            <ul class="wins-list" style="margin-top:12px">
              ${subs.map((x,i)=>`<li><span class="tag">${esc(x.category)}</span> ${esc(x.name)} <strong>${x.amount.toFixed(2)} €</strong> <button class="icon-btn" data-delsub="${i}" title="Entfernen">🗑️</button></li>`).join('')}
            </ul>
            <div class="weekly-grid" style="margin-top:12px">
              <div><strong>${subTotal.toFixed(2)} €</strong><br/><span class="muted small">Fixkosten/Monat</span></div>
              <div><strong style="color:${remaining>=0?'var(--success)':'var(--danger)'}">${remaining.toFixed(2)} €</strong><br/><span class="muted small">Nach Fixkosten</span></div>
            </div>
          ` : '<p class="muted small" style="margin-top:8px">Noch keine Abos eingetragen.</p>'}
        </div>
        ${cats.length ? `<div class="card">
          <h3>📊 Kategorien ${finSelectedAccount==='all'?'kontenübergreifend':'in '+esc(viewName)}</h3>
          ${cats.map(([c,v])=>`<div class="cat-row"><span>${esc(c)}</span><div class="cat-bar"><div style="width:${Math.round(v/expense*100)}%"></div></div><strong>${v.toFixed(2)} €</strong></div>`).join('')}
        </div>` : ''}
        <div class="card">
          <h3>Neuer Eintrag</h3>
          <div class="row">
            <select id="finType">
              <option value="expense">Ausgabe</option>
              <option value="income">Einnahme</option>
            </select>
            <select id="finAccount">
              <option value="all">Gesamt (ohne Konto)</option>
              ${accounts.map(a=>`<option value="${a.id}" ${finSelectedAccount===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}
            </select>
            <input id="finAmount" type="number" step="0.01" placeholder="Betrag (€)" style="flex:1" />
            <input id="finCategory" type="text" placeholder="Kategorie" style="flex:1" />
            <input id="finNote" type="text" placeholder="Notiz" style="flex:1" />
            <button class="btn primary small" id="addFin">+</button>
          </div>
        </div>
        <div class="card">
          <h3>Letzte Einträge (${esc(viewName)})</h3>
          <ul class="wins-list">
            ${entries.slice(-15).reverse().map(e=>`<li><span style="color:${e.type==='income'?'var(--success)':'var(--danger)'}">${e.type==='income'?'+':'-'}${e.amount.toFixed(2)} €</span> ${esc(e.category)} ${e.note?'· '+esc(e.note):''} ${e.accountId && !accounts.some(a=>a.id===e.accountId) && e.accountLabel?'· <em class="muted small">(ehem. '+esc(e.accountLabel)+')</em>':''} <span class="muted small">${e.date}</span></li>`).join('') || '<li class="muted">Noch keine Einträge.</li>'}
          </ul>
        </div>
        <div class="card">
          <h3>💡 Finanz-Bewusstsein</h3>
          <p class="muted small">Nicht Budgetieren ist das Ziel – sondern Bewusstsein. Wo geht dein Geld hin? Was bringt dir wirklich Wert?</p>
        </div>
      </section>
    `);
    // account switching (click + swipe)
    const switchTo = id => { finSelectedAccount = id; finances(); };
    document.querySelectorAll('.account-chip[data-account]').forEach(b=> b.addEventListener('click', ()=> switchTo(b.dataset.account)));
    document.getElementById('accountPrev')?.addEventListener('click', ()=>{
      const i = ids.indexOf(finSelectedAccount); switchTo(ids[(i-1+ids.length)%ids.length]);
    });
    document.getElementById('accountNext')?.addEventListener('click', ()=>{
      const i = ids.indexOf(finSelectedAccount); switchTo(ids[(i+1)%ids.length]);
    });
    let touchX = null;
    const sw = document.getElementById('accountSwitcher');
    if(sw){
      sw.addEventListener('touchstart', e=>{ touchX = e.touches[0].clientX; }, {passive:true});
      sw.addEventListener('touchend', e=>{
        if(touchX===null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if(Math.abs(dx)>60){ const i=ids.indexOf(finSelectedAccount); switchTo(ids[(i+(dx<0?1:-1)+ids.length)%ids.length]); }
        touchX=null;
      }, {passive:true});
    }
    document.getElementById('addAccountBtn')?.addEventListener('click', ()=>{
      const box=document.getElementById('newAccountBox'); box.style.display = box.style.display==='none'?'block':'none';
    });
    document.getElementById('newAccountSave')?.addEventListener('click', ()=>{
      const name=document.getElementById('newAccountName').value.trim();
      const icon=document.getElementById('newAccountIcon').value;
      const bal=parseFloat(document.getElementById('newAccountBalance').value)||0;
      if(!name){ toast('⚠️'); return; }
      const id='acc_'+Date.now();
      Store.update(s=>{
        if(!s.accounts) s.accounts=[];
        s.accounts.push({id,name,icon});
        if(!s.accountBalances) s.accountBalances={};
        s.accountBalances[id]=bal;
      });
      finSelectedAccount=id;
      AudioFX.success();
      toast('🏦 Konto angelegt');
      finances();
    });
    document.getElementById('saveBalance')?.addEventListener('click', ()=>{
      const v=parseFloat(document.getElementById('editBalance').value);
      if(isNaN(v)){ toast('⚠️'); return; }
      Store.update(s=>{ if(!s.accountBalances) s.accountBalances={}; s.accountBalances[finSelectedAccount]=v; });
      toast('💰 Stand gespeichert'); finances();
    });
    document.getElementById('delAccount')?.addEventListener('click', ()=>{
      if(!confirm('Konto löschen? Einträge bleiben im Gesamt.')) return;
      Store.update(s=>{ s.accounts=(s.accounts||[]).filter(a=>a.id!==finSelectedAccount); });
      finSelectedAccount='all'; toast('🗑️'); finances();
    });
    document.getElementById('saveBudget')?.addEventListener('click', ()=>{
      const v = parseFloat(document.getElementById('startBudget').value);
      if(isNaN(v) || v<0){ toast('⚠️'); return; }
      Store.update(s=>{ s.startBudget = v; });
      AudioFX.success();
      toast('💰 Startbudget gespeichert');
      finances();
    });
    document.getElementById('addSub')?.addEventListener('click', ()=>{
      const name = document.getElementById('subName').value.trim();
      const amount = parseFloat(document.getElementById('subAmount').value);
      const category = document.getElementById('subCat').value;
      if(!name || isNaN(amount) || amount<=0){ toast('⚠️'); return; }
      Store.update(s=>{
        if(!s.subscriptions) s.subscriptions=[];
        s.subscriptions.push({name, amount, category, accountId:finSelectedAccount==='all'?null:finSelectedAccount});
      });
      AudioFX.success();
      toast('🔁 Abos gespeichert');
      finances();
    });
    document.querySelectorAll('[data-delsub]').forEach(b=>{
      b.addEventListener('click', ()=>{
        Store.update(s=>{ s.subscriptions.splice(+b.dataset.delsub,1); });
        finances();
      });
    });
    document.getElementById('addFin')?.addEventListener('click', ()=>{
      const type = document.getElementById('finType').value;
      const acc = document.getElementById('finAccount').value;
      const amount = parseFloat(document.getElementById('finAmount').value);
      const category = document.getElementById('finCategory').value.trim() || 'Sonstiges';
      const note = document.getElementById('finNote').value.trim();
      if(!amount || amount<=0){ toast('⚠️'); return; }
      Store.update(s=>{
        if(!s.finances) s.finances=[];
        const account = acc==='all' ? null : (s.accounts||[]).find(a=>a.id===acc);
        s.finances.push({date:today, type, amount, category, note, accountId:account?account.id:null, accountLabel:account?account.name:null});
        if(account){
          if(!s.accountBalances) s.accountBalances={};
          s.accountBalances[account.id] = (s.accountBalances[account.id]||0) + (type==='income'?amount:-amount);
        }
      });
      AudioFX.success();
      toast(acc==='all' ? '💰 Eintrag gespeichert' : '💰 Eintrag gespeichert · Kontostand angepasst');
      finances();
    });
  }

  // ---------- Learning view ----------
  function learning(){
    const st = Store.get();
    const today = todayKey();
    const sessions = st.learning||[];
    const totalMin = sessions.reduce((a,s)=>a+(s.minutes||0),0);
    html(`
      <section class="view learning">
        <div class="hero">
          <h1>📚 Lernen & Studium</h1>
          <p class="muted">Spaced Repetition, Fokus, Fortschritt. Lernen ist eine Gewohnheit.</p>
        </div>
        <div class="card">
          <h3>Neue Lern-Session</h3>
          <div class="row">
            <input id="learnTopic" type="text" placeholder="Thema" style="flex:1" />
            <input id="learnMin" type="number" placeholder="Minuten" style="width:80px" />
            <select id="learnType">
              <option value="study">Studium</option>
              <option value="reading">Lesen</option>
              <option value="practice">Übung</option>
              <option value="review">Wiederholung</option>
            </select>
            <button class="btn primary small" id="addLearn">+</button>
          </div>
        </div>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-val">${sessions.length}</div><div class="stat-label">Sessions</div></div>
          <div class="stat-card"><div class="stat-val">${totalMin}</div><div class="stat-label">Lernminuten</div></div>
          <div class="stat-card"><div class="stat-val">${[...new Set(sessions.map(s=>s.topic))].length}</div><div class="stat-label">Themen</div></div>
        </div>
        <div class="card">
          <h3>Letzte Sessions</h3>
          <ul class="wins-list">
            ${sessions.slice(-15).reverse().map(s=>`<li><strong>${s.topic}</strong> · ${s.minutes} Min · ${s.type} <span class="muted small">${s.date}</span></li>`).join('') || '<li class="muted">Noch keine Sessions.</li>'}
          </ul>
        </div>
        <div class="card">
          <h3>💡 Lern-Prinzipien</h3>
          <ul class="health-ex-list">
            <li><strong>Spaced Repetition:</strong> Wiederhole in steigenden Abständen (1d, 3d, 7d, 14d, 30d).</li>
            <li><strong>Active Recall:</strong> Nicht lesen – abfragen. Schließe das Buch und erkläre es.</li>
            <li><strong>Feynman-Technik:</strong> Erkläre es einem Kind. Wenn du es nicht kannst, hast du es nicht verstanden.</li>
            <li><strong>Interleaving:</strong> Themen mischen statt blocken. Besser für Langzeitgedächtnis.</li>
            <li><strong>Sleep & Lernen:</strong> Schlaf konsolidiert Erinnerungen. Lerne vor dem Schlaf.</li>
          </ul>
        </div>
      </section>
    `);
    document.getElementById('addLearn')?.addEventListener('click', ()=>{
      const topic = document.getElementById('learnTopic').value.trim();
      const minutes = +document.getElementById('learnMin').value;
      const type = document.getElementById('learnType').value;
      if(!topic || !minutes){ toast('⚠️'); return; }
      Store.update(s=>{
        if(!s.learning) s.learning=[];
        s.learning.push({date:today, topic, minutes, type});
        s.xp += Math.floor(minutes/5); recalcLevel(s);
      });
      AudioFX.success();
      toast('📚 Session geloggt');
      learning();
    });
  }

  // ---------- Creativity view ----------
  function creativity(){
    const st = Store.get();
    const today = todayKey();
    const ideas = st.creativity||[];
    html(`
      <section class="view creativity">
        <div class="hero">
          <h1>🎨 Kreativität & Ideen</h1>
          <p class="muted">Ideen festhalten, kreativ werden, ausdrücken. Kreativität ist eine Gewohnheit.</p>
        </div>
        <div class="card">
          <h3>Neue Idee</h3>
          <textarea id="ideaText" rows="2" placeholder="Was ist dir eingefallen?"></textarea>
          <div class="row" style="margin-top:8px">
            <select id="ideaType">
              <option value="idea">Idee</option>
              <option value="inspiration">Inspiration</option>
              <option value="project">Projekt</option>
              <option value="art">Kunst/Kreativ</option>
            </select>
            <button class="btn primary small" id="addIdea">Speichern</button>
          </div>
        </div>
        <div class="card">
          <h3>Ideen-Pool (${ideas.length})</h3>
          <ul class="wins-list">
            ${ideas.slice(-20).reverse().map(i=>`<li><span class="tag">${esc(i.type)}</span> ${esc(i.text)} <span class="muted small">${i.date}</span></li>`).join('') || '<li class="muted">Noch keine Ideen. Fang an zu sammeln!</li>'}
          </ul>
        </div>
        <div class="card">
          <h3>🎨 Kreativitäts-Übungen</h3>
          <ul class="health-ex-list">
            <li><strong>Morning Pages:</strong> 3 Seiten freies Schreiben jeden Morgen. Keine Zensur.</li>
            <li><strong>Ideen-Walk:</strong> 20 Min. spazieren, dabei Ideen sammeln. Kein Handy.</li>
            <li><strong>Constraint-Übung:</strong> Erstelle etwas mit einer Einschränkung (nur 3 Farben, 100 Wörter, etc.).</li>
            <li><strong>Remix:</strong> Nimm eine bestehende Idee und verändere ein Element.</li>
            <li><strong>Brainstorming (10 Min.):</strong> So viele Ideen wie möglich, keine Bewertung.</li>
            <li><strong>Kreatives Lesen:</strong> Lies etwas außerhalb deines Fachgebiets.</li>
          </ul>
        </div>
        <div class="card">
          <h3>💡 Kreativitäts-Prinzipien</h3>
          <ul class="health-ex-list">
            <li><strong>Quantität > Qualität:</strong> Erst produzieren, dann selektieren. Viele Ideen = mehr gute Ideen.</li>
            <li><strong>Routinen befreien:</strong> Kreativität braucht Struktur (feste Zeit, fester Ort).</li>
            <li><strong>Langeweile ist der Nährboden:</strong> Nicht jede Lücke mit Input füllen.</li>
            <li><strong>Kombinieren:</strong> Kreativität ist oft Rekombination bestehender Elemente.</li>
            <li><strong>Scheitern erlaubt:</strong> Schlechte Ideen sind der Weg zu guten.</li>
          </ul>
        </div>
      </section>
    `);
    document.getElementById('addIdea')?.addEventListener('click', ()=>{
      const text = document.getElementById('ideaText').value.trim();
      const type = document.getElementById('ideaType').value;
      if(!text){ toast('⚠️'); return; }
      Store.update(s=>{
        if(!s.creativity) s.creativity=[];
        s.creativity.push({date:today, text, type});
        s.xp += 2; recalcLevel(s);
      });
      AudioFX.success();
      toast('🎨 Idee gespeichert');
      creativity();
    });
  }

  // ---------- Goals & Vision view ----------
  function goals(){
    const st = Store.get();
    const today = todayKey();
    const list = st.goals||[];
    const catIcon = c => ({alltag:'🌅', gesundheit:'💚', beziehungen:'🤝', arbeit:'💼', kreativitaet:'🎨', sinn:'🌱'}[c]||'🎯');
    const catLabel = c => ({alltag:'Alltag', gesundheit:'Gesundheit', beziehungen:'Beziehungen', arbeit:'Arbeit', kreativitaet:'Kreativität', sinn:'Sinn & Entwicklung'}[c]||c);
    const statusLabel = s => ({active:'aktiv', drift:'ins Stocken', changed:'geändert', done:'erreicht', obsolete:'obsolet'}[s]||s||'aktiv');
    html(`
      <section class="view goals">
        <div class="hero">
          <h1>🎯 Ziele & Vision</h1>
          <p class="muted">Längerfristig denken, regelmäßig checken – und merken, wenn sich ein Ziel verschiebt. Das ist manchmal der Flow, nicht das Scheitern.</p>
        </div>
        <div class="card vision-card">
          <h3>🖼️ Deine Vision</h3>
          <p class="muted small">Ein Bild, das <strong>du selbst wählst</strong> – kein Generator, kein Stock. Es erscheint bei deiner nächsten Session als Anker.</p>
          <input id="visionUpload" type="file" accept="image/*" style="margin-top:10px" />
          ${st.visionImage ? `<div class="vision-preview"><img src="${esc(st.visionImage)}" alt="Deine Vision" /><button class="btn ghost small" id="visionRemove">Entfernen</button></div>` : ''}
        </div>
        <div class="card vision-howto">
          <p class="muted small">💡 Kein Bild parat? Bau dir ein <strong>physisches Visionboard</strong>, fotografier es und lad es hoch – dann ist es wirklich deins.</p>
          <a href="https://www.youtube.com/watch?v=-Pe9PlQj62g" target="_blank" rel="noopener" class="btn ghost small" style="margin-top:8px">📺 So baust du eins (YT) ↗</a>
        </div>
        <div class="card">
          <h3>✍️ Visionen zum Eintragen (statt Bild)</h3>
          <p class="muted small">Kein Bild nötig. Schreib auf, was du in 1 Jahr, 3 Jahren, 10 Jahren und fürs ganze Leben siehst – es bleibt statisch stehen.</p>
          ${[['1j','In 1 Jahr'],['3j','In 3 Jahren'],['10j','In 10 Jahren'],['life','Lifetime']].map(([k,label])=>`
            <div class="field">
              <label>${label}</label>
              <textarea class="vision-text" data-vision="${k}" rows="2" placeholder="${esc(label)} …">${esc((st.visions||{})[k]||'')}</textarea>
            </div>
          `).join('')}
          <button class="btn primary small" id="saveVisions">Visionen speichern</button>
        </div>
        <div class="card">
          <h3>Neues Ziel</h3>
          <div class="row">
            <input id="goalTitle" type="text" placeholder="Was willst du erreichen?" style="flex:1" />
            <select id="goalCat">
              <option value="alltag">Alltag</option>
              <option value="gesundheit">Gesundheit</option>
              <option value="beziehungen">Beziehungen</option>
              <option value="arbeit">Arbeit</option>
              <option value="kreativitaet">Kreativität</option>
              <option value="sinn">Sinn & Entwicklung</option>
            </select>
            <input id="goalDate" type="date" />
          </div>
          <textarea id="goalVision" rows="2" placeholder="Vision: Wie fühlt es sich an, wenn es da ist?" style="margin-top:8px"></textarea>
          <textarea id="goalWhy" rows="2" placeholder="WARUM ist dir das wichtig? (der Satz, der bleibt)" style="margin-top:8px"></textarea>
          <button class="btn primary small" id="addGoal" style="margin-top:8px">Ziel anlegen</button>
        </div>
        ${list.length===0 ? '<div class="card"><p class="muted">Noch keine Ziele. Ein Ziel reicht – der Rest kommt von selbst.</p></div>' : list.map((g,gi)=>{
          const days = g.targetDate ? Math.ceil((new Date(g.targetDate).getTime()-Date.now())/86400000) : null;
          const last = (g.checkIns||[]).slice(-1)[0];
          return `<div class="card goal-card goal-${esc(g.status||'active')}">
            <div class="goal-top">
              <div class="goal-icon">${catIcon(g.category)}</div>
              <div style="flex:1">
                <h3>${esc(g.title)}</h3>
                <p class="goal-vision">„${esc(g.vision||'—')}"</p>
                ${g.why?`<p class="goal-why">WARUM: ${esc(g.why)}</p>`:''}
              </div>
              <span class="goal-status">${statusLabel(g.status)}</span>
            </div>
            <div class="muted small">${catLabel(g.category)}${days!==null?' · '+(days>=0?'Noch '+days+' Tage':Math.abs(days)+' Tage über dem Ziel'):''} · angelegt ${g.created}</div>
            ${last?`<div class="goal-last">Letzter Check: <strong>${statusLabel(last.status)}</strong>${last.reflection?' · '+esc(last.reflection):''} <span class="muted small">${last.date}</span></div>`:''}
            <textarea class="goal-reflection" data-refl="${gi}" rows="2" placeholder="Kurze Reflexion (optional) …"></textarea>
            <div class="goal-actions">
              <button class="btn small" data-check="${gi}" data-val="ontrack">✓ On track</button>
              <button class="btn ghost small" data-check="${gi}" data-val="drift">~ Ins Stocken</button>
              <button class="btn ghost small" data-check="${gi}" data-val="changed">↻ Ziel geändert</button>
              <button class="btn ghost small ${g.main?'main-goal':''}" data-main="${gi}" title="Hauptziel">${g.main?'◆ Hauptziel':'◇ Hauptziel'}</button>
              <button class="btn ghost small ${g.priority?'prioritized':''}" data-priority="${gi}" title="Priorisieren">${g.priority?'★ Priorisiert':'☆ Priorisieren'}</button>
              <button class="btn ghost small" data-obsolete="${gi}" title="Als obsolet markieren">${g.status==='obsolete'?'↺ Aktivieren':'⊘ Obsolet'}</button>
              <button class="icon-btn" data-delgoal="${gi}" title="Löschen">🗑️</button>
            </div>
            ${(g.history||[]).length?`<details class="goal-history"><summary>${g.history.length} frühere Fassungen</summary>${g.history.map(h=>`<div class="muted small">${esc(h.title)} · ${esc(h.vision||'')} <span>${h.date}</span></div>`).join('')}</details>`:''}
          </div>`;
        }).join('')}
        <div class="card">
          <h3>💡 Reflektionsfrage</h3>
          <p class="muted small">„Hat sich das Ziel verändert – und ist das gut so?" Ein Ziel zu wechseln ist kein Scheitern. Manchmal ist es der Flow, der dich weiterträgt. Manchmal ist es Ausweichen – und auch das darfst du sehen.</p>
        </div>
      </section>
    `);
    document.getElementById('visionUpload')?.addEventListener('change', (e)=>{
      const file = e.target.files && e.target.files[0];
      if(!file) return;
      if(!file.type.startsWith('image/')){ toast('⚠️ Nur Bilder'); return; }
      if(file.size > 12*1024*1024){ toast('⚠️ Bild zu groß (max 12 MB)'); return; }
      const reader = new FileReader();
      reader.onload = (ev)=>{
        const img = new Image();
        img.onload = ()=>{
          try {
            const max = 900;
            const scale = Math.min(1, max/Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.round(img.width*scale); c.height = Math.round(img.height*scale);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            const data = c.toDataURL('image/jpeg', 0.82);
            Store.update(s=>{ s.visionImage = data; });
            AudioFX.success();
            toast('🖼️ Vision gespeichert');
            goals();
          } catch(err){ toast('⚠️ Bild konnte nicht gelesen werden'); }
        };
        img.onerror = ()=> toast('⚠️ Bild konnte nicht gelesen werden');
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
    document.getElementById('saveVisions')?.addEventListener('click', ()=>{
      const v = {};
      document.querySelectorAll('.vision-text').forEach(ta=>{ v[ta.dataset.vision] = ta.value.trim(); });
      Store.update(s=>{ s.visions = v; });
      AudioFX.success();
      toast('✍️ Visionen gespeichert');
    });
    document.getElementById('visionRemove')?.addEventListener('click', ()=>{
      Store.update(s=>{ s.visionImage = null; });
      toast('🗑️ Vision entfernt');
      goals();
    });
    document.getElementById('addGoal')?.addEventListener('click', ()=>{
      const title = document.getElementById('goalTitle').value.trim();
      if(!title){ toast('⚠️'); return; }
      const category = document.getElementById('goalCat').value;
      const targetDate = document.getElementById('goalDate').value;
      const vision = document.getElementById('goalVision').value.trim();
      const why = (document.getElementById('goalWhy')?.value||'').trim();
      Store.update(s=>{
        if(!s.goals) s.goals=[];
        s.goals.push({id:Date.now(), title, vision, why, category, targetDate, status:'active', created:today, checkIns:[], history:[]});
      });
      AudioFX.success();
      toast('🎯 Ziel angelegt');
      goals();
    });
    document.querySelectorAll('[data-check]').forEach(b=>{
      b.addEventListener('click', ()=>{
        const gi = +b.dataset.check;
        const val = b.dataset.val;
        const reflEl = document.querySelector('[data-refl="'+gi+'"]');
        const reflection = reflEl ? reflEl.value.trim() : '';
        Store.update(s=>{
          const g = s.goals[gi];
          if(!g) return;
          if(val==='changed'){
            g.history = g.history||[];
            g.history.push({title:g.title, vision:g.vision, date:today});
            g.status='changed';
            if(reflection){
              g.title = reflection.length>60 ? reflection.slice(0,60)+'…' : reflection;
              g.vision = 'Neues Ziel – aus der Reflexion vom '+today;
            }
          } else {
            g.status = val==='ontrack'?'active':'drift';
          }
          g.checkIns = g.checkIns||[];
          g.checkIns.push({date:today, status:val, reflection});
        });
        AudioFX.click();
        toast(val==='changed'?'↻ Ziel aktualisiert':val==='ontrack'?'✓ On track':'~ Notiert');
        goals();
      });
    });
    document.querySelectorAll('[data-delgoal]').forEach(b=>{
      b.addEventListener('click', ()=>{
        if(!confirm('Ziel löschen?')) return;
        Store.update(s=>{ s.goals.splice(+b.dataset.delgoal,1); });
        toast('🗑️');
        goals();
      });
    });
    document.querySelectorAll('[data-main]').forEach(b=>{
      b.addEventListener('click', ()=>{
        const gi = +b.dataset.main;
        Store.update(s=>{
          s.goals.forEach(g=>{ g.main=false; });
          const g = s.goals[gi]; if(g) g.main=true;
        });
        AudioFX.success();
        toast('◆ Hauptziel gesetzt');
        goals();
      });
    });
    document.querySelectorAll('[data-priority]').forEach(b=>{
      b.addEventListener('click', ()=>{
        Store.update(s=>{ const g=s.goals[+b.dataset.priority]; if(g) g.priority=!g.priority; });
        AudioFX.click();
        goals();
      });
    });
    document.querySelectorAll('[data-obsolete]').forEach(b=>{
      b.addEventListener('click', ()=>{
        Store.update(s=>{
          const g=s.goals[+b.dataset.obsolete]; if(!g) return;
          g.status = g.status==='obsolete' ? 'active' : 'obsolete';
        });
        toast(g_status());
        goals();
      });
      function g_status(){ return Store.get().goals[+b.dataset.obsolete]?.status==='obsolete' ? '⊘ Als obsolet markiert' : '↺ Wieder aktiv'; }
    });
  }

  // ---------- Guided first sessions + quick guide ----------
  function guideOverlay(inner){
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="guide-card">${inner}</div>`;
    document.body.appendChild(overlay);
    const close = ()=> overlay.remove();
    overlay.querySelectorAll('[data-close]').forEach(b=> b.addEventListener('click', close));
    overlay.addEventListener('click', e=>{ if(e.target===overlay) close(); });
    return overlay;
  }
  function showSessionGuide(){
    const st = Store.get();
    if(!st.onboarded) return;
    if(st.fromDaily){ Store.set('fromDaily', false); return; } // no stacked overlays
    const n = (st.sessions||[]).length;
    if(n===0 && !st.guideShown1){
      Store.set('guideShown1', true);
      const ov = guideOverlay(`
        <button class="guide-x" data-close aria-label="Schließen">✕</button>
        <div class="dm-eyebrow">WILLKOMMEN BEI FOCUSFORGE</div>
        <div class="dm-icon">⚡</div>
        <h2>Schön, dass du da bist.</h2>
        <p class="muted small" style="font-size:13px;line-height:1.6">Hier ist eine Empfehlung, wie du startest – oder sieh dich einfach um.</p>
        <ol class="guide-steps">
          <li><strong>Empfehlung:</strong> 5-Minuten-Regel. Start drücken, danach darfst du aufhören.</li>
          <li><strong>Oder:</strong> Sieh dich um. Visionen, Aufgaben und Reflexionen warten auf dich.</li>
        </ol>
        <div class="guide-choices">
          <button class="btn primary" id="guideStart">5 Min. starten</button>
          <button class="btn ghost" id="guideExplore">Ich seh mich um</button>
        </div>
        <div class="dm-sign">— dein Begleiter</div>
      `);
      document.getElementById('guideStart')?.addEventListener('click', ()=>{
        ov.remove();
        Store.set('_pendingFocus', { method:'fivemin', taskId:null, duration:5 });
        App.navigate('focus');
      });
      document.getElementById('guideExplore')?.addEventListener('click', ()=>{
        ov.remove();
        App.navigate('home');
      });
    } else if(n===1 && !st.guideShown2){
      Store.set('guideShown2', true);
      guideOverlay(`
        <button class="guide-x" data-close aria-label="Schließen">✕</button>
        <div class="dm-eyebrow">DEINE ZWEITE SESSION</div>
        <div class="dm-icon">🌱</div>
        <h2>Du warst schon da. Beim zweiten Mal wird's leichter.</h2>
        <p class="muted small" style="font-size:14px;line-height:1.6">Heute darfst du einen Gedanken einfach auf den Parkplatz stellen, statt ihm nachzujagen. Das ist der ganze Trick.</p>
        <button class="btn primary" data-close style="margin-top:16px">Los</button>
        <div class="dm-sign">— dein Begleiter</div>
      `);
    }
  }
  window.showSessionGuide = showSessionGuide;
  function showFullGuide(){
    guideOverlay(`
      <div class="dm-eyebrow">KURZANLEITUNG</div>
      <div class="dm-icon">📖</div>
      <h2>Drei Tiefen – du wählst, was heute passt.</h2>
      <div class="guide-levels">
        <div class="guide-level"><strong>1 · Nur anfangen</strong><span>Home → 5 Min. → fertig. Kein Tracker, kein Journal. Für Tage, an denen alles zu viel ist.</span></div>
        <div class="guide-level"><strong>2 · Die Journey</strong><span>Morgens 3 Dankbarkeiten → Fokus → abends Tagebuch. Nach 3 Sessions zeigt der Pattern Report, was wirklich wirkt.</span></div>
        <div class="guide-level"><strong>3 · Die Tiefe</strong><span>Schattenarbeit, Wahre Alchemie, Gateway und Selbsttests. Für Wochen, in denen du mehr willst.</span></div>
      </div>
      <p class="muted small" style="margin-top:12px">Stufe 1 ist immer richtig. Du kannst nie „falsch" unterwegs sein.</p>
      <button class="btn primary" data-close style="margin-top:14px">Verstanden</button>
      <div class="dm-sign">— dein Begleiter</div>
    `);
  }
  window.showFullGuide = showFullGuide;

  // ---------- Optional access (email + password, no confirmation) ----------
  function showAccessModal(){
    const sync = window.FFSync;
    if(!sync || !sync.ready()){ toast('Zugang noch nicht eingerichtet'); return; }
    const signed = sync.isSignedIn();
    const session = sync.getSession();
    const mail = (session && session.user && session.user.email) || '';
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="guide-card access-card">
        <button class="guide-x" data-close aria-label="Schließen">✕</button>
        <div class="dm-eyebrow">DEIN ZUGANG · OPTIONAL</div>
        <div class="dm-icon">🔑</div>
        <h2>${signed?'Du bist angemeldet':'Deine Reise, auch auf anderen Geräten.'}</h2>
        ${signed ? `
          <p class="muted small">Angemeldet als <strong>${esc(mail)}</strong></p>
          <p class="muted small" style="margin-top:8px">Letzte Synchronisierung: ${esc(localStorage.getItem('ff_last_sync')||'—')}</p>
          <div class="guide-choices">
            <button class="btn primary" id="accSyncNow">Jetzt synchronisieren</button>
            <button class="btn ghost" id="accSignOut">Abmelden</button>
          </div>
        ` : `
          <p class="muted small">E-Mail + Passwort. Keine Bestätigung, keine Werbung. Wir speichern dein Passwort nicht – du kannst es nicht zurücksetzen. Bitte aufschreiben.</p>
          <div class="access-fields">
            <input id="accEmail" type="email" placeholder="deine@email.de" />
            <input id="accPass" type="password" placeholder="Passwort (merken!)" />
          </div>
          <div class="guide-choices">
            <button class="btn primary" id="accSignUp">Zugang anlegen</button>
            <button class="btn ghost" id="accSignIn">Ich hab schon einen</button>
          </div>
          <div id="accCard" style="display:none" class="access-reveal">
            <strong>✅ Zugang angelegt – einmalig sichtbar:</strong>
            <p id="accCardText"></p>
            <div class="row">
              <button class="btn small" id="accCopy">Kopieren</button>
              <button class="btn primary small" id="accDone">Fertig, aufgeschrieben</button>
            </div>
            <p class="muted small">Danach nicht mehr sichtbar. Aufschreiben!</p>
          </div>
        `}
        <p class="muted small" style="margin-top:12px">Ohne Zugang funktioniert alles lokal wie immer.</p>
        <div class="dm-sign">— dein Begleiter</div>
      </div>`;
    document.body.appendChild(overlay);
    const close = ()=>{
      overlay.remove();
      const m = document.getElementById('dropdownMenu');
      if(m) m.style.display='none';
    };
    overlay.querySelectorAll('[data-close]').forEach(b=> b.addEventListener('click', close));
    overlay.addEventListener('click', e=>{ if(e.target===overlay) close(); });
    const values = ()=> [document.getElementById('accEmail')?.value.trim(), document.getElementById('accPass')?.value||''];
    const reveal = (email, pass)=>{
      const box = document.getElementById('accCard');
      if(!box) return;
      document.getElementById('accCardText').textContent = email+'  ·  '+pass;
      box.style.display='block';
    };
    document.getElementById('accSignUp')?.addEventListener('click', async ()=>{
      const [email, pass] = values();
      if(!email || pass.length<8){ toast('⚠️ E-Mail + Passwort (min. 8 Zeichen)'); return; }
      try {
        const r = await sync.signUp(email, pass);
        if(r.immediate){
          reveal(email, pass);
          Store.update(s=>{ s.accessEmail=email; });
          toast('🔑 Zugang angelegt');
          setTimeout(()=> document.getElementById('accCard')?.scrollIntoView({behavior:'smooth', block:'center'}), 60);
        }
        else toast('⚠️ Bestätigung erforderlich – Auto-Confirm in Supabase anschalten');
      } catch(e){ toast('⚠️ '+e.message); }
    });
    document.getElementById('accSignIn')?.addEventListener('click', async ()=>{
      const [email, pass] = values();
      if(!email || !pass){ toast('⚠️'); return; }
      try {
        await sync.signIn(email, pass);
        const cloud = await sync.pullState();
        if(cloud && typeof cloud==='object'){
          Object.keys(cloud).forEach(k=>{ if(k!=='accessEmail') Store.set(k, cloud[k]); });
          toast('☁️ Daten übernommen');
        } else { await sync.pushState(Store.get()); toast('☁️ Daten hochgeladen'); }
        close(); home();
      } catch(e){ toast('⚠️ '+e.message); }
    });
    document.getElementById('accSyncNow')?.addEventListener('click', async ()=>{
      try { await sync.pushState(Store.get()); toast('☁️ Synchronisiert'); } catch(e){ toast('⚠️ '+e.message); }
    });
    document.getElementById('accSignOut')?.addEventListener('click', async ()=>{
      try { await sync.signOut(); } catch(e){}
      close(); toast('Abgemeldet'); home();
    });
    document.getElementById('accCopy')?.addEventListener('click', ()=>{
      const text = document.getElementById('accCardText').textContent;
      const finish = (msg)=>{ toast(msg); close(); home(); };
      if(navigator.clipboard) navigator.clipboard.writeText(text).then(()=> finish('📋 Kopiert – du bist angemeldet')).catch(()=> finish('📋 Bitte manuell kopieren – du bist angemeldet'));
      else finish('📋 Kopiert – du bist angemeldet');
    });
    document.getElementById('accDone')?.addEventListener('click', ()=>{ close(); home(); toast('🔑 Angemeldet'); });
  }
  window.showAccessModal = showAccessModal;

  // ---------- Gesamt / Journey map ----------
  function map(){
    const st = Store.get();
    const journey = [
      {v:'mindset', i:'🌱', n:'Mindset', d:'Dankbarkeit, Schattenarbeit, Alchemie'},
      {v:'focus', i:'🎯', n:'Fokus', d:'Session starten, Methoden, Parkplatz'},
      {v:'tasks', i:'✅', n:'Aufgaben', d:'Dein One Thing, nächster Schritt'},
      {v:'diary', i:'📓', n:'Tagebuch', d:'Kalender, Fragen, Reflexion'},
      {v:'health', i:'💚', n:'Gesundheit', d:'Schlaf, Hydration, Bewegung, Ziele'},
      {v:'insights', i:'📊', n:'Insights', d:'Pattern Report, Gewohnheits-Stärke'}
    ];
    const groups = [
      {t:'Fokus & Alltag', items:[['methods','🧰','Methoden'],['habits','✅','Habits'],['finances','💰','Finanzen'],['learning','📚','Lernen'],['creativity','🎨','Kreativität']]},
      {t:'Innenwelt', items:[['selftests','📋','Selbsttests'],['shadow','🌑','Schattenarbeit'],['alchemy','⚗️','Wahre Alchemie'],['gateway','🌀','Gateway']]},
      {t:'Verbindung & Sinn', items:[['relationships','🤝','Beziehungen'],['goals','🎯','Ziele & Vision']]},
      {t:'App', items:[['settings','⚙️','Einstellungen'],['mindset','🌱','Mindset'],['home','🏠','Home']]}
    ];
    const cur = currentViewName();
    function currentViewName(){
      const h1 = document.querySelector('main h1')?.textContent||'';
      return h1;
    }
    html(`
      <section class="view map">
        <div class="hero">
          <h1>🗺️ Gesamt</h1>
          <p class="muted">Alle Bereiche auf einen Blick – und wo du gerade stehst.</p>
        </div>
        <div class="card">
          <h3>Deine Reise</h3>
          <div class="map-journey">
            ${journey.map((s,i)=>`
              <button class="map-step" data-view="${s.v}">
                <div class="ms-num">${i+1}</div>
                <div class="ms-icon">${s.i}</div>
                <div><strong>${esc(s.n)}</strong><span class="muted small">${esc(s.d)}</span></div>
              </button>
            `).join('')}
          </div>
        </div>
        ${groups.map(g=>`<div class="card">
          <h3>${esc(g.t)}</h3>
          <div class="map-grid">
            ${g.items.map(([v,i,n])=>`<button class="map-tile" data-view="${v}"><span>${i}</span>${esc(n)}</button>`).join('')}
          </div>
        </div>`).join('')}
        <div class="card">
          <p class="muted small">Breite bleibt erreichbar. Die Reise bleibt der Weg.</p>
        </div>
      </section>
    `);
    document.querySelectorAll('.map [data-view]').forEach(b=>{
      if(b.disabled) return;
      b.addEventListener('click', ()=>{ AudioFX.click(); App.navigate(b.dataset.view); });
    });
  }
  // ---------- Homescreen guide (plain language, all platforms) ----------
  function showHomescreenGuide(){
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="guide-card homescreen-card">
        <button class="guide-x" data-close aria-label="Schließen">✕</button>
        <div class="dm-eyebrow">FOCUSFORGE AUF DEINEN HOMESCREEN</div>
        <div class="dm-icon">📱</div>
        <h2>Dann ist sie mit einem Tap da.</h2>
        <p class="muted small">Wähle einfach dein Gerät und folge den Schritten. Dauert 20 Sekunden.</p>
        <div class="hs-steps">
          <p><strong>Apple:</strong> Safari → Teilen-Symbol (□↑) → „Zum Home-Bildschirm". Chrome → „⋮" → „Zum Home-Bildschirm".</p>
          <p><strong>Android:</strong> Chrome oder Samsung Browser → Menü (⋮) → „Zum Startbildschirm".</p>
          <p><strong>Windows:</strong> Edge → „…" → „Als App installieren". Chrome → „⋮" → „Als App installieren".</p>
          <p><strong>Linux:</strong> Chromium → „⋮" → „Als App installieren". Oder einfach im Browser nutzen – geht auch.</p>
        </div>
        <p class="muted small" style="margin-top:10px">Keine Sorge – nichts davon kostet Geld und die App funktioniert auch ohne.</p>
        <button class="btn primary" data-close style="margin-top:14px">Alles klar</button>
        <div class="dm-sign">— dein Begleiter</div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelectorAll('[data-close]').forEach(b=> b.addEventListener('click', ()=> overlay.remove()));
    overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.remove(); });
  }
  window.showHomescreenGuide = showHomescreenGuide;

  // ---------- First-run quest: 3 focus killers → 1 thing → goal? → vision ----------
  function showStartQuest(){
    const st = Store.get();
    if(!st.onboarded || st.onboardingQuestDone) return;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="guide-card quest-card">
        <button class="guide-x" data-close aria-label="Später">✕</button>
        <div class="dm-eyebrow">DEIN START · 3 SCHRITTE</div>
        <div class="dm-icon">🎯</div>
        <h2>Was zieht dich gerade am stärksten?</h2>
        <p class="muted small">Drei Fokus-Killer. Ehrlich – keiner sieht sie außer dir.</p>
        ${[0,1,2].map(i=>`<input class="quest-killer" data-k="${i}" type="text" placeholder="Ablenkung ${i+1} …" style="margin-top:8px" />`).join('')}
        <div id="questStep2" style="display:none">
          <p class="muted small" style="margin-top:14px"><strong>Und was würdest du als Erstes angehen?</strong> Eine Sache reicht.</p>
          <input id="questThing" type="text" placeholder="Meine eine Sache …" />
          <p class="muted small" style="margin-top:10px">Soll das dein erstes Ziel sein?</p>
          <div class="guide-choices">
            <button class="btn primary small" id="questGoalYes">Ja, als Ziel</button>
            <button class="btn ghost small" id="questGoalNo">Nein, erstmal nur die Sache</button>
          </div>
        </div>
        <div id="questStep3" style="display:none">
          <p class="muted small" style="margin-top:14px"><strong>Hast du schon eine Langzeit-Vision?</strong></p>
          <div class="guide-choices">
            <button class="btn primary small" id="questVisionYes">Ja, eintragen →</button>
            <button class="btn ghost small" id="questVisionNo">Nein, später</button>
          </div>
        </div>
        <div class="quest-actions" style="margin-top:12px">
          <button class="btn primary" id="questNext">Weiter →</button>
          <button class="btn ghost small" id="questSkip">Später</button>
        </div>
        <div class="dm-sign">— dein Begleiter</div>
      </div>`;
    document.body.appendChild(overlay);
    const close = ()=> overlay.remove();
    overlay.querySelectorAll('[data-close]').forEach(b=> b.addEventListener('click', close));
    overlay.addEventListener('click', e=>{ if(e.target===overlay) close(); });
    const finish = ()=>{
      const killers = [...overlay.querySelectorAll('.quest-killer')].map(x=>x.value.trim()).filter(Boolean);
      const thing = (document.getElementById('questThing')?.value||'').trim();
      Store.update(s=>{
        s.onboardingQuestDone = true;
        s.focusKillers = killers;
        s.firstThing = thing;
        if(thing){ s.tasks.unshift({id:Date.now(), title:thing, nextAction:'3 Atemzüge, dann los', priority:'high', tag:'Start', done:false, createdAt:Date.now(), breakdown:[]}); }
      });
      close();
      AudioFX.success();
      Confetti.burst();
      toast('🎯 Dein Start ist gespeichert');
      if(typeof home === 'function') home();
    };
    document.getElementById('questSkip')?.addEventListener('click', ()=>{
      Store.update(s=>{ s.onboardingQuestDone = true; });
      close();
    });
    document.getElementById('questNext')?.addEventListener('click', ()=>{
      const step2 = document.getElementById('questStep2');
      if(step2.style.display==='none'){ step2.style.display='block'; document.getElementById('questNext').textContent='Weiter →'; return; }
      finish();
    });
    document.getElementById('questGoalYes')?.addEventListener('click', ()=>{
      const thing = (document.getElementById('questThing')?.value||'').trim();
      if(thing) Store.update(s=>{
        if(!s.goals) s.goals=[];
        s.goals.forEach(g=>{ g.main=false; });
        s.goals.push({id:Date.now(), title:thing, vision:'Aus deinem ersten Schritt', category:'sinn', targetDate:'', status:'active', created:todayKey(), checkIns:[], history:[], main:true});
      });
      document.getElementById('questStep3').style.display='block';
      document.getElementById('questNext').style.display='none';
      toast('🎯 Als erstes Ziel gespeichert');
    });
    document.getElementById('questGoalNo')?.addEventListener('click', ()=>{
      document.getElementById('questStep3').style.display='block';
      document.getElementById('questNext').style.display='none';
    });
    document.getElementById('questVisionYes')?.addEventListener('click', ()=>{ finish(); Store.set('lang', Store.get('lang')); App.navigate('goals'); });
    document.getElementById('questVisionNo')?.addEventListener('click', finish);
  }
  window.showStartQuest = showStartQuest;

  // ---------- On-track reflection (honest self-check) ----------
  function showOnTrackReflection(){
    const questions = [
      'Woher weißt du, dass du noch auf Kurs bist – nicht nur, dass du es dir wünschst?',
      'Was hast du in den letzten 7 Tagen konkret dafür getan?',
      'Trägt dich dieses Ziel gerade wirklich – oder nur noch aus Gewohnheit?',
      'Wenn du ehrlich bist: Würdest du dieses Ziel heute wieder wählen?',
      'Was wäre das kleinste Zeichen, dass du gerade *nicht* auf Kurs bist?',
      'Wer oder was zieht dich gerade am stärksten vom Ziel weg?',
      'Was hast du gelassen, obwohl es dir wichtig war? Warum?',
      'Ist dein Ziel noch deins – oder ist es inzwischen das Ziel eines anderen?',
      'Was würde sich verändern, wenn du dieses Ziel loslässt?',
      'Welche kleine Sache könntest du heute tun, die morgen „auf Kurs" wahr macht?'
    ];
    const st = Store.get();
    const allTargets = (st.goals||[]).map((g,i)=>({g,i})).filter(x=> x.g.status==='drift' || x.g.status==='changed');
    if(!allTargets.length){ toast('Keine offenen Ziele zum Prüfen'); return; }
    // Priorisierte zuerst, dann geänderte, dann neueste – max 3, der Rest bleibt sichtbar
    allTargets.sort((a,b)=> (b.g.priority?1:0)-(a.g.priority?1:0) || (a.g.status==='changed'?0:1)-(b.g.status==='changed'?0:1) || String(b.g.created||'').localeCompare(String(a.g.created||'')));
    const targets = allTargets.slice(0,3);
    const hiddenCount = Math.max(0, allTargets.length - targets.length);
    const rot = (st.reflectionCount||0) + new Date().getDate();
    const q = questions[rot % questions.length];
    let selected = targets[0].i;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="guide-card ontrack-card">
        <button class="guide-x" data-close aria-label="Abbrechen">✕</button>
        <div class="dm-eyebrow">EHR-LICHER CHECK</div>
        <div class="dm-icon">🪞</div>
        <h2>Bevor du bestätigst …</h2>
        ${targets.length>1 ? `<p class="muted small">Welches Ziel meinst du?</p><div class="ontrack-goals">${targets.map((x,n)=>`<button class="ontrack-goal ${n===0?'selected':''}" data-goal="${x.i}">${esc(x.g.title)}</button>`).join('')}</div>` : `<p class="muted small">Ziel: <strong>${esc(targets[0].g.title)}</strong></p>`}
        <p class="ontrack-question">„${esc(q)}"</p>
        <textarea id="onTrackAnswer" rows="3" placeholder="Deine ehrliche Antwort (optional) …"></textarea>
        <div class="guide-choices">
          <button class="btn primary" id="onTrackConfirm">✓ Ja, auf Kurs</button>
          <button class="btn ghost" id="onTrackReview">Doch prüfen →</button>
        </div>
        ${hiddenCount ? `<p class="ontrack-note">${targets.length} von ${allTargets.length} Zielen. Den Rest kannst du priorisieren oder als obsolet markieren. <button class="link-btn" id="onTrackManage">Ziele öffnen →</button></p>` : `<p class="ontrack-note">Schließen speichert nichts – die Spur bleibt bestehen.</p>`}
        <div class="dm-sign">— dein Begleiter</div>
      </div>`;
    document.body.appendChild(overlay);
    const close = ()=> overlay.remove();
    overlay.querySelectorAll('[data-close]').forEach(b=> b.addEventListener('click', close));
    overlay.addEventListener('click', e=>{ if(e.target===overlay) close(); });
    overlay.querySelectorAll('.ontrack-goal').forEach(b=>{
      b.addEventListener('click', ()=>{
        selected = +b.dataset.goal;
        overlay.querySelectorAll('.ontrack-goal').forEach(x=> x.classList.toggle('selected', x===b));
      });
    });
    document.getElementById('onTrackConfirm')?.addEventListener('click', ()=>{
      const answer = document.getElementById('onTrackAnswer').value.trim();
      Store.update(s=>{
        s.reflectionCount = (s.reflectionCount||0)+1;
        if(!s.goals) s.goals=[];
        const g = s.goals[selected];
        if(g){
          g.status='active';
          g.checkIns = g.checkIns||[];
          g.checkIns.push({date:todayKey(), status:'ontrack', reflection: answer || 'Auf Kurs bestätigt (ohne Antwort)'});
        }
      });
      close();
      AudioFX.success();
      toast('✓ Auf Kurs bestätigt');
      home();
    });
    document.getElementById('onTrackManage')?.addEventListener('click', ()=>{ close(); App.navigate('goals'); });
    document.getElementById('onTrackReview')?.addEventListener('click', ()=>{ close(); App.navigate('goals'); });
  }

  // ---------- Daily personal message (the companion's voice) ----------
  function buildDailyMessage(){
    const st = Store.get();
    const name = (st.user.name||'').trim();
    const sessions = st.sessions||[];
    const streak = st.streak.current||0;
    let title, body;
    if(sessions.length===0){
      title = 'Heute reichen 5 Minuten.';
      body = 'Mehr musst du nicht tun. Ich bin da, wenn du anfängst – und danach auch noch.';
    } else if(streak===0){
      title = 'Schön, dass du wieder da bist.';
      body = 'Gestern war Pause. Kein Drama. Ein winziger Schritt zählt – ich fang mit dir an.';
    } else if(streak>=3){
      title = `${streak} Tage. Du kommst wieder.`;
      body = 'Nicht perfekt – aber erschienen. Genau das ist der ganze Trick.';
    } else {
      title = 'Du bist wieder da.';
      body = 'Gestern hast du angefangen. Heute reichen 5 Minuten. Wirklich.';
    }
    // topic layer – makes it personal, not generic
    const topicLines = {
      'Grenzen setzen':'Heute darf „Nein" ein vollständiger Satz sein.',
      'Angst & Sorgen':'Du darfst Sorgen haben – und trotzdem anfangen.',
      'Perfektionismus':'Heute gilt: fertig ist besser als perfekt.',
      'Selbstwert & Selbstvertrauen':'Du musst nichts verdienen, um heute hier zu sein.',
      'Stress & Burnout':'Du darfst heute langsamer machen. Langsam ist auch ein Tempo.',
      'Selbstkritik / Innerer Kritiker':'Sprich heute mit dir wie mit einem guten Freund.',
      'Beziehungen & Einsamkeit':'Eine kleine Nachricht an jemanden reicht.',
      'Sinn & Lebenszweck':'Du musst den Sinn nicht heute wissen. Nur den nächsten Schritt.',
      'Emotionale Regulation':'Gefühle sind Gäste. Du musst sie nicht rauswerfen.',
      'Selbstmitgefühl':'Sei heute nicht strenger mit dir als mit anderen.',
      'Prokrastination (Mindset)':'Der erste Schritt ist der ganze Schritt. Den Rest macht der Tag.',
      'Wachstum & Entwicklung':'Du musst nicht springen. Ein Millimeter zählt auch.'
    };
    const topics = st.user.mindsetTopics||[];
    const tline = topics.map(x=>topicLines[x]).find(Boolean);
    if(tline) body += ' ' + tline;
    return { title, body, name };
  }
  function showDailyMessage(force){
    const st = Store.get();
    const today = todayKey();
    if(!force && st.lastDailyMessage===today) return;
    if(!st.onboarded) return;
    const msg = buildDailyMessage();
    Store.update(s=>{ s.lastDailyMessage = today; });
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay daily-overlay';
    overlay.innerHTML = `
      <div class="daily-card">
        <div class="dm-eyebrow">DEINE NACHRICHT FÜR HEUTE · ${esc(msg.name||'DU')}</div>
        <div class="dm-icon">⚡</div>
        <h2>${esc(msg.title)}</h2>
        <p>${esc(msg.body)}</p>
        <button class="btn primary big" id="dmStart">5 Min. starten</button>
        <div class="dm-alts">
          <button id="dmExplore">Frei erkunden →</button>
          <button id="dmGoals">Eigene Ziele →</button>
        </div>
        <button class="dm-later" id="dmLater">Später</button>
        <div class="dm-sign">— dein Begleiter</div>
      </div>`;
    document.body.appendChild(overlay);
    const close = ()=> overlay.remove();
    document.getElementById('dmStart')?.addEventListener('click', ()=>{
      close();
      Store.set('_pendingFocus', { method:'fivemin', taskId:null, duration:5 });
      Store.set('fromDaily', true);
      App.navigate('focus');
      AudioFX.click();
    });
    document.getElementById('dmExplore')?.addEventListener('click', ()=>{ close(); App.navigate('home'); });
    document.getElementById('dmGoals')?.addEventListener('click', ()=>{ close(); App.navigate('goals'); });
    document.getElementById('dmLater')?.addEventListener('click', ()=>{ close(); AudioFX.click(); if(typeof window.showStartQuest==='function') window.showStartQuest(); });
    overlay.addEventListener('click', e=>{ if(e.target===overlay){ close(); if(typeof window.showStartQuest==='function') window.showStartQuest(); } });
  }
  window.showDailyMessage = showDailyMessage;

  // ---------- Mood modal ----------
  function showMoodModal(){
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal">
        <h3>${esc(t('focus.mood.after'))}</h3>
        <div class="emoji-scale" style="justify-content:center;margin:12px 0">
          ${['😫','😕','😐','🙂','😄'].map((e,i)=>`<button class="scale-btn moodpick" data-val="${i+1}">${e}</button>`).join('')}
        </div>
        <button class="btn ghost" id="moodSkip">${t('common.skip')}</button>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelectorAll('.moodpick').forEach(b=> b.addEventListener('click', ()=>{
      const n = +b.dataset.val;
      Store.update(s=>{ const last=s.sessions[s.sessions.length-1]; if(last) last.moodAfter=n; s.xp += 2; recalcLevel(s); });
      overlay.remove();
      toast('💙');
    }));
    document.getElementById('moodSkip').addEventListener('click', ()=> overlay.remove());
    overlay.addEventListener('click', (e)=>{ if(e.target===overlay) overlay.remove(); });
  }

  window.showMoodModal = showMoodModal;
  // ---------- exports ----------
  window.Views = { onboarding, home, methods, tasks, focus, insights, settings, mindset, diary, health, gateway, shadow, alchemy, selftests, relationships, habits, finances, learning, creativity, goals, map };

  // helpers
  function toast(msg){
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(window._toastT); window._toastT = setTimeout(()=>el.classList.remove('show'), 2200);
  }
  window.toast = toast;
})();
