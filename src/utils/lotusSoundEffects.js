/**
 * Lotus Zen Web Audio Synthesizer (PC-Only /pc)
 * - Zero external MP3 files, 0ms latency, works 100% offline
 * - Synthesizes soft organic "Lotus Water-Drop + Hollow Bamboo Pluck" harmonics
 *   using a gentle pentatonic scale that rises when pulling buttons IN (Left -> Right)
 *   and descends softly when pulling buttons OUT (Right -> Left / Bud Pull Down).
 */

const PENTATONIC_HZ = [
  440.0,   // A4
  493.88,  // B4
  554.37,  // C#5
  659.25,  // E5
  739.99,  // F#5
  880.0,   // A5
  987.77,  // B5
  1108.73, // C#6
  1318.51, // E6
  1479.98  // F#6
];

let sharedAudioCtx = null;
let noiseBufferCache = null;
let lastSlideSoundAt = 0;
let lastReorderSoundAt = 0;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function getSoftNoiseBuffer(ctx) {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 0.06);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    // Tapered soft white noise for whisper-light silk/water texture
    const env = Math.sin((i / length) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBufferCache = buffer;
  return buffer;
}

/**
 * Play Zen "Lotus Water-Drop + Soft Bamboo" sound when a button glides Left <-> Right.
 * @param {'in' | 'out'} direction - 'in' = Left->Right into Box 1 (rising), 'out' = Right->Left onto Lotus Stem (descending)
 * @param {number} currentRailCount - Current count of buttons on the left lotus rail (0..9)
 * @param {number} maxRailCount - Total buttons (9)
 */
export function playLotusSlideSound(direction = 'in', currentRailCount = 3, maxRailCount = 9) {
  const nowMs = Date.now();
  if (nowMs - lastSlideSoundAt < 48) return;
  lastSlideSoundAt = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t0 = ctx.currentTime + 0.002;
    const clampedMax = Math.max(1, maxRailCount);
    const clampedIdx = Math.max(0, Math.min(clampedMax, currentRailCount));
    // Higher pitch as more buttons return inside Box 1 (0 -> bright), warmer lower pitch deeper down the lotus stem (9 -> serene)
    const noteIndex = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, clampedMax - clampedIdx));
    const baseFreq = PENTATONIC_HZ[noteIndex];

    // Master envelope kept gentle and soothing for monastic/office use
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.085, t0);
    master.connect(ctx.destination);

    // Layer 1: Organic Lotus Water-Drop (Sine with signature liquid pitch curve)
    const dropOsc = ctx.createOscillator();
    const dropGain = ctx.createGain();
    dropOsc.type = 'sine';

    if (direction === 'in') {
      // Rising liquid dewdrop ploop (entering Box 1)
      dropOsc.frequency.setValueAtTime(baseFreq * 0.82, t0);
      dropOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.14, t0 + 0.055);
      dropOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.04, t0 + 0.145);
    } else {
      // Soft descending dewdrop (gliding down onto lotus stem)
      dropOsc.frequency.setValueAtTime(baseFreq * 1.05, t0);
      dropOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, t0 + 0.065);
      dropOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, t0 + 0.145);
    }

    dropGain.gain.setValueAtTime(0.0001, t0);
    dropGain.gain.linearRampToValueAtTime(0.62, t0 + 0.01);
    dropGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);

    dropOsc.connect(dropGain);
    dropGain.connect(master);
    dropOsc.start(t0);
    dropOsc.stop(t0 + 0.17);

    // Layer 2: Soft Hollow Bamboo Pluck (Warm low-pass filtered triangle octave below)
    const woodOsc = ctx.createOscillator();
    const woodFilter = ctx.createBiquadFilter();
    const woodGain = ctx.createGain();

    woodOsc.type = 'triangle';
    const woodFreq = baseFreq * 0.5;
    woodOsc.frequency.setValueAtTime(direction === 'in' ? woodFreq * 0.96 : woodFreq * 1.06, t0);
    woodOsc.frequency.exponentialRampToValueAtTime(woodFreq, t0 + 0.04);

    woodFilter.type = 'lowpass';
    woodFilter.frequency.setValueAtTime(1150, t0);
    woodFilter.Q.setValueAtTime(1.4, t0);

    woodGain.gain.setValueAtTime(0.0001, t0);
    woodGain.gain.linearRampToValueAtTime(0.46, t0 + 0.006);
    woodGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);

    woodOsc.connect(woodFilter);
    woodFilter.connect(woodGain);
    woodGain.connect(master);
    woodOsc.start(t0);
    woodOsc.stop(t0 + 0.095);

    // Layer 3: Whisper-light silk/water surface shimmer
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = getSoftNoiseBuffer(ctx);
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(direction === 'in' ? 2100 : 1550, t0);
    noiseFilter.Q.setValueAtTime(2.2, t0);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, t0);
    noiseGain.gain.linearRampToValueAtTime(0.11, t0 + 0.008);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(master);
    noiseSrc.start(t0);
    noiseSrc.stop(t0 + 0.055);

    // Subtle harmonic lotus bloom double-chime when reaching either end (0 all-in or 9 all-out!)
    if (clampedIdx === 0 || clampedIdx === clampedMax) {
      const chimeFreq = clampedIdx === 0 ? 1108.73 : 659.25; // C#6 bright open vs E5 warm grounded
      const chimeOsc = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      const tChime = t0 + 0.055;
      chimeOsc.type = 'sine';
      chimeOsc.frequency.setValueAtTime(chimeFreq, tChime);
      chimeGain.gain.setValueAtTime(0.0001, tChime);
      chimeGain.gain.linearRampToValueAtTime(0.32, tChime + 0.014);
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, tChime + 0.28);
      chimeOsc.connect(chimeGain);
      chimeGain.connect(master);
      chimeOsc.start(tChime);
      chimeOsc.stop(tChime + 0.3);
    }
  } catch {
    // Never interrupt UI interactions if audio fails
  }
}

/**
 * Crisp, soft hollow bamboo tap when reordering buttons across slots (PC /pc).
 */
export function playLotusReorderTick() {
  const nowMs = Date.now();
  if (nowMs - lastReorderSoundAt < 45) return;
  lastReorderSoundAt = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t0 = ctx.currentTime + 0.002;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t0);
    osc.frequency.exponentialRampToValueAtTime(420, t0 + 0.042);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.055, t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.065);
  } catch {
    // ignore
  }
}

/**
 * Gentle two-note Zen confirmation when dropping & saving a reordered button position (PC /pc).
 */
export function playLotusDropConfirm() {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t0 = ctx.currentTime + 0.004;
    const notes = [659.25, 880.0]; // E5 -> A5 warm lotus settle
    notes.forEach((freq, idx) => {
      const start = t0 + idx * 0.052;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.036 : 0.044, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  } catch {
    // ignore
  }
}
