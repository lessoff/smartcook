/* SmartCook – the audio and voice channels.
   SC.audio  : earcons (short confirmation sounds) built with the Web Audio API
   SC.tts    : text-to-speech, sentence by sentence so reading can pause and resume
   SC.voice  : speech recognition (Web Speech API), hands-free and tap-to-talk
   SC.parseCommand : maps a recognised phrase onto one of a small, fixed set of commands */
window.SC = window.SC || {};

(function () {
  const S = () => SC.settings;

  /* ======================= Earcons ======================= */
  let ctx = null;
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, at, dur, type, gain, freqEnd) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    const t = c.currentTime + at, peak = (gain || 0.16) * S().volume;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  SC.audio = {
    unlock() { ac(); },
    play(name) {
      if (!/^alarm/.test(name) && !S().earcons) return;
      switch (name) {
        case 'accept': tone(880, 0, 0.07); tone(1320, 0.07, 0.09); break;          // soft "click-click"
        case 'reject': tone(300, 0, 0.22, 'triangle', 0.2, 180); break;           // low falling tone
        case 'listen': tone(520, 0, 0.08, 'sine', 0.12); tone(780, 0.08, 0.1, 'sine', 0.12); break;
        case 'stopListen': tone(780, 0, 0.08, 'sine', 0.1); tone(520, 0.08, 0.1, 'sine', 0.1); break;
        case 'chime': tone(660, 0, 0.18, 'sine', 0.12); break;
        case 'step': tone(990, 0, 0.06, 'sine', 0.08); break;
        case 'alarm': [0, 0.2, 0.4].forEach(t => tone(1046, t, 0.14, 'square', 0.12)); tone(1318, 0.62, 0.3, 'square', 0.12); break;
        case 'alarmUrgent': [0, 0.14, 0.28, 0.42, 0.56, 0.7].forEach((t, i) => tone(i % 2 ? 1318 : 1175, t, 0.11, 'square', 0.16)); tone(1568, 0.9, 0.35, 'square', 0.16); break;
        case 'done': [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.14)); break;
      }
    }
  };

  /* ======================= Text-to-speech ======================= */
  const synth = window.speechSynthesis;
  let voice = null, queue = [], idx = 0, gen = 0, job = null;
  const state = { speaking: false, paused: false, text: '', kind: '' , lastEnd: 0 };

  function pickVoice() {
    if (!synth) return;
    const vs = synth.getVoices();
    voice = vs.find(v => /Google US English/i.test(v.name)) ||
      vs.find(v => /^en[-_]US/i.test(v.lang) && /natural|samantha|aria|jenny/i.test(v.name)) ||
      vs.find(v => /^en[-_]US/i.test(v.lang)) ||
      vs.find(v => /^en/i.test(v.lang)) || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }

  const splitSentences = t => (t.match(/[^.!?]+[.!?]*/g) || [t]).map(s => s.trim()).filter(Boolean);
  const emit = () => SC.emit('tts', Object.assign({}, state));

  function speakNext() {
    if (idx >= queue.length) {
      state.speaking = false; state.lastEnd = Date.now(); emit();
      const cb = job && job.onend; job = null; cb && cb();
      return;
    }
    const my = gen;
    const u = new SpeechSynthesisUtterance(queue[idx]);
    u.lang = 'en-US'; if (voice) u.voice = voice;
    u.rate = S().rate; u.volume = S().volume;
    u.onend = () => { if (my !== gen) return; idx++; speakNext(); };
    u.onerror = () => { if (my !== gen) return; idx++; speakNext(); };
    state.speaking = true; emit();
    synth.speak(u);
  }

  SC.tts = {
    state,
    supported: !!synth,
    /* speak(text, {kind, onend}) – interrupts anything currently being read */
    speak(text, opts) {
      opts = opts || {};
      if (!synth) { opts.onend && opts.onend(); return; }
      gen++; synth.cancel();
      queue = splitSentences(text); idx = 0; job = opts;
      state.paused = false; state.text = text; state.kind = opts.kind || 'info';
      speakNext();
    },
    pause() {
      if (!synth || !state.speaking) return false;
      gen++; synth.cancel();
      state.speaking = false; state.paused = true; state.lastEnd = Date.now(); emit();
      return true;
    },
    resume() {
      if (!synth || !state.paused) return false;
      state.paused = false; speakNext();
      return true;
    },
    stop() {
      if (!synth) return;
      gen++; synth.cancel(); queue = []; job = null;
      const was = state.speaking;
      state.speaking = false; state.paused = false; if (was) state.lastEnd = Date.now(); emit();
    },
    /* true if a recognised phrase is probably our own voice coming back through the mic */
    isEcho(transcript) {
      const recent = state.speaking || Date.now() - state.lastEnd < 900;
      if (!recent || !state.text) return false;
      const said = state.text.toLowerCase();
      const words = transcript.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
      if (!words.length) return false;
      const saidWords = said.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/);
      const hits = words.filter(w => saidWords.includes(w)).length;
      // While a recipe step or the ingredients are being read, a short phrase that is fully contained in that text
      // is our own voice. Short replies to prompts ("Stop timer", "Yes", "Next") must always get through.
      const content = state.kind === 'step' || state.kind === 'ingredients';
      if (words.length < 3) return content && hits === words.length;
      return hits / words.length >= 0.7;
    }
  };

  /* ======================= Speech recognition ======================= */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const V = {
    supported: !!SR,
    handsFree: false,      // continuous listening wanted (Cooking Mode)
    ptt: false,            // a tap-to-talk session is active
    status: SR ? 'off' : 'unsupported',   // off | listening | ptt | denied | unsupported | error
    awakeUntil: 0
  };
  let rec = null, restartTimer = null, pttTimeout = null, lastStartFail = 0;

  function setStatus(s) { V.status = s; SC.emit('voice:state', V.status); }

  function makeRec(continuous) {
    const r = new SR();
    r.lang = 'en-US';
    r.continuous = continuous;
    r.interimResults = true;
    r.maxAlternatives = 3;
    r.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const text = res[0].transcript.trim();
        if (!text) continue;
        if (res.isFinal) {
          const alts = Array.from(res).map(a => a.transcript.trim());
          SC.emit('voice:interim', '');
          SC.emit('voice:final', { text, alts, source: V.ptt ? 'ptt' : 'handsfree' });
          if (V.ptt) endPtt(true);
        } else {
          SC.emit('voice:interim', text);
          if (V.ptt) { clearTimeout(pttTimeout); pttTimeout = setTimeout(() => endPtt(false), 5000); }
        }
      }
    };
    r.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        V.handsFree = false; V.ptt = false; setStatus('denied');
        SC.emit('voice:error', 'denied');
      } else if (e.error === 'no-speech' || e.error === 'aborted') {
        /* normal – restart handled in onend */
      } else if (e.error === 'network') {
        SC.emit('voice:error', 'network');
      }
    };
    r.onend = () => {
      rec = null;
      if (V.status === 'denied') return;
      if (V.ptt) { endPtt(false); return; }
      if (V.handsFree) {
        clearTimeout(restartTimer);
        // Chrome stops continuous recognition after a while; restart quietly.
        const quick = Date.now() - lastStartFail < 1500;
        restartTimer = setTimeout(startContinuous, quick ? 1200 : 250);
      } else setStatus('off');
    };
    return r;
  }

  function startContinuous() {
    if (!SR || !V.handsFree || V.ptt || rec) return;
    try {
      rec = makeRec(true); rec.start(); lastStartFail = Date.now();
      setStatus('listening');
    } catch (e) { rec = null; }
  }
  function abortRec() {
    clearTimeout(restartTimer);
    if (rec) { const r = rec; rec = null; r.onend = null; try { r.abort(); } catch (e) {} }
  }
  function endPtt(gotResult) {
    clearTimeout(pttTimeout);
    if (!V.ptt) return;
    V.ptt = false;
    abortRec();
    if (!gotResult) SC.emit('voice:ptt-timeout');
    if (V.handsFree) { setStatus('listening'); restartTimer = setTimeout(startContinuous, 300); }
    else setStatus('off');
  }

  Object.assign(V, {
    startHandsFree() {
      if (!SR || V.status === 'denied') return false;
      V.handsFree = true; startContinuous(); return true;
    },
    stopHandsFree() {
      V.handsFree = false;
      if (!V.ptt) { abortRec(); if (SR && V.status !== 'denied') setStatus('off'); }
    },
    /* tap-to-talk: one phrase, then back to whatever was running before */
    pushToTalk() {
      if (!SR) { SC.emit('voice:error', 'unsupported'); return false; }
      if (V.status === 'denied') { SC.emit('voice:error', 'denied'); return false; }
      if (V.ptt) { endPtt(false); return false; }
      abortRec();
      V.ptt = true;
      try { rec = makeRec(false); rec.start(); } catch (e) { V.ptt = false; return false; }
      setStatus('ptt');
      SC.audio.play('listen');
      clearTimeout(pttTimeout); pttTimeout = setTimeout(() => endPtt(false), 6000);
      return true;
    },
    cancelPtt() { endPtt(false); }
  });
  SC.voice = V;

  /* ======================= Command parsing ======================= */
  const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, last: 99 };

  function wordsToDigits(s) {
    s = s.replace(/\bhalf an hour\b/g, '30 minutes')
      .replace(/\ban? hour and a half\b/g, '90 minutes')
      .replace(/\ban? (minute|hour|second)\b/g, '1 $1')
      .replace(/\bstep (one|won|to|too|for|ate)\b/g, (m, w) => 'step ' + ({ one: 1, won: 1, to: 2, too: 2, for: 4, ate: 8 })[w]);
    const out = []; const toks = s.split(/\s+/);
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      if (w in TENS) {
        let n = TENS[w];
        if (toks[i + 1] in UNITS && UNITS[toks[i + 1]] < 10) { n += UNITS[toks[i + 1]]; i++; }
        out.push(String(n));
      } else if (w in UNITS) out.push(String(UNITS[w]));
      else out.push(w);
    }
    return out.join(' ').replace(/\b(\d+) (?:and a half|½)\b/g, (m, n) => String(+n + 0.5));
  }

  /* total seconds for every "N minutes / M seconds / H hours" phrase in a string */
  function durationIn(s) {
    let total = 0, found = false, end = -1;
    const re = /(\d+(?:\.\d+)?)\s*(?:more\s+|extra\s+)?(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/g; let m;
    while ((m = re.exec(s))) {
      const n = parseFloat(m[1]), u = m[2];
      total += /^h/.test(u) ? n * 3600 : /^m/.test(u) ? n * 60 : n;
      found = true; end = re.lastIndex;
    }
    return found ? { seconds: Math.round(total), end } : null;
  }

  /* timer suggestion: the longest duration mentioned in a recipe step */
  SC.detectDuration = function (text) {
    const s = wordsToDigits(text.toLowerCase());
    const re = /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*\d+)?\s*(?:more\s+|extra\s+)?(hours?|minutes?|mins?|seconds?)\b/g; let m, best = 0;
    while ((m = re.exec(s))) {
      const n = parseFloat(m[1]), u = m[2];
      const sec = /^h/.test(u) ? n * 3600 : /^m/.test(u) ? n * 60 : n;
      if (sec > best) best = sec;
    }
    return best || null;
  };

  const WAKE = /^(?:(?:hey|hi|ok|okay|hello)\s+)?(?:smart\s?cook|smart\s?cooke?|smart\s?look|smart\s?book|smart\s?coke|smartcook)\b[\s,.!]*/;
  const STOPWORDS = /\b(please|now|the|for me|could you|can you|would you|just)\b/g;

  /* Returns { wake:boolean, rest:string } */
  SC.stripWake = function (raw) {
    const s = raw.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' .,]/g, ' ').replace(/\s+/g, ' ').trim();
    const m = s.match(WAKE);
    return m ? { wake: true, rest: s.slice(m[0].length).trim() } : { wake: false, rest: s };
  };

  /* parseCommand(text, ctx) → { intent, ...args } or null
     ctx = { route, ringing, pending } */
  SC.parseCommand = function (raw, ctx) {
    ctx = ctx || {};
    let s = SC.stripWake(raw).rest.replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    s = wordsToDigits(s);
    // frequent mishearings in noisy rooms
    s = s.replace(/\b(necks|nex|nest|nexed)\b/g, 'next').replace(/\b(paws|pours|pores)\b/g, 'pause')
      .replace(/\bgo bag\b/g, 'go back').replace(/\brepeats\b/g, 'repeat').replace(/\bstop the time\b/g, 'stop the timer');
    const has = re => re.test(s);

    // answers to a pending confirmation ("Leave Cooking Mode?")
    if (ctx.pending) {
      if (has(/^(yes|yeah|yep|sure|ok|okay|confirm|do it|leave|exit|yes please|yes leave)\b/)) return { intent: 'yes' };
      if (has(/^(no|nope|cancel|stay|don't|do not|keep cooking|not yet)\b/)) return { intent: 'no' };
    }

    if (has(/\b(help|what can i say|what can you do|commands|options)\b/)) return { intent: 'help' };
    if (has(/^(undo|undo that|bring it back|restore)\b/)) return { intent: 'undo' };

    // ---- timers ----
    if ((has(/\b(add|plus|extend|another|give it)\b.*\b1 (more |extra )?minutes?\b/) && !has(/\btimer for\b/)) || has(/\b1 more minute\b/))
      return { intent: 'addMinute', name: timerName(s) };
    const dur = durationIn(s);
    if (has(/\btimers?\b/) || (dur && has(/^(set|start|add|create|make|give me|countdown)\b/))) {
      if (has(/\b(how long|how much time|time left|left on|remaining|check)\b/)) return { intent: 'checkTimer', name: timerName(s) };
      if (has(/\b(stop|cancel|dismiss|silence|turn off|delete|remove|clear)\b/)) return { intent: 'stopTimer', name: timerName(s), all: has(/\b(all|every|everything|both)\b/) };
      if (has(/\bpause\b/)) return { intent: 'pauseTimer', name: timerName(s) };
      if (has(/\b(resume|restart|unpause)\b/)) return { intent: 'resumeTimer', name: timerName(s) };
      if (has(/\b(show|open|see|view|list)\b/) && !dur) return { intent: 'showTimers' };
      if (dur) {
        let label = null;
        const after = s.slice(dur.end).match(/^\s*(?:for|called|named|labelled|labeled|on)\s+(?:the\s+|my\s+)?([a-z][a-z ]{1,20})$/);
        const before = s.match(/\b(?:set|start|add|create|make)\s+(?:a|an|the|my)?\s*([a-z]+)\s+timer\b/);
        if (after) label = after[1].trim();
        else if (before && !/^(a|an|the|my|new|quick|kitchen|cooking|another)$/.test(before[1])) label = before[1];
        return { intent: 'setTimer', seconds: dur.seconds, label };
      }
      if (has(/\b(start|yes|go|accept|ok)\b/)) return { intent: 'acceptSuggestion' };
      if (has(/\b(add|new)\b/)) return { intent: 'showTimers', add: true };
    }
    if (has(/\b(how long|how much time|time left|time remaining)\b/)) return { intent: 'checkTimer', name: timerName(s) };
    if (has(/\b(add|plus|extend|one more|another|give it)\b.*\b1 minute\b|\b1 more minute\b/)) return { intent: 'addMinute', name: timerName(s) };
    if (has(/^(stop|silence|cancel|dismiss) (all|everything|both)\b/)) return { intent: 'stopTimer', name: null, all: true };
    if (ctx.ringing && has(/^(stop|ok|okay|got it|silence|quiet|shut up|enough|thanks|thank you|stop it|turn it off|stop alarm|stop the alarm)\b/)) return { intent: 'stopTimer', name: timerName(s), all: has(/\b(all|everything|both)\b/) };
    if (has(/\balarms?\b/) && has(/\b(stop|silence|turn off|dismiss)\b/)) return { intent: 'stopTimer', name: timerName(s), all: has(/\b(all|everything|both)\b/) };

    // ---- reading ----
    if (has(/^(pause|stop|stop reading|stop talking|be quiet|quiet|shush|silence|hold on|wait|pause reading)$/)) return { intent: 'pause' };
    if (has(/^(resume|resume reading|keep reading|continue reading|carry on|play|go ahead|unpause)$/)) return { intent: 'resume' };
    if (has(/\b(turn off|mute|stop) (auto ?)?(reading|voice|speech)\b|^mute$/)) return { intent: 'autoRead', on: false };
    if (has(/\b(turn on|unmute|start) (auto ?)?(reading|voice|speech)\b|^unmute$/)) return { intent: 'autoRead', on: true };

    // ---- leaving / navigation (before "back") ----
    if (has(/\b(go home|go to home|back to home|home screen|main menu|exit|quit|close cooking|stop cooking|leave|finish cooking)\b|^home$/)) return { intent: 'home' };
    if (has(/\b(continue cooking|resume cooking|back to cooking|keep cooking)\b/)) return { intent: 'continueCooking' };

    // ---- steps ----
    let m = s.match(/\b(?:go to|jump to|skip to|show|open|read)?\s*step (?:number )?(\d+)\b/);
    if (m) return { intent: 'goto', n: parseInt(m[1], 10) };
    m = s.match(/\b(?:go to|jump to|skip to)?\s*(?:the )?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last) step\b/);
    if (m) return { intent: 'goto', n: ORD[m[1]] };
    if (has(/\b(all steps|show steps|list steps|list of steps|step list|overview)\b/)) return { intent: 'showSteps' };
    if (has(/\b(previous|go back|back|last one|before that|previous step)\b/)) return { intent: 'prev' };
    if (has(/\b(next|continue|forward|skip|go on|done with (this|that)|i'm done|i am done|finished|move on|ready)\b/)) return { intent: 'next' };
    if (has(/\b(repeat|again|say that|what was that|pardon|come again|what did you say|read (this|it|the step)|one more time)\b/)) return { intent: 'repeat' };

    if (has(/\bingredients?\b/)) return { intent: 'readIngredients' };
    if (has(/\b(start cooking|let's cook|lets cook|let's start|lets start|begin cooking|cooking mode|start)\b/)) return { intent: 'startCooking' };
    if (has(/\b(save|favourite|favorite|bookmark|like this)\b/)) return { intent: 'save' };
    m = s.match(/\b(\d+) (?:stars?|out of 5)\b/);
    if (m) return { intent: 'rate', n: Math.min(5, parseInt(m[1], 10)) };
    if (has(/^(close|hide|done|got it|dismiss|ok|okay|thanks|thank you)$/)) return { intent: 'close' };
    m = s.match(/\b(?:for|make it for|serves?|servings?)\s*(\d+)\s*(?:people|persons|servings|portions)?$/) || s.match(/^(\d+) (?:servings|portions|people)$/);
    if (m && ctx.route === 'recipe') return { intent: 'servings', n: parseInt(m[1], 10) };

    // ---- search / open (browse mode) ----
    m = s.match(/^(?:find|search(?: for)?|look for|show(?: me)?|i want|i'd like|get me|any)\s+(?:some\s+|a\s+|an\s+)?(.+?)(?:\s+recipes?)?$/);
    if (m) return { intent: 'search', q: m[1].replace(STOPWORDS, '').trim() };
    m = s.match(/^(?:open|cook|make|let's make|lets make|i want to make|go to)\s+(?:the\s+|a\s+|some\s+)?(.+)$/);
    if (m) return { intent: 'open', q: m[1].trim() };
    const recipe = SC.matchRecipe(s);
    if (recipe) return { intent: 'open', q: s };
    return null;
  };

  function timerName(s) {
    const names = (SC.timers ? SC.timers.list() : []).map(t => t.name.toLowerCase());
    return names.find(n => s.includes(n)) || null;
  }

  SC.matchRecipe = function (q) {
    q = q.toLowerCase();
    const words = q.split(/\s+/).filter(w => w.length > 2 && !/^(the|and|with|recipe|some)$/.test(w));
    let best = null, bestScore = 0;
    SC.recipes.forEach(r => {
      const t = r.title.toLowerCase();
      if (t === q) { best = r; bestScore = 99; return; }
      const score = words.filter(w => t.includes(w) || t.includes(w.replace(/s$/, ''))).length;
      if (score > bestScore) { bestScore = score; best = r; }
    });
    return bestScore > 0 ? best : null;
  };
})();
