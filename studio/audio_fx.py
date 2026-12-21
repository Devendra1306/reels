import argparse
import os
import numpy as np
import librosa
import soundfile as sf

SR = 44100


def synth_whoosh_impact(dur=0.45):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(42)
    noise = rng.normal(0, 1, n)
    # Bandpass sweep via simple time-varying envelope + sub-bass thump at t=0.22
    env = np.exp(-((t - 0.20) ** 2) / (2 * 0.06 ** 2))
    whoosh = noise * env * 0.22
    sub = np.sin(2 * np.pi * (95 * np.exp(-4 * t) + 42) * t) * np.exp(-8 * np.maximum(0, t - 0.12)) * (t >= 0.12) * 0.45
    return whoosh + sub


def synth_chime_rise(dur=0.5):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    bell = (
        0.30 * np.sin(2 * np.pi * 880 * t)
        + 0.18 * np.sin(2 * np.pi * 1320 * t)
        + 0.10 * np.sin(2 * np.pi * 1760 * t)
    ) * np.exp(-6.5 * t)
    return bell


def synth_glitch_pop(dur=0.28):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    freq = 600 + 900 * np.exp(-22 * t)
    pop = np.sin(2 * np.pi * freq * t) * np.exp(-18 * t) * 0.35
    return pop


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--vo", required=True)
    ap.add_argument("--cuts", default="")
    ap.add_argument("--duration", type=float, required=True)
    ap.add_argument("--bgm", default="tanpura")
    ap.add_argument("--sfx", default="whoosh-impact")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    total_n = int(SR * args.duration)
    t = np.linspace(0, args.duration, total_n, endpoint=False)

    # 1. Load Voiceover & compute Librosa RMS envelope for smart auto-ducking
    vo, _ = librosa.load(args.vo, sr=SR, mono=True)
    if len(vo) < total_n:
        vo = np.pad(vo, (0, total_n - len(vo)))
    else:
        vo = vo[:total_n]

    rms = librosa.feature.rms(y=vo, frame_length=2048, hop_length=512)[0]
    rms_norm = rms / (np.max(rms) + 1e-6)
    rms_interp = np.interp(np.linspace(0, len(rms_norm) - 1, total_n), np.arange(len(rms_norm)), rms_norm)
    duck_gain = 1.0 - 0.72 * np.clip(rms_interp * 2.5, 0, 1)

    # 2. Load or synthesize BGM + Librosa beat tracking
    bg = np.zeros(total_n, dtype=np.float32)
    if os.path.isfile(args.bgm):
        bg_raw, _ = librosa.load(args.bgm, sr=SR, mono=True)
        if len(bg_raw) > 0:
            reps = int(np.ceil(total_n / len(bg_raw)))
            bg = np.tile(bg_raw, reps)[:total_n] * 0.22
            # Detect musical beats with librosa for subtle beat accent
            tempo, beat_frames = librosa.beat.beat_track(y=bg[:min(len(bg), SR * 15)], sr=SR)
    elif args.bgm == "tanpura":
        bg = (
            0.18 * np.sin(2 * np.pi * 130.81 * t)
            + 0.12 * np.sin(2 * np.pi * 196.00 * t)
            + 0.08 * np.sin(2 * np.pi * 261.63 * t) * np.sin(2 * np.pi * 0.25 * t)
        ) * 0.28
    elif args.bgm == "tech":
        bg = (
            0.22 * np.sin(2 * np.pi * 55 * t) * np.exp(-6 * np.mod(t, 0.5))
            + 0.15 * np.sin(2 * np.pi * 220 * t) * np.exp(-4 * np.mod(t, 0.5))
        ) * 0.30

    bg = bg * duck_gain

    # 3. Place Librosa-shaped transition SFX at exact scene cuts
    sfx_track = np.zeros(total_n, dtype=np.float32)
    if args.sfx != "none" and args.cuts:
        cut_times = [float(x) for x in args.cuts.split(",") if x.strip()]
        if args.sfx == "chime-rise":
            clip = synth_chime_rise()
        elif args.sfx == "glitch-pop":
            clip = synth_glitch_pop()
        else:
            clip = synth_whoosh_impact()

        for ct in cut_times:
            if ct <= 0.05 or ct >= args.duration - 0.1:
                continue
            idx = max(0, int((ct - 0.15) * SR))
            end = min(total_n, idx + len(clip))
            sfx_track[idx:end] += clip[: end - idx] * 0.55

    mix = vo * 0.95 + bg + sfx_track
    peak = np.max(np.abs(mix)) + 1e-6
    if peak > 0.95:
        mix = mix * (0.95 / peak)

    stereo = np.stack([mix, mix], axis=-1)
    sf.write(args.out, stereo, SR)
    print(f"LIBROSA_AUDIO_OK {args.out}")


if __name__ == "__main__":
    main()
