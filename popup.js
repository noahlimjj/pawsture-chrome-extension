const $ = (id) => document.getElementById(id);

const DEFAULTS = {
  schemaVersion: 4,
  enabled: true,
  interval: 20,
  working: false,
  xp: 0,
  streak: 0,
  lastDay: '',
  todayBreaks: 0,
  completed: 0,
  moveIndex: 0,
  nextDueAt: 0,
  due: false,
  currentPrompt: null,
  rewards: 0,
  lastReward: '',
  soundEnabled: true,
  includeExtras: false
};

const FALLBACK_MOVE = {
  id: 'chin-tuck',
  name: 'Chin Tucks',
  cue: 'Glide your chin straight back like making a gentle double chin. Keep your eyes level.',
  reps: '10 slow reps · 30s',
  durationSec: 30,
  pace: ['Glide chin back', 'Hold gently', 'Relax forward']
};

let state = { ...DEFAULTS };
let clockTimer = null;
let guideTimer = null;
let guideRemaining = 0;
let guideTotal = 30;
let resetArmed = false;
let flashNote = '';
let previewDancing = false;
let previewDanceTimer = null;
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

function triggerDancePreview() {
  previewDancing = true;
  clearTimeout(previewDanceTimer);
  render();
  playMeow();
  previewDanceTimer = setTimeout(() => {
    previewDancing = false;
    render();
  }, 4000);
}

function stopGuide() {
  if (guideTimer) {
    clearInterval(guideTimer);
    guideTimer = null;
  }
  guideRemaining = 0;
  $('catStage').classList.remove('guiding');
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
  $('guidePace').textContent = paces[stepIdx];
  $('guideClock').textContent = `${guideRemaining}s`;
  $('guideBar').style.width = `${Math.round((elapsed / guideTotal) * 100)}%`;
  $('guideBtn').textContent = `Stop ${guideRemaining}s`;
}

function startGuide() {
  if (guideTimer) {
    stopGuide();
    return;
  }
  const move = currentMove();
  guideTotal = move.durationSec || 30;
  guideRemaining = guideTotal;

  $('catStage').classList.add('guiding');
  $('guideBarWrap').hidden = false;
  $('guideBtn').classList.add('running');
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

  $('level').textContent = `LV ${Math.floor(state.xp / 100) + 1}`;
  $('freqTag').textContent = `every ${state.interval}m`;

  const dot = $('statusDot');
  dot.classList.toggle('on', state.working && !state.due);
  dot.classList.toggle('due', Boolean(state.due));
  $('statusText').textContent = state.due
    ? 'Break time'
    : state.working
      ? (state.enabled ? 'Working' : 'Muted')
      : 'Paused';

  const workBtn = $('workBtn');
  workBtn.textContent = state.working ? 'Pause' : 'Start';
  workBtn.classList.toggle('is-working', state.working);

  $('reminderCard').classList.toggle('is-due', Boolean(state.due));
  const shouldDance = (Boolean(state.due) || previewDancing) && !guideTimer;
  $('catStage').classList.toggle('dancing', shouldDance);
  $('catStage').dataset.move = move.id || 'chin-tuck';
  if (state.due && !meowedForDue) {
    meowedForDue = true;
    playMeow();
  } else if (!state.due) {
    meowedForDue = false;
  }
  $('moveName').textContent = move.name;
  $('moveCue').textContent = move.cue;
  $('reps').textContent = move.reps;
  if (!guideTimer) {
    $('guideBtn').textContent = `${move.durationSec || 30}s reset`;
  }

  $('xp').textContent = state.xp;
  $('streak').textContent = `${state.streak}d`;
  $('done').textContent = todayBreaks;
  $('breaksStat').title = `${todayBreaks} today · ${state.completed} total`;
  $('rewardCount').textContent = state.rewards || 0;

  const xpIntoLevel = state.xp % 100;
  $('rewardBar').style.width = `${xpIntoLevel}%`;
  if (!flashNote) {
    $('encourage').textContent = state.lastReward
      ? `${xpIntoLevel}/100 XP · Last treat: ${state.lastReward}`
      : `${xpIntoLevel} / 100 XP to next treat`;
  }

  // Settings
  $('freqSummary').textContent = `Every ${state.interval} min`;
  $('customInterval').value = String(state.interval);
  document.querySelectorAll('#freqGrid .chip').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.min) === state.interval);
  });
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
  if (state.due) {
    $('countdown').textContent = 'NOW';
    $('bar').style.width = '100%';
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

function celebrate(el) {
  el.classList.remove('celebrate');
  void el.offsetWidth;
  el.classList.add('celebrate');
}

async function finishBreak() {
  const res = await send({ type: 'complete' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    flashNote = res.unlocked
      ? `Treat unlocked: ${res.reward}`
      : 'Nice posture reset! +10 XP';
    render();
    tickClock();
    $('encourage').textContent = flashNote;
    playChime(res.unlocked);
    celebrate($('reminderCard'));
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

// Home actions
$('workBtn').addEventListener('click', async () => {
  if (state.working) {
    const res = await send({ type: 'stop' });
    if (res?.state) state = { ...DEFAULTS, ...res.state };
    flashNote = 'Paused. Rest easy.';
  } else {
    const res = await send({ type: 'start', interval: state.interval, enabled: state.enabled });
    if (res?.state) state = { ...DEFAULTS, ...res.state };
    flashNote = `Session on · next reset in ${state.interval}m`;
  }
  render();
  tickClock();
  $('encourage').textContent = flashNote;
});

$('skipBtn').addEventListener('click', async () => {
  stopGuide();
  const res = await send({ type: 'skipMove' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    flashNote = `Next exercise: ${currentMove().name}`;
    render();
    $('encourage').textContent = flashNote;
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
    flashNote = 'Snoozed for 5 minutes';
    render();
    tickClock();
    $('encourage').textContent = flashNote;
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
  setTab('home');
  flashNote = 'Mew~ Time to move!';
  $('encourage').textContent = flashNote;
  triggerDancePreview();
});

$('resetBtn').addEventListener('click', async () => {
  const btn = $('resetBtn');
  if (!resetArmed) {
    resetArmed = true;
    btn.textContent = 'Confirm?';
    setTimeout(() => {
      resetArmed = false;
      btn.textContent = 'Reset stats';
    }, 3500);
    return;
  }
  resetArmed = false;
  btn.textContent = 'Reset stats';
  const res = await send({ type: 'resetStats' });
  if (res?.state) {
    state = { ...DEFAULTS, ...res.state };
    flashNote = '';
    $('settingsNote').textContent = 'Stats reset';
    render();
  }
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
