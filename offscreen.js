// Offscreen document: handles audio playback via Web Audio API
// Service workers can't use AudioContext, so we do it here.

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx || audioCtx.state === "closed") {
    audioCtx = new AudioContext();
  }
  return audioCtx;
}

function playBeepSequence(frequency, duration, volume, count) {
  const ctx = getAudioContext();
  const gap = 120; // ms between beeps

  for (let i = 0; i < count; i++) {
    const startTime = ctx.currentTime + (i * (duration + gap)) / 1000;
    const endTime = startTime + duration / 1000;

    // Oscillator for the tone
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, startTime);

    // Gain node for volume + fade envelope
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.setValueAtTime(volume, endTime - 0.02);
    gain.gain.linearRampToValueAtTime(0, endTime);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(endTime);
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "play-beep" && msg.target === "offscreen") {
    playBeepSequence(
      msg.frequency || 880,
      msg.duration || 150,
      msg.volume || 0.5,
      msg.count || 2
    );
  }
});
