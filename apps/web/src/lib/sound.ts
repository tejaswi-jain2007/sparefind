let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export async function unlockAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === "running";
}

/**
 * Plays a crisp metallic wrench ratchet click + subtle steel ping.
 * Pitch rises slightly as `tightness` goes from 0 -> 1.
 */
export function playWrenchRatchetSound(tightness: number = 0.5) {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  const now = ctx.currentTime;

  // 1. Short metallic click burst
  const bufferSize = Math.floor(ctx.sampleRate * 0.045);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(2200 + tightness * 900, now);
  filter.Q.setValueAtTime(4.5, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.32, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // 2. Subtle steel ring resonance
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(980 + tightness * 320, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.12, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

/**
 * Plays a realistic high-RPM steel ball-bearing spin & coast-down whirr.
 */
export function playBearingSpinSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  const now = ctx.currentTime;
  const duration = 2.1;

  // Filtered air/raceway friction noise
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const t = i / ctx.sampleRate;
    const envelope = Math.min(1, t * 12) * Math.exp(-t * 1.45);
    data[i] = (Math.random() * 2 - 1) * envelope;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.setValueAtTime(2600, now);
  bandpass.frequency.exponentialRampToValueAtTime(750, now + duration);
  bandpass.Q.setValueAtTime(3.2, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.28, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(bandpass);
  bandpass.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // Smooth metallic bearing hum (pitch drops as RPM slows)
  const hum = ctx.createOscillator();
  hum.type = "sine";
  hum.frequency.setValueAtTime(620, now);
  hum.frequency.exponentialRampToValueAtTime(140, now + duration);

  const humGain = ctx.createGain();
  humGain.gain.setValueAtTime(0.01, now);
  humGain.gain.linearRampToValueAtTime(0.11, now + 0.1);
  humGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  hum.connect(humGain);
  humGain.connect(ctx.destination);
  hum.start(now);
  hum.stop(now + duration);
}
