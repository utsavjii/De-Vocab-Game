import { SoundEffectType } from "../types";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private volume: number = 0.5;
  private currentAmbientNode: EnvelopeSynth | null = null;
  private ambientType: SoundEffectType | null = null;

  constructor() {
    // Lazy load or load on interaction
    this.isMuted = localStorage.getItem("game_muted") === "true";
    const storedVol = localStorage.getItem("game_volume");
    if (storedVol !== null) {
      this.volume = parseFloat(storedVol);
    }
  }

  private initContext() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    localStorage.setItem("game_muted", String(this.isMuted));
    if (this.isMuted) {
      this.stopAmbient();
    } else if (this.ambientType) {
      this.playAmbient(this.ambientType);
    }
    return this.isMuted;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    localStorage.setItem("game_volume", String(this.volume));
    if (this.currentAmbientNode) {
      this.currentAmbientNode.setVolume(this.volume);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public playSound(type: SoundEffectType) {
    this.initContext();
    if (this.isMuted || !this.ctx) return;

    try {
      switch (type) {
        case SoundEffectType.CLICK:
          this.synthClick();
          break;
        case SoundEffectType.SHOOT:
          this.synthShoot();
          break;
        case SoundEffectType.HIT_CORRECT:
          this.synthCorrectHit();
          break;
        case SoundEffectType.HIT_WRONG:
          this.synthWrongHit();
          break;
        case SoundEffectType.GROWL:
          this.synthGrowl(200, 0.3);
          break;
        case SoundEffectType.BOSS_ROAR:
          this.synthGrowl(120, 0.6, true);
          break;
        case SoundEffectType.THUNDER:
          this.synthThunder();
          break;
        case SoundEffectType.VICTORY:
          this.synthVictory();
          break;
        case SoundEffectType.DEFEAT:
          this.synthDefeat();
          break;
        case SoundEffectType.LEVEL_UP:
          this.synthLevelUp();
          break;
        default:
          break;
      }
    } catch (e) {
      console.warn("Audio synthesis error:", e);
    }
  }

  public playAmbient(type: SoundEffectType) {
    this.ambientType = type;
    this.initContext();
    if (this.isMuted || !this.ctx) return;

    if (this.currentAmbientNode) {
      this.currentAmbientNode.stop();
    }

    const node = new EnvelopeSynth(this.ctx, type, this.volume);
    this.currentAmbientNode = node;
    node.start();
  }

  public stopAmbient() {
    if (this.currentAmbientNode) {
      this.currentAmbientNode.stop();
      this.currentAmbientNode = null;
    }
  }

  // Synthesizers
  private synthClick() {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(600, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.08);

    gain.gain.setValueAtTime(this.volume * 0.15, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  }

  private synthShoot() {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(this.volume * 0.2, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  }

  private synthCorrectHit() {
    const ctx = this.ctx!;
    // Play a rewarding spooky major chord (magical, sparkling)
    const playNote = (freq: number, delay: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      
      gain.gain.setValueAtTime(0, ctx.currentTime + delay);
      gain.gain.linearRampToValueAtTime(this.volume * 0.25, ctx.currentTime + delay + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.6);
    };

    // Reward progression: C5 -> E5 -> G5 -> C6
    playNote(523.25, 0);     // C5
    playNote(659.25, 0.06);  // E5
    playNote(783.99, 0.12);  // G5
    playNote(1046.50, 0.18); // C6
  }

  private synthWrongHit() {
    const ctx = this.ctx!;
    // A disharmonious, crushing explosion noise
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(150, ctx.currentTime);
    osc1.frequency.linearRampToValueAtTime(45, ctx.currentTime + 0.45);

    osc2.type = "square";
    osc2.frequency.setValueAtTime(125, ctx.currentTime);
    osc2.frequency.linearRampToValueAtTime(32, ctx.currentTime + 0.45);

    gain.gain.setValueAtTime(this.volume * 0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(ctx.currentTime + 0.45);
    osc2.stop(ctx.currentTime + 0.45);
  }

  private synthGrowl(baseFreq: number, duration: number, isVibrato: boolean = false) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(baseFreq - 60, ctx.currentTime + duration);

    if (isVibrato) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(15, ctx.currentTime);
      lfoGain.gain.setValueAtTime(12, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start();
      lfo.stop(ctx.currentTime + duration);
    }

    gain.gain.setValueAtTime(this.volume * 0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  private synthThunder() {
    const ctx = this.ctx!;
    // Synthesize lightning crash using noise filters
    const bufferSize = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Generate white noise
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // Filter to shape into low explosion roar
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(800, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 1.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.volume * 0.5, ctx.currentTime);
    gain.gain.setValueAtTime(this.volume * 0.1, ctx.currentTime + 0.05); // immediate dip after initial strike
    gain.gain.linearRampToValueAtTime(this.volume * 0.4, ctx.currentTime + 0.15); // bounce back
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start();
    noise.stop(ctx.currentTime + 1.5);
  }

  private synthVictory() {
    const ctx = this.ctx!;
    const notes = [392.00, 523.25, 659.25, 783.99, 1046.50]; // G4 -> C5 -> E5 -> G5 -> C6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);
      gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.08);
      gain.gain.linearRampToValueAtTime(this.volume * 0.2, ctx.currentTime + idx * 0.08 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.08);
      osc.stop(ctx.currentTime + idx * 0.08 + 0.4);
    });
  }

  private synthDefeat() {
    const ctx = this.ctx!;
    // Descending creepy progression
    const notes = [349.23, 311.13, 277.18, 246.94]; // F4, Eb4, C#4, B3 (Spooky dimished)
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.15);
      gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.15);
      gain.gain.linearRampToValueAtTime(this.volume * 0.25, ctx.currentTime + idx * 0.15 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.15 + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.15);
      osc.stop(ctx.currentTime + idx * 0.15 + 0.65);
    });
  }

  private synthLevelUp() {
    const ctx = this.ctx!;
    // Dynamic cinematic scale
    const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.07);
      gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.07);
      gain.gain.linearRampToValueAtTime(this.volume * 0.2, ctx.currentTime + idx * 0.07 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.07 + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.07);
      osc.stop(ctx.currentTime + idx * 0.07 + 0.3);
    });
  }
}

