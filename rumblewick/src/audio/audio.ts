import DATA from '../data/audio.json';
import LOOPS from './loops.json';
import { clamp } from '../core/math';

type Sfx = keyof typeof DATA.sfx;
export type TrackId = keyof typeof DATA.music;
interface Def { seconds: number; variants: number; volume: number; cap: number; gap: number; loop?: boolean }
interface Voice { name: string; src: AudioBufferSourceNode; gain: GainNode; end: number; vol: number }
/** Loop files repeat 0.1 s on both sides, so the loop window may start anywhere inside that margin. */
const PAD = 0.1, FAR = 42;
const defs = DATA.sfx as Record<string, Def>, loops = LOOPS as Record<string, number>;

/** Decides which sounds may start. Free of browser types so that tests can check it. */
export class VoiceLimiter {
  private live: { name: string; end: number; vol: number }[] = []; private last = new Map<string, number>();
  constructor(readonly max = DATA.voices) {}
  /** Returns whether the sound may play, and a voice to stop first when the mixer is full. */
  ask(name: string, now: number, seconds: number, vol: number): { ok: boolean; steal: number } {
    const d = defs[name]; this.live = this.live.filter((v) => v.end > now);
    if (now - (this.last.get(name) ?? -9) < d.gap || this.live.filter((v) => v.name === name).length >= d.cap) return { ok: false, steal: -1 };
    let steal = -1;
    if (this.live.length >= this.max) { let q = 0; this.live.forEach((v, i) => { if (v.vol < this.live[q].vol) q = i; }); if (this.live[q].vol >= vol) return { ok: false, steal: -1 }; steal = this.live[q].end; this.live.splice(q, 1); }
    this.last.set(name, now); this.live.push({ name, end: now + seconds, vol });
    return { ok: true, steal };
  }
  get count() { return this.live.length; }
}

/** Web Audio mixer: pooled effects with variations and pitch jitter, one looping music track, two volume buses. */
export class Sound {
  private ctx: AudioContext | null = null; private fxBus!: GainNode; private musicBus!: GainNode; private tone!: BiquadFilterNode;
  private buf = new Map<string, AudioBuffer>(); private voices: Voice[] = []; private limit = new VoiceLimiter(); private lastVar = new Map<string, number>();
  private wantTrack: TrackId | null = null; private track: { id: TrackId; src: AudioBufferSourceNode; gain: GainNode } | null = null; private loadingTrack = '';
  private slide: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private vol = { music: 0.6, sfx: 0.8 };
  /** Listener: where the hero stands and where the camera looks. */
  private lx = 0; private lz = 0; private yaw = 0;
  readonly stats = { played: 0, dropped: 0, failed: 0, peak: 0 };

