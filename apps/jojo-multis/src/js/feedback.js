let audioCtx = null;
let audioUnlocked = false;

function ensurePlaybackAudioSession() {
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      navigator.audioSession.type = 'playback';
    }
  } catch {
    // Ignore unsupported audioSession environments
  }
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    ensurePlaybackAudioSession();
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Must be called synchronously inside a user gesture (pointerdown/touchstart/click)
 * so iOS Safari unlocks Web Audio for subsequent sounds (including timer callbacks).
 */
export function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  ensurePlaybackAudioSession();
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
    ctx.resume().catch(() => {});
  }
  if (!audioUnlocked) {
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      audioUnlocked = true;
    } catch {
      // Ignore if context cannot start yet
    }
  }
}

function playTone(ctx, freq, startOffset, duration, type = 'sine', gainPeak = 0.16) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function vibrate(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration environments
  }
}

export function playCorrectSound(enabled, streak = 1) {
  vibrate(15);
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const isMilestone = streak > 0 && streak % 5 === 0;
  playTone(ctx, 523.25, 0, 0.12, 'triangle', 0.16);
  playTone(ctx, 659.25, 0.06, 0.15, 'triangle', 0.16);
  if (isMilestone) {
    playTone(ctx, 783.99, 0.12, 0.18, 'triangle', 0.18);
    playTone(ctx, 1046.5, 0.18, 0.25, 'sine', 0.18);
  }
}

export function playWrongSound(enabled) {
  vibrate([35, 30, 35]);
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 311.13, 0, 0.14, 'triangle', 0.15);
  playTone(ctx, 233.08, 0.11, 0.22, 'triangle', 0.15);
}

export function playTimeoutSound(enabled) {
  vibrate([45, 35, 45]);
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 392.0, 0, 0.1, 'sine', 0.14);
  playTone(ctx, 293.66, 0.1, 0.24, 'triangle', 0.15);
}

export function playVictorySound(enabled) {
  vibrate([30, 40, 30, 40, 80]);
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
  const offsets = [0, 0.09, 0.18, 0.28, 0.42, 0.52];
  const durs = [0.12, 0.12, 0.12, 0.16, 0.11, 0.42];
  notes.forEach((n, idx) => {
    playTone(ctx, n, offsets[idx], durs[idx], 'triangle', 0.18);
  });
}
