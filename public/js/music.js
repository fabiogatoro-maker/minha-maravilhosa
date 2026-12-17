/* Trilhas sonoras originais sintetizadas no navegador (WebAudio)
   e reprodução de áudios enviados pelo usuário. */

export const MELODY_INFO = [
  { id: 'serenata', name: 'Serenata ao luar', desc: 'piano suave e cordas leves' },
  { id: 'eterno', name: 'Eterno', desc: 'uma melodia que abraça' },
  { id: 'luar', name: 'Luar', desc: 'caixinha de música' },
  { id: 'doce', name: 'Doce devaneio', desc: 'leve e aconchegante' },
];

const NOTE_INDEX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

function freq(note) {
  const m = /^([A-G]#?)(\d)$/.exec(note);
  if (!m) return 440;
  const midi = (Number(m[2]) + 1) * 12 + NOTE_INDEX[m[1]];
  return 440 * 2 ** ((midi - 69) / 12);
}

/* Melodias originais: [nota, duração em tempos] */
const SONGS = {
  serenata: {
    tempo: 70,
    notes: [
      ['E4', 1], ['G4', 1], ['B4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 2],
      ['D4', 1], ['F#4', 1], ['A4', 1.5], ['G4', 0.5], ['F#4', 1], ['D4', 2],
      ['E4', 1], ['G4', 1], ['B4', 1.5], ['D5', 0.5], ['C5', 1], ['B4', 2],
      ['A4', 1], ['G4', 1], ['E4', 2], [null, 1],
    ],
  },
  eterno: {
    tempo: 64,
    notes: [
      ['C4', 1], ['E4', 1], ['G4', 1], ['A4', 2], ['G4', 1], ['E4', 2],
      ['F4', 1], ['A4', 1], ['C5', 1.5], ['B4', 0.5], ['A4', 1], ['G4', 2],
      ['C5', 1], ['B4', 0.5], ['A4', 0.5], ['G4', 1], ['E4', 1], ['D4', 2],
      ['C4', 1], ['E4', 1], ['G4', 1], ['C5', 2], [null, 1.5],
    ],
  },
  luar: {
    tempo: 88,
    notes: [
      ['C5', 0.5], ['E5', 0.5], ['G5', 1], ['E5', 0.5], ['A5', 1], ['G5', 0.5],
      ['E5', 0.5], ['D5', 0.5], ['C5', 1], ['D5', 0.5], ['E5', 0.5], ['G5', 1],
      ['A5', 0.5], ['G5', 0.5], ['E5', 1], ['D5', 0.5], ['C5', 1.5], [null, 1],
    ],
  },
  doce: {
    tempo: 96,
    notes: [
      ['F4', 1], ['A4', 1], ['C5', 1], ['A4', 1], ['G4', 1], ['E4', 1], ['G4', 2],
      ['F4', 1], ['A4', 1], ['D5', 1], ['C5', 1], ['A4', 1], ['G4', 1], ['F4', 2],
      [null, 1],
    ],
  },
};

let ctx = null;
let master = null;
let timer = null;
let nodes = [];
let current = null;
const listeners = new Set();

function emit() {
  listeners.forEach((fn) => {
    try {
      fn(current ? { type: current.type, id: current.id } : null);
    } catch {
      /* ignora */
    }
  });
}

function ensureContext() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function scheduleSong(song) {
  const beat = 60 / song.tempo;
  let t = ctx.currentTime + 0.08;
  for (const [note, beats] of song.notes) {
    const duration = Math.max(0.12, beats * beat);
    if (note) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq(note);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration * 0.92);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + duration);
      nodes.push(osc);

      // eco suave uma oitava abaixo
      const bass = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.value = freq(note) / 2;
      bassGain.gain.setValueAtTime(0.0001, t);
      bassGain.gain.exponentialRampToValueAtTime(0.06, t + 0.06);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      bass.connect(bassGain);
      bassGain.connect(master);
      bass.start(t);
      bass.stop(t + duration);
      nodes.push(bass);
    }
    t += duration;
  }
  return t - ctx.currentTime;
}

function stopInternal() {
  if (timer) clearTimeout(timer);
  timer = null;
  for (const node of nodes) {
    try {
      node.stop();
    } catch {
      /* já parado */
    }
  }
  nodes = [];
  if (current?.audio) {
    current.audio.pause();
    current.audio.currentTime = 0;
    current.audio.src = '';
  }
  if (master) {
    try {
      master.disconnect();
    } catch {
      /* ignora */
    }
    master = null;
  }
  current = null;
}

export function playMelody(id) {
  if (!SONGS[id]) return;
  stopInternal();
  const context = ensureContext();
  if (!context) return;
  master = context.createGain();
  master.gain.value = 0.55;
  master.connect(context.destination);
  current = { type: 'melody', id };
  const loop = () => {
    if (!current || current.type !== 'melody' || current.id !== id) return;
    const duration = scheduleSong(SONGS[id]);
    timer = setTimeout(loop, Math.max(1200, duration * 1000));
  };
  loop();
  emit();
}

export function playAudioUrl(url, id = 'upload') {
  stopInternal();
  const audio = new Audio(url);
  audio.loop = true;
  audio.volume = 0.7;
  current = { type: 'audio', id, audio };
  audio.play().catch(() => {});
  emit();
}

export function stopMusic() {
  stopInternal();
  emit();
}

export function toggleMelody(id) {
  if (current?.type === 'melody' && current.id === id) stopMusic();
  else playMelody(id);
}

export function toggleAudio(url, id = 'upload') {
  if (current?.type === 'audio' && current.id === id) stopMusic();
  else playAudioUrl(url, id);
}

export function getCurrent() {
  return current ? { type: current.type, id: current.id } : null;
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
