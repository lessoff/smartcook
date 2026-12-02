/* SmartCook – screens, navigation and the one-action-three-channels command layer.
   Browse mode : Home · Search · Saved · Timers · Recipe overview  (hierarchical, tab bar)
   Cooking Mode: one step per screen with overlays                (linear, no tab bar)
   Completion  : summary, rating, save                             */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const I = SC.icon, T = SC.timers, V = SC.voice, TTS = SC.tts, store = SC.store, D = store.data, set = SC.settings;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const byId = id => SC.recipes.find(r => r.id === id);

  const view = $('#view'), tabbar = $('#tabbar'), sheetRoot = $('#sheet-root'), toastRoot = $('#toast-root'),
    alarmBar = $('#alarm-bar'), listenPop = $('#listen-pop');

  const ui = {
    route: { name: 'home' }, nav: 0, category: 'All', query: '', servings: {}, checked: {}, ovTab: 'ingredients',
    sheet: null, sheetOpts: {}, pending: null, fails: 0, lastFocus: null,
    newTimer: { min: 5, name: '' },
    firstRoute: true, returnAt: Date.now(), hiddenAt: 0, resumeVia: 'banner'
  };
  let cook = null;  // { id, step, servings, startedAt, timersUsed, dismissed:{}, fromStep:{} }

  /* ============================== helpers ============================== */
  const FR = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
  function fmtNum(v, u) {
    if ((u === 'g' || u === 'ml') && v >= 50) return String(Math.round(v / 5) * 5);
    if (v >= 10) return String(Math.round(v));
    const q = Math.round(v * 4) / 4, whole = Math.floor(q), frac = +(q - whole).toFixed(2);
    if (q === 0) return '¼';
    return (whole || '') + (FR[frac] || '') || '0';
  }
  function qty(g, f) {
    if (g.q == null) return '';
    const n = fmtNum(g.q * f, g.u);
    return n + (g.u ? ' ' + g.u : '');
  }
  const UNIT_WORDS = { g: 'grams of', ml: 'millilitres of', l: 'litres of', tbsp: 'tablespoons of', tsp: 'teaspoons of', pinch: 'pinch of' };
  function spokenIngredient(g, f) {
    if (g.q == null) return g.n;
    const v = Math.round(g.q * f * 4) / 4, whole = Math.floor(v), frac = v - whole;
    let n = frac === 0.5 ? (whole ? whole + ' and a half' : 'half a') : frac === 0.25 ? (whole ? whole + ' and a quarter' : 'a quarter') : frac === 0.75 ? (whole ? whole + ' and three quarters' : 'three quarters') : String(fmtNum(g.q * f, g.u));
    const u = g.u ? ' ' + (v === 1 && g.u !== 'pinch' ? UNIT_WORDS[g.u].replace(/s of$/, ' of') : UNIT_WORDS[g.u]) : '';
    return n + u + ' ' + g.n;
  }
  function spokenDur(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60, out = [];
    if (h) out.push(h + (h === 1 ? ' hour' : ' hours'));
    if (m) out.push(m + (m === 1 ? ' minute' : ' minutes'));
    if (s) out.push(s + (s === 1 ? ' second' : ' seconds'));
    return out.join(' ') || '0 seconds';
  }
  const durAdj = sec => (sec % 60 === 0 && sec < 3600) ? (sec / 60) + '-minute' : sec < 60 ? sec + '-second' : spokenDur(sec);
  const servingsFor = r => ui.servings[r.id] || (D.progress && D.progress.id === r.id && D.progress.servings) || r.serves;

  function searchRecipes(q) {
    q = q.toLowerCase().trim(); if (!q) return [];
    const words = q.split(/\s+/).map(w => w.replace(/(es|s)$/, '')).filter(w => w && !/^(recipe|recipes|some|the|a|with|and)$/.test(w));
    if (!words.length) return [];
    return SC.recipes.filter(r => {
      const hay = (r.title + ' ' + r.tags.join(' ') + ' ' + r.ingredients.map(i => i.n).join(' ') + ' ' + r.difficulty + ' ' + r.blurb).toLowerCase();
      return words.every(w => hay.includes(w));
    });
  }

  /* ============================== routing ============================== */
  function parseHash() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const [path, qs] = h.split('?'); const p = path.split('/').filter(Boolean); const q = new URLSearchParams(qs || '');
    switch (p[0]) {
      case 'search': return { name: 'search', q: q.get('q') || '' };
      case 'saved': return { name: 'saved' };
      case 'timers': return { name: 'timers' };
      case 'recipe': return byId(p[1]) ? { name: 'recipe', id: p[1] } : { name: 'home' };
      case 'cook': return byId(p[1]) ? { name: 'cook', id: p[1], step: p[2] ? parseInt(p[2], 10) : null } : { name: 'home' };
      case 'done': return byId(p[1]) ? { name: 'done', id: p[1] } : { name: 'home' };
      case 'test': return { name: 'test' };
      default: return { name: 'home' };
    }
  }
  function go(hash) { if (location.hash === hash) onRoute(); else location.hash = hash; }

  function onRoute() {
    const prev = ui.route, next = parseHash();
    if (prev.name === 'cook' && next.name !== 'cook') leaveCook(next.name === 'done');
    if (prev.name === 'test' && next.name !== 'test') SC.voiceTest.leave();
    if (prev.name !== next.name && prev.name === 'recipe') ui.ovTab = 'ingredients';
    ui.route = next;
    if (next.name === 'search') ui.query = next.q;
    closeSheet();
    if (next.name === 'cook') enterCook(next.id, next.step);
    if (next.name === 'cook' || next.name === 'done') { if (set.handsFree) V.startHandsFree(); }
    else { V.stopHandsFree(); if (TTS.state.kind === 'step') TTS.stop(); }
    render();
    if (!(prev.name === 'cook' && next.name === 'cook')) window.scrollTo(0, 0);
    if (prev.name === 'cook' && next.name !== 'cook') ui.returnAt = Date.now();
    if (ui.firstRoute && next.name === 'home' && D.progress && byId(D.progress.id)) setTimeout(() => { if (ui.route.name === 'home' && !ui.sheet) openSheet('resume'); }, 350);
    ui.firstRoute = false;
  }

  /* ============================== Cooking Mode state ============================== */
  function enterCook(id, stepParam) {
    const r = byId(id);
    const p = D.progress && D.progress.id === id ? D.progress : null;
    const same = cook && cook.id === id;
    let step = stepParam ? stepParam - 1 : (p ? p.step : 0);
    step = Math.max(0, Math.min(r.steps.length - 1, step));
    if (same) cook.step = step;
    else {
      cook = { id, step, servings: ui.servings[id] || (p && p.servings) || r.serves, startedAt: p ? p.startedAt : Date.now(), timersUsed: p ? p.timersUsed : 0, dismissed: {}, fromStep: {} };
      // resuming a recipe left earlier: remember how long the cook was away, and log how fast they got back
      if (p && p.updatedAt && step === p.step && Date.now() - p.updatedAt > 3000) {
        const awayMs = Date.now() - p.updatedAt;
        cook.resumed = { awayMs, step };
        logResume(awayMs, Date.now() - ui.returnAt, ui.firstRoute ? 'reopened page' : ui.resumeVia);
      }
      ui.resumeVia = 'banner';
    }
    saveProgress();
    document.body.classList.add('cooking');
    wakeLock(true);
    if (!same) setTimeout(() => {
      if (!cook || ui.route.name !== 'cook') return;
      if (cook.resumed) { feedback(null, 'Resumed at step ' + (cook.step + 1) + ' · you were away ' + ago(cook.resumed.awayMs)); readStep(false, 'Welcome back. '); }
      else readStep();
    }, 500);
  }
  function logResume(awayMs, resumeMs, via) {
    D.resumeLog = (D.resumeLog || []).concat([{ at: Date.now(), awayMs, resumeMs, via }]).slice(-60);
    store.save();
  }
  function ago(ms) {
    const m = Math.round(ms / 60000);
    if (ms < 60000) return Math.max(1, Math.round(ms / 1000)) + ' s';
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60); return h + ' h ' + (m % 60) + ' min';
  }
  function saveProgress() {
    if (!cook) return;
    D.progress = { id: cook.id, step: cook.step, servings: cook.servings, startedAt: cook.startedAt, timersUsed: cook.timersUsed, updatedAt: Date.now() };
    store.save();
  }
  function leaveCook(completed) {
    if (!completed) saveProgress();
    TTS.stop(); wakeLock(false);
    document.body.classList.remove('cooking');
    cook = null;
  }
  function readStep(explicit, prefix) {
    if (!cook || (!set.autoRead && !explicit)) return;
    const r = byId(cook.id);
    TTS.speak((prefix || '') + 'Step ' + (cook.step + 1) + ' of ' + r.steps.length + '. ' + r.steps[cook.step].t, { kind: 'step' });
  }
  function goStep(n) {
    const r = byId(cook.id);
    if (n >= r.steps.length) { finish(); return; }
    n = Math.max(0, n);
    cook.step = n; saveProgress();
    history.replaceState(null, '', '#/cook/' + cook.id + '/' + (n + 1));
    renderCook();
    SC.audio.play('step');
    readStep();
  }
  function finish() {
    const r = byId(cook.id);
    const minutes = Math.max(1, Math.round((Date.now() - cook.startedAt) / 60000));
    D.history.push({ id: cook.id, at: Date.now(), minutes, timersUsed: cook.timersUsed, steps: r.steps.length });
    D.progress = null; store.save();
    go('#/done/' + r.id);
    setTimeout(() => { SC.audio.play('done'); TTS.speak('Well done! ' + r.title + ' is ready. Enjoy your meal!', { kind: 'info' }); }, 250);
  }

  let wl = null;
  async function wakeLock(on) {
    try {
      if (on && 'wakeLock' in navigator && document.visibilityState === 'visible') wl = await navigator.wakeLock.request('screen');
      else if (!on && wl) { await wl.release(); wl = null; }
    } catch (e) { /* not supported or not allowed */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { ui.hiddenAt = Date.now(); if (cook) saveProgress(); return; }
    const away = ui.hiddenAt ? Date.now() - ui.hiddenAt : 0;
    ui.returnAt = Date.now();
    if (ui.route.name !== 'cook' || !cook) return;
    wakeLock(true);
    if (set.handsFree) V.startHandsFree();
    if (away > 20000) {            // back after a phone call, a message, another app…
      cook.resumed = { awayMs: away, step: cook.step };
      logResume(away, 0, 'returned to tab');
      renderCook();
      feedback(null, 'Welcome back · step ' + (cook.step + 1) + ' of ' + byId(cook.id).steps.length + ' · away ' + ago(away));
      readStep(false, 'Welcome back. ');
    }
  });

  /* ============================== commands (shared by touch and voice) ============================== */
  const CMD = {
    next() {
      const r = byId(cook.id);
      if (cook.step === r.steps.length - 1) { finish(); return { msg: 'Recipe finished' }; }
      goStep(cook.step + 1); return { msg: 'Step ' + (cook.step + 1) + ' of ' + r.steps.length };
    },
    prev() {
      if (cook.step === 0) { TTS.speak('This is the first step.', { kind: 'info' }); return { msg: 'Already at the first step', ok: false }; }
      goStep(cook.step - 1); return { msg: 'Back to step ' + (cook.step + 1) };
    },
    repeat() { readStep(true); return { msg: 'Reading step aloud' }; }
  };

  function currentStep() { return cook ? byId(cook.id).steps[cook.step] : null; }

  function startTimer(sec, label, voice) {
    if (!sec || sec < 1) return { ok: false, msg: 'Say a time, e.g. “5 minutes”' };
    const s = currentStep();
    const t = T.add(sec, label || (s && s.label) || 'Timer');
    if (cook) {
      cook.timersUsed++; saveProgress();
      if (SC.detectDuration(s.t) === sec) cook.fromStep[cook.step] = t.id;
      refreshTimers();
    }
    if (voice) TTS.speak(durAdj(sec) + ' timer started' + (t.name !== 'Timer' ? ' for ' + t.name : '') + '.', { kind: 'info' });
    return { msg: t.name + ' timer started · ' + T.short(sec) };
  }
  function acceptSuggestion(voice) {
    const s = currentStep();
    if (!s) return { ok: false, msg: 'Timer suggestions appear in Cooking Mode' };
    const sec = SC.detectDuration(s.t);
    if (!sec) return { ok: false, msg: 'No time in this step. Say “Set a timer for 5 minutes”' };
    const existing = cook.fromStep[cook.step] && T.get(cook.fromStep[cook.step]);
    if (existing && !existing.done) return { msg: existing.name + ' timer is already running' };
    return startTimer(sec, s.label, voice);
  }
  function checkTimer(name, voice) {
    const list = T.list();
    if (!list.length) { if (voice) TTS.speak('No timers are running.', { kind: 'info' }); return { msg: 'No timers running' }; }
    const pick = name ? [T.find(name)] : list;
    const phrase = pick.map(t => t.done ? t.name + ' is done.' : t.name + ': ' + T.spoken(T.remaining(t)) + ' left' + (t.paused ? ', paused.' : '.')).join(' ');
    TTS.speak(phrase, { kind: 'info' });
    return { msg: phrase };
  }
  /* Overlapping alerts: "Stop timer" silences the alarm that rang first and says which are still ringing;
     "Stop all timers" silences every ringing alarm (or, with none ringing, cancels all after a confirmation). */
  function stopTimer(name, voice, all) {
    const ring = T.ringing();
    if (all) {
      if (ring.length) {
        doStop(ring.map(t => t.id));
        if (voice) TTS.speak('All alarms stopped.', { kind: 'info' });
        return { msg: ring.length > 1 ? 'All ' + ring.length + ' alarms stopped' : ring[0].name + ' alarm stopped' };
      }
      const list = T.list();
      if (!list.length) return { ok: false, msg: 'No timers running' };
      openSheet('confirm', { title: 'Cancel all ' + list.length + ' timers?', text: T.joinNames(list.map(t => t.name)) + '. You can undo for 5 seconds.', yes: 'Cancel all', no: 'Keep them', danger: true, onYes: () => doStop(list.map(t => t.id)) });
      if (voice) TTS.speak('Cancel all timers? Say yes or no.', { kind: 'info' });
      return { msg: 'Confirm cancelling all timers' };
    }
    let t = name ? T.find(name) : (ring[0] || (T.list().length === 1 ? T.list()[0] : null));
    if (!t) {
      if (!T.list().length) return { ok: false, msg: 'No timers running' };
      openSheet('timers');
      if (voice) TTS.speak('Which timer should I stop? Say its name, for example the ' + T.list()[0].name + ' timer.', { kind: 'info' });
      return { msg: 'Which timer?' };
    }
    if (voice && !t.done) {      // cancelling a running timer by voice is confirmed first
      const id = t.id;
      openSheet('confirm', { title: 'Cancel the ' + t.name + ' timer?', text: T.fmt(T.remaining(t)) + ' left. You can undo for 5 seconds after cancelling.', yes: 'Cancel timer', no: 'Keep it', danger: true, onYes: () => doStop(id) });
      TTS.speak('Cancel the ' + t.name + ' timer? Say yes or no.', { kind: 'info' });
      return { msg: 'Confirm cancelling ' + t.name };
    }
    const wasDone = t.done;
    doStop(t.id);
    const still = T.ringing();
    if (wasDone && still.length) {
      const names = T.joinNames(still.map(x => x.name));
      if (voice) TTS.speak(t.name + ' stopped. ' + names + (still.length > 1 ? ' are' : ' is') + ' still ringing.', { kind: 'info' });
      return { msg: t.name + ' stopped · ' + names + ' still ringing. Say “Stop timer” again or “Stop all timers”' };
    }
    return { msg: t.name + (wasDone ? ' alarm stopped' : ' timer stopped') };
  }
  function doStop(ids) {
    const removed = T.stop(ids); if (!removed.length) return;
    const names = T.joinNames(removed.map(t => esc(t.name)));
    const alarms = removed.every(t => t.done);
    toast(I('timer', 18) + '<span>' + names + (alarms ? (removed.length > 1 ? ' alarms stopped' : ' alarm stopped') : (removed.length > 1 ? ' timers cancelled' : ' timer cancelled')) + '</span>',
      { action: 'Undo', onAction: () => { const r = doUndo(); if (r.msg) feedback(null, r.msg); }, ms: 5000 });
  }
  function doUndo() {
    if (T.canUndo()) {
      const back = T.undo(); SC.audio.play('accept');
      return { msg: T.joinNames(back.map(t => t.name)) + (back.length > 1 ? ' timers restored' : ' timer restored') };
    }
    return { ok: false, msg: 'Nothing to undo. Say “Go back” to return a step.' };
  }
  function readIngredients(r, servings) {
    const f = servings / r.serves;
    TTS.speak('Ingredients for ' + servings + (servings === 1 ? ' serving: ' : ' servings: ') + r.ingredients.map(g => spokenIngredient(g, f)).join(', ') + '.', { kind: 'ingredients' });
  }
  function askExit(voice) {
    openSheet('confirm', {
      title: 'Leave Cooking Mode?', text: 'Your place (step ' + (cook.step + 1) + ') and any running timers are kept. Continue any time from the Home screen.',
      yes: 'Leave', no: 'Keep cooking', onYes: () => go('#/')
    });
    if (voice) TTS.speak('Leave cooking mode? Say yes or no.', { kind: 'info' });
  }
  function setAutoRead(on) {
    set.autoRead = on; store.save();
    if (!on && TTS.state.kind === 'step') TTS.stop();
    if (ui.route.name === 'cook') renderCook();
  }
  function toggleSave(id, forceOn) {
    const i = D.saved.indexOf(id); let on;
    if (i >= 0) { if (forceOn) return true; D.saved.splice(i, 1); on = false; } else { D.saved.push(id); on = true; }
    store.save();
    SC.audio.play(on ? 'accept' : 'chime');
    toast(I('heart', 18, on ? 'filled' : '') + '<span>' + (on ? 'Saved to favourites' : 'Removed from saved') + '</span>');
    render();
    return on;
  }
  const notHere = msg => ({ ok: false, msg: msg || 'That command works in Cooking Mode' });

  /* execute a parsed voice command. Returns { msg, ok } */
  function execute(c, voice) {
    const R = ui.route.name, inCook = R === 'cook';
    switch (c.intent) {
      case 'yes': if (ui.pending) { const p = ui.pending; closeSheet(); p.onYes(); return { msg: 'Confirmed' }; } return { ok: false, msg: 'Nothing to confirm' };
      case 'no': if (ui.pending) { closeSheet(); if (voice) TTS.speak('OK.', { kind: 'info' }); return { msg: 'Cancelled' }; } return { ok: false, msg: 'Nothing to cancel' };
      case 'help':
        openSheet('help');
        if (voice) TTS.speak('Here are the commands you can use.', { kind: 'info' });
        return { msg: 'Showing what you can say' };
      case 'undo': return doUndo();
      case 'setTimer': return startTimer(c.seconds, c.label, voice);
      case 'acceptSuggestion': return acceptSuggestion(voice);
      case 'checkTimer': return checkTimer(c.name, voice);
      case 'stopTimer': return stopTimer(c.name, voice, c.all);
      case 'pauseTimer': { const t = T.find(c.name); if (!t) return { ok: false, msg: 'No timers running' }; T.pause(t.id); return { msg: t.name + ' timer paused' }; }
      case 'resumeTimer': { const t = T.list().find(x => x.paused && (!c.name || x.name.toLowerCase().includes(c.name))); if (!t) return { ok: false, msg: 'No paused timer' }; T.resume(t.id); return { msg: t.name + ' timer resumed' }; }
      case 'addMinute': { const t = T.find(c.name); if (!t) return { ok: false, msg: 'No timers running' }; T.addMinute(t.id); if (voice) TTS.speak(t.name + ': one more minute.', { kind: 'info' }); return { msg: t.name + ' +1 minute' }; }
      case 'showTimers': if (inCook) openSheet('timers', { add: c.add }); else go('#/timers'); return { msg: 'Showing timers' };
      case 'pause': if (TTS.pause()) { SC.audio.play('chime'); return { msg: 'Reading paused · say “Resume”' }; } return { ok: false, msg: 'Nothing is being read' };
      case 'resume': if (TTS.resume()) return { msg: 'Resuming' }; if (inCook) { readStep(true); return { msg: 'Reading step aloud' }; } return { ok: false, msg: 'Nothing to resume' };
      case 'autoRead': setAutoRead(c.on); return { msg: c.on ? 'Steps will be read aloud' : 'Auto-reading off' };
      case 'home':
        if (inCook) { askExit(voice); return { msg: 'Leave Cooking Mode?' }; }
        go('#/'); return { msg: 'Home' };
      case 'continueCooking': if (D.progress) { ui.resumeVia = voice ? 'voice' : 'banner'; go('#/cook/' + D.progress.id + '/' + (D.progress.step + 1)); return { msg: 'Continuing ' + byId(D.progress.id).title }; } return { ok: false, msg: 'No recipe in progress' };
      case 'goto': {
        if (!inCook) return notHere();
        const r = byId(cook.id), n = Math.min(c.n, r.steps.length);
        closeSheet(); goStep(n - 1); return { msg: 'Step ' + n };
      }
      case 'showSteps':
        if (inCook) { openSheet('steps'); return { msg: 'All steps' }; }
        if (R === 'recipe') { ui.ovTab = 'steps'; renderRecipe(); return { msg: 'Showing steps' }; }
        return notHere();
      case 'next':
        if (inCook) { closeSheet(); return CMD.next(); }
        if (R === 'recipe') return execute({ intent: 'startCooking' }, voice);
        if (R === 'done') { go('#/'); return { msg: 'Home' }; }
        return notHere();
      case 'prev':
        if (inCook) { closeSheet(); return CMD.prev(); }
        if (R !== 'home') { ACT.back(); return { msg: 'Back' }; }
        return notHere();
      case 'repeat': if (inCook) { closeSheet(); return CMD.repeat(); } return notHere();
      case 'readIngredients':
        if (inCook) { openSheet('ingredients'); readIngredients(byId(cook.id), cook.servings); return { msg: 'Reading ingredients' }; }
        if (R === 'recipe') { const r = byId(ui.route.id); ui.ovTab = 'ingredients'; renderRecipe(); readIngredients(r, servingsFor(r)); return { msg: 'Reading ingredients' }; }
        return notHere('Open a recipe first');
      case 'startCooking':
        if (R === 'recipe') { go('#/cook/' + ui.route.id); return { msg: 'Starting Cooking Mode' }; }
        if (inCook) return { msg: 'Already cooking' };
        if (D.progress) return execute({ intent: 'continueCooking' }, voice);
        return notHere('Open a recipe first');
      case 'save': {
        const id = (R === 'recipe' || R === 'done') ? ui.route.id : inCook ? cook.id : null;
        if (!id) return notHere('Open a recipe first');
        const was = D.saved.includes(id); toggleSave(id, true);
        return { msg: was ? 'Already in your saved recipes' : 'Saved to favourites' };
      }
      case 'rate': if (R === 'done') { rate(c.n); return { msg: c.n + ' stars' }; } return notHere('You can rate a recipe when you finish it');
      case 'close':
        if (ui.sheet) { closeSheet(); return { msg: 'Closed' }; }
        if (R === 'done') { go('#/'); return { msg: 'Home' }; }
        if (inCook) return CMD.next();
        return { ok: false, msg: 'Nothing to close' };
      case 'servings': {
        if (R !== 'recipe') return notHere('Open a recipe first');
        const n = Math.max(1, Math.min(12, c.n)); ui.servings[ui.route.id] = n; renderRecipe(); return { msg: n + ' servings' };
      }
      case 'search': {
        if (inCook) return notHere('Leave Cooking Mode to search');
        const n = searchRecipes(c.q).length;
        go('#/search?q=' + encodeURIComponent(c.q));
        if (voice) TTS.speak(n ? 'Found ' + n + (n === 1 ? ' recipe' : ' recipes') + ' for ' + c.q + '.' : 'No recipes for ' + c.q + '.', { kind: 'info' });
        return { msg: n ? n + ' found' : 'No results' };
      }
      case 'open': {
        if (inCook) return notHere('Leave Cooking Mode first');
        const r = SC.matchRecipe(c.q);
        if (!r) return { ok: false, msg: 'No recipe called “' + c.q + '”' };
        go('#/recipe/' + r.id);
        if (voice) TTS.speak(r.title + '. ' + r.time + ' minutes, ' + r.steps.length + ' steps. Say start cooking when you are ready.', { kind: 'info' });
        return { msg: 'Opening ' + r.title };
      }
    }
    return { ok: false };
  }

  /* ============================== voice → command ============================== */
  function handleUtterance(text, source, alts) {
    const isAnswer = ui.pending && /^(yes|yeah|yep|no|nope|sure|ok|okay|cancel|leave|stay)\b/i.test(SC.stripWake(text).rest);
    if (source === 'handsfree' && !isAnswer && TTS.isEcho(text)) return;  // our own voice through the mic
    const w = SC.stripWake(text);
    const needWake = source === 'handsfree' && set.requireWake && Date.now() > V.awakeUntil;
    if (needWake && !w.wake) return;                                       // ignore talk without the wake word
    if (w.wake && !w.rest) {                                               // "Hey SmartCook" on its own
      V.awakeUntil = Date.now() + 6000; SC.audio.play('listen');
      feedback(null, 'Yes? Say a command'); refreshVoiceUI(); setTimeout(refreshVoiceUI, 6100);
      return;
    }
    V.awakeUntil = 0;
    const ctx = { route: ui.route.name, ringing: T.ringing().length > 0, pending: !!ui.pending };
    let cmd = SC.parseCommand(text, ctx);
    if (!cmd && alts) for (const a of alts.slice(1)) { cmd = SC.parseCommand(a, ctx); if (cmd) break; }
    const heard = w.rest || text;
    if (!cmd) {
      if (source === 'handsfree' && heard.split(' ').length > 5) return;  // probably conversation, not a command
      notUnderstood(heard, source);
      return;
    }
    ui.fails = 0;
    const res = execute(cmd, true) || {};
    if (res.ok === false) { SC.audio.play('reject'); feedback(heard, res.msg || 'Not available here', false); return; }
    SC.audio.play('accept');
    feedback(heard, res.msg);
  }
  function notUnderstood(heard) {
    ui.fails++;
    SC.audio.play('reject');
    if (ui.fails >= 2) {
      ui.fails = 0;
      feedback(heard, 'Not understood – here is what you can say', false);
      openSheet('help');
      TTS.speak("Sorry, I didn't catch that. Here is what you can say.", { kind: 'info' });
      return;
    }
    feedback(heard, 'Not understood. Try “Next”, “Repeat” or “Help”', false);
    if (!(TTS.state.speaking && TTS.state.kind === 'step')) TTS.speak('Sorry, I didn\'t catch that.', { kind: 'info' });
  }
  SC.handleUtterance = handleUtterance;   // exposed for testing and the "tap to try" help sheet

  SC.on('voice:final', e => { if (ui.route.name === 'test') SC.voiceTest.onFinal(e); else handleUtterance(e.text, e.source, e.alts); });
  SC.on('voice:interim', t => {
    const sub = $('#vsub'); if (sub && t) sub.textContent = 'Hearing: “' + t + '”';
    const lp = $('#lp-sub'); if (lp && t) lp.textContent = '“' + t + '”';
    const vt = $('#vt-heard'); if (vt && t) vt.textContent = 'Hearing “' + t + '”…';
  });
  SC.on('voice:state', refreshVoiceUI);
  SC.on('voice:ptt-timeout', () => { if (ui.route.name === 'test') { SC.voiceTest.onTimeout(); return; } if (ui.route.name !== 'cook') feedback(null, 'Didn’t hear anything – tap the mic and try again', false); });
  SC.on('voice:error', kind => {
    const msg = { unsupported: 'Voice input needs Chrome or Edge. Touch controls still work.', denied: 'Microphone is blocked. Allow it from the icon in the address bar.', network: 'Speech recognition needs an internet connection.' }[kind];
    if (msg) toast(I('micOff', 18) + '<span>' + msg + '</span>', { cls: 'bad', ms: 5000 });
  });
  SC.on('tts', () => { const el = $('#reading'); if (el) el.innerHTML = readingPill(); });
  SC.on('tick', () => {
    $$('[data-tleft]').forEach(el => { const t = T.get(el.dataset.tleft); if (t) el.textContent = t.done ? (el.dataset.doneText || '00:00') : T.fmt(T.remaining(t)); });
    $$('[data-tbar]').forEach(el => { const t = T.get(el.dataset.tbar); if (t) el.style.width = (t.done ? 100 : Math.min(100, (1 - T.remaining(t) / t.total) * 100)) + '%'; });
  });
  SC.on('timers', refreshTimers);
  SC.on('timer:done', t => { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); });

  /* ============================== feedback ============================== */
  function feedback(heard, msg, ok) {
    ok = ok !== false;
    const html = I(ok ? 'check' : 'ear', 18) + '<span>' + (heard ? 'Heard: <b>“' + esc(heard) + '”</b>' : '') + (msg ? (heard ? ' — ' : '') + esc(msg) : '') + '</span>';
    const h = $('#heard');
    if (ui.route.name === 'cook' && h && !ui.sheet) {
      h.className = 'heard show ' + (ok ? 'ok' : 'bad'); h.innerHTML = html;
      clearTimeout(h._t); h._t = setTimeout(() => { h.className = 'heard'; }, 3800);
    } else toast(html, { cls: ok ? 'ok' : 'bad' });
  }
  function toast(html, o) {
    o = o || {};
    const el = document.createElement('div');
    el.className = 'toast ' + (o.cls || '');
    el.setAttribute('role', 'status');
    el.innerHTML = html + (o.action ? '<button class="toast-act">' + esc(o.action) + '</button>' : '');
    if (o.action) el.querySelector('.toast-act').onclick = () => { o.onAction(); el.remove(); };
    toastRoot.prepend(el);
    const max = document.body.classList.contains('cooking') ? 1 : 2;
    while (toastRoot.children.length > max) toastRoot.lastChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, o.ms || 3200);
  }

  /* ============================== rendering ============================== */
  function render() {
    const n = ui.route.name;
    document.body.dataset.route = n;
    const tabs = ['home', 'search', 'saved', 'timers'].includes(n);
    tabbar.hidden = !tabs; if (tabs) renderTabbar();
    ({ home: renderHome, search: renderSearch, saved: renderSaved, timers: renderTimersPage, recipe: renderRecipe, cook: renderCook, done: renderDone, test: () => SC.voiceTest.render(view) })[n]();
    renderAlarm(); refreshVoiceUI();
  }

  function renderTabbar() {
    const count = T.list().length;
    const tabs = [['home', 'Home', '#/', 'home'], ['search', 'Search', '#/search', 'search'], ['saved', 'Saved', '#/saved', 'heart'], ['timers', 'Timers', '#/timers', 'timer']];
    tabbar.innerHTML = tabs.map(([k, l, h, ic]) => {
      const on = ui.route.name === k;
      return '<a href="' + h + '" class="tab' + (on ? ' on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + I(ic, 24) + '<span>' + l + '</span>' +
        (k === 'timers' && count ? '<b class="badge" aria-label="' + count + ' running">' + count + '</b>' : '') + '</a>';
    }).join('');
  }

  function heartBtn(id, extra) {
    const on = D.saved.includes(id);
    return '<button class="heart ' + (on ? 'on ' : '') + (extra || '') + '" data-act="save" data-id="' + id + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove from saved' : 'Save recipe') + '">' + I('heart', 22) + '</button>';
  }
  function card(r) {
    return '<article class="card">' +
      '<button class="card-hit" data-act="open" data-id="' + r.id + '">' + SC.art(r) +
      '<span class="card-body"><strong>' + esc(r.title) + '</strong><span class="meta">' + I('clock', 15) + r.time + ' min · ' + r.difficulty + '</span></span></button>' +
      heartBtn(r.id, 'float') + '</article>';
  }
  function row(r) {
    return '<button class="row" data-act="open" data-id="' + r.id + '">' + SC.art(r, 'thumb') +
      '<span class="row-body"><strong>' + esc(r.title) + '</strong><span class="meta">' + r.time + ' min · ' + r.difficulty + ' · ' + r.steps.length + ' steps</span>' +
      '<span class="tags">' + r.tags.map(t => '<i>' + t + '</i>').join('') + '</span></span>' + I('chevron', 22) + '</button>';
  }
  function continueBanner() {
    const p = D.progress; const r = p && byId(p.id); if (!r) return '';
    return '<button class="continue" data-act="continue">' + SC.art(r, 'mini') +
      '<span class="cont-body"><span class="eyebrow">Continue cooking</span><strong>' + esc(r.title) + '</strong><span class="meta">Step ' + (p.step + 1) + ' of ' + r.steps.length + (p.updatedAt ? ' · ' + ago(Date.now() - p.updatedAt) + ' ago' : '') + '</span>' +
      '<span class="mini-progress"><i style="width:' + ((p.step + 1) / r.steps.length * 100) + '%"></i></span></span>' +
      '<span class="cont-play">' + I('play', 22) + '</span></button>';
  }

  function renderHome() {
    const greet = 'What are we cooking today?';
    const list = SC.recipes.filter(r => ui.category === 'All' || r.tags.includes(ui.category));
    view.innerHTML =
      '<header class="top"><div><p class="eyebrow">' + greet + '</p><h1 class="brand">' + I('chef', 30) + 'SmartCook</h1></div>' +
      '<button class="icon-btn" data-act="sheet" data-sheet="settings" aria-label="Settings">' + I('sliders') + '</button></header>' +
      '<div class="searchbar"><button class="search-field" data-act="goto" data-href="#/search">' + I('search', 20) + '<span>Search recipes or ingredients</span></button>' +
      '<button class="mic-btn" data-act="ptt" aria-label="Search by voice">' + I('mic', 24) + '</button></div>' +
      '<p class="hint">' + I('mic', 14) + ' Tap the mic and say “Find pasta recipes”</p>' +
      continueBanner() +
      '<div class="chips" role="group" aria-label="Categories">' + SC.categories.map(c => '<button class="chip' + (ui.category === c ? ' on' : '') + '" data-act="cat" data-cat="' + c + '" aria-pressed="' + (ui.category === c) + '">' + c + '</button>').join('') + '</div>' +
      '<h2 class="section">' + (ui.category === 'All' ? 'Popular recipes' : ui.category + ' recipes') + '<span>' + list.length + '</span></h2>' +
      '<div class="grid">' + list.map(card).join('') + '</div>';
  }

  function renderSearch() {
    view.innerHTML =
      '<header class="top"><h1>Search</h1></header>' +
      '<div class="searchbar"><label class="search-field input">' + I('search', 20) +
      '<input id="q" type="search" enterkeyhint="search" placeholder="Recipe, ingredient or category" value="' + esc(ui.query) + '" autocomplete="off" aria-label="Search recipes">' +
      '</label><button class="mic-btn" data-act="ptt" aria-label="Search by voice">' + I('mic', 24) + '</button></div>' +
      '<div id="results"></div>';
    renderResults();
    const inp = $('#q');
    inp.addEventListener('input', () => {
      ui.query = inp.value;
      history.replaceState(null, '', '#/search' + (ui.query ? '?q=' + encodeURIComponent(ui.query) : ''));
      renderResults();
    });
    if (!ui.query && matchMedia('(hover: hover)').matches) inp.focus();
  }
  function renderResults() {
    const el = $('#results'); if (!el) return;
    if (!ui.query.trim()) {
      el.innerHTML = '<h2 class="section">Try searching for</h2><div class="chips wrap">' +
        ['pasta', 'soup', 'vegan', 'quick', 'rice', 'chicken', 'breakfast', 'garlic'].map(q => '<button class="chip" data-act="q" data-q="' + q + '">' + q + '</button>').join('') + '</div>' +
        '<div class="tip">' + I('mic', 22) + '<p><b>Hands busy?</b> Tap the mic and say “Find quick recipes” or a dish name such as “Greek salad”.</p></div>';
      return;
    }
    const res = searchRecipes(ui.query);
    el.innerHTML = res.length
      ? '<h2 class="section">' + res.length + (res.length === 1 ? ' recipe' : ' recipes') + ' for “' + esc(ui.query) + '”</h2><div class="rows">' + res.map(row).join('') + '</div>'
      : '<div class="empty">' + I('search', 40) + '<p><b>No recipes match “' + esc(ui.query) + '”</b></p><p>Try an ingredient (“garlic”) or a category (“quick”).</p></div>';
  }

  function renderSaved() {
    const list = D.saved.map(byId).filter(Boolean);
    view.innerHTML = '<header class="top"><h1>Saved</h1></header>' + (list.length
      ? '<p class="hint">' + list.length + ' saved ' + (list.length === 1 ? 'recipe' : 'recipes') + '</p><div class="rows">' + list.map(row).join('') + '</div>'
      : '<div class="empty">' + I('heart', 40) + '<p><b>No saved recipes yet</b></p><p>Tap the heart on any recipe to keep it here.</p><button class="btn primary" data-act="goto" data-href="#/">Browse recipes</button></div>');
  }

  function renderTimersPage() {
    view.innerHTML = '<header class="top"><h1>Timers</h1></header>' + timersPanel();
  }
  function timersPanel() {
    return '<div id="timer-list" class="timer-list">' + timerCards() + '</div><div id="nt-wrap">' + newTimerForm() + '</div>' +
      '<p class="voice-hint">' + I('mic', 16) + '<span>Try “Set a timer for 10 minutes for the rice” or “How long is left on the pasta?”</span></p>';
  }
  function timerCards() {
    const ts = T.list().sort((a, b) => (b.done - a.done) || (T.remaining(a) - T.remaining(b)));
    if (!ts.length) return '<div class="empty small">' + I('timer', 32) + '<p>No timers running</p></div>';
    return ts.map(t => {
      const rem = T.remaining(t), pct = t.done ? 100 : Math.min(100, (1 - rem / t.total) * 100), id = t.id;
      return '<div class="tcard' + (t.done ? ' ringing' : '') + (t.paused ? ' paused' : '') + '">' +
        '<div class="tinfo"><span class="tname">' + (t.done ? I('bell', 18) : '') + esc(t.name) + (t.done ? ' — DONE!' : t.paused ? ' · paused' : '') + '</span>' +
        '<span class="tleft" data-tleft="' + id + '">' + T.fmt(rem) + '</span>' +
        (t.done ? '<span class="tsay">Say “Stop timer”</span>' : '') +
        '<span class="tbar"><i data-tbar="' + id + '" style="width:' + pct + '%"></i></span></div>' +
        '<div class="tbtns">' + (t.done
          ? '<button class="btn danger" data-act="t-stop" data-id="' + id + '">' + I('x', 20) + 'Stop</button><button class="btn ghost" data-act="t-add" data-id="' + id + '">+1 min</button>'
          : '<button class="btn ghost" data-act="' + (t.paused ? 't-resume' : 't-pause') + '" data-id="' + id + '">' + I(t.paused ? 'play' : 'pause', 18) + (t.paused ? 'Resume' : 'Pause') + '</button>' +
            '<button class="btn ghost" data-act="t-add" data-id="' + id + '">+1 min</button>' +
            '<button class="btn ghost icon" data-act="t-stop" data-id="' + id + '" aria-label="Cancel ' + esc(t.name) + ' timer">' + I('x', 20) + '</button>') +
        '</div></div>';
    }).join('');
  }
  function newTimerForm() {
    const nt = ui.newTimer;
    return '<div class="newtimer"><h3>New timer</h3>' +
      '<label class="field"><span>Label</span><input id="nt-name" value="' + esc(nt.name) + '" placeholder="e.g. Rice" maxlength="20" autocomplete="off"></label>' +
      '<div class="stepper big"><button class="round" data-act="nt" data-d="-1" aria-label="One minute less">' + I('minus') + '</button>' +
      '<output id="nt-val" aria-live="polite">' + T.short(nt.min * 60) + '</output>' +
      '<button class="round" data-act="nt" data-d="1" aria-label="One minute more">' + I('plus') + '</button></div>' +
      '<div class="presets">' + [1, 3, 5, 10, 15, 20].map(m => '<button class="chip' + (nt.min === m ? ' on' : '') + '" data-act="nt-set" data-m="' + m + '">' + m + ' min</button>').join('') + '</div>' +
      '<button class="btn primary block" data-act="nt-start">' + I('play', 18) + 'Start timer</button></div>';
  }

  function renderRecipe() {
    const r = byId(ui.route.id), sv = servingsFor(r), f = sv / r.serves;
    const chk = ui.checked[r.id] || (ui.checked[r.id] = new Set());
    const p = D.progress && D.progress.id === r.id ? D.progress : null;
    const ingTab = ui.ovTab === 'ingredients';
    view.innerHTML =
      '<div class="ov-hero">' + SC.art(r, 'hero') +
      '<div class="ov-bar"><button class="icon-btn glass" data-act="back" aria-label="Back">' + I('back') + '</button><span></span>' +
      '<button class="icon-btn glass" data-act="ptt" aria-label="Voice command">' + I('mic') + '</button>' + heartBtn(r.id, 'icon-btn glass') + '</div></div>' +
      '<div class="ov-body">' +
      '<h1>' + esc(r.title) + '</h1><p class="blurb">' + esc(r.blurb) + '</p>' +
      '<ul class="facts"><li>' + I('clock', 20) + '<b>' + r.time + ' min</b><span>Time</span></li><li>' + I('flame', 20) + '<b>' + r.difficulty + '</b><span>Level</span></li><li>' + I('steps', 20) + '<b>' + r.steps.length + '</b><span>Steps</span></li></ul>' +
      '<div class="servings"><span>' + I('users', 20) + 'Servings</span><div class="stepper">' +
      '<button class="round" data-act="serv" data-d="-1" aria-label="Fewer servings"' + (sv <= 1 ? ' disabled' : '') + '>' + I('minus') + '</button>' +
      '<output aria-live="polite" aria-label="' + sv + ' servings">' + sv + '</output>' +
      '<button class="round" data-act="serv" data-d="1" aria-label="More servings"' + (sv >= 12 ? ' disabled' : '') + '>' + I('plus') + '</button></div></div>' +
      '<div class="seg" role="tablist">' +
      '<button role="tab" aria-selected="' + ingTab + '" data-act="ovtab" data-tab="ingredients">Ingredients (' + r.ingredients.length + ')</button>' +
      '<button role="tab" aria-selected="' + !ingTab + '" data-act="ovtab" data-tab="steps">Steps (' + r.steps.length + ')</button></div>' +
      (ingTab
        ? '<ul class="ings">' + r.ingredients.map((g, i) => '<li><button class="ing' + (chk.has(i) ? ' on' : '') + '" data-act="ing" data-i="' + i + '" role="checkbox" aria-checked="' + chk.has(i) + '">' +
            '<span class="box">' + I('check', 18) + '</span><span class="qty">' + qty(g, f) + '</span><span class="nm">' + esc(g.n) + '</span></button></li>').join('') + '</ul>' +
          '<div class="ings-foot"><span><b>' + chk.size + ' of ' + r.ingredients.length + '</b> ready</span><button class="btn ghost sm" data-act="read-ings">' + I('volume', 18) + 'Read aloud</button></div>'
        : '<ol class="steplist">' + r.steps.map((s, i) => '<li><button data-act="start-at" data-n="' + (i + 1) + '"><b>' + (i + 1) + '</b><span>' + esc(s.t) + '</span></button></li>').join('') + '</ol>' +
          '<p class="hint">Tap a step to start Cooking Mode from there.</p>') +
      '</div>' +
      '<div class="cta">' + (p
        ? '<button class="btn primary xl block" data-act="start">' + I('play', 22) + 'Continue at step ' + (p.step + 1) + '</button><button class="btn link" data-act="start-over">Start over from step 1</button>'
        : '<button class="btn primary xl block" data-act="start">' + I('play', 22) + 'Start Cooking Mode</button><p class="hint center">or tap ' + I('mic', 14) + ' and say “Start cooking”</p>') + '</div>';
  }

  function readingPill() {
    const s = TTS.state;
    if (s.speaking && (s.kind === 'step' || s.kind === 'ingredients')) return '<button class="pill" data-act="pause">' + I('volume', 18) + '<span>Reading aloud…</span><b>Pause</b></button>';
    if (s.paused) return '<button class="pill paused" data-act="resume">' + I('play', 16) + '<span>Reading paused</span><b>Resume</b></button>';
    return '';
  }
  function recapBlock(r) {
    if (!cook.resumed || cook.resumed.step !== cook.step) return '';
    const prev = cook.step > 0 ? r.steps[cook.step - 1].t : null;
    const t = prev ? (prev.length > 70 ? prev.slice(0, 68) + '…' : prev) : null;
    return '<div class="recap">' + I('undo', 18) + '<span><b>Welcome back</b> · away ' + ago(cook.resumed.awayMs) +
      (t ? '<br>Before this: step ' + cook.step + ' – ' + esc(t) : '<br>You are at the first step') + '</span></div>';
  }
  function suggestionCard() {
    const s = currentStep(); if (!s) return '';
    const sec = SC.detectDuration(s.t);
    if (!sec || cook.dismissed[cook.step]) return '';
    const ex = cook.fromStep[cook.step] && T.get(cook.fromStep[cook.step]);
    if (ex) return '<div class="suggest running">' + I('check', 20) + '<span><b>' + esc(ex.name) + '</b> timer ' + (ex.done ? 'is done' : 'running') + ' · <span data-tleft="' + ex.id + '" data-done-text="00:00">' + T.fmt(T.remaining(ex)) + '</span></span></div>';
    return '<div class="suggest"><div class="sg-text">' + I('timer', 22) + '<span>This step mentions <b>' + spokenDur(sec) + '</b></span>' +
      '<button class="sg-x" data-act="dismiss-sg" aria-label="Dismiss timer suggestion">' + I('x', 18) + '</button></div>' +
      '<div class="sg-row"><button class="btn accent" data-act="accept-sg">' + I('play', 18) + 'Start ' + T.short(sec) + ' timer</button><small>or say “Start timer”</small></div></div>';
  }
  function timerChips() {
    return T.list().map(t => '<button class="tchip' + (t.done ? ' ringing' : '') + (t.paused ? ' paused' : '') + '" data-act="sheet" data-sheet="timers" aria-label="' + esc(t.name) + ' timer">' +
      I(t.done ? 'bell' : 'timer', 16) + '<span>' + esc(t.name) + '</span><b data-tleft="' + t.id + '" data-done-text="DONE">' + (t.done ? 'DONE' : T.fmt(T.remaining(t))) + '</b></button>').join('') +
      '<button class="tchip add" data-act="sheet" data-sheet="timers" data-add="1">' + I('plus', 16) + '<span>Timer</span></button>';
  }
  function voiceState() {
    const st = V.status;
    if (st === 'unsupported') return { cls: 'off', txt: 'Voice needs Chrome or Edge', sub: 'Buttons and spoken steps still work' };
    if (st === 'denied') return { cls: 'warn', txt: 'Microphone blocked', sub: 'Allow the mic in the address bar' };
    if (st === 'ptt') return { cls: 'live', txt: 'Listening… speak now', sub: 'Say a command, e.g. “Next”' };
    if (st === 'listening') {
      if (set.requireWake && Date.now() > V.awakeUntil) return { cls: 'on', txt: 'Say “Hey SmartCook”', sub: 'then a command, e.g. “Next”' };
      if (V.awakeUntil > Date.now()) return { cls: 'live', txt: 'I’m listening…', sub: 'Say a command' };
      return { cls: 'on', txt: 'Listening', sub: 'Say “Next”, “Repeat” or “Help”' };
    }
    return { cls: 'off', txt: 'Hands-free is off', sub: 'Tap the mic to speak a command' };
  }
  function voiceBar() {
    const v = voiceState();
    return '<span class="vdot ' + v.cls + '" aria-hidden="true"></span><span class="vtext"><strong id="vtxt">' + v.txt + '</strong><span id="vsub">' + v.sub + '</span></span>' +
      (V.supported ? '<button class="hf ' + (V.handsFree ? 'on' : '') + '" data-act="handsfree" aria-pressed="' + V.handsFree + '" aria-label="Hands-free listening">' + I('ear', 18) + '<span>' + (V.handsFree ? 'On' : 'Off') + '</span></button>' : '') +
      '<button class="mic-btn' + (V.status === 'ptt' ? ' live' : '') + '" data-act="ptt" aria-label="Tap to talk">' + I('mic', 26) + '</button>';
  }

  function renderCook() {
    const r = byId(cook.id), n = cook.step, total = r.steps.length, s = r.steps[n];
    view.innerHTML =
      '<div class="cook" style="--ts:' + set.textScale + '">' +
      '<header class="cook-top">' +
      '<button class="icon-btn dark" data-act="exit" aria-label="Exit Cooking Mode">' + I('x') + '</button>' +
      '<div class="cook-title"><strong>Step ' + (n + 1) + ' of ' + total + '</strong><span>' + esc(r.title) + '</span></div>' +
      '<button class="icon-btn dark' + (set.autoRead ? ' on' : '') + '" data-act="autoread" aria-pressed="' + set.autoRead + '" aria-label="Read steps aloud automatically">' + I(set.autoRead ? 'volume' : 'volumeOff') + '</button></header>' +
      '<div class="segs" role="progressbar" aria-label="Recipe progress" aria-valuemin="1" aria-valuemax="' + total + '" aria-valuenow="' + (n + 1) + '">' +
      r.steps.map((_, i) => '<i class="' + (i < n ? 'past' : i === n ? 'now' : '') + '"></i>').join('') + '</div>' +
      '<main class="cook-main"><p class="step-text" id="step-text" aria-live="polite">' + esc(s.t) + '</p>' + recapBlock(r) +
      '<div id="reading" class="reading">' + readingPill() + '</div><div id="suggest">' + suggestionCard() + '</div></main>' +
      '<div class="cook-side">' +
      '<div id="heard" class="heard" aria-live="polite"></div>' +
      '<div id="chips" class="tchips">' + timerChips() + '</div>' +
      '<div id="vbar" class="vbar">' + voiceBar() + '</div>' +
      '<div class="controls">' +
      '<button class="ctrl" data-act="prev"' + (n === 0 ? ' aria-disabled="true"' : '') + '>' + I('prev', 30) + '<span>Prev</span><small>“Go back”</small></button>' +
      '<button class="ctrl" data-act="repeat">' + I('repeat', 30) + '<span>Repeat</span><small>“Repeat”</small></button>' +
      '<button class="ctrl primary" data-act="next">' + I(n === total - 1 ? 'check' : 'next', 30) + '<span>' + (n === total - 1 ? 'Finish' : 'Next') + '</span><small>“Next”</small></button></div>' +
      '<nav class="cook-links">' +
      '<button data-act="sheet" data-sheet="steps">' + I('list', 20) + '<span>All steps</span></button>' +
      '<button data-act="sheet" data-sheet="ingredients">' + I('basket', 20) + '<span>Ingredients</span></button>' +
      '<button data-act="sheet" data-sheet="help">' + I('help', 20) + '<span>Help</span></button>' +
      '<button data-act="sheet" data-sheet="settings" aria-label="Settings">' + I('sliders', 20) + '</button></nav>' +
      '</div></div>';
  }

  function renderDone() {
    const r = byId(ui.route.id);
    const h = D.history.slice().reverse().find(x => x.id === r.id) || { minutes: r.time, timersUsed: 0, steps: r.steps.length };
    const rating = D.ratings[r.id] || 0, saved = D.saved.includes(r.id);
    view.innerHTML =
      '<div class="done">' +
      '<div class="done-art">' + SC.art(r, 'round') + '<span class="badge-check">' + I('check', 28) + '</span></div>' +
      '<h1>Enjoy your meal!</h1><p class="muted">' + esc(r.title) + ' · ' + h.steps + ' of ' + r.steps.length + ' steps</p>' +
      '<div class="stats"><div><b>' + h.minutes + '</b><span>min cooking</span></div><div><b>' + h.timersUsed + '</b><span>timers used</span></div><div><b>' + r.steps.length + '</b><span>steps</span></div></div>' +
      '<h2>How did it go?</h2><div class="stars" role="radiogroup" aria-label="Rate this recipe">' +
      [1, 2, 3, 4, 5].map(i => '<button role="radio" aria-checked="' + (rating === i) + '" class="' + (i <= rating ? 'on' : '') + '" data-act="rate" data-n="' + i + '" aria-label="' + i + ' star' + (i > 1 ? 's' : '') + '">' + I('star', 36) + '</button>').join('') + '</div>' +
      '<button class="btn ' + (saved ? 'soft' : 'outline') + ' block" data-act="save" data-id="' + r.id + '">' + I('heart', 20, saved ? 'filled' : '') + (saved ? 'Saved to favourites' : 'Save to favourites') + '</button>' +
      '<button class="btn primary block xl" data-act="home">Back to Home</button>' +
      '<p class="listen-note" id="mini-voice"></p></div>';
  }
  function rate(n) {
    D.ratings[ui.route.id] = n; store.save();
    renderDone(); refreshVoiceUI();
  }

  function renderAlarm() {
    const r = T.ringing();
    if (!r.length) { alarmBar.hidden = true; alarmBar.innerHTML = ''; document.body.classList.remove('ringing'); return; }
    alarmBar.hidden = false; document.body.classList.add('ringing');
    const multi = r.length > 1;
    alarmBar.innerHTML = '<span class="ab-ic">' + I('bell', 22) + '</span>' +
      '<div class="ab-main"><strong>' + (multi ? r.length + ' timers are done' : esc(r[0].name) + ' is done!') + '</strong>' +
      '<span class="ab-say">' + (multi ? 'Say “Stop timer” for the first, or “Stop all timers”' : 'Say “Stop timer”') + '</span></div>' +
      '<div class="ab-btns">' + (multi
        ? r.map(t => '<button class="btn white sm" data-act="t-stop" data-id="' + t.id + '" aria-label="Stop ' + esc(t.name) + '">' + I('x', 16) + esc(t.name) + '</button>').join('') +
          '<button class="btn outline-white sm" data-act="t-stop-all">Stop all</button>'
        : '<button class="btn white sm" data-act="t-stop" data-id="' + r[0].id + '">Stop</button>') + '</div>';
    document.documentElement.style.setProperty('--ab-h', alarmBar.offsetHeight + 'px');
  }
  function refreshTimers() {
    const tl = $('#timer-list'); if (tl) tl.innerHTML = timerCards();
    const ch = $('#chips'); if (ch) ch.innerHTML = timerChips();
    const sg = $('#suggest'); if (sg && cook) sg.innerHTML = suggestionCard();
    if (!tabbar.hidden) renderTabbar();
    renderAlarm();
  }
  function refreshVoiceUI() {
    const vb = $('#vbar'); if (vb) vb.innerHTML = voiceBar();
    const mv = $('#mini-voice');
    if (mv) mv.innerHTML = V.status === 'listening' ? '<span class="vdot on"></span>Listening — say “Done” or “Go home”' : 'Tap the mic anywhere to use your voice';
    $$('.mic-btn').forEach(b => b.classList.toggle('live', V.status === 'ptt'));
    // tap-to-talk popup outside Cooking Mode
    if (V.status === 'ptt' && ui.route.name !== 'cook' && ui.route.name !== 'test') {
      const ex = { home: 'Find pasta recipes', search: 'Show vegan recipes', saved: 'Open Greek salad', timers: 'Set a timer for 5 minutes', recipe: 'Start cooking', done: 'Go home' }[ui.route.name] || 'Help';
      listenPop.hidden = false;
      listenPop.innerHTML = '<span class="lp-mic">' + I('mic', 26) + '</span><span class="lp-text"><strong>Listening…</strong><span id="lp-sub">Try “' + ex + '”</span></span><button class="icon-btn" data-act="ptt-cancel" aria-label="Stop listening">' + I('x') + '</button>';
    } else { listenPop.hidden = true; listenPop.innerHTML = ''; }
  }

  /* ============================== sheets (overlays) ============================== */
  function openSheet(name, opts) {
    opts = opts || {};
    if (!ui.sheet) ui.lastFocus = document.activeElement;
    if (name === 'resume') opts.onYes = () => ACT['resume-continue']();
    ui.sheet = name; ui.sheetOpts = opts; ui.pending = (name === 'confirm' || name === 'resume') ? opts : null;
    if (name === 'timers') {
      const s = currentStep();
      ui.newTimer.name = (s && s.label) || ui.newTimer.name || '';
      const sec = s && SC.detectDuration(s.t);
      if (sec) ui.newTimer.min = Math.max(1, Math.round(sec / 60));
    }
    sheetRoot.innerHTML = '<div class="backdrop" data-act="close-sheet"></div><section class="sheet sheet-' + name + '" role="dialog" aria-modal="true" aria-labelledby="sheet-title">' + sheetContent(name, opts) + '</section>';
    sheetRoot.hidden = false;
    const f = sheetRoot.querySelector(opts.add ? '#nt-name' : '.sheet button, .sheet input'); if (f) f.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!ui.sheet) return;
    ui.sheet = null; ui.pending = null;
    sheetRoot.innerHTML = ''; sheetRoot.hidden = true;
    if (ui.lastFocus && document.contains(ui.lastFocus)) ui.lastFocus.focus({ preventScroll: true });
  }
  const sheetHead = (title, sub) => '<div class="sheet-grip"></div><header class="sheet-head"><div><h2 id="sheet-title">' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' +
    '<button class="icon-btn" data-act="close-sheet" aria-label="Close">' + I('x') + '</button></header>';

  function sheetContent(name, o) {
    if (name === 'timers') return sheetHead('Timers', 'They keep running when you leave Cooking Mode') + timersPanel();
    if (name === 'help') {
      const inCook = ui.route.name === 'cook';
      const groups = inCook
        ? [['Steps', ['Next step', 'Previous step', 'Repeat', 'Go to step 5', 'All steps']],
           ['Reading', ['Pause', 'Resume', 'Read ingredients']],
           ['Timers', ['Start timer', 'Set a timer for 5 minutes', 'How long is left?', 'Add a minute', 'Stop timer', 'Stop all timers']],
           ['Other', ['Undo', 'Go home']]]
        : [['Finding recipes', ['Find pasta recipes', 'Show vegan recipes', 'Open Greek salad']],
           ['Recipe', ['Read ingredients', 'Start cooking', 'Save this recipe', 'Continue cooking']],
           ['Timers', ['Set a timer for 10 minutes', 'How long is left?', 'Stop timer']]];
      return sheetHead('You can say…', inCook ? 'Hands-free listening is ' + (V.handsFree ? 'on' : 'off') + '. Tap a phrase to try it.' : 'Tap the mic first, then speak. Tap a phrase to try it.') +
        '<div class="help-groups">' + groups.map(([g, cmds]) => '<div class="hgroup"><h3>' + g + '</h3>' + cmds.map(c => '<button class="cmd" data-act="try" data-cmd="' + c + '">' + I('mic', 16) + '“' + c + '”</button>').join('') + '</div>').join('') + '</div>' +
        '<p class="help-tip">' + I('ear', 18) + '<span>Noisy kitchen? Use the mic button, or turn on “Require Hey SmartCook” in Settings so chatter is ignored.</span></p>' +
        '<button class="btn primary block" data-act="close-sheet">Got it</button>';
    }
    if (name === 'steps') {
      const r = byId(cook.id);
      return sheetHead('All steps', r.title + ' · say “Go to step 5”') +
        '<ol class="steplist in-sheet">' + r.steps.map((s, i) => '<li><button class="' + (i === cook.step ? 'now' : i < cook.step ? 'past' : '') + '" data-act="goto-step" data-n="' + i + '"' + (i === cook.step ? ' aria-current="step"' : '') + '><b>' + (i < cook.step ? I('check', 16) : i + 1) + '</b><span>' + esc(s.t) + '</span></button></li>').join('') + '</ol>';
    }
    if (name === 'ingredients') {
      const r = byId(cook.id), f = cook.servings / r.serves;
      return sheetHead('Ingredients', 'For ' + cook.servings + ' servings') +
        '<ul class="ings plain">' + r.ingredients.map(g => '<li><span class="qty">' + qty(g, f) + '</span><span class="nm">' + esc(g.n) + '</span></li>').join('') + '</ul>' +
        '<button class="btn ghost block" data-act="read-ings">' + I('volume', 18) + 'Read aloud</button>';
    }
    if (name === 'resume') {
      const p = D.progress, r = byId(p.id), ts = T.list();
      const timers = ts.length ? '<p class="resume-timers">' + I('timer', 18) + '<span>' + ts.map(t => '<b>' + esc(t.name) + '</b> ' + (t.done ? 'finished' : T.fmt(T.remaining(t)) + ' left')).join(' · ') + '</span></p>' : '';
      return '<div class="sheet-grip"></div><div class="resume">' +
        '<div class="resume-head">' + SC.art(r, 'mini') + '<div><p class="eyebrow">Welcome back</p><h2 id="sheet-title">' + esc(r.title) + '</h2>' +
        '<p class="muted">Step ' + (p.step + 1) + ' of ' + r.steps.length + (p.updatedAt ? ' · you left ' + ago(Date.now() - p.updatedAt) + ' ago' : '') + '</p></div></div>' +
        '<p class="resume-step">“' + esc(r.steps[p.step].t) + '”</p>' + timers +
        '<button class="btn primary xl block" data-act="resume-continue">' + I('play', 22) + 'Continue at step ' + (p.step + 1) + '</button>' +
        '<div class="confirm-btns"><button class="btn ghost" data-act="close-sheet">Not now</button><button class="btn ghost" data-act="resume-over">Start over</button></div>' +
        '<div class="resume-voice"><button class="mic-btn" data-act="ptt" aria-label="Answer by voice">' + I('mic', 24) + '</button><span>Or tap the mic and say “Yes” or “Continue cooking”</span></div></div>';
    }
    if (name === 'confirm') {
      return '<div class="sheet-grip"></div><div class="confirm"><h2 id="sheet-title">' + esc(o.title) + '</h2><p>' + esc(o.text) + '</p>' +
        '<p class="hint">Say “Yes” or “No”</p>' +
        '<div class="confirm-btns"><button class="btn ghost" data-act="no">' + esc(o.no || 'Cancel') + '</button><button class="btn ' + (o.danger ? 'danger' : 'primary') + '" data-act="yes">' + esc(o.yes || 'OK') + '</button></div></div>';
    }
    if (name === 'settings') {
      const sw = (key, title, sub) => '<button class="switch-row" data-act="set" data-key="' + key + '" role="switch" aria-checked="' + !!set[key] + '"><span><b>' + title + '</b><small>' + sub + '</small></span><i class="switch"></i></button>';
      return sheetHead('Settings', 'Voice, sound and text') +
        '<div class="settings">' +
        '<h3>Voice and audio</h3>' +
        sw('autoRead', 'Read steps aloud', 'Each new step is spoken automatically') +
        sw('handsFree', 'Hands-free listening', 'Listen for commands in Cooking Mode') +
        sw('requireWake', 'Require “Hey SmartCook”', 'Ignore speech that does not start with the wake word') +
        sw('earcons', 'Sound effects', 'Short sounds confirm each command') +
        '<label class="range-row"><span><b>Speech speed</b><output id="rate-out">' + set.rate.toFixed(1) + '×</output></span><input type="range" min="0.6" max="1.5" step="0.1" value="' + set.rate + '" data-setting="rate" aria-label="Speech speed"></label>' +
        '<label class="range-row"><span><b>Volume</b><output id="volume-out">' + Math.round(set.volume * 100) + '%</output></span><input type="range" min="0.2" max="1" step="0.1" value="' + set.volume + '" data-setting="volume" aria-label="Volume"></label>' +
        '<button class="btn ghost block" data-act="test-voice">' + I('volume', 18) + 'Test voice</button>' +
        '<h3>Cooking Mode text size</h3>' +
        '<div class="stepper text-size"><button class="round" data-act="textsize" data-d="-0.1" aria-label="Smaller text">A−</button><output id="ts-out">' + Math.round(set.textScale * 100) + '%</output><button class="round" data-act="textsize" data-d="0.1" aria-label="Larger text">A+</button></div>' +
        '<h3>Keyboard shortcuts</h3><p class="small-print">→ / Space next · ← previous · R repeat · M microphone · T timers · ? help · Esc close</p>' +
        '<h3>Testing</h3>' +
        '<button class="btn ghost block" data-act="goto-test">' + I('ear', 18) + 'Kitchen voice test and results</button>' +
        '<button class="btn link danger-text" data-act="reset">Reset demo data</button>' +
        '<p class="small-print">SmartCook prototype · CS3483 Group 7 · voice input works in Chrome and Edge.</p></div>';
    }
    return '';
  }

  /* ============================== touch actions ============================== */
  const ACT = {
    goto: d => go(d.href),
    open: d => go('#/recipe/' + d.id),
    save: d => toggleSave(d.id),
    cat: d => { ui.category = d.cat; renderHome(); },
    continue: () => execute({ intent: 'continueCooking' }),
    'resume-continue': () => { closeSheet(); ui.resumeVia = 'welcome prompt'; const p = D.progress; if (p) go('#/cook/' + p.id + '/' + (p.step + 1)); },
    'resume-over': () => { const p = D.progress; closeSheet(); if (!p) return; D.progress = null; store.save(); go('#/cook/' + p.id + '/1'); },
    q: d => go('#/search?q=' + encodeURIComponent(d.q)),
    back: () => { if (ui.nav > 0) history.back(); else go('#/'); },
    home: () => go('#/'),
    serv: d => { const r = byId(ui.route.id); ui.servings[r.id] = Math.max(1, Math.min(12, servingsFor(r) + (+d.d))); renderRecipe(); },
    ovtab: d => { ui.ovTab = d.tab; renderRecipe(); },
    ing: d => { const s = ui.checked[ui.route.id]; const i = +d.i; s.has(i) ? s.delete(i) : s.add(i); renderRecipe(); },
    'read-ings': () => { const r = cook ? byId(cook.id) : byId(ui.route.id); readIngredients(r, cook ? cook.servings : servingsFor(r)); },
    start: () => go('#/cook/' + ui.route.id),
    'start-over': () => { D.progress = null; store.save(); go('#/cook/' + ui.route.id + '/1'); },
    'start-at': d => { if (D.progress && D.progress.id !== ui.route.id) D.progress = null; go('#/cook/' + ui.route.id + '/' + d.n); },
    next: () => CMD.next(),
    prev: () => { const r = CMD.prev(); if (r.ok === false) feedback(null, r.msg, false); },
    repeat: () => CMD.repeat(),
    pause: () => { TTS.pause(); SC.audio.play('chime'); },
    resume: () => { TTS.resume(); },
    autoread: () => { setAutoRead(!set.autoRead); SC.audio.play('chime'); feedback(null, set.autoRead ? 'Steps will be read aloud' : 'Auto-reading off'); if (set.autoRead) readStep(); },
    exit: () => askExit(false),
    'accept-sg': () => { const r = acceptSuggestion(false); SC.audio.play('accept'); feedback(null, r.msg); },
    'dismiss-sg': () => { cook.dismissed[cook.step] = true; $('#suggest').innerHTML = ''; },
    sheet: d => openSheet(d.sheet, { add: !!d.add }),
    'close-sheet': () => closeSheet(),
    'goto-step': d => { closeSheet(); goStep(+d.n); },
    't-pause': d => { T.pause(d.id); SC.audio.play('chime'); },
    't-resume': d => { T.resume(d.id); SC.audio.play('chime'); },
    't-add': d => { T.addMinute(d.id); SC.audio.play('accept'); },
    't-stop': d => doStop(d.id),
    't-stop-all': () => { doStop(T.ringing().map(t => t.id)); SC.audio.play('chime'); },
    nt: d => { ui.newTimer.min = Math.max(1, Math.min(180, ui.newTimer.min + (+d.d))); rerenderForm(); },
    'nt-set': d => { ui.newTimer.min = +d.m; rerenderForm(); },
    'nt-start': () => {
      const inp = $('#nt-name'); const name = (inp && inp.value.trim()) || '';
      const r = startTimer(ui.newTimer.min * 60, name, false);
      SC.audio.play('accept'); feedback(null, r.msg);
      ui.newTimer.name = ''; rerenderForm();
    },
    ptt: () => V.pushToTalk(),
    'ptt-cancel': () => V.cancelPtt(),
    handsfree: () => {
      if (V.handsFree) { V.stopHandsFree(); set.handsFree = false; SC.audio.play('stopListen'); }
      else { set.handsFree = true; V.startHandsFree(); SC.audio.play('listen'); }
      store.save(); refreshVoiceUI();
    },
    yes: () => { const p = ui.pending; closeSheet(); if (p) p.onYes(); },
    no: () => closeSheet(),
    rate: d => { rate(+d.n); SC.audio.play('accept'); },
    try: d => { closeSheet(); handleUtterance(d.cmd, 'help'); },
    set: (d, el) => {
      set[d.key] = !set[d.key]; store.save();
      el.setAttribute('aria-checked', String(!!set[d.key]));
      if (d.key === 'handsFree' && (ui.route.name === 'cook' || ui.route.name === 'done')) set.handsFree ? V.startHandsFree() : V.stopHandsFree();
      if (d.key === 'autoRead' && !set.autoRead && TTS.state.kind === 'step') TTS.stop();
      if (ui.route.name === 'cook') { const vb = $('#vbar'); if (vb) vb.innerHTML = voiceBar(); }
      SC.audio.play('chime');
    },
    textsize: d => {
      set.textScale = Math.round(Math.max(0.8, Math.min(1.5, set.textScale + (+d.d))) * 10) / 10; store.save();
      const o = $('#ts-out'); if (o) o.textContent = Math.round(set.textScale * 100) + '%';
      const c = $('.cook'); if (c) c.style.setProperty('--ts', set.textScale);
    },
    'goto-test': () => { closeSheet(); go('#/test'); },
    'test-voice': () => TTS.speak('This is how SmartCook will read your recipe steps.', { kind: 'info' }),
    reset: () => { if (confirmReset()) store.reset(); }
  };
  function confirmReset() {
    openSheet('confirm', { title: 'Reset demo data?', text: 'Saved recipes, progress, ratings, timers and settings return to their defaults.', yes: 'Reset', no: 'Cancel', danger: true, onYes: () => store.reset() });
    return false;
  }
  function rerenderForm() {
    const inp = $('#nt-name'); if (inp) ui.newTimer.name = inp.value;
    const w = $('#nt-wrap'); if (w) w.innerHTML = newTimerForm();
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true' && el.dataset.act !== 'prev') return;
    const fn = ACT[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el.dataset, el); }
  });
  document.addEventListener('input', e => {
    const k = e.target.dataset && e.target.dataset.setting;
    if (k) {
      set[k] = parseFloat(e.target.value); store.save();
      const o = $('#' + k + '-out'); if (o) o.textContent = k === 'rate' ? set.rate.toFixed(1) + '×' : Math.round(set.volume * 100) + '%';
    }
    if (e.target.id === 'nt-name') ui.newTimer.name = e.target.value;
  });
  document.addEventListener('keydown', e => {
    const k = e.key;
    if (e.target.matches('input, textarea')) {
      if (k === 'Escape') e.target.blur();
      if (k === 'Enter' && e.target.id === 'nt-name') ACT['nt-start']();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'Escape') { if (V.ptt) V.cancelPtt(); else closeSheet(); return; }
    if (k === '?') { openSheet('help'); return; }
    if (k === 'm' || k === 'M') { V.pushToTalk(); return; }
    if (ui.route.name === 'cook' && !ui.sheet) {
      if (k === 'ArrowRight' || (k === ' ' && e.target === document.body)) { e.preventDefault(); CMD.next(); }
      else if (k === 'ArrowLeft') ACT.prev();
      else if (k === 'r' || k === 'R') CMD.repeat();
      else if (k === 't' || k === 'T') openSheet('timers');
    }
  });

  /* ============================== start ============================== */
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => SC.audio.unlock(), { once: true, capture: true }));
  window.addEventListener('hashchange', () => { ui.nav++; onRoute(); });
  if (!location.hash) history.replaceState(null, '', '#/');
  SC.app = { ui, execute, go, toast, feedback, openSheet, closeSheet, ago, get cook() { return cook; } };  // before the first route, so every screen can use it
  onRoute();
})();
