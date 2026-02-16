const DEFAULTS = {
  enabled: true,
  intervalMinutes: 20,
  volume: 0.5,
  beepFrequency: 880,
  beepDuration: 150,
  beepCount: 2
};

const BEEP_STYLES = {
  gentle: { beepFrequency: 880, beepDuration: 150, beepCount: 2 },
  soft:   { beepFrequency: 660, beepDuration: 200, beepCount: 1 },
  alert:  { beepFrequency: 1047, beepDuration: 120, beepCount: 3 }
};

const $enabled = document.getElementById("enabled");
const $interval = document.getElementById("interval");
const $intervalValue = document.getElementById("interval-value");
const $volume = document.getElementById("volume");
const $volumeValue = document.getElementById("volume-value");
const $beepStyle = document.getElementById("beep-style");
const $testBtn = document.getElementById("test-btn");
const $saveBtn = document.getElementById("save-btn");
const $savedMsg = document.getElementById("saved-msg");
const $status = document.getElementById("status");

// Load saved settings on popup open
chrome.storage.local.get(null, (settings) => {
  const s = { ...DEFAULTS, ...settings };

  $enabled.checked = s.enabled;
  $interval.value = s.intervalMinutes;
  $intervalValue.textContent = s.intervalMinutes + " min";
  $volume.value = s.volume;
  $volumeValue.textContent = Math.round(s.volume * 100) + "%";

  const style = Object.entries(BEEP_STYLES).find(
    ([, v]) => v.beepFrequency === s.beepFrequency && v.beepCount === s.beepCount
  );
  $beepStyle.value = style ? style[0] : "gentle";

  updateStatusDisplay(s.enabled);
});

// Toggle saves immediately (enable/disable is instant feedback)
$enabled.addEventListener("change", () => {
  saveAndApply();
});

// Sliders update their display labels live, but don't save
$interval.addEventListener("input", () => {
  $intervalValue.textContent = $interval.value + " min";
});

$volume.addEventListener("input", () => {
  $volumeValue.textContent = Math.round($volume.value * 100) + "%";
});

// Save button applies all settings and restarts the timer
$saveBtn.addEventListener("click", () => {
  saveAndApply();
  showSavedMessage();
});

// Test beep uses current (unsaved) UI values
$testBtn.addEventListener("click", () => {
  const style = BEEP_STYLES[$beepStyle.value] || BEEP_STYLES.gentle;
  chrome.runtime.sendMessage({
    type: "test-beep",
    settings: {
      volume: parseFloat($volume.value),
      ...style
    }
  });
});

function saveAndApply() {
  const style = BEEP_STYLES[$beepStyle.value] || BEEP_STYLES.gentle;
  const settings = {
    enabled: $enabled.checked,
    intervalMinutes: parseInt($interval.value),
    volume: parseFloat($volume.value),
    ...style
  };

  chrome.storage.local.set(settings, () => {
    chrome.runtime.sendMessage({ type: "settings-updated", settings });
    updateStatusDisplay(settings.enabled);
  });
}

let savedTimeout = null;
function showSavedMessage() {
  $savedMsg.classList.add("show");
  clearTimeout(savedTimeout);
  savedTimeout = setTimeout(() => {
    $savedMsg.classList.remove("show");
  }, 2000);
}

// --- Countdown timer ---

let countdownTimer = null;
let cachedAlarmTime = null;

function updateStatusDisplay(enabled) {
  stopCountdown();

  if (enabled) {
    $status.innerHTML = '<strong>Active</strong> &mdash; next reminder in <span id="countdown">--:--</span>';
    startCountdown();
  } else {
    $status.innerHTML = '<span style="color:#999">Paused</span> &mdash; reminders are off';
  }
}

function stopCountdown() {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function startCountdown() {
  stopCountdown();

  chrome.alarms.get("blink-reminder", (alarm) => {
    const el = document.getElementById("countdown");
    if (!el || !alarm) {
      if (el) el.textContent = "--:--";
      return;
    }

    cachedAlarmTime = alarm.scheduledTime;
    renderCountdown();
    countdownTimer = setInterval(renderCountdown, 1000);
  });
}

function renderCountdown() {
  const el = document.getElementById("countdown");
  if (!el || cachedAlarmTime === null) return;

  const remaining = Math.max(0, cachedAlarmTime - Date.now());
  const mins = Math.floor(remaining / 60000);
  const secs = Math.floor((remaining % 60000) / 1000);
  el.textContent = mins + ":" + String(secs).padStart(2, "0");
}
