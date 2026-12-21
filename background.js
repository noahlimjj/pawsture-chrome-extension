const ALARM = 'pawsture-reminder';
const NOTIF_ICON = 'icons/icon-128.png';
const SCHEMA_VERSION = 6;

const DEFAULTS = {
  schemaVersion: SCHEMA_VERSION,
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
  mood: 'neutral', // 'neutral' | 'happy' | 'angry' | 'sad'
  moveIndex: 0,
  nextDueAt: 0,
  due: false,
  currentPrompt: null,
  soundEnabled: true,
  includeExtras: false,
  floatingWidget: true,
  widgetMinimized: false,
  widgetBottom: 28
};

const POSTURE_MOVES = [
  {
    id: 'chin-tuck',
    name: 'Chin Tucks',
    cue: 'Glide your chin straight back gently like making a small double chin. Keep eyes level.',
    repCount: 10,
    repUnit: 'reps',
    reps: '10 slow reps · 30s',
    durationSec: 30,
    pace: ['Glide chin back', 'Hold gently', 'Relax forward']
  },
  {
    id: 'wall-angels',
    name: 'Wall Angels',
    cue: 'Sit or stand tall, elbows bent in a W, and slowly slide your arms up into a Y.',
    repCount: 8,
    repUnit: 'reps',
    reps: '8 slow reps · 30s',
    durationSec: 30,
    pace: ['Slide arms up', 'Open chest', 'Lower into W']
  },
  {
    id: 'shoulder-rolls',
    name: 'Shoulder Rolls',
    cue: 'Lift shoulders softly toward your ears, roll them back, and let them drop.',
    repCount: 10,
    repUnit: 'rolls',
    reps: '10 smooth rolls · 30s',
    durationSec: 30,
    pace: ['Lift & roll back', 'Squeeze blades', 'Drop & melt']
  },
  {
    id: 'chest-opener',
    name: 'Chest Opener',
    cue: 'Clasp hands behind your back or open arms wide and lift your chest gently.',
    repCount: 5,
    repUnit: 'breaths',
    reps: '5 deep breaths · 30s',
    durationSec: 30,
    pace: ['Open arms wide', 'Inhale tall', 'Exhale & soften']
  },
  {
    id: 'cat-cow',
    name: 'Seated Cat-Cow',
    cue: 'Hands on knees — arch your upper back as you inhale, then round softly as you exhale.',
    repCount: 6,
    repUnit: 'reps',
    reps: '6 slow reps · 30s',
    durationSec: 30,
    pace: ['Inhale & arch', 'Lift gaze', 'Exhale & round']
  },
  {
    id: 'neck-tilt',
    name: 'Gentle Neck Tilt',
    cue: 'Drop your right ear toward your right shoulder, hold softly, then switch sides.',
    repCount: 6,
    repUnit: 'tilts',
    reps: '3 each side (6 tilts) · 30s',
    durationSec: 30,
    pace: ['Tilt gently right', 'Switch sides', 'Tilt gently left']
  }
];

const EXTRA_MOVES = [
  {
    id: 'eye-rest',
    name: '20-20-20 Eye Rest',
    cue: 'Look at something 20 feet away, blink slowly, and let your shoulders relax.',
    repCount: 10,
    repUnit: 'blinks',
    reps: '10 slow blinks · 30s',
    durationSec: 30,
    pace: ['Look far away', 'Blink softly', 'Relax jaw']
  }
];

function getTodayKey() {
  return new Date().toLocaleDateString('en-CA');
}

function getYesterdayKey() {
  return new Date(Date.now() - 86400000).toLocaleDateString('en-CA');
}

function getMoveList(includeExtras = false) {
  return includeExtras ? [...POSTURE_MOVES, ...EXTRA_MOVES] : POSTURE_MOVES;
}

function pickMove(index, includeExtras = false) {
  const list = getMoveList(includeExtras);
  return list[((index % list.length) + list.length) % list.length];
}

function isValidMove(move, includeExtras) {
  if (!move || !move.id) return false;
  return getMoveList(includeExtras).some((m) => m.id === move.id);
}