// Spooky ongoing sound generator using custom synthesis
class EnvelopeSynth {
  private ctx: AudioContext;
  private type: SoundEffectType;
  private volume: number;
  private oscillators: OscillatorNode[] = [];
  private gainNode: GainNode | null = null;
  private intervalId: any = null;

  constructor(ctx: AudioContext, type: SoundEffectType, volume: number) {
    this.ctx = ctx;
    this.type = type;
    this.volume = volume;
  }

  public setVolume(vol: number) {
    this.volume = vol;
    if (this.gainNode) {
      this.gainNode.gain.setValueAtTime(this.volume * 0.15, this.ctx.currentTime);
    }
  }

  public start() {
    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.setValueAtTime(this.volume * 0.15, this.ctx.currentTime);
    this.gainNode.connect(this.ctx.destination);

    if (this.type === SoundEffectType.AMBIENT_LOBBY) {
      // 1. Terrifying low-frequency dissonant pad chord drone
      // Combining A1 (55Hz), Eb2 (77.78Hz - Tritone), Bb2 (116.54Hz), and extremely unstable sliding notes
      const freqs = [38.89, 77.78, 116.54, 155.56]; // Eb1, Eb2, Bb2, Eb3 (Deep demonic scale)
      freqs.forEach((f, index) => {
        const osc = this.ctx.createOscillator();
        // Use triangle for a heavier, warmer, more analog horror undertone
        osc.type = index % 2 === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, this.ctx.currentTime);
        
        // Pitch drift to make it sound unstable / haunted (eerie tape flutter)
        const drift = this.ctx.createOscillator();
        const driftGain = this.ctx.createGain();
        drift.frequency.setValueAtTime(0.08 + index * 0.04, this.ctx.currentTime);
        driftGain.gain.setValueAtTime(3 + index * 2, this.ctx.currentTime);
        drift.connect(driftGain);
        driftGain.connect(osc.frequency);

        osc.connect(this.gainNode!);
        osc.start();
        drift.start();
        
        this.oscillators.push(osc);
        this.oscillators.push(drift);
      });

      // Eerie high ghostly crying sound that sweeps slowly
      const ghostOsc = this.ctx.createOscillator();
      const ghostGain = this.ctx.createGain();
      ghostOsc.type = "sine";
      ghostOsc.frequency.setValueAtTime(500, this.ctx.currentTime);
      
      // Giant LFO causing the ghost to wail up and down
      const ghostLFO = this.ctx.createOscillator();
      const ghostLFOGain = this.ctx.createGain();
      ghostLFO.frequency.setValueAtTime(0.05, this.ctx.currentTime); // Every 20 seconds
      ghostLFOGain.gain.setValueAtTime(150, this.ctx.currentTime);
      ghostLFO.connect(ghostLFOGain);
      ghostLFOGain.connect(ghostOsc.frequency);

      ghostGain.gain.setValueAtTime(this.volume * 0.03, this.ctx.currentTime);
      
      ghostOsc.connect(ghostGain);
      ghostGain.connect(this.ctx.destination);
      ghostOsc.start();
      ghostLFO.start();

      this.oscillators.push(ghostOsc);
      this.oscillators.push(ghostLFO);
    } else if (this.type === SoundEffectType.AMBIENT_LEVEL) {
      // 2. High anxiety level atmosphere (heavy heavy heartbeat + eerie cold wind whispers)
      const pulseFunc = () => {
        if (!this.gainNode) return;
        const osc = this.ctx.createOscillator();
        const localGain = this.ctx.createGain();
        osc.type = "sine";
        // Heavy, muffled direct blow to the heart (35Hz)
        osc.frequency.setValueAtTime(38, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(5, this.ctx.currentTime + 0.35);

        // Heavy low end thump volume
        localGain.gain.setValueAtTime(this.volume * 0.45, this.ctx.currentTime);
        localGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.35);

        osc.connect(localGain);
        localGain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.35);

        // Echoing hollow secondary thud (simulating internal body panic)
        setTimeout(() => {
          if (!this.gainNode) return;
          const osc2 = this.ctx.createOscillator();
          const localGain2 = this.ctx.createGain();
          osc2.type = "sine";
          osc2.frequency.setValueAtTime(34, this.ctx.currentTime);
          osc2.frequency.exponentialRampToValueAtTime(5, this.ctx.currentTime + 0.35);

          localGain2.gain.setValueAtTime(this.volume * 0.35, this.ctx.currentTime);
          localGain2.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.35);

          osc2.connect(localGain2);
          localGain2.connect(this.ctx.destination);
          osc2.start();
          osc2.stop(this.ctx.currentTime + 0.35);
        }, 180);
      };

      pulseFunc();
      this.intervalId = setInterval(pulseFunc, 1500); // Slower, heavier rhythmic drag

      // Distant weeping wind pads in background
      const lowDrone = this.ctx.createOscillator();
      lowDrone.type = "triangle";
      lowDrone.frequency.value = 65; // lower tension drone
      
      const windLFO = this.ctx.createOscillator();
      const windLFOGain = this.ctx.createGain();
      windLFO.frequency.value = 0.04; // Slow 25s cold sweep
      windLFOGain.gain.value = 8;
      windLFO.connect(windLFOGain);
      windLFOGain.connect(lowDrone.frequency);

      // Lowpass filter to make it sound distant, dark and dusty
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 180;

      lowDrone.connect(filter);
      filter.connect(this.gainNode);
      lowDrone.start();
      windLFO.start();
      this.oscillators.push(lowDrone);
      this.oscillators.push(windLFO);

      // High-register slow metallic resonance ring ("Singing corpse bell") every 9 seconds
      const playBells = () => {
        if (!this.gainNode) return;
        const bellOsc = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bellOsc.type = "sine";
        // Dissonant metallic ring frequency pairs
        bellOsc.frequency.setValueAtTime(880 + Math.random() * 200, this.ctx.currentTime);
        
        bellGain.gain.setValueAtTime(0, this.ctx.currentTime);
        bellGain.gain.linearRampToValueAtTime(this.volume * 0.05, this.ctx.currentTime + 0.5);
        bellGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 5.0);
        
        bellOsc.connect(bellGain);
        bellGain.connect(this.ctx.destination);
        bellOsc.start();
        bellOsc.stop(this.ctx.currentTime + 5.5);
      };
      
      // Start bell interval
      const bellInterval = setInterval(playBells, 9000);
      // Hacky way to store interval to clear it on stop
      (this as any).bellIntervalId = bellInterval;

    } else if (this.type === SoundEffectType.AMBIENT_BOSS) {
      // 3. Cinematic Orchestral Hellfire Battle Tension Loop
      // Fast pounding industrial distress siren & rapid panic-induced heartbeats
      const bassOsc = this.ctx.createOscillator();
      const waveOsc = this.ctx.createOscillator();
      const waveGain = this.ctx.createGain();

      bassOsc.type = "sawtooth";
      bassOsc.frequency.setValueAtTime(55, this.ctx.currentTime); // Low A

      // Rapid pitch modulation trill to sound like a warning klaxon
      waveOsc.frequency.setValueAtTime(14, this.ctx.currentTime); // Frantic modulation speed
      waveGain.gain.setValueAtTime(12, this.ctx.currentTime);
      waveOsc.connect(waveGain);
      waveGain.connect(bassOsc.frequency);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 250; // low growl

      bassOsc.connect(filter);
      filter.connect(this.gainNode);
      bassOsc.start();
      waveOsc.start();

      this.oscillators.push(bassOsc);
      this.oscillators.push(waveOsc);

      // Fast tension rhythmic nightmare generator
      const playStep = () => {
        if (!this.gainNode) return;
        const noteOsc1 = this.ctx.createOscillator();
        const noteOsc2 = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        
        noteOsc1.type = "sawtooth";
        noteOsc2.type = "triangle";
        
        // Devil's Tritone Interval Pairs (D3 & Ab3, or G3 & C#4)
        const roots = [146.83, 196.00]; // D3, G3
        const tritones = [207.65, 277.18]; // Ab3, C#4
        const idx = Math.floor(Math.random() * roots.length);
        
        noteOsc1.frequency.setValueAtTime(roots[idx], this.ctx.currentTime);
        noteOsc2.frequency.setValueAtTime(tritones[idx], this.ctx.currentTime);

        const localFilter = this.ctx.createBiquadFilter();
        localFilter.type = "lowpass";
        localFilter.frequency.value = 350;

        noteGain.gain.setValueAtTime(this.volume * 0.16, this.ctx.currentTime);
        noteGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.16);

        noteOsc1.connect(localFilter);
        noteOsc2.connect(localFilter);
        localFilter.connect(noteGain);
        noteGain.connect(this.ctx.destination);
        
        noteOsc1.start();
        noteOsc2.start();
        noteOsc1.stop(this.ctx.currentTime + 0.18);
        noteOsc2.stop(this.ctx.currentTime + 0.18);
      };

      this.intervalId = setInterval(playStep, 170); // Accelerated frantic tempo
    }
  }

  public stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if ((this as any).bellIntervalId) {
      clearInterval((this as any).bellIntervalId);
      (this as any).bellIntervalId = null;
    }
    this.oscillators.forEach(osc => {
      try {
        osc.stop();
      } catch (e) {}
    });
    this.oscillators = [];
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
  }
}

export const gameAudio = new SoundEngine();
