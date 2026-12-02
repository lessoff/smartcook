# SmartCook – A Multimodal Cooking Assistant

CS3483 Multimodal Interface Design · Group 7 (Monday 21:30)
Akniyet LESSOV · Dias ZHAKSYLYK · Smadiyar BULATOV · Yernar YERMAKHANULY

SmartCook combines a touch interface with **voice input** (Web Speech API speech recognition) and **audio output** (text-to-speech, earcons and timer alarms), so a cook can follow a recipe with wet or busy hands.

It is a front-end-only prototype written in plain HTML, CSS and JavaScript. It has no server, no build step and no dependencies.

## Run it

Voice input needs **Chrome or Edge** and a page served over **HTTPS or localhost**. The microphone is blocked on `file://`.

**Option A – GitHub Pages (recommended, gives a public link)**
1. Create a new public repository on GitHub, e.g. `smartcook`.
2. Click **Add file → Upload files**, drag in every file from this folder and commit.
3. Go to **Settings → Pages**, set *Source* to **Deploy from a branch**, branch **main**, folder **/ (root)**, and save.
   After about a minute the app is live at `https://<your-username>.github.io/smartcook/`.

**Option B – on your own computer**
```
cd smartcook
python -m http.server 8000
```
Then open http://localhost:8000 in Chrome.

The first time you use voice, allow microphone access when Chrome asks.

## Screens

| Screen | URL | Purpose |
|---|---|---|
| F1 Home | `#/` | Search, voice search, Continue-cooking banner, categories, recipe cards |
| Search | `#/search?q=garlic` | Search by title, ingredient or category |
| Saved | `#/saved` | Favourite recipes |
| Timers (tab) | `#/timers` | All timers, outside Cooking Mode |
| F2 Recipe overview | `#/recipe/pasta` | Time, level, servings stepper, ingredient checklist, steps preview |
| F3 Cooking Mode | `#/cook/pasta/3` | One step per screen, Prev / Repeat / Next, timer suggestion, voice bar |
| F4 Timers panel | overlay in Cooking Mode | Several named timers, pause, +1 min, stop, undo |
| F5 Voice help | overlay ("Help") | Every command, grouped; tap a phrase to try it |
| F6 Completion | `#/done/pasta` | Summary, rating, save, back to Home |
| Kitchen voice test | `#/test` | Noise-condition test of the voice commands, resume log, CSV export |

## Voice commands (examples)

- **Steps:** "Next step", "Previous step" / "Go back", "Repeat", "Go to step 5", "All steps"
- **Reading:** "Pause", "Resume", "Read ingredients"
- **Timers:** "Start timer" (accepts the suggestion), "Set a timer for 5 minutes for the rice", "How long is left on the pasta?", "Add a minute", "Stop timer", "Stop all timers"
- **Browsing:** "Find pasta recipes", "Show vegan recipes", "Open Greek salad", "Start cooking", "Save this recipe", "Continue cooking"
- **Other:** "Help", "Undo", "Go home" (asks "yes / no" first)

You can optionally say the wake word "Hey SmartCook" before any command. In Settings you can turn on **Require "Hey SmartCook"** so that speech without the wake word is ignored.

## Kitchen conditions (from the design-report feedback)

**Noisy kitchens**
- Hands-free listening ignores long background speech, and SmartCook ignores its own voice coming back through the mic.
- An optional wake word, "Hey SmartCook", ignores everything that doesn't start with it. Tap-to-talk always works.
- Common mishearings are corrected: "necks" → next, "paws" → pause, "go bag" → go back.
- **Settings → Kitchen voice test** (`#/test`) measures recognition in your own kitchen. Pick a noise condition (quiet, running tap, extractor fan, frying, music and talking) and a distance (0.5 / 1 / 2 m). SmartCook measures the background level, then prompts 10 commands and records which were recognised and how fast. Results are grouped by condition and can be copied as CSV.

**Overlapping timer alerts**
- However many timers finish, there is one alarm sound, so beeps never stack. Each newly finished timer is announced by name straight away, together with any still ringing ("Pasta is done. Garlic is still ringing.").
- The red banner lists every ringing timer with its own Stop button, plus **Stop all**.
- "Stop timer" silences the alarm that rang first and says which are still ringing. "Stop all timers" silences them all. Undo restores all of them for 5 seconds.
- An alarm left unattended for 30 seconds switches to a more urgent pattern.

**Resuming after an interruption**
- Progress (recipe, step, servings) and timers are saved on the device after every step. Timers keep counting while the app is closed.
- Reopening SmartCook shows a **Welcome back** prompt: recipe, step, how long ago you left, and running timers, with **Continue at step N**. You can also say "Yes" or "Continue cooking".
- Back in Cooking Mode you get "Welcome back. Step N of M…" read aloud, plus a recap of the previous step. The same happens after switching back to the tab after more than 20 seconds, for example after a phone call.
- Every resume is logged (how long you were away, how long it took to get back to the step), and the log is shown in the Kitchen voice test screen for evaluation.

## Keyboard shortcuts

→ or Space: next · ←: previous · R: repeat · M: microphone · T: timers · ?: help · Esc: close

## Files

```
index.html    app shell
styles.css    light browse theme + dark high-contrast Cooking Mode
store.js      localStorage persistence + event bus
data.js       8 recipes
art.js        inline SVG icons and food illustrations
speech.js     earcons, text-to-speech, speech recognition, command parser
timers.js     multiple named timers, overlapping alarms, undo
voicetest.js  kitchen voice test, noise meter, resume log, CSV export
app.js        screens, navigation, touch + voice command handling
```

The DM Sans font loads from Google Fonts; without internet the system font is used.

"Reset demo data" in Settings clears saved recipes, progress, ratings and timers.