async function getState() {
  const stored = await chrome.storage.local.get(DEFAULTS);
  const today = getTodayKey();
  let needsSave = false;

  if (stored.lastDay && stored.lastDay !== today && stored.todayBreaks !== 0) {
    stored.todayBreaks = 0;
    needsSave = true;
  }

  if (stored.schemaVersion !== SCHEMA_VERSION || !isValidMove(stored.currentPrompt, stored.includeExtras)) {
    stored.schemaVersion = SCHEMA_VERSION;
    stored.moveIndex = 0;
    stored.currentPrompt = pickMove(0, stored.includeExtras);
    if (!stored.mood) stored.mood = 'neutral';
    if (typeof stored.treatsFed !== 'number') stored.treatsFed = stored.completed || 0;
    if (typeof stored.missedCount !== 'number') stored.missedCount = 0;
    needsSave = true;
  }

  if (needsSave) {
    await chrome.storage.local.set({
      schemaVersion: stored.schemaVersion,
      todayBreaks: stored.todayBreaks,
      moveIndex: stored.moveIndex,
      currentPrompt: stored.currentPrompt,
      mood: stored.mood,
      treatsFed: stored.treatsFed,
      missedCount: stored.missedCount
    });
  }

  return stored;
}

async function updateBadge(state) {
  try {
    if (state.due) {
      await chrome.action.setBadgeText({ text: 'DUE' });
      await chrome.action.setBadgeBackgroundColor({ color: '#c27c7c' });
    } else if (state.working && state.enabled) {
      await chrome.action.setBadgeText({ text: 'ON' });
      await chrome.action.setBadgeBackgroundColor({ color: '#231f20' });
    } else {
      await chrome.action.setBadgeText({ text: '' });
    }
  } catch (err) {
    console.warn('Badge update failed:', err);
  }
}

async function scheduleAlarm(delayMinutes, periodMinutes) {
  await chrome.alarms.clear(ALARM);
  chrome.alarms.create(ALARM, {
    delayInMinutes: Math.max(1, delayMinutes),
    periodInMinutes: Math.max(1, periodMinutes)
  });
}

async function startSession(interval, enabled = true) {
  const state = await getState();
  const safeInterval = Math.max(1, Math.min(180, Math.round(Number(interval) || state.interval || 20)));
  if (enabled) {
    const nextDueAt = Date.now() + safeInterval * 60000;
    const currentPrompt = isValidMove(state.currentPrompt, state.includeExtras)
      ? state.currentPrompt
      : pickMove(state.moveIndex, state.includeExtras);
    const updated = {
      working: true,
      enabled: true,
      interval: safeInterval,
      due: false,
      nextDueAt,
      currentPrompt
    };
    await chrome.storage.local.set(updated);
    await scheduleAlarm(safeInterval, safeInterval);
    await updateBadge({ ...state, ...updated });
    return { ...state, ...updated };
  } else {
    await chrome.alarms.clear(ALARM);
    const updated = { working: true, enabled: false, interval: safeInterval, due: false, nextDueAt: 0 };
    await chrome.storage.local.set(updated);
    await updateBadge({ ...state, ...updated });
    return { ...state, ...updated };
  }
}

async function stopSession() {
  const state = await getState();
  await chrome.alarms.clear(ALARM);
  const updated = { working: false, due: false, nextDueAt: 0 };
  await chrome.storage.local.set(updated);
  await updateBadge({ ...state, ...updated });
  return { ...state, ...updated };
}

async function snoozeOrSkipBreak(minutes = 5) {
  const state = await getState();
  await chrome.alarms.clear(ALARM);
  const nextDueAt = Date.now() + minutes * 60000;
  const missedCount = (state.missedCount || 0) + 1;
  // First miss/skip makes him angry; repeated misses make him sad
  const mood = missedCount >= 2 ? 'sad' : 'angry';

  if (state.working && state.enabled) {
    await scheduleAlarm(minutes, state.interval);
  }
  const updated = { due: false, nextDueAt, missedCount, mood };
  await chrome.storage.local.set(updated);
  await updateBadge({ ...state, ...updated });
  return { ...state, ...updated };
}

