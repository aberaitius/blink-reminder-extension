const ALARM_NAME = "blink-reminder";
const DEFAULTS = {
  enabled: true,
  intervalMinutes: 20,
  volume: 0.5,
  beepFrequency: 880,
  beepDuration: 150,
  beepCount: 2
};

// Initialize on install
chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get(null);
  const settings = { ...DEFAULTS, ...stored };
  await chrome.storage.local.set(settings);

  if (settings.enabled) {
    startAlarm(settings.intervalMinutes);
  }
  updateBadge(settings.enabled);
});

// Initialize on browser startup
chrome.runtime.onStartup.addListener(async () => {
  const settings = await chrome.storage.local.get(null);
  if (settings.enabled) {
    startAlarm(settings.intervalMinutes || DEFAULTS.intervalMinutes);
  }
  updateBadge(settings.enabled);
});

// Handle alarm firing
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;

  const settings = await chrome.storage.local.get(null);
  if (!settings.enabled) return;

  await playBeep(settings);
  updateBadge(true);
});

// Listen for settings changes from popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "settings-updated") {
    handleSettingsUpdate(msg.settings);
    sendResponse({ ok: true });
  }
  if (msg.type === "test-beep") {
    playBeep(msg.settings);
    sendResponse({ ok: true });
  }
  return true;
});

async function handleSettingsUpdate(settings) {
  if (settings.enabled) {
    startAlarm(settings.intervalMinutes);
  } else {
    chrome.alarms.clear(ALARM_NAME);
  }
  updateBadge(settings.enabled);
}

function startAlarm(intervalMinutes) {
  chrome.alarms.create(ALARM_NAME, {
    delayInMinutes: intervalMinutes,
    periodInMinutes: intervalMinutes
  });
}

function updateBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? "ON" : "OFF" });
  chrome.action.setBadgeBackgroundColor({
    color: enabled ? "#4CAF50" : "#9E9E9E"
  });
  chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
}

// --- Offscreen document management for audio playback ---

let creatingOffscreen = null;

async function ensureOffscreenDocument() {
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [chrome.runtime.getURL("offscreen.html")]
  });

  if (existingContexts.length > 0) return;

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["AUDIO_PLAYBACK"],
    justification: "Play blink reminder beep sound"
  });

  await creatingOffscreen;
  creatingOffscreen = null;
}

async function playBeep(settings) {
  try {
    await ensureOffscreenDocument();
    chrome.runtime.sendMessage({
      type: "play-beep",
      target: "offscreen",
      volume: settings.volume ?? DEFAULTS.volume,
      frequency: settings.beepFrequency ?? DEFAULTS.beepFrequency,
      duration: settings.beepDuration ?? DEFAULTS.beepDuration,
      count: settings.beepCount ?? DEFAULTS.beepCount
    });
  } catch (err) {
    console.error("Blink Reminder: failed to play beep", err);
  }
}
