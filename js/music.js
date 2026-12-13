// ============================================================
// 🎵 纯前端八音盒圣诞音乐合成器（无需外部音频，微信里稳定播放）
// 旋律：We Wish You a Merry Christmas + Silent Night 片段
// ============================================================

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
  C6: 1046.50,
};

// [音符, 拍数]
const MELODY = [
  // We Wish You a Merry Christmas
  ["D4", 1], ["G4", 1], ["G4", 0.5], ["A4", 0.5], ["G4", 0.5], ["F4", 0.5],
  ["E4", 1], ["E4", 1], ["E4", 1],
  ["A4", 1], ["A4", 0.5], ["B4", 0.5], ["A4", 0.5], ["G4", 0.5],
  ["F4", 1], ["D4", 1], ["D4", 1],
  ["B4", 1], ["B4", 0.5], ["C5", 0.5], ["B4", 0.5], ["A4", 0.5],
  ["G4", 1], ["E4", 1], ["D4", 0.5], ["D4", 0.5],
  ["E4", 1], ["A4", 1], ["F4", 1], ["G4", 2], [null, 1],

  // Silent Night (gentle bridge)
  ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 2.5], [null, 0.5],
  ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 2.5], [null, 0.5],
  ["D5", 2], ["D5", 1], ["B4", 2.5], [null, 0.5],
  ["C5", 2], ["C5", 1], ["G4", 2.5], [null, 0.5],
  ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1],
  ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 2.5], [null, 1.5],
];

export class ChristmasMusicBox {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.timer = null;
    this.noteIndex = 0;
    this.tempoMs = 430;
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  start() {
    if (this.isPlaying) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    this.isPlaying = true;
    this._scheduleNext();
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  _scheduleNext() {
    if (!this.isPlaying) return;
    const [note, beats] = MELODY[this.noteIndex];
    this.noteIndex = (this.noteIndex + 1) % MELODY.length;

    if (note && NOTE_FREQ[note]) {
      this._playBell(NOTE_FREQ[note], beats * (this.tempoMs / 1000));
    }

    this.timer = setTimeout(() => {
      this._scheduleNext();
    }, beats * this.tempoMs);
  }

  _playBell(freq, duration) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 主音 + 八度泛音，模拟温暖八音盒音色
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const gain2 = this.ctx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(1.2, duration * 2.1));

    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.exponentialRampToValueAtTime(0.025, now + 0.015);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    osc1.connect(gain);
    osc2.connect(gain2);
    gain2.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start(now);
    osc2.start(now);
    const stopAt = now + Math.max(1.4, duration * 2.2);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }
}