async function completeBreak() {
  const s = await getState();
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const streak = s.lastDay === today ? Math.max(1, s.streak) : (s.lastDay === yesterday ? s.streak + 1 : 1);
  const todayBreaks = s.lastDay === today ? (s.todayBreaks || 0) + 1 : 1;
  const newXp = s.xp + 10;
  const treatsFed = (s.treatsFed || 0) + 1;
  const nextIndex = (s.moveIndex || 0) + 1;
  const nextPrompt = pickMove(nextIndex, s.includeExtras);
  const nextDueAt = s.working && s.enabled ? Date.now() + s.interval * 60000 : 0;

  const updated = {
    xp: newXp,
    completed: s.completed + 1,
    todayBreaks,
    treatsFed,
    missedCount: 0,
    mood: 'happy',
    streak,
    lastDay: today,
    due: false,
    moveIndex: nextIndex,
    currentPrompt: nextPrompt,
    nextDueAt
  };

  await chrome.storage.local.set(updated);

  if (s.working && s.enabled) {
    await scheduleAlarm(s.interval, s.interval);
  }

  const nextState = { ...s, ...updated };
  await updateBadge(nextState);

  if (s.enabled) {
    try {
      chrome.notifications.create('pawsture-fed-' + Date.now(), {
        type: 'basic',
        iconUrl: NOTIF_ICON,
        title: 'Yum! Your cat is happy',
        message: `Fed treat #${treatsFed}. Nice posture reset!`
      });
    } catch (err) {
      console.warn('Notification failed:', err);
    }
  }

  return { state: nextState };
}

async function skipMove() {
  const s = await getState();
  const nextIndex = (s.moveIndex || 0) + 1;
  const currentPrompt = pickMove(nextIndex, s.includeExtras);
  await chrome.storage.local.set({ moveIndex: nextIndex, currentPrompt });
  return { ...s, moveIndex: nextIndex, currentPrompt };
}

async function triggerBreakNow() {
  const s = await getState();
  const move = isValidMove(s.currentPrompt, s.includeExtras)
    ? s.currentPrompt
    : pickMove(s.moveIndex, s.includeExtras);
  const updated = { due: true, currentPrompt: move };
  await chrome.storage.local.set(updated);
  await updateBadge({ ...s, ...updated });
  return { ...s, ...updated };
}

async function playBackgroundMeow() {
  try {
    if (!chrome.offscreen) return;
    const url = chrome.runtime.getURL('offscreen.html');
    let hasDoc = false;
    if (chrome.runtime.getContexts) {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [url]
      });
      hasDoc = contexts.length > 0;
    }
    if (!hasDoc) {
      try {
        await chrome.offscreen.createDocument({
          url: 'offscreen.html',
          reasons: ['AUDIO_PLAYBACK'],
          justification: 'Play a gentle cat meow when a posture break is due.'
        });
      } catch (err) {
        if (!String(err).includes('Only a single offscreen')) throw err;
      }
    }
    await chrome.runtime.sendMessage({ target: 'offscreen', type: 'playMeow' });
  } catch (err) {
    console.warn('Background meow skipped:', err);
  }
}

async function sendTestNotification() {
  const s = await getState();
  const move = s.currentPrompt || pickMove(s.moveIndex, s.includeExtras);
  chrome.notifications.create('pawsture-test-' + Date.now(), {
    type: 'basic',
    iconUrl: NOTIF_ICON,
    title: 'Meow! Time for a Pawsture break',
    message: `${move.name} (${move.reps}) — feed your cat when you finish!`,
    priority: 2
  });
}

