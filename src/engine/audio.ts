/**
 * Subtle optional Web Audio feedback (OFF by default in Profile).
 * Wooden tick on pass, muted low tone on miss — never harsh buzzers.
 */
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
  }
  return ctx;
}

export function playSoftFeedbackSound(kind: 'pass' | 'miss', enabled: boolean) {
  if (!enabled) return;
  try {
    const audio = getCtx();
    if (!audio) return;
    if (audio.state === 'suspended') {
      void audio.resume();
    }
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    const now = audio.currentTime;
    if (kind === 'pass') {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else {
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.1);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    }
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // Gracefully ignore audio errors in restricted contexts
  }
}
