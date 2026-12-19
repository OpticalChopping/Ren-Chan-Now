#!/usr/bin/env python3
"""Synthesize original demo BGM / SFX WAV files for StageLab."""
from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "public" / "demo"
SR = 32000
OUT: dict[str, float] = {}


def write_wav(rel: str, samples: list[float], sr: int = SR) -> float:
    p = DEMO / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    peak = max(1.0, max(abs(s) for s in samples))
    data = bytearray()
    for s in samples:
        v = max(-1.0, min(1.0, s / peak * 0.86))
        data += struct.pack("<h", int(v * 32767))
    with wave.open(str(p), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(sr)
        f.writeframes(bytes(data))
    dur = len(samples) / sr
    OUT[rel] = round(dur, 3)
    return dur


def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def bgm_after_school() -> None:
    bpm = 88
    beat = 60 / bpm
    bars = 8
    total = beat * 4 * bars
    n = int(total * SR)
    out = [0.0] * n
    chords = [[53, 57, 60, 64], [48, 55, 60, 64], [50, 57, 60, 65], [46, 53, 57, 62]]
    melody = [72, 69, 72, 76, 74, 72, 69, 67, 69, 72, 74, 77, 76, 72, 74, 72]

    def piano(freq: float, dur: float, amp: float) -> list[float]:
        m = int(dur * SR)
        res = []
        for i in range(m):
            t = i / SR
            env = min(1.0, t / 0.014) * math.exp(-t * 2.0)
            env *= min(1.0, max(0.0, (dur - t) / 0.12))
            v = (
                math.sin(2 * math.pi * freq * t)
                + 0.32 * math.sin(2 * math.pi * freq * 2 * t) * math.exp(-t * 3)
                + 0.14 * math.sin(2 * math.pi * freq * 3 * t) * math.exp(-t * 5)
            )
            res.append(v * env * amp)
        return res

    def add(samples: list[float], dest: list[float], start: int, gain: float = 1.0) -> None:
        for i, s in enumerate(samples):
            idx = start + i
            if 0 <= idx < len(dest):
                dest[idx] += s * gain

    for bar in range(bars):
        chord = chords[bar % len(chords)]
        t0 = bar * 4 * beat
        pad_len = int(4 * beat * SR)
        if pad_len + int(t0 * SR) > n:
            pad_len = n - int(t0 * SR)
        for k in range(pad_len):
            t = k / SR
            env = min(1.0, t / 0.5) * min(1.0, max(0.0, (pad_len / SR - t) / 0.5))
            v = 0.0
            for note in chord:
                f = midi(note + 12)
                v += math.sin(2 * math.pi * f * t + 0.3 * math.sin(2 * math.pi * 0.21 * t))
            out[int(t0 * SR) + k] += v * env * 0.032
        add(piano(midi(chord[0] - 12), beat * 3.4, 0.35), out, int(t0 * SR), 0.55)
        pattern = [0, 1, 2, 3, 2, 1, 2, 3]
        for j, pidx in enumerate(pattern):
            note = chord[pidx] + 12 + (12 if j % 4 == 2 else 0)
            ts = t0 + j * beat / 2
            add(piano(midi(note), beat * 1.4, 0.2), out, int(ts * SR), 0.5 + (0.08 if j % 2 == 0 else 0))
        if bar % 2 == 1:
            mbase = (bar // 2) * 4
            for j in range(4):
                note = melody[(mbase + j) % len(melody)]
                add(piano(midi(note), beat * 1.8, 0.23), out, int((t0 + j * beat) * SR), 0.75)
    rnd = random.Random(8)
    lp = 0.0
    for i in range(n):
        lp = lp * 0.86 + rnd.uniform(-1, 1) * 0.14
        out[i] += lp * 0.015
    # short fades to avoid click on loop boundary
    fade = int(0.03 * SR)
    for i in range(fade):
        g = i / fade
        out[i] *= g
        out[n - 1 - i] *= g
    write_wav("bgm/after_school.wav", out)


def bgm_night_rain() -> None:
    dur = 16.0
    n = int(dur * SR)
    out = [0.0] * n
    rnd = random.Random(51)
    chords = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]]
    seg = dur / 4
    for idx, ch in enumerate(chords):
        start = int(idx * seg * SR)
        length = min(int(seg * SR), n - start)
        for k in range(length):
            t = k / SR
            global_t = idx * seg + t
            env = min(1.0, t / 0.8) * min(1.0, max(0.0, (seg - t) / 0.8))
            v = 0.0
            for j, note in enumerate(ch):
                f = midi(note)
                detune = 1 + 0.0015 * math.sin(global_t * 0.4 + j)
                v += math.sin(2 * math.pi * f * detune * global_t) * (0.7 if j == 0 else 0.42)
                v += 0.1 * math.sin(2 * math.pi * f * 2 * global_t + j)
            out[start + k] += v * env * 0.048
    lp = 0.0
    lp2 = 0.0
    for i in range(n):
        white = rnd.uniform(-1, 1)
        lp = lp * 0.72 + white * 0.28
        lp2 = lp2 * 0.94 + lp * 0.06
        out[i] += lp2 * 0.26 + lp * 0.035
    for _ in range(140):
        t = rnd.uniform(0, dur)
        f = rnd.uniform(1600, 3600)
        amp = rnd.uniform(0.015, 0.05)
        m = int(0.09 * SR)
        st = int(t * SR)
        for k in range(m):
            if st + k >= n:
                break
            env = math.exp(-k / SR * 42)
            out[st + k] += math.sin(2 * math.pi * f * k / SR) * env * amp

    def soft(freq: float, dur_s: float, amp: float) -> list[float]:
        m = int(dur_s * SR)
        return [
            math.sin(2 * math.pi * freq * i / SR)
            * math.exp(-i / SR * 1.5)
            * math.sin(min(1, i / SR / 0.02) * math.pi / 2)
            * amp
            for i in range(m)
        ]

    for t, note, amp in [(2.0, 72, 0.14), (6.4, 69, 0.12), (10.6, 76, 0.12), (13.2, 74, 0.1)]:
        s = soft(midi(note), 3.0, amp)
        st = int(t * SR)
        for i, val in enumerate(s):
            if st + i < n:
                out[st + i] += val
    fade = int(0.5 * SR)
    for i in range(fade):
        g = i / fade
        out[i] *= g
        out[n - 1 - i] *= g
    write_wav("bgm/night_rain.wav", out)


