/* SmartCook – kitchen voice test and evaluation log.
   Lets the team measure, in a real kitchen, how reliably the voice commands are recognised
   under different noise conditions and distances, and how quickly cooks resume after an interruption.
   Results stay on the device and can be copied as CSV for the report. */
window.SC = window.SC || {};

(function () {
  const I = (n, s) => SC.icon(n, s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const D = () => SC.store.data;

  const COMMANDS = [
    ['Next', 'next'], ['Go back', 'prev'], ['Repeat', 'repeat'], ['Pause', 'pause'], ['Resume', 'resume'],
    ['Start timer', 'acceptSuggestion'], ['How long is left?', 'checkTimer'], ['Stop timer', 'stopTimer'],
    ['Go to step 5', 'goto'], ['Help', 'help']
  ];
  const CONDITIONS = ['Quiet', 'Running tap', 'Extractor fan', 'Frying / sizzling', 'Music and talking'];
  const DISTANCES = ['0.5 m', '1 m', '2 m'];

  const st = { condition: 'Quiet', distance: '0.5 m', phase: 'idle', idx: 0, results: [], promptAt: 0, noiseDb: null, timer: null };

  /* ---------------- microphone level meter (relative dBFS) ---------------- */
  const meter = { stream: null, ctx: null, an: null, buf: null, raf: 0, db: null, samples: null };
  async function startMeter() {
    if (meter.stream || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    try {
      meter.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const C = window.AudioContext || window.webkitAudioContext;
      meter.ctx = new C();
      const src = meter.ctx.createMediaStreamSource(meter.stream);
      meter.an = meter.ctx.createAnalyser(); meter.an.fftSize = 2048;
      meter.buf = new Float32Array(meter.an.fftSize);
      src.connect(meter.an);
      let last = 0;
      const loop = t => {
        meter.raf = requestAnimationFrame(loop);
        if (t - last < 100) return; last = t;
        meter.an.getFloatTimeDomainData(meter.buf);
        let sum = 0; for (let i = 0; i < meter.buf.length; i++) sum += meter.buf[i] * meter.buf[i];
        const rms = Math.sqrt(sum / meter.buf.length);
        meter.db = Math.max(-90, 20 * Math.log10(rms || 1e-9));
        if (meter.samples) meter.samples.push(meter.db);
        drawMeter();
      };
      meter.raf = requestAnimationFrame(loop);
    } catch (e) { meter.db = null; const el = document.getElementById('vt-level'); if (el) el.textContent = 'Microphone level unavailable'; }
  }
  function stopMeter() {
    cancelAnimationFrame(meter.raf);
    if (meter.stream) meter.stream.getTracks().forEach(t => t.stop());
    if (meter.ctx) meter.ctx.close();
    meter.stream = meter.ctx = meter.an = null;
  }
  const levelWord = db => db == null ? '' : db < -50 ? 'Quiet' : db < -35 ? 'Moderate' : 'Loud';
  function drawMeter() {
    const bar = document.getElementById('vt-bar'), val = document.getElementById('vt-level');
    if (!bar || meter.db == null) return;
    const pct = Math.min(100, Math.max(0, (meter.db + 80) / 70 * 100));
    bar.style.width = pct + '%';
    bar.className = meter.db < -50 ? 'q' : meter.db < -35 ? 'm' : 'l';
    val.textContent = Math.round(meter.db) + ' dBFS · ' + levelWord(meter.db);
  }
  const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  /* ---------------- test run ---------------- */
  function wakeNeeded() { return !!SC.settings.requireWake; }
  function promptText(c) { return wakeNeeded() ? 'Hey SmartCook, ' + c.charAt(0).toLowerCase() + c.slice(1) : c; }

  function start() {
    if (!SC.voice.supported) { SC.app.toast(I('micOff', 18) + '<span>Voice input needs Chrome or Edge.</span>', { cls: 'bad' }); return; }
    st.phase = 'measuring'; st.idx = 0; st.results = []; st.noiseDb = null;
    meter.samples = [];
    render(document.getElementById('view'));
    // 3 seconds of background noise first: the noise source is on, nobody speaks
    st.timer = setTimeout(() => {
      st.noiseDb = meter.samples && meter.samples.length ? Math.round(median(meter.samples)) : null;
      meter.samples = null;
      st.phase = 'running'; nextPrompt();
    }, 3000);
  }
  function nextPrompt() {
    if (st.phase !== 'running') return;
    if (st.idx >= COMMANDS.length) return finish();
    st.promptAt = Date.now();
    render(document.getElementById('view'));
    SC.voice.pushToTalk();
  }
  function record(heard, ok, alts) {
    const [cmd] = COMMANDS[st.idx];
    st.results.push({ cmd, heard, ok, ms: heard ? Date.now() - st.promptAt : null });
    SC.audio.play(ok ? 'accept' : 'reject');
    st.phase = 'showing';
    render(document.getElementById('view'));
    st.timer = setTimeout(() => { st.idx++; st.phase = 'running'; nextPrompt(); }, 1300);
  }
  function onFinal(e) {
    if (st.phase !== 'running') return;
    const [, intent] = COMMANDS[st.idx];
    const tries = [e.text].concat(e.alts || []);
    let ok = false;
    for (const t of tries) {
      const c = SC.parseCommand(t, { route: 'cook', ringing: false, pending: false });
      const w = SC.stripWake(t);
      if (c && c.intent === intent && (!wakeNeeded() || w.wake)) { ok = true; break; }
    }
    record(e.text, ok);
  }
  function onTimeout() { if (st.phase === 'running') record('', false); }
  function finish() {
    st.phase = 'done';
    const ok = st.results.filter(r => r.ok).length;
    const times = st.results.filter(r => r.ok && r.ms).map(r => r.ms);
    const run = { at: Date.now(), condition: st.condition, distance: st.distance, wake: wakeNeeded(), noiseDb: st.noiseDb,
      correct: ok, total: st.results.length, medianMs: median(times), results: st.results };
    D().tests = (D().tests || []).concat([run]).slice(-40);
    SC.store.save();
    SC.audio.play('done');
    render(document.getElementById('view'));
  }
  function stop() {
    clearTimeout(st.timer); st.phase = 'idle'; meter.samples = null;
    SC.voice.cancelPtt();
    render(document.getElementById('view'));
  }

  /* ---------------- export ---------------- */
  function csv() {
    const rows = [['type', 'date', 'condition', 'distance', 'wake word', 'background dBFS', 'command', 'heard', 'recognised', 'time ms', 'away', 'resume via']];
    (D().tests || []).forEach(r => r.results.forEach(x => rows.push(['voice', new Date(r.at).toISOString(), r.condition, r.distance, r.wake ? 'yes' : 'no', r.noiseDb, x.cmd, x.heard, x.ok ? 'yes' : 'no', x.ms == null ? '' : x.ms, '', ''])));
    (D().resumeLog || []).forEach(r => rows.push(['resume', new Date(r.at).toISOString(), '', '', '', '', '', '', '', r.resumeMs, Math.round(r.awayMs / 1000) + ' s', r.via]));
    return rows.map(r => r.map(v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\n');
  }
  async function copy() {
    const text = csv();
    try { await navigator.clipboard.writeText(text); SC.app.toast(I('check', 18) + '<span>Results copied as CSV – paste them into Excel or Google Sheets</span>', { cls: 'ok' }); }
    catch (e) { const t = document.getElementById('vt-csv'); t.hidden = false; t.value = text; t.select(); }
  }

  /* ---------------- view ---------------- */
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const sec = ms => ms == null ? '–' : (ms / 1000).toFixed(1) + ' s';
  function chips(list, cur, key) {
    return '<div class="chips wrap">' + list.map(v => '<button class="chip' + (v === cur ? ' on' : '') + '" data-vt="' + key + '" data-v="' + esc(v) + '" aria-pressed="' + (v === cur) + '"' + (st.phase !== 'idle' && st.phase !== 'done' ? ' disabled' : '') + '>' + esc(v) + '</button>').join('') + '</div>';
  }
  function runPanel() {
    if (st.phase === 'idle') return '<button class="btn primary xl block" data-vt="start">' + I('mic', 22) + 'Start test · 10 commands</button>' +
      '<p class="hint center">Turn the noise on first. SmartCook measures it for 3 seconds, then shows each command to say.</p>';
    if (st.phase === 'measuring') return '<div class="vt-prompt"><p class="eyebrow">Measuring background noise</p><p class="vt-cmd small">Stay quiet for 3 seconds…</p></div>';
    if (st.phase === 'done') {
      const last = D().tests[D().tests.length - 1];
      return '<div class="vt-prompt done"><p class="eyebrow">Test finished</p><p class="vt-cmd">' + last.correct + ' / ' + last.total + ' recognised</p>' +
        '<p class="muted">' + esc(last.condition) + ' · ' + esc(last.distance) + ' · background ' + (last.noiseDb == null ? 'n/a' : last.noiseDb + ' dBFS') + ' · median ' + sec(last.medianMs) + '</p></div>' +
        '<ol class="vt-detail">' + last.results.map(r => '<li class="' + (r.ok ? 'ok' : 'bad') + '">' + I(r.ok ? 'check' : 'x', 18) + '<b>' + esc(r.cmd) + '</b><span>' + (r.heard ? 'heard “' + esc(r.heard) + '”' : 'nothing heard') + '</span></li>').join('') + '</ol>' +
        '<button class="btn primary block" data-vt="start">' + I('repeat', 18) + 'Run again</button>';
    }
    const [cmd] = COMMANDS[st.idx];
    const r = st.phase === 'showing' ? st.results[st.results.length - 1] : null;
    return '<div class="vt-prompt' + (r ? (r.ok ? ' ok' : ' bad') : ' live') + '"><p class="eyebrow">Command ' + (st.idx + 1) + ' of ' + COMMANDS.length + '</p>' +
      '<p class="vt-cmd">Say “' + esc(promptText(cmd)) + '”</p>' +
      '<p class="muted" id="vt-heard">' + (r ? (r.ok ? '✓ Recognised' : '✗ Not recognised') + (r.heard ? ' – heard “' + esc(r.heard) + '”' : ' – nothing heard') : 'Listening…') + '</p></div>' +
      '<div class="confirm-btns"><button class="btn ghost" data-vt="skip">Skip</button><button class="btn ghost" data-vt="stop">Stop test</button></div>';
  }
  function resultsTables() {
    const tests = D().tests || [], log = D().resumeLog || [];
    const byCond = {};
    tests.forEach(t => { const k = t.condition + ' · ' + t.distance + (t.wake ? ' · wake word' : ''); (byCond[k] = byCond[k] || { c: 0, n: 0, db: [], ms: [] }); byCond[k].c += t.correct; byCond[k].n += t.total; if (t.noiseDb != null) byCond[k].db.push(t.noiseDb); if (t.medianMs) byCond[k].ms.push(t.medianMs); });
    const condRows = Object.keys(byCond).map(k => { const v = byCond[k]; return '<tr><td>' + esc(k) + '</td><td class="num">' + (v.db.length ? Math.round(median(v.db)) : '–') + '</td><td class="num">' + v.c + ' / ' + v.n + '</td><td class="num"><b>' + pct(v.c, v.n) + '%</b></td><td class="num">' + sec(median(v.ms)) + '</td></tr>'; }).join('');
    const timed = log.filter(r => r.via !== 'returned to tab');
    const resumeRows = log.slice().reverse().slice(0, 8).map(r => '<tr><td>' + new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '</td><td>' + esc(r.via) + '</td><td class="num">' + SC.app.ago(r.awayMs) + '</td><td class="num">' + (r.via === 'returned to tab' ? 'instant' : sec(r.resumeMs)) + '</td></tr>').join('');
    return '<h2 class="section">Voice recognition by condition</h2>' +
      (condRows ? '<div class="vt-table"><table><thead><tr><th>Condition</th><th class="num">Noise</th><th class="num">Correct</th><th class="num">Rate</th><th class="num">Median</th></tr></thead><tbody>' + condRows + '</tbody></table></div>'
        : '<p class="muted">No test runs yet.</p>') +
      '<h2 class="section">Resuming after an interruption</h2>' +
      (log.length ? '<p class="muted">' + log.length + ' resumes logged' + (timed.length ? ' · median time back to the step: <b>' + sec(median(timed.map(r => r.resumeMs))) + '</b>' : '') + '</p>' +
        '<div class="vt-table"><table><thead><tr><th>When</th><th>How</th><th class="num">Away</th><th class="num">Resume</th></tr></thead><tbody>' + resumeRows + '</tbody></table></div>'
        : '<p class="muted">Logged automatically each time someone returns to a recipe in progress (from the welcome-back prompt, the Continue banner, by voice, or by switching back to the tab).</p>') +
      '<div class="vt-actions"><button class="btn ghost" data-vt="copy">' + I('check', 18) + 'Copy all results (CSV)</button><button class="btn link danger-text" data-vt="clear">Clear results</button></div>' +
      '<textarea id="vt-csv" class="vt-csv" hidden aria-label="Results as CSV"></textarea>' +
      '<p class="small-print">Noise is the microphone’s relative level in dBFS (0 = loudest possible), not calibrated dB SPL. Median is the time from the prompt appearing to the command being recognised. Resume is the time from returning to SmartCook to being back at the step.</p>';
  }
  function render(view) {
    if (!view || SC.app.ui.route.name !== 'test') return;
    view.innerHTML = '<header class="top"><button class="icon-btn" data-act="back" aria-label="Back">' + I('back') + '</button><h1 class="vt-title">Kitchen voice test</h1><span style="width:48px"></span></header>' +
      '<p class="blurb">Check how reliably SmartCook hears each command with real kitchen noise. Pick the noise and your distance from the device, then say each command when it appears.</p>' +
      '<div class="vt-card"><h3>Noise condition</h3>' + chips(CONDITIONS, st.condition, 'cond') +
      '<h3>Distance from the device</h3>' + chips(DISTANCES, st.distance, 'dist') +
      '<p class="small-print">Wake word: ' + (wakeNeeded() ? 'required (“Hey SmartCook, …”)' : 'off') + ' · change it in Settings</p>' +
      '<div class="vt-meter"><span>Background noise</span><span id="vt-level">' + (meter.db == null ? 'Starting microphone…' : Math.round(meter.db) + ' dBFS · ' + levelWord(meter.db)) + '</span><div class="vt-track"><i id="vt-bar"></i></div></div></div>' +
      runPanel() + resultsTables();
    drawMeter();
    startMeter();
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-vt]'); if (!el || el.disabled) return;
    const a = el.dataset.vt, view = document.getElementById('view');
    if (a === 'cond') { st.condition = el.dataset.v; render(view); }
    else if (a === 'dist') { st.distance = el.dataset.v; render(view); }
    else if (a === 'start') start();
    else if (a === 'stop') stop();
    else if (a === 'skip') { if (st.phase !== 'running') return; if (SC.voice.ptt) SC.voice.cancelPtt(); else record('', false); }  // cancelPtt reports a timeout, which records the miss
    else if (a === 'copy') copy();
    else if (a === 'clear') SC.app.openSheet('confirm', { title: 'Clear all test results?', text: 'Voice test runs and the resume log are deleted from this device.', yes: 'Clear', no: 'Cancel', danger: true,
      onYes: () => { D().tests = []; D().resumeLog = []; SC.store.save(); render(view); } });
  });

  SC.voiceTest = {
    render, onFinal, onTimeout,
    leave() { clearTimeout(st.timer); if (st.phase !== 'done') st.phase = 'idle'; SC.voice.cancelPtt(); stopMeter(); }
  };
})();
