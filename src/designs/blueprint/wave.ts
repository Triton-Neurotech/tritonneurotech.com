// Small deterministic waveform generator, used at build time for the
// text-only project cards (each project gets its own signature trace).

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** A 400×120 polyline path that looks like a short strip of EEG/EMG. */
export function wavePath(id: string, complexity = 2): string {
  const r = rng(hash(id));
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28];
  const burstAt = 80 + r() * 240;
  const burstW = 30 + r() * 40;
  const spikeAt = r() > 0.4 ? 40 + r() * 320 : -999;
  let d = '';
  for (let x = 0; x <= 400; x += 2) {
    const env = 1 + 1.8 * Math.exp(-(((x - burstAt) / burstW) ** 2));
    let v =
      0.5 * Math.sin(x / 5.1 + ph[0]) +
      0.3 * Math.sin(x / 2.3 + ph[1]) +
      0.25 * Math.sin(x / 11 + ph[2]) +
      (complexity > 2 ? 0.2 * Math.sin(x / 1.4 + ph[3]) : 0) +
      (r() - 0.5) * 0.35;
    v *= 9 * env;
    v -= 44 * Math.exp(-(((x - spikeAt) / 7) ** 2));
    d += `${x === 0 ? 'M' : 'L'}${x} ${(60 + v).toFixed(1)}`;
  }
  return d;
}
