import json
import sys

from faster_whisper import WhisperModel


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: transcribe_local.py <media_path> <output_json>", file=sys.stderr)
        return 1

    media_path = sys.argv[1]
    output_path = sys.argv[2]

    model = WhisperModel("base", device="cpu", compute_type="int8")
    segments, info = model.transcribe(media_path, vad_filter=True, word_timestamps=False)

    payload = {
        "language": getattr(info, "language", "en"),
        "segments": [
            {
                "start": segment.start,
                "end": segment.end,
                "text": segment.text,
            }
            for segment in segments
        ],
    }

    with open(output_path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