  constructor() {
    // Browsers allow sound only after a key press or click.
    const wake = () => { this.start(); if (this.ctx?.state === 'running') for (const e of ['pointerdown', 'keydown']) removeEventListener(e, wake, true); };
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, true);
    addEventListener('visibilitychange', () => { if (this.ctx) void (document.hidden ? this.ctx.suspend() : this.ctx.resume()); });
  }
  private start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })), comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; comp.connect(c.destination);
      this.fxBus = c.createGain(); this.fxBus.connect(comp); this.musicBus = c.createGain(); this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 18000; this.musicBus.connect(this.tone); this.tone.connect(comp);
      this.volumes(this.vol.music, this.vol.sfx);
    } catch { this.ctx = null; return; } // no audio device: the game stays playable
    void Promise.all(Object.entries(defs).flatMap(([n, d]) => Array.from({ length: d.variants }, (_, i) => this.load(`${n}_${i + 1}`))));
    this.music(this.wantTrack);
  }
  private async load(name: string): Promise<AudioBuffer | null> {
    const have = this.buf.get(name); if (have) return have;
    try { const r = await fetch(`${import.meta.env.BASE_URL}audio/${name}.mp3`); if (!r.ok) throw 0; const b = await this.ctx!.decodeAudioData(await r.arrayBuffer()); this.buf.set(name, b); return b; } catch { this.stats.failed++; return null; }
  }
  volumes(music: number, sfx: number) {
    this.vol = { music, sfx }; if (!this.ctx) return;
    this.musicBus.gain.setTargetAtTime(music * music, this.ctx.currentTime, 0.04); this.fxBus.gain.setTargetAtTime(sfx * sfx * 1.3, this.ctx.currentTime, 0.02);
  }
  listen(x: number, z: number, yaw: number) { this.lx = x; this.lz = z; this.yaw = yaw; }

  /** Plays one effect. With `at`, it is panned and gets quieter with distance. */
  play(name: Sfx, o: { at?: [number, number]; gain?: number; rate?: number; jitter?: number } = {}) {
    const c = this.ctx, d = defs[name]; if (!c || c.state !== 'running' || !this.vol.sfx) return;
    let vol = d.volume * (o.gain ?? 1), pan = 0;
    if (o.at) { const dx = o.at[0] - this.lx, dz = o.at[1] - this.lz, q = Math.hypot(dx, dz); if (q > FAR) return; vol *= 1 / (1 + (q / 13) ** 2); pan = clamp(((-dx * Math.cos(this.yaw) + dz * Math.sin(this.yaw)) / Math.max(6, q)) * 0.7, -0.7, 0.7); }
    const j = o.jitter ?? 0.06, rate = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * j), now = c.currentTime;
    let k = 1 + Math.floor(Math.random() * d.variants); if (d.variants > 1 && k === this.lastVar.get(name)) k = (k % d.variants) + 1;
    const b = this.buf.get(`${name}_${k}`); if (!b) return;
    const a = this.limit.ask(name, now, b.duration / rate, vol); if (!a.ok) { this.stats.dropped++; return; }
    if (a.steal >= 0) { const v = this.voices.reduce<Voice | null>((p, x) => (!p || Math.abs(x.end - a.steal) < Math.abs(p.end - a.steal) ? x : p), null); if (v) { v.gain.gain.setTargetAtTime(0, now, 0.01); v.src.stop(now + 0.05); } }
    this.lastVar.set(name, k); this.stats.played++; this.stats.peak = Math.max(this.stats.peak, this.limit.count);
    const src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), v: Voice = { name, src, gain: g, end: now + b.duration / rate, vol };
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol; p.pan.value = pan; src.connect(g); g.connect(p); p.connect(this.fxBus); src.start();
    this.voices.push(v); src.onended = () => { this.voices = this.voices.filter((x) => x !== v); g.disconnect(); p.disconnect(); };
  }
  private loop(b: AudioBuffer, name: string, bus: AudioNode, gain: number, fade: number) {
    const c = this.ctx!, src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.loop = true; src.loopStart = PAD; src.loopEnd = Math.min(b.duration, PAD + loops[name]);
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(gain, c.currentTime + fade); src.connect(g); g.connect(bus); src.start(0, PAD); return { src, gain: g };
  }
  private fadeOut(v: { src: AudioBufferSourceNode; gain: GainNode }, s: number) { const t = this.ctx!.currentTime; v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, s / 3); v.src.stop(t + s * 1.6); v.src.onended = () => v.gain.disconnect(); }
  /** Slide loop: pitch and loudness follow the speed. Zero stops it. */
  slideAt(speed: number) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (speed <= 0) { if (this.slide) { this.fadeOut(this.slide, 0.12); this.slide = null; } return; }
    const b = this.buf.get('slide_1'); if (!b) return;
    this.slide ??= this.loop(b, 'slide_1', this.fxBus, 0, 0.01);
    this.slide.src.playbackRate.setTargetAtTime(clamp(0.6 + speed / 26, 0.6, 1.9), c.currentTime, 0.06); this.slide.gain.gain.setTargetAtTime(defs.slide.volume * clamp(speed / 18, 0.25, 1), c.currentTime, 0.05);
  }
  /** Cross-fades to a music track. Null fades to silence. */
  music(id: TrackId | null) {
    this.wantTrack = id; if (!this.ctx || this.track?.id === id || (id && this.loadingTrack === id)) return;
    if (!id) { if (this.track) this.fadeOut(this.track, 1.2); this.track = null; return; }
    this.loadingTrack = id;
    void this.load('music_' + id).then((b) => {
      if (this.loadingTrack === id) this.loadingTrack = '';
      if (!b || this.wantTrack !== id) return;
      if (this.track) this.fadeOut(this.track, 1.2);
      this.track = { id, ...this.loop(b, 'music_' + id, this.musicBus, DATA.music[id].volume, 0.8) };
      for (const k of this.buf.keys()) if (k.startsWith('music_') && k !== 'music_' + id && k !== 'music_menu') this.buf.delete(k); // decoded tracks are large
    });
  }
  /** Muffles the music while a menu covers the game. */
  muffle(on: boolean) { if (this.ctx) this.tone.frequency.setTargetAtTime(on ? 700 : 18000, this.ctx.currentTime, 0.12); }
  get playing() { return { ctx: this.ctx?.state ?? 'none', track: this.track?.id ?? null, slide: !!this.slide, voices: this.voices.length, loaded: this.buf.size, ...this.stats }; }
}
