(function (global) {
  'use strict';

  const NOISE_SECONDS = 2;
  const SILENT_GAIN = 0.0001;

  class BowlingAudio {
    constructor() {
      this.context = null;
      this.output = null;
      this.noise = null;
      this.rolling = null;
      this.activeSources = new Set();
    }

    unlock() {
      const AudioContext = global.AudioContext || global.webkitAudioContext;
      if (!AudioContext) return;
      try {
        if (!this.context || this.context.state === 'closed') {
          const context = new AudioContext();
          const compressor = context.createDynamicsCompressor();
          compressor.threshold.value = -16;
          compressor.ratio.value = 3;
          const output = context.createGain();
          output.gain.value = 0.65;
          output.connect(compressor).connect(context.destination);

          const noise = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
          const samples = noise.getChannelData(0);
          for (let index = 0; index < samples.length; index++) {
            const time = index / context.sampleRate;
            const texture = 0.83 + 0.12 * Math.sin(time * Math.PI * 22) + 0.05 * Math.sin(time * Math.PI * 34);
            samples[index] = (Math.random() * 2 - 1) * texture;
          }
          this.context = context;
          this.output = output;
          this.noise = noise;
        }
        if (this.context.state !== 'running') this.context.resume().catch(() => {});
      } catch {
        // Keep the game playable on devices or embedded pages without Web Audio.
      }
    }

    land() {
      if (!this.context || this.context.state === 'closed') return;
      const time = this.context.currentTime;
      this._tone(time, 145, 73, 0.39, 0.19);
      this._tone(time + 0.008, 292, 224, 0.10, 0.085);
      this._noiseBurst(time, 570, 0.75, 0.36, 0.105);
    }

    startRoll() {
      if (!this.context || this.context.state === 'closed' || this.rolling) return;
      const context = this.context;
      const time = context.currentTime;
      const source = context.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;

      const body = context.createBiquadFilter();
      body.type = 'bandpass';
      body.frequency.value = 146;
      body.Q.value = 0.78;
      const tread = context.createBiquadFilter();
      tread.type = 'bandpass';
      tread.frequency.value = 405;
      tread.Q.value = 0.9;
      const treadLevel = context.createGain();
      treadLevel.gain.value = 0.25;
      const gain = context.createGain();
      gain.gain.setValueAtTime(SILENT_GAIN, time);
      gain.gain.linearRampToValueAtTime(0.60, time + 0.09);
      source.connect(body).connect(gain);
      source.connect(tread).connect(treadLevel).connect(gain);
      gain.connect(this.output);

      this.rolling = { source, gain };
      this._track(source, [body, tread, treadLevel, gain]);
      source.start(time);
    }

    stopRoll() {
      if (!this.rolling) return;
      const { source, gain } = this.rolling;
      this.rolling = null;
      const time = this.context.currentTime;
      gain.gain.cancelScheduledValues(time);
      gain.gain.setTargetAtTime(0, time, 0.022);
      source.stop(time + 0.12);
    }

    pins(count = 1) {
      if (!this.context || this.context.state === 'closed' || !Number.isFinite(count) || count < 1) return;
      const clacks = Math.min(5, Math.ceil(count));
      const time = this.context.currentTime;
      for (let index = 0; index < clacks; index++) {
        const hitTime = time + index * 0.036 + Math.random() * 0.009;
        const pitch = 275 + Math.random() * 210;
        const strength = 1 - index * 0.095;
        this._noiseBurst(hitTime, 950 + Math.random() * 1300, 1.0, 0.68 * strength, 0.067 + Math.random() * 0.035);
        this._tone(hitTime, pitch, pitch * 0.83, 0.19 * strength, 0.057);
      }
    }

    pinsetterSweep() {
      if (!this.context || this.context.state === 'closed') return;
      const time = this.context.currentTime;
      this._tone(time, 108, 76, 0.12, 0.28);
      this._noiseBurst(time + 0.03, 340, 1.4, 0.14, 0.24);
    }

    pinsetterDrop() {
      if (!this.context || this.context.state === 'closed') return;
      const time = this.context.currentTime;
      for (let i = 0; i < 3; i++) {
        const hitTime = time + i * 0.018;
        this._noiseBurst(hitTime, 740 + i * 160, 1.2, 0.16 * (1 - i * 0.22), 0.045);
        this._tone(hitTime, 220 + i * 28, 165, 0.09 * (1 - i * 0.2), 0.042);
      }
    }

    celebrate(kind) {
      if (!this.context || this.context.state === 'closed') return;
      const time = this.context.currentTime;
      const notes = kind === 'strike'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'spare'
          ? [440, 554.37, 659.25]
          : [];
      for (let i = 0; i < notes.length; i++) {
        const t = time + i * 0.065;
        this._tone(t, notes[i], notes[i] * 1.01, 0.11, 0.18);
      }
    }

    stop() {
      this.rolling = null;
      for (const source of this.activeSources) source.stop();
    }

    _track(source, nodes) {
      this.activeSources.add(source);
      source.onended = () => {
        this.activeSources.delete(source);
        source.disconnect();
        for (const node of nodes) node.disconnect();
      };
    }

    _envelope(time, volume, duration) {
      const node = this.context.createGain();
      node.gain.setValueAtTime(SILENT_GAIN, time);
      node.gain.linearRampToValueAtTime(volume, time + 0.003);
      node.gain.exponentialRampToValueAtTime(SILENT_GAIN, time + duration);
      node.connect(this.output);
      return node;
    }

    _tone(time, startFrequency, endFrequency, volume, duration) {
      const oscillator = this.context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(startFrequency, time);
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
      const envelope = this._envelope(time, volume, duration);
      oscillator.connect(envelope);
      this._track(oscillator, [envelope]);
      oscillator.start(time);
      oscillator.stop(time + duration + 0.01);
    }

    _noiseBurst(time, frequency, resonance, volume, duration) {
      const source = this.context.createBufferSource();
      source.buffer = this.noise;
      const filter = this.context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      filter.Q.value = resonance;
      const envelope = this._envelope(time, volume, duration);
      source.connect(filter).connect(envelope);
      this._track(source, [filter, envelope]);
      source.start(time, Math.random() * 0.9);
      source.stop(time + duration + 0.01);
    }
  }

  global.PonyvilleBowlingAudio = { BowlingAudio };
})(window);
