/* SmartCook – multiple named cooking timers.
   Timers store an absolute end time, so they keep running across screens and even a page reload. */
window.SC = window.SC || {};

(function () {
  const store = SC.store;
  let list = (store.data.timers || []).filter(t => t && t.id);
  let lastRemoved = null, undoUntil = 0, alarmCycle = 0, alarmTimer = null;

  const now = () => Date.now();
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const persist = () => { store.data.timers = list; store.save(); };
  const changed = () => { persist(); SC.emit('timers'); };
  const get = id => list.find(t => t.id === id);

  function remaining(t) {
    if (t.done) return 0;
    if (t.paused) return t.left;
    return Math.max(0, t.endAt - now());
  }
  function uniqueName(n) {
    const base = cap((n || 'Timer').trim()); let name = base, i = 2;
    while (list.some(t => t.name.toLowerCase() === name.toLowerCase())) name = base + ' ' + (i++);
    return name;
  }

  function fmt(ms) {
    const total = Math.ceil(ms / 1000), h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    const pad = n => String(n).padStart(2, '0');
    return h ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
  }
  /* spoken form: "7 minutes", "2 minutes 10 seconds", "40 seconds" */
  function spoken(ms) {
    const total = Math.ceil(ms / 1000);
    if (total < 60) return total + (total === 1 ? ' second' : ' seconds');
    const m = Math.floor(total / 60), s = total % 60;
    if (m >= 3 || s === 0) { const r = Math.round(total / 60); return r + (r === 1 ? ' minute' : ' minutes'); }
    return m + (m === 1 ? ' minute ' : ' minutes ') + s + ' seconds';
  }
  /* "5:00" style label used on buttons */
  function short(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }

  const joinNames = names => names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  let lastAnnounce = 0;

  /* Overlapping alerts: however many timers finish, there is ONE alarm loop (no stacked sounds).
     Every newly finished timer is announced by name straight away, together with any still ringing. */
  function tick() {
    const fired = [];
    list.forEach(t => {
      if (!t.done && !t.paused && t.endAt <= now()) { t.done = true; t.doneAt = now(); fired.push(t); SC.emit('timer:done', t); }
    });
    if (fired.length) {
      changed();
      const older = ringing().filter(t => !fired.includes(t));
      announce(joinNames(fired.map(t => t.name)) + (fired.length > 1 ? ' are done.' : ' is done.') +
        (older.length ? ' ' + joinNames(older.map(t => t.name)) + (older.length > 1 ? ' are' : ' is') + ' still ringing.' : ''));
      startAlarm();
    }
    SC.emit('tick');
  }

  function announce(phrase) {
    lastAnnounce = now();
    setTimeout(() => { if (ringing().length) SC.tts.speak(phrase, { kind: 'alarm' }); }, 700);
  }

  /* ringing timers, the one that finished first comes first */
  function ringing() { return list.filter(t => t.done).sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0)); }

  function startAlarm() {
    if (alarmTimer) return;
    alarmCycle = 0;
    const ring = () => {
      const r = ringing();
      if (!r.length) { stopAlarm(); return; }
      // unattended for 30 s or more: a more insistent pattern
      SC.audio.play(now() - r[0].doneAt > 30000 ? 'alarmUrgent' : 'alarm');
      // spoken reminder about every 12 s, never right after an announcement
      if (alarmCycle > 0 && alarmCycle % 3 === 0 && now() - lastAnnounce > 9000)
        announce(joinNames(r.map(t => t.name)) + (r.length > 1 ? ' are done.' : ' is done.'));
      alarmCycle++;
    };
    ring();
    alarmTimer = setInterval(ring, 4200);
  }
  function stopAlarm() { clearInterval(alarmTimer); alarmTimer = null; }
  function afterRemoval() {
    if (!ringing().length) { stopAlarm(); if (SC.tts.state.kind === 'alarm') SC.tts.stop(); }
    changed();
  }

  SC.timers = {
    list: () => list.slice(),
    get, remaining, fmt, spoken, short, ringing, joinNames,
    add(seconds, name, meta) {
      const t = { id: 't' + now().toString(36) + Math.random().toString(36).slice(2, 5), name: uniqueName(name),
        total: seconds * 1000, endAt: now() + seconds * 1000, paused: false, left: 0, done: false, meta: meta || null };
      list.push(t); changed();
      return t;
    },
    pause(id) { const t = get(id); if (!t || t.done || t.paused) return; t.left = remaining(t); t.paused = true; changed(); },
    resume(id) { const t = get(id); if (!t || !t.paused) return; t.endAt = now() + t.left; t.paused = false; changed(); },
    addMinute(id) {
      const t = get(id); if (!t) return;
      if (t.done) { t.done = false; t.endAt = now() + 60000; t.total = 60000; }
      else if (t.paused) { t.left += 60000; t.total += 60000; }
      else { t.endAt += 60000; t.total += 60000; }
      changed(); if (!ringing().length) { stopAlarm(); if (SC.tts.state.kind === 'alarm') SC.tts.stop(); }
    },
    /* stop = remove timers; the last stop (one timer or several) can be undone for five seconds */
    stop(ids) {
      ids = [].concat(ids);
      const removed = ids.map(get).filter(Boolean);
      if (!removed.length) return [];
      list = list.filter(x => !ids.includes(x.id));
      lastRemoved = removed.map(t => Object.assign({}, t, { left: remaining(t) })); undoUntil = now() + 5000;
      afterRemoval();
      return lastRemoved;
    },
    canUndo() { return !!lastRemoved && now() < undoUntil; },
    undo() {
      if (!SC.timers.canUndo()) return [];
      const back = lastRemoved; lastRemoved = null;
      back.forEach(t => {
        if (t.done) { t.done = false; t.paused = false; t.endAt = now() + 60000; t.total = 60000; } // a silenced alarm comes back as 1 more minute
        else if (!t.paused) t.endAt = now() + t.left;
        list.push(t);
      });
      changed();
      return back;
    },
    /* the timer a voice command most likely refers to */
    find(name) {
      if (name) { const t = list.find(x => x.name.toLowerCase() === name.toLowerCase()) || list.find(x => x.name.toLowerCase().includes(name.toLowerCase())); if (t) return t; }
      const r = ringing(); if (r.length) return r[0];
      const run = list.filter(t => !t.done).sort((a, b) => remaining(a) - remaining(b));
      return run[0] || null;
    }
  };

  // timers that finished while the page was closed ring as soon as it opens again
  tick();
  setInterval(tick, 250);
})();
