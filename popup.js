const $ = (id) => document.getElementById(id);

const DEFAULTS = {
  schemaVersion: 6,
  enabled: true,
  interval: 20,
  working: false,
  xp: 0,
  streak: 0,
  lastDay: '',
  todayBreaks: 0,
  completed: 0,
  treatsFed: 0,
  missedCount: 0,
  mood: 'neutral',
  moveIndex: 0,
  nextDueAt: 0,
  due: false,
  currentPrompt: null,
  soundEnabled: true,
  includeExtras: false,
  floatingWidget: true
};

const FALLBACK_MOVE = {
  id: 'chin-tuck',
  name: 'Chin Tucks',
  cue: 'Glide your chin straight back gently like making a small double chin. Keep eyes level.',
  repCount: 10,
  repUnit: 'reps',
  reps: '10 slow reps · 30s',
  durationSec: 30,
  pace: ['Glide chin back', 'Hold gently', 'Relax forward']
};

const MOOD_COPY = {
  neutral: { label: 'Calm', tag: '', work: 'Working alongside you', idle: 'Ready to work together' },
  happy: { label: 'Happy', tag: 'yum~', work: 'Full & happy! Working with you', idle: 'Smiling & full of treats' },
  angry: { label: 'Angry', tag: 'hmph!', work: 'Grumpy — you skipped a break', idle: 'Grumpy! Stretch to feed me' },
  sad: { label: 'Sad', tag: 'hungry...', work: 'Sad & hungry... stretch soon', idle: 'So hungry... please stretch' }
};

let state = { ...DEFAULTS };
let clockTimer = null;
let guideTimer = null;
let isGuiding = false;
let guideRemaining = 0;
let guideTotal = 30;
let resetArmed = false;
let resetArmTimer = null;
let meowedForDue = false;

function getTodayKey() {
  return new Date().toLocaleDateString('en-CA');
}

function currentMove() {
  return (state.currentPrompt && state.currentPrompt.id) ? state.currentPrompt : FALLBACK_MOVE;
}

function setTab(tabName) {
  const isHome = tabName === 'home';
  $('tabHome').classList.toggle('active', isHome);
  $('tabHome').setAttribute('aria-selected', String(isHome));
  $('tabSettings').classList.toggle('active', !isHome);
  $('tabSettings').setAttribute('aria-selected', String(!isHome));
  $('viewHome').hidden = !isHome;
  $('viewSettings').hidden = isHome;
}

function playChime(isMilestone = false) {
  if (!state.soundEnabled) return;
  window.PosturePalSound?.playChime(isMilestone);
}

function playMeow() {
  if (!state.soundEnabled) return;
  window.PosturePalSound?.playMeow();
}

function stopGuide() {
  if (guideTimer) {
    clearInterval(guideTimer);
    guideTimer = null;
  }
  isGuiding = false;
  guideRemaining = 0;
  $('guideBarWrap').hidden = true;
  const btn = $('guideBtn');
  btn.classList.remove('running');
  btn.textContent = `${currentMove().durationSec || 30}s reset`;
}

function updateGuideUI() {
  const move = currentMove();
  const elapsed = guideTotal - guideRemaining;
  const paces = move.pace || ['Breathe slowly', 'Hold gently', 'Relax'];
  const stepIdx = Math.floor(elapsed / 3) % paces.length;
  const totalReps = move.repCount || 10;
  const currentRep = Math.min(totalReps, Math.floor((elapsed / guideTotal) * totalReps) + 1);
  $('guidePace').textContent = `Rep ${currentRep}/${totalReps} · ${paces[stepIdx]}`;
  $('guideClock').textContent = `${guideRemaining}s`;
  $('guideBar').style.width = `${Math.round((elapsed / guideTotal) * 100)}%`;
  $('guideBtn').textContent = `Stop ${guideRemaining}s`;
}

function startGuide() {
  if (isGuiding) {
    stopGuide();
    render();
    return;
  }
  const move = currentMove();
  guideTotal = move.durationSec || 30;
  guideRemaining = guideTotal;
  isGuiding = true;

  $('guideBarWrap').hidden = false;
  $('guideBtn').classList.add('running');
  render();
  updateGuideUI();

  guideTimer = setInterval(async () => {
    guideRemaining -= 1;
    if (guideRemaining <= 0) {
      stopGuide();
      await finishBreak();
    } else {
      updateGuideUI();
    }
  }, 1000);
}

