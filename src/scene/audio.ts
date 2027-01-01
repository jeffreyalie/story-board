import { WeatherMode } from '../types/scene';

/**
 * 100% procedural Web Audio API metropolitan soundscape (no external MP3s).
 * Produces subtle distant city hum + wind + rain hiss, and exposes a MediaStream
 * destination so real-time video exports can include ambient audio when enabled.
 */
export class StreetAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private cityGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private enabled = false;

  private ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.masterGain = master;

    this.streamDest = ctx.createMediaStreamDestination();
    master.connect(this.streamDest);

    // Filtered pink-ish noise buffer (3 seconds looping)
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.85;
    }

    // Distant low city traffic rumble
    const citySrc = ctx.createBufferSource();
    citySrc.buffer = buffer;
    citySrc.loop = true;
    const cityFilter = ctx.createBiquadFilter();
    cityFilter.type = 'lowpass';
    cityFilter.frequency.value = 185;
    const cityGain = ctx.createGain();
    cityGain.gain.value = 0.28;
    citySrc.connect(cityFilter);
    cityFilter.connect(cityGain);
    cityGain.connect(master);
    citySrc.start();
    this.cityGain = cityGain;

    // Rain / wind soft high-mid shimmer
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1350;
    rainFilter.Q.value = 0.45;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.02;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this.rainGain = rainGain;
  }

  public setEnabled(on: boolean, weather: WeatherMode) {
    this.enabled = on;
    if (on) {
      this.ensureContext();
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
    }
    this.updateWeather(weather);
  }

  public updateWeather(weather: WeatherMode) {
    if (!this.ctx || !this.masterGain || !this.rainGain || !this.cityGain) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.enabled ? 0.35 : 0.0;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.25);

    const rainAmt = weather === 'rain' ? 0.42 : weather === 'snow' || weather === 'cloudy' ? 0.06 : 0.02;
    this.rainGain.gain.setTargetAtTime(rainAmt, now, 0.4);
    this.cityGain.gain.setTargetAtTime(weather === 'rain' ? 0.2 : 0.28, now, 0.4);
  }

  public getAudioTrack(): MediaStreamTrack | null {
    if (!this.enabled || !this.streamDest) return null;
    const tracks = this.streamDest.stream.getAudioTracks();
    return tracks[0] ?? null;
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
