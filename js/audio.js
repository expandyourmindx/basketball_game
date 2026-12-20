/* =====================================================================
   AUDIO
   All synthesized placeholder sounds routed through playSound(name).
   ===================================================================== */
let audioCtx = null;
let isMuted = false;

const muteBtnEl = document.getElementById("mute-btn");
const muteIconOnEl = document.getElementById("mute-icon-on");
const muteIconOffEl = document.getElementById("mute-icon-off");

export function unlockAudio() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    // Play a tiny silent buffer to reliably unlock Web Audio on iOS
    const buf = audioCtx.createBuffer(1, 1, 22050);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start(0);
  } catch (err) {
    // Ignore audio initialization errors on restricted devices
  }
}

function createNoiseBuffer(durationSec) {
  const sampleRate = audioCtx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = audioCtx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function playSound(name) {
  if (isMuted || !audioCtx || audioCtx.state !== "running") return;

  try {
    const now = audioCtx.currentTime;

    if (name === "swish") {
      // Filtered noise burst for the net snap
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(0.28);

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 0.26);
      filter.Q.value = 1.6;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + 0.28);
    } else if (name === "rimClank") {
      // Metallic dual-oscillator ping
      const freqs = [340, 615];
      freqs.forEach(function (f, idx) {
        const osc = audioCtx.createOscillator();
        osc.type = idx === 0 ? "triangle" : "square";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.88, now + 0.18);

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
      });
    } else if (name === "backboardThud") {
      // Low woody thud
      const osc = audioCtx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (name === "floorBounce") {
      // Soft boardwalk bounce
      const osc = audioCtx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(105, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (name === "crowdSwell") {
      // Warm filtered noise cheer swell on bonus swish
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(1.1);

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(650, now);
      filter.frequency.linearRampToValueAtTime(1150, now + 0.45);
      filter.frequency.exponentialRampToValueAtTime(520, now + 1.05);
      filter.Q.value = 0.85;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.32);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.08);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + 1.1);
    }
  } catch (err) {
    // Ignore playback errors
  }
}

export function initAudioUI() {
  if (!muteBtnEl) return;
  muteBtnEl.addEventListener("pointerdown", function (e) {
    e.stopPropagation();
    unlockAudio();
    isMuted = !isMuted;
    muteBtnEl.classList.toggle("muted", isMuted);
    if (muteIconOnEl) muteIconOnEl.style.display = isMuted ? "none" : "block";
    if (muteIconOffEl) muteIconOffEl.style.display = isMuted ? "block" : "none";
  });
}