async function configureSidePanel() {
  try {
    if (chrome.sidePanel?.setPanelBehavior) {
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    }
  } catch (err) {
    console.warn('Side panel setup failed:', err);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await configureSidePanel();
  const s = await getState();
  const currentPrompt = pickMove(0, s.includeExtras);
  await chrome.storage.local.set({
    ...DEFAULTS,
    ...s,
    schemaVersion: SCHEMA_VERSION,
    moveIndex: 0,
    currentPrompt
  });
  if (s.working && s.enabled) {
    await startSession(s.interval, true);
  } else {
    await updateBadge(s);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await configureSidePanel();
  const s = await getState();
  if (s.working && s.enabled) {
    await startSession(s.interval, true);
  } else {
    await updateBadge(s);
  }
});

configureSidePanel();

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM) return;
  const s = await getState();
  if (!s.working || !s.enabled) return;

  // If the previous break was STILL due and ignored, cat gets angry/sad!
  let missedCount = s.missedCount || 0;
  let mood = s.mood || 'neutral';
  if (s.due) {
    missedCount += 1;
    mood = missedCount >= 2 ? 'sad' : 'angry';
  }

  const move = isValidMove(s.currentPrompt, s.includeExtras)
    ? s.currentPrompt
    : pickMove(s.moveIndex, s.includeExtras);
  const nextDueAt = Date.now() + s.interval * 60000;
  const updated = { due: true, currentPrompt: move, nextDueAt, missedCount, mood };
  await chrome.storage.local.set(updated);
  await updateBadge({ ...s, ...updated });

  if (s.soundEnabled) {
    await playBackgroundMeow();
  }

  try {
    chrome.notifications.create('pawsture-due-' + Date.now(), {
      type: 'basic',
      iconUrl: NOTIF_ICON,
      title: 'Meow! Time for a quick Pawsture break',
      message: `${move.name} (${move.reps}) — do it to feed your cat!`,
      priority: 2,
      buttons: [{ title: 'Done & Feed' }, { title: 'Skip (5m)' }]
    });
  } catch (err) {
    console.warn('Reminder notification failed:', err);
  }
});

chrome.notifications.onButtonClicked.addListener(async (id, index) => {
  if (!id.startsWith('pawsture-due-')) return;
  chrome.notifications.clear(id);
  if (index === 0) {
    await completeBreak();
  } else {
    await snoozeOrSkipBreak(5);
  }
});

chrome.notifications.onClicked.addListener((id) => {
  if (!id.startsWith('pawsture-')) return;
  chrome.notifications.clear(id);
  if (chrome.action?.openPopup) {
    chrome.action.openPopup().catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    try {
      if (msg.type === 'getState') {
        const state = await getState();
        sendResponse({ ok: true, state });
      } else if (msg.type === 'start') {
        const state = await startSession(msg.interval, msg.enabled);
        sendResponse({ ok: true, state });
      } else if (msg.type === 'stop') {
        const state = await stopSession();
        sendResponse({ ok: true, state });
      } else if (msg.type === 'snooze') {
        const state = await snoozeOrSkipBreak(msg.minutes || 5);
        sendResponse({ ok: true, state });
      } else if (msg.type === 'complete') {
        const result = await completeBreak();
        sendResponse({ ok: true, ...result });
      } else if (msg.type === 'skipMove') {
        const state = await skipMove();
        sendResponse({ ok: true, state });
      } else if (msg.type === 'triggerBreak') {
        const state = await triggerBreakNow();
        sendResponse({ ok: true, state });
      } else if (msg.type === 'testNotification') {
        await sendTestNotification();
        sendResponse({ ok: true });
      } else if (msg.type === 'resetStats') {
        const s = await getState();
        await chrome.alarms.clear(ALARM);
        const reset = {
          working: false,
          nextDueAt: 0,
          xp: 0,
          streak: 0,
          lastDay: '',
          todayBreaks: 0,
          completed: 0,
          treatsFed: 0,
          missedCount: 0,
          mood: 'neutral',
          moveIndex: 0,
          due: false,
          currentPrompt: pickMove(0, s.includeExtras)
        };
        await chrome.storage.local.set(reset);
        await updateBadge({ ...s, ...reset });
        sendResponse({ ok: true, state: { ...s, ...reset } });
      } else {
        sendResponse({ ok: false, error: 'Unknown message type' });
      }
    } catch (err) {
      console.error('Message handler error:', err);
      sendResponse({ ok: false, error: String(err) });
    }
  })();
  return true;
});