def sfx_chime() -> None:
    dur = 2.4
    n = int(dur * SR)
    out = [0.0] * n
    for j, (note, start) in enumerate([(84, 0.0), (88, 0.13), (91, 0.26), (96, 0.39)]):
        f = midi(note)
        st = int(start * SR)
        for k in range(int(1.7 * SR)):
            if st + k >= n:
                break
            t = k / SR
            env = math.exp(-t * 3.2) * min(1.0, t / 0.004)
            out[st + k] += (
                math.sin(2 * math.pi * f * t) + 0.4 * math.sin(2 * math.pi * f * 2.01 * t) * math.exp(-t * 5)
            ) * env * (0.32 - j * 0.04)
    write_wav("sfx/chime.wav", out)


def sfx_thunder() -> None:
    dur = 3.4
    n = int(dur * SR)
    out = [0.0] * n
    rnd = random.Random(77)
    lp = 0.0
    lp2 = 0.0
    for i in range(n):
        t = i / SR
        white = rnd.uniform(-1, 1)
        lp = lp * 0.985 + white * 0.015
        lp2 = lp2 * 0.96 + lp * 0.04
        env = min(1.0, t / 0.06) * math.exp(-t * 1.15)
        crackle = 1.0 if t < 0.35 else 0.6
        rumble = math.sin(2 * math.pi * 38 * t) * 0.2 * math.exp(-t * 1.4)
        out[i] = (lp2 * 4.2 + lp * 0.9) * env * crackle + rumble * env
    write_wav("sfx/thunder.wav", out)


def sfx_heartbeat() -> None:
    dur = 1.5
    n = int(dur * SR)
    out = [0.0] * n
    for start, amp, freq in [(0.0, 0.9, 54), (0.28, 0.65, 46), (0.72, 0.8, 52), (1.0, 0.55, 45)]:
        st = int(start * SR)
        for k in range(int(0.26 * SR)):
            if st + k >= n:
                break
            t = k / SR
            env = math.exp(-t * 26) * min(1.0, t / 0.006)
            out[st + k] += (math.sin(2 * math.pi * freq * t) + 0.35 * math.sin(2 * math.pi * freq * 2 * t)) * env * amp
    write_wav("sfx/heartbeat.wav", out)


def sfx_whoosh() -> None:
    dur = 1.1
    n = int(dur * SR)
    out = [0.0] * n
    rnd = random.Random(31)
    bp = 0.0
    for i in range(n):
        t = i / SR
        env = math.sin(math.pi * t / dur) ** 2
        white = rnd.uniform(-1, 1)
        bp = bp * 0.94 + white * 0.06
        out[i] = (bp * 3.2 + math.sin(2 * math.pi * (180 + 480 * t) * t) * 0.12) * env
    write_wav("sfx/whoosh.wav", out)


def main() -> dict[str, float]:
    bgm_after_school()
    bgm_night_rain()
    sfx_chime()
    sfx_thunder()
    sfx_heartbeat()
    sfx_whoosh()
    print("audio done:", OUT)
    return OUT


if __name__ == "__main__":
    main()
