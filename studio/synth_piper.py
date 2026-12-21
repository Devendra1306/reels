import argparse
import wave

try:
    from piper_tts import PiperVoice
except ImportError:
    from piper import PiperVoice


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--text", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    voice = PiperVoice.load(args.model)
    with wave.open(args.out, "wb") as wf:
        voice.synthesize_wav(args.text, wf)
    print(f"PIPER_OK {args.out}")


if __name__ == "__main__":
    main()
