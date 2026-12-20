# Demo soundtrack

- **Track:** "Pop Track 03" by Lily J
- **Source:** Mixkit, music ID 729 — https://mixkit.co/free-stock-music/pop-track-03-729/
- **File:** `mixkit-729-pop-track-03.mp3` (320 kbps MP3, 44.1 kHz stereo, 1:37)
- **License:** Mixkit Stock Music Free License — https://mixkit.co/license/#musicFree
  - Free for commercial and non-commercial online use (YouTube, social posts, websites, online ads, podcasts, education).
  - Editing and cutting are allowed. No attribution is required.
  - Not for CDs/DVDs, TV or radio broadcast, video games, or reselling the music on its own.
- **Tags on Mixkit:** Electronic, Corporate Music, Playful, Positive, Bass, Drums, Melodic, Technology.
- **Tempo:** 108.75 BPM (measured from the kick pattern; beat = 0.55172 s, bar = 2.2069 s).

## Edit used in the demo

`node video/audio.cjs` builds `video/build/pop-track-03-30s.wav` (48 kHz, 24-bit stereo, 30.000 s):

- Cut from 4.445 s, just before the first downbeat of the main groove (after the 4 s intro).
- Gain −3.7 dB, which brings the cut to about −14 LUFS integrated.
- 8 ms fade-in to remove the cut click.
- Fade-out from 28.704 s (bar 14 downbeat) to 30.000 s.

The 30 s edit is 13 full bars plus a 1.296 s fade tail. All video cuts and clicks sit on the 108.75 BPM grid (beat = 0.55172 s, first beat at 0.014 s).
