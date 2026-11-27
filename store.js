/* SmartCook – persistent state (localStorage) and a tiny event bus.
   No server: saved recipes, progress, ratings, settings and timers all live on the device. */
window.SC = window.SC || {};

(function () {
  const KEY = 'smartcook.v1';
  const defaults = {
    settings: {
      autoRead: true,        // read each new step aloud
      handsFree: true,       // always-on listening in Cooking Mode
      requireWake: false,    // only act on commands that start with "Hey SmartCook"
      earcons: true,         // short confirmation sounds
      rate: 1,               // speech speed
      volume: 1,             // speech + sound volume
      textScale: 1           // Cooking Mode text size
    },
    saved: ['pasta', 'curry'],
    progress: null,          // { id, step, servings, startedAt, timersUsed }
    ratings: {},
    history: [],
    timers: []
  };

  const clone = o => JSON.parse(JSON.stringify(o));
  let data;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    data = raw ? Object.assign(clone(defaults), raw) : clone(defaults);
    data.settings = Object.assign(clone(defaults.settings), (raw && raw.settings) || {});
  } catch (e) { data = clone(defaults); }

  SC.store = {
    data,
    save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } },
    reset() { try { localStorage.removeItem(KEY); } catch (e) {} location.hash = '#/'; location.reload(); }
  };
  SC.settings = data.settings;

  const listeners = {};
  SC.on = (evt, fn) => { (listeners[evt] = listeners[evt] || []).push(fn); };
  SC.emit = (evt, payload) => {
    (listeners[evt] || []).forEach(fn => { try { fn(payload); } catch (err) { console.error(err); } });
  };
})();