function render() {
  const todayBreaks = state.lastDay === getTodayKey() ? (state.todayBreaks || 0) : 0;
  const move = currentMove();
  const moodKey = MOOD_COPY[state.mood] ? state.mood : 'neutral';
  const moodInfo = MOOD_COPY[moodKey];

  // Determine cat stage mode: 'exercise' | 'dancing' | 'working' | 'idle'
  let mode = state.working ? 'working' : 'idle';
  if (state.due) {
    mode = 'exercise';
  }

  const stage = $('catStage');
  stage.dataset.mode = mode;
  stage.dataset.mood = state.due ? (moodKey === 'angry' || moodKey === 'sad' ? moodKey : 'neutral') : moodKey;
  stage.dataset.move = move.id || 'chin-tuck';

  $('speechTag').textContent = mode === 'exercise' ? 'follow me~' : (mode === 'dancing' ? 'mew~' : moodInfo.tag);
  $('stageCard').classList.toggle('is-due', Boolean(state.due));

  // Toggle Work Panel vs Break Panel (hide exercise while working!)
  $('workPanel').hidden = Boolean(state.due);
  $('breakPanel').hidden = !state.due;

  if (state.due && !meowedForDue) {
    meowedForDue = true;
    playMeow();
  } else if (!state.due) {
    meowedForDue = false;
  }

  // Work panel state
  $('freqTag').textContent = `every ${state.interval}m`;
  $('statusDot').classList.toggle('on', state.working);
  $('statusText').textContent = state.working ? (state.enabled ? 'Working' : 'Muted') : 'Paused';
  $('moodCaption').textContent = state.working ? moodInfo.work : moodInfo.idle;

  const workBtn = $('workBtn');
  workBtn.textContent = state.working ? 'Pause' : 'Start working';
  workBtn.classList.toggle('is-working', state.working);

  // Break panel state
  $('moveName').textContent = move.name;
  $('moveReps').textContent = move.reps || '10 reps · 30s';
  $('moveCue').textContent = move.cue;
  if (!isGuiding) {
    $('guideBtn').textContent = `${move.durationSec || 30}s reset`;
  }

  // Footer stats
  $('treatsFed').textContent = state.treatsFed || 0;
  $('streak').textContent = `${state.streak}d`;
  $('done').textContent = todayBreaks;
  $('moodLabel').textContent = moodInfo.label;

  // Settings
  $('freqSummary').textContent = `Every ${state.interval} min`;
  $('customInterval').value = String(state.interval);
  document.querySelectorAll('#freqGrid .chip').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.min) === state.interval);
  });
  $('floatingWidget').checked = state.floatingWidget !== false;
  $('enabled').checked = state.enabled;
  $('soundEnabled').checked = state.soundEnabled;
  $('includeExtras').checked = state.includeExtras;
}

function tickClock() {
  if (!state.working || !state.enabled) {
    $('countdown').textContent = `${String(state.interval).padStart(2, '0')}:00`;
    $('bar').style.width = '0%';
    return;
  }
  const leftSec = Math.max(0, Math.ceil((state.nextDueAt - Date.now()) / 1000));
  const mins = String(Math.floor(leftSec / 60)).padStart(2, '0');
  const secs = String(leftSec % 60).padStart(2, '0');
  $('countdown').textContent = `${mins}:${secs}`;
  const pct = Math.max(0, Math.min(100, 100 * (1 - leftSec / (state.interval * 60))));
  $('bar').style.width = `${pct}%`;
}

async function send(msg) {
  return chrome.runtime.sendMessage(msg);
}

function celebrate() {
  const card = $('stageCard');
  card.classList.remove('celebrate');
  void card.offsetWidth;
  card.classList.add('celebrate');
}

