(function () {
  'use strict';

  // ── State ────────────────────────────────────────────────────────────────────

  const DEFAULTS = {
    morningDone: false, fitnessDone: false, tasksDone: false,
    topTasks: '',
    morningStreak: 0, fitnessStreak: 0, tasksStreak: 0,
    remindersEnabled: true,
    lastResetDate: null,
    activeTab: 'today',
  };

  let S = { ...DEFAULTS };

  // Timer (not persisted — lives only while page is open)
  const DURATIONS = [
    { label: '5 min',  secs: 5  * 60 },
    { label: '25 min', secs: 25 * 60 },
    { label: '40 min', secs: 40 * 60 },
  ];
  let durIdx = 1;

  let tmr = {
    secs: DURATIONS[1].secs, total: DURATIONS[1].secs,
    running: false, paused: false,
    iv: null, t0: null, s0: 0,
  };

  let stuckTmr = { secs: 300, running: false, iv: null };

  // ── Persist ──────────────────────────────────────────────────────────────────

  function save() { localStorage.setItem('da', JSON.stringify(S)); }

  function load() {
    try {
      const raw = localStorage.getItem('da');
      if (raw) S = { ...DEFAULTS, ...JSON.parse(raw) };
    } catch (_) {}
  }

  // ── Day reset ────────────────────────────────────────────────────────────────

  function checkReset() {
    const today = new Date().toDateString();
    if (S.lastResetDate === today) return;
    // Carry streaks only if yesterday's habit was completed
    S.morningStreak = S.morningDone ? S.morningStreak + 1 : 0;
    S.fitnessStreak = S.fitnessDone ? S.fitnessStreak + 1 : 0;
    S.tasksStreak   = S.tasksDone   ? S.tasksStreak   + 1 : 0;
    S.morningDone = S.fitnessDone = S.tasksDone = false;
    S.topTasks = '';
    S.lastResetDate = today;
    save();
  }

  // ── Progress ─────────────────────────────────────────────────────────────────

  function progress() {
    return [S.morningDone, S.fitnessDone, S.tasksDone, S.topTasks.trim() !== ''].filter(Boolean).length;
  }

  function progressColor(p) {
    return ['#aeaeb2', '#ff9500', '#007aff', '#5856d6', '#34c759'][p];
  }

  function progressMsg(p) {
    return ["Let's get started", 'First one down — keep going', 'Halfway there',
            'Almost done', 'All done — great work today! 🎉'][p];
  }

  // ── Haptics ──────────────────────────────────────────────────────────────────

  function haptic(type) {
    if (!navigator.vibrate) return;
    if (type === 'success') navigator.vibrate([50, 30, 80]);
    else if (type === 'med') navigator.vibrate(40);
    else navigator.vibrate(20);
  }

  // ── Notifications ────────────────────────────────────────────────────────────

  const REMINDERS = [
    { h:  8, m:  0, body: 'Start your Golden Hour ☀️' },
    { h:  8, m: 20, body: 'Deep Work Sprint 1 — lock in 🔒' },
    { h:  9, m: 10, body: 'Deep Work Sprint 2 — keep going 💪' },
    { h:  9, m: 40, body: 'Quick Fitness — move your body 🏃' },
    { h: 10, m:  0, body: 'Define your 3 Office Tasks 📋' },
    { h: 21, m: 30, body: 'Plan tomorrow 🌙' },
  ];

  let notifIds = [];

  function askNotifPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(scheduleNotifs);
    }
  }

  function scheduleNotifs() {
    notifIds.forEach(clearTimeout);
    notifIds = [];
    if (!S.remindersEnabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const now = Date.now();
    REMINDERS.forEach(({ h, m, body }) => {
      const t = new Date(); t.setHours(h, m, 0, 0);
      const delay = t - now;
      if (delay > 0) notifIds.push(setTimeout(() => notify('Daily Anchor', body), delay));
    });
  }

  function notify(title, body, delay = 100) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    setTimeout(() => new Notification(title, { body, icon: 'icon.svg' }), delay);
  }

  // ── SVG icons ────────────────────────────────────────────────────────────────

  const IC = {
    check:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    brain:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z"/></svg>`,
    run:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4" r="1" fill="currentColor" stroke="none"/><path d="m7 21 3-3 3 1 4-3"/><path d="M17 10 13 7l-3 3-3 1"/><path d="m10 10 2 8"/></svg>`,
    brief:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
    play:     `<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21"/></svg>`,
    pause:    `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="3" width="4" height="18"/><rect x="14" y="3" width="4" height="18"/></svg>`,
    reset:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
    warn:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
    chev:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
    list:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></svg>`,
    bell:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  };

  // ── Helpers ──────────────────────────────────────────────────────────────────

  function fmt(s) {
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function greeting() {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }

  function fmtDate() {
    return new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' });
  }

  function streakMsg(n) {
    if (n === 0) return 'Start today';
    if (n === 1) return 'Day 1 — keep it up!';
    if (n < 7)  return 'Building momentum';
    if (n < 14) return 'One week strong 🔥';
    if (n < 30) return 'Two weeks in 💪';
    return 'Habit locked in ⚡';
  }

  function esc(s) {
    return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // ── Ring math ────────────────────────────────────────────────────────────────
  // Small ring: r=24, cx=cy=28, viewBox 56×56  → C = 2π×24 ≈ 150.796
  // Timer ring: r=100, cx=cy=110, viewBox 220×220 → C = 2π×100 ≈ 628.318
  const SMALL_C = 2 * Math.PI * 24;
  const TIMER_C = 2 * Math.PI * 100;

  // ── Render: Today ────────────────────────────────────────────────────────────

  const screen = document.getElementById('screen');

  function renderToday() {
    const p = progress();
    const col = progressColor(p);
    const frac = p / 4;
    const offset = SMALL_C * (1 - frac);

    screen.innerHTML = `
<div class="page">
  <div class="page-header"><div class="page-title">Daily Anchor</div></div>
  <div class="page-content">

    <!-- Progress card -->
    <div class="progress-card">
      <div class="progress-top">
        <div>
          <div class="progress-greeting">${greeting()}</div>
          <div class="progress-date">${fmtDate()}</div>
        </div>
        <div class="ring-wrap">
          <svg class="ring-svg" viewBox="0 0 56 56" width="56" height="56">
            <circle class="ring-bg" cx="28" cy="28" r="24"/>
            <circle class="ring-fill" cx="28" cy="28" r="24"
              stroke="${col}"
              stroke-dasharray="${SMALL_C}"
              stroke-dashoffset="${offset}"/>
          </svg>
          <div class="ring-label">${p}/4</div>
        </div>
      </div>
      <div class="bar-track"><div class="bar-fill" style="width:${frac*100}%;background:${col}"></div></div>
      <div class="bar-note">${progressMsg(p)}</div>
    </div>

    <!-- Habits -->
    <div class="habits-card">
      ${habitRow('morning', IC.brain,  'Morning Deep Work', '8:00–9:00 AM · Golden Hour', S.morningDone, S.morningStreak)}
      ${habitRow('fitness', IC.run,    'Fitness', '9:40 AM · 15–20 min', S.fitnessDone, S.fitnessStreak)}
      ${habitRow('tasks',   IC.brief,  'Office Tasks Done', 'Complete your 3 defined tasks', S.tasksDone, S.tasksStreak)}
    </div>

    <!-- Top 3 tasks -->
    <div class="tasks-card">
      <div class="tasks-head">
        <div class="tasks-head-left">${IC.list} Top 3 Office Tasks</div>
        <button class="tasks-done-btn" id="tasks-done">Done</button>
      </div>
      <textarea class="tasks-ta" id="top-tasks" placeholder="1. &#10;2. &#10;3. " rows="3">${esc(S.topTasks)}</textarea>
    </div>

    <!-- Stuck -->
    <button class="stuck-btn" id="stuck-btn">
      <span style="color:var(--orange)">${IC.warn}</span>
      <span class="stuck-label">I'm Stuck</span>
      <span class="stuck-chevron">${IC.chev}</span>
    </button>

  </div>
</div>`;

    // Textarea events
    const ta = document.getElementById('top-tasks');
    const doneBtn = document.getElementById('tasks-done');
    ta.addEventListener('focus', () => doneBtn.classList.add('visible'));
    ta.addEventListener('blur',  () => doneBtn.classList.remove('visible'));
    ta.addEventListener('input', () => { S.topTasks = ta.value; save(); updateProgressUI(); });
    doneBtn.addEventListener('click', () => ta.blur());

    // Habit clicks
    ['morning','fitness','tasks'].forEach(h =>
      document.getElementById('h-' + h).addEventListener('click', () => toggleHabit(h))
    );

    // Stuck
    document.getElementById('stuck-btn').addEventListener('click', () => { haptic('med'); openStuck(); });
  }

  function habitRow(id, icon, name, sub, done, streak) {
    return `
<div class="habit-row${done ? ' done' : ''}" id="h-${id}">
  <div class="habit-circle">${done ? IC.check : icon}</div>
  <div class="habit-info">
    <div class="habit-name">${name}</div>
    <div class="habit-sub">${sub}</div>
  </div>
  ${streak > 0 ? `<div class="habit-streak"><span class="habit-streak-fire">🔥</span><span class="habit-streak-count">${streak}</span></div>` : ''}
</div>`;
  }

  function toggleHabit(h) {
    haptic('light');
    if (h === 'morning') S.morningDone = !S.morningDone;
    if (h === 'fitness') S.fitnessDone = !S.fitnessDone;
    if (h === 'tasks')   S.tasksDone   = !S.tasksDone;
    const done = h === 'morning' ? S.morningDone : h === 'fitness' ? S.fitnessDone : S.tasksDone;
    if (done) haptic('success');
    save();
    renderToday();
  }

  function updateProgressUI() {
    const p = progress();
    const col = progressColor(p);
    const frac = p / 4;
    const offset = SMALL_C * (1 - frac);
    const fill = document.querySelector('.ring-fill');
    const bar  = document.querySelector('.bar-fill');
    const note = document.querySelector('.bar-note');
    const lbl  = document.querySelector('.ring-label');
    if (fill) { fill.setAttribute('stroke', col); fill.setAttribute('stroke-dashoffset', offset); }
    if (bar)  { bar.style.width = frac * 100 + '%'; bar.style.backgroundColor = col; }
    if (note) note.textContent = progressMsg(p);
    if (lbl)  lbl.textContent = p + '/4';
  }

  // ── Render: Focus ────────────────────────────────────────────────────────────

  function renderFocus() {
    const frac   = tmr.secs / tmr.total;
    const offset = TIMER_C * (1 - frac);
    const lbl    = tmr.running ? 'Focus Sprint' : tmr.paused ? 'Paused' : DURATIONS[durIdx].label;

    screen.innerHTML = `
<div class="focus-page">
  <div class="focus-title">Focus Sprint</div>

  <div class="dur-picker" id="dur-picker" style="${tmr.running || tmr.paused ? 'visibility:hidden' : ''}">
    ${DURATIONS.map((d,i) => `<button class="dur-btn${i===durIdx?' active':''}" data-i="${i}">${d.label}</button>`).join('')}
  </div>

  <div class="timer-wrap">
    <svg class="timer-svg" viewBox="0 0 220 220">
      <circle class="timer-bg"   cx="110" cy="110" r="100"/>
      <circle class="timer-fill" cx="110" cy="110" r="100"
        stroke-dasharray="${TIMER_C}" stroke-dashoffset="${offset}" id="t-ring"/>
    </svg>
    <div class="timer-face">
      <div class="timer-digits" id="t-digits">${fmt(tmr.secs)}</div>
      <div class="timer-lbl">${lbl}</div>
    </div>
  </div>

  <div class="t-controls">
    ${tmr.running || tmr.paused
      ? `<button class="t-secondary" id="t-reset">${IC.reset}</button>`
      : ''}
    <button class="t-primary" id="t-play">${tmr.running ? IC.pause : IC.play}</button>
  </div>
</div>`;

    document.querySelectorAll('.dur-btn').forEach(b =>
      b.addEventListener('click', () => {
        durIdx = +b.dataset.i;
        tmr.secs = tmr.total = DURATIONS[durIdx].secs;
        renderFocus();
      })
    );
    document.getElementById('t-play').addEventListener('click', () => tmr.running ? pauseTimer() : startTimer());
    document.getElementById('t-reset')?.addEventListener('click', resetTimer);
  }

  function startTimer() {
    haptic('med');
    tmr.running = true; tmr.paused = false;
    tmr.t0 = Date.now(); tmr.s0 = tmr.secs;
    tmr.iv = setInterval(() => {
      const elapsed = Math.floor((Date.now() - tmr.t0) / 1000);
      tmr.secs = Math.max(0, tmr.s0 - elapsed);
      tickTimerUI();
      if (tmr.secs === 0) finishTimer();
    }, 250);
    renderFocus();
  }

  function pauseTimer() {
    haptic('light');
    clearInterval(tmr.iv); tmr.iv = null;
    tmr.running = false; tmr.paused = true;
    renderFocus();
  }

  function resetTimer() {
    clearInterval(tmr.iv); tmr.iv = null;
    tmr.running = false; tmr.paused = false;
    tmr.secs = tmr.total;
    renderFocus();
  }

  function finishTimer() {
    clearInterval(tmr.iv); tmr.iv = null;
    tmr.running = false; tmr.paused = false;
    haptic('success');
    notify('Sprint Complete! 🎉', 'Great focus. Take a short break.');
    tmr.secs = tmr.total;
    renderFocus();
  }

  function tickTimerUI() {
    const digits = document.getElementById('t-digits');
    const ring   = document.getElementById('t-ring');
    if (digits) digits.textContent = fmt(tmr.secs);
    if (ring)   ring.setAttribute('stroke-dashoffset', TIMER_C * (1 - tmr.secs / tmr.total));
  }

  // ── Render: Streaks ──────────────────────────────────────────────────────────

  function renderStreaks() {
    const rows = [
      { icon: IC.brain, label:'Morning Deep Work', count:S.morningStreak, color:'#5856d6', bg:'rgba(88,86,214,.12)' },
      { icon: IC.run,   label:'Fitness',           count:S.fitnessStreak, color:'#34c759', bg:'rgba(52,199,89,.12)' },
      { icon: IC.brief, label:'Office Tasks',       count:S.tasksStreak,   color:'#007aff', bg:'rgba(0,122,255,.12)' },
    ];
    const none = rows.every(r => r.count === 0);
    screen.innerHTML = `
<div class="page">
  <div class="page-header"><div class="page-title">Streaks</div></div>
  <div class="page-content">
    <div style="font-size:14px;color:var(--text-2);padding:0 4px 2px">Consistency is the superpower.</div>
    ${rows.map(r => `
    <div class="streak-card">
      <div class="streak-icon" style="background:${r.bg};color:${r.color}">${r.icon}</div>
      <div class="streak-info">
        <div class="streak-name">${r.label}</div>
        <div class="streak-msg">${streakMsg(r.count)}</div>
      </div>
      <div class="streak-right">
        <div class="streak-num">
          <span class="streak-fire">${r.count > 0 ? '🔥' : '—'}</span>
          ${r.count > 0 ? `<span class="streak-val" style="color:${r.color}">${r.count}</span>` : ''}
        </div>
        <div class="streak-unit">${r.count === 1 ? 'day' : 'days'}</div>
      </div>
    </div>`).join('')}
    ${none ? `<div class="empty"><div class="empty-emoji">🌱</div><div class="empty-text">Complete today's habits to start your streak.</div></div>` : ''}
  </div>
</div>`;
  }

  // ── Render: Settings ─────────────────────────────────────────────────────────

  function renderSettings() {
    const sched = [
      ['8:00 AM',  'Start your Golden Hour ☀️'],
      ['8:20 AM',  'Deep Work Sprint 1 🔒'],
      ['9:10 AM',  'Deep Work Sprint 2 💪'],
      ['9:40 AM',  'Quick Fitness 🏃'],
      ['10:00 AM', 'Define 3 Office Tasks 📋'],
      ['9:30 PM',  'Plan tomorrow 🌙'],
    ];
    const dim = S.remindersEnabled ? '' : 'color:var(--text-2)';
    screen.innerHTML = `
<div class="page">
  <div class="page-header"><div class="page-title">Settings</div></div>
  <div class="page-content">

    <div class="settings-group">
      <div class="s-row">
        <label class="s-row-label" for="notif-tog">${IC.bell} Daily Reminders</label>
        <label class="toggle">
          <input type="checkbox" id="notif-tog" ${S.remindersEnabled ? 'checked' : ''}>
          <div class="toggle-track"></div>
          <div class="toggle-thumb"></div>
        </label>
      </div>
    </div>

    <div>
      <div class="s-section-title">Schedule</div>
      <div class="settings-group">
        ${sched.map(([t,l]) => `
        <div class="s-row">
          <span class="s-time">${t}</span>
          <span class="s-sched-label" style="${dim}">${l}</span>
        </div>`).join('')}
      </div>
    </div>

    <div>
      <div class="s-section-title">Add to iPhone</div>
      <div class="settings-group">
        <div class="s-row" style="flex-direction:column;align-items:flex-start;gap:6px;padding:16px 18px">
          <div style="font-size:15px;font-weight:500">Install as Home Screen App</div>
          <div style="font-size:13px;color:var(--text-2);line-height:1.5">
            Safari → tap the <strong>Share</strong> button → <strong>Add to Home Screen</strong>.<br>
            Notifications require iOS 16.4+ and the app must be installed to home screen.
          </div>
        </div>
      </div>
    </div>

    <div>
      <div class="s-section-title">About</div>
      <div class="settings-group">
        <div class="s-row"><span class="s-row-label">Version</span><span class="s-row-value">1.0</span></div>
        <div class="s-row"><span class="s-row-label">Storage</span><span class="s-row-value">Local only · No account</span></div>
        <div class="s-row"><span class="s-row-label">Data</span><span class="s-row-value">Never leaves your device</span></div>
      </div>
    </div>

    <div style="padding:12px 4px;font-size:13px;color:var(--text-2);text-align:center">
      Daily Anchor · No account, no cloud, no nonsense.
    </div>

  </div>
</div>`;

    document.getElementById('notif-tog').addEventListener('change', e => {
      S.remindersEnabled = e.target.checked;
      save();
      if (S.remindersEnabled) { askNotifPermission(); scheduleNotifs(); }
      else { notifIds.forEach(clearTimeout); notifIds = []; }
      renderSettings();
    });
  }

  // ── Stuck modal ──────────────────────────────────────────────────────────────

  function openStuck() {
    stuckTmr = { secs: 300, running: false, iv: null };
    document.getElementById('modal-overlay').classList.remove('hidden');
    renderStuckModal();
  }

  function closeStuck() {
    clearInterval(stuckTmr.iv);
    document.getElementById('modal-overlay').classList.add('hidden');
  }

  function renderStuckModal() {
    document.getElementById('modal-content').innerHTML = `
<div class="m-title">You're not stuck.</div>
<div class="m-sub">Just do 5 minutes.</div>
<div class="m-time${stuckTmr.running ? ' go' : ''}" id="m-time">${fmt(stuckTmr.secs)}</div>
${!stuckTmr.running
  ? `<button class="m-btn" id="m-start">Start 5 Minutes</button>
     <button class="m-btn m-cancel" id="m-cancel">Maybe later</button>`
  : `<button class="m-btn m-cancel" id="m-stop">Stop</button>`
}`;
    document.getElementById('m-start')?.addEventListener('click', startStuck);
    document.getElementById('m-cancel')?.addEventListener('click', closeStuck);
    document.getElementById('m-stop')?.addEventListener('click', closeStuck);
  }

  function startStuck() {
    haptic('med');
    stuckTmr.running = true;
    renderStuckModal();
    const t0 = Date.now(), s0 = stuckTmr.secs;
    stuckTmr.iv = setInterval(() => {
      stuckTmr.secs = Math.max(0, s0 - Math.floor((Date.now() - t0) / 1000));
      const el = document.getElementById('m-time');
      if (el) el.textContent = fmt(stuckTmr.secs);
      if (stuckTmr.secs === 0) {
        clearInterval(stuckTmr.iv);
        haptic('success');
        notify('5 Minutes Done!', 'You broke through. Keep going! 💪');
        closeStuck();
      }
    }, 250);
  }

  // ── Routing ──────────────────────────────────────────────────────────────────

  function goTo(tab) {
    S.activeTab = tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'today')    renderToday();
    if (tab === 'focus')    renderFocus();
    if (tab === 'streaks')  renderStreaks();
    if (tab === 'settings') renderSettings();
  }

  // ── Boot ─────────────────────────────────────────────────────────────────────

  load();
  checkReset();

  document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => goTo(b.dataset.tab)));

  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modal-overlay')) closeStuck();
  });

  goTo(S.activeTab || 'today');

  if ('Notification' in window && Notification.permission === 'granted') scheduleNotifs();

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

})();
