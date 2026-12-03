/** (Ported from Ribbler Studio.) With no audio buffer the AudioContext still runs, so this is also the silent wall clock.
 *
 * The audio is the clock. While playing, time = AudioContext time since start + offset, so the
 * picture can never drift from the voice: every animation frame asks "where is the audio now?"
 * and draws exactly that frame. Paused, time is just a number we set (scrub, ?frame=, clicks).
 */
export class AudioClock {
  readonly ctx = new AudioContext();
  private buffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private startedAt = 0; // ctx.currentTime when playback (re)started
  private offset = 0; // media time at that moment
  playing = false;
  onEnded: () => void = () => {};

  duration: number;
  constructor(duration: number) {
    this.duration = duration;
  }

  async load(url: string) {
    this.buffer = await this.decode(url);
    this.duration = Math.max(this.duration, this.buffer.duration);
  }

  /** Decode an audio file at the context's sample rate (does not change what plays). */
  async decode(url: string): Promise<AudioBuffer> {
    const bytes = await (await fetch(url)).arrayBuffer();
    return this.ctx.decodeAudioData(bytes);
  }

  /** The buffer that currently plays (the voice track). */
  get track(): AudioBuffer | null {
    return this.buffer;
  }

  /** Swap the voice track (platform switch). Stops playback; keeps the position if it still fits. */
  setBuffer(buffer: AudioBuffer, duration = buffer.duration) {
    this.pause();
    this.buffer = buffer;
    this.duration = duration;
    this.offset = Math.min(this.offset, duration);
  }

  /** Current media time in seconds. */
  now(): number {
    if (!this.playing) return this.offset;
    return Math.min(this.duration, this.offset + (this.ctx.currentTime - this.startedAt));
  }

  /** AudioContext time at which media time `t` plays (valid while playing). For sample-accurate scheduling. */
  ctxTimeAt(t: number): number {
    return this.startedAt + (t - this.offset);
  }

  private starting: Promise<void> | null = null;

  /** Start playback. A second call while the first waits for the browser (autoplay policy) only retries resume(). */
  play(): Promise<void> {
    if (this.playing) return Promise.resolve();
    if (this.starting) {
      void this.ctx.resume(); // inside a user gesture this is what unblocks the pending start
      return this.starting;
    }
    const p: Promise<void> = this.start().finally(() => { if (this.starting === p) this.starting = null; });
    this.starting = p;
    return p;
  }

  private startToken = 0;
  private async start() {
    const token = ++this.startToken;
    if (this.offset >= this.duration - 0.01) this.offset = 0;
    await this.ctx.resume();
    if (this.playing || token !== this.startToken) return; // paused while the browser held the start back
    if (this.buffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffer;
      src.connect(this.ctx.destination);
      src.onended = () => {
        if (this.source !== src) return; // stopped by pause/seek, not by reaching the end
        this.offset = this.duration;
        this.playing = false;
        this.source = null;
        this.onEnded();
      };
      src.start(0, this.offset);
      this.source = src;
    }
    this.startedAt = this.ctx.currentTime;
    this.playing = true;
  }

  pause() {
    this.startToken++; // a start still waiting on resume() must not begin after this
    this.starting = null;
    if (!this.playing) return;
    this.offset = this.now();
    this.playing = false;
    this.stopSource();
  }

  seek(seconds: number) {
    const wasPlaying = this.playing;
    if (wasPlaying) this.pause();
    this.offset = Math.max(0, Math.min(this.duration, seconds));
    if (wasPlaying) void this.play();
  }

  private stopSource() {
    const src = this.source;
    this.source = null;
    try {
      src?.stop();
    } catch {
      /* already stopped */
    }
  }
}
