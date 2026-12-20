// Builds the 30 s demo soundtrack from the licensed Mixkit track.
//
// Source: "Pop Track 03" by Lily J (Mixkit music ID 729)
// https://mixkit.co/free-stock-music/pop-track-03-729/
// License: Mixkit Stock Music Free License (https://mixkit.co/license/#musicFree)
//
// Edit: the main groove starts at 4.445 s in the source (108.75 BPM, bar 1
// on the beat). The cut takes 30.000 s from there, lowers the level to about
// -14 LUFS, adds a short fade-in and fades out over the last bar.
//
// Usage: node video/audio.cjs
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const runtime = require('./runtime.cjs');

const SRC = path.join(__dirname, 'audio', 'mixkit-729-pop-track-03.mp3');
const OUT = path.join(__dirname, 'build', 'pop-track-03-30s.wav');
let FFMPEG;
try {
  FFMPEG = runtime.requireFfmpeg();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const START = 4.445; // s, first downbeat of the main groove
const DURATION = 30.0; // s
const GAIN_DB = -3.7; // brings the cut to about -14 LUFS
const FADE_IN = 0.008; // s, removes the cut click
const FADE_OUT_START = 28.704; // s, bar 14 downbeat (108.75 BPM)
const FADE_OUT = 1.296; // s, to the end

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const filter = [
  `atrim=start=${START}:duration=${DURATION}`,
  'asetpts=PTS-STARTPTS',
  `volume=${GAIN_DB}dB`,
  `afade=t=in:st=0:d=${FADE_IN}`,
  `afade=t=out:st=${FADE_OUT_START}:d=${FADE_OUT}:curve=qsin`,
].join(',');
execFileSync(
  FFMPEG,
  ['-hide_banner', '-loglevel', 'error', '-y', '-i', SRC, '-af', filter, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', OUT],
  { stdio: 'inherit' }
);
console.log('wrote', path.relative(process.cwd(), OUT));