async function finishBreak() {
  const res = await send({ type: 'complete' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    render();
    tickClock();
    playChime(true);
    celebrate();
  }
}

async function applyInterval(rawMin) {
  const mins = Math.max(1, Math.min(180, Math.round(Number(rawMin) || 20)));
  state.interval = mins;
  if (state.working) {
    const res = await send({ type: 'start', interval: mins, enabled: state.enabled });
    if (res?.state) state = { ...DEFAULTS, ...res.state };
  } else {
    await chrome.storage.local.set({ interval: mins });
  }
  $('settingsNote').textContent = `Reminder set to every ${mins} min`;
  render();
  tickClock();
}

async function load() {
  const res = await send({ type: 'getState' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
  } else {
    const stored = await chrome.storage.local.get(DEFAULTS);
    state = { ...DEFAULTS, ...stored };
  }
  render();
  tickClock();
  clearInterval(clockTimer);
  clockTimer = setInterval(tickClock, 1000);
}

// Tabs
$('tabHome').addEventListener('click', () => setTab('home'));
$('tabSettings').addEventListener('click', () => setTab('settings'));

// Work panel actions
$('workBtn').addEventListener('click', async () => {
  const res = await send(state.working
    ? { type: 'stop' }
    : { type: 'start', interval: state.interval, enabled: state.enabled });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    render();
    tickClock();
  }
});

$('breakNowBtn').addEventListener('click', async () => {
  const res = await send({ type: 'triggerBreak' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    render();
  }
});

// Break panel actions
$('skipBtn').addEventListener('click', async () => {
  stopGuide();
  const res = await send({ type: 'skipMove' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    render();
  }
});

$('guideBtn').addEventListener('click', startGuide);

$('doneBtn').addEventListener('click', async () => {
  stopGuide();
  await finishBreak();
});

$('snoozeBtn').addEventListener('click', async () => {
  stopGuide();
  const res = await send({ type: 'snooze', minutes: 5 });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    render();
    tickClock();
  }
});

// Settings
$('freqGrid').addEventListener('click', (e) => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  applyInterval(btn.dataset.min);
});

$('applyCustomBtn').addEventListener('click', () => {
  applyInterval($('customInterval').value);
});

$('customInterval').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') applyInterval($('customInterval').value);
});

$('floatingWidget').addEventListener('change', async (e) => {
  state.floatingWidget = e.target.checked;
  await chrome.storage.local.set({ floatingWidget: state.floatingWidget });
  $('settingsNote').textContent = state.floatingWidget
    ? 'Floating cat enabled on webpages'
    : 'Floating cat hidden (Side Panel only)';
});

$('enabled').addEventListener('change', async (e) => {
  const enabled = e.target.checked;
  state.enabled = enabled;
  if (state.working) {
    const res = await send({ type: 'start', interval: state.interval, enabled });
    if (res?.state) state = { ...DEFAULTS, ...res.state };
  } else {
    await chrome.storage.local.set({ enabled });
  }
  render();
  tickClock();
});

$('soundEnabled').addEventListener('change', async (e) => {
  state.soundEnabled = e.target.checked;
  await chrome.storage.local.set({ soundEnabled: state.soundEnabled });
  if (state.soundEnabled) playMeow();
});

$('includeExtras').addEventListener('change', async (e) => {
  state.includeExtras = e.target.checked;
  await chrome.storage.local.set({ includeExtras: state.includeExtras });
  $('settingsNote').textContent = state.includeExtras
    ? '20-20-20 eye rest included'
    : 'Posture exercises only';
});

$('testNotifBtn').addEventListener('click', async () => {
  await send({ type: 'testNotification' });
  const res = await send({ type: 'triggerBreak' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    setTab('home');
    render();
  }
});

$('feedbackBtn').addEventListener('click', () => {
  chrome.tabs?.create
    ? chrome.tabs.create({ url: 'https://github.com/noahlimjj/pawsture-chrome-extension/issues/new?title=Pawsture%20Feedback' })
    : window.open('https://github.com/noahlimjj/pawsture-chrome-extension/issues/new?title=Pawsture%20Feedback', '_blank');
});

$('resetBtn').addEventListener('click', async () => {
  const btn = $('resetBtn');
  if (!resetArmed) {
    resetArmed = true;
    btn.textContent = 'Tap again';
    $('settingsNote').textContent = 'Tap "Tap again" to reset all stats & timer';
    clearTimeout(resetArmTimer);
    resetArmTimer = setTimeout(() => {
      resetArmed = false;
      btn.textContent = 'Reset stats';
    }, 4000);
    return;
  }
  clearTimeout(resetArmTimer);
  resetArmed = false;
  btn.textContent = 'Reset stats';
  stopGuide();
  const res = await send({ type: 'resetStats' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
  } else {
    state = { ...DEFAULTS, interval: state.interval, enabled: state.enabled, soundEnabled: state.soundEnabled, floatingWidget: state.floatingWidget };
    await chrome.storage.local.set(state);
  }
  $('settingsNote').textContent = 'All stats & timer reset ✓';
  render();
  tickClock();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  let dirty = false;
  for (const [k, { newValue }] of Object.entries(changes)) {
    if (state[k] !== newValue) {
      state[k] = newValue;
      dirty = true;
    }
  }
  if (dirty) {
    render();
    tickClock();
  }
});

load();
