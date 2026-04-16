import json
import platform
import sys

MLX_MODEL = "mlx-community/whisper-medium"
FASTER_WHISPER_MODEL = "base"


def prefers_mlx() -> bool:
    return platform.system() == "Darwin" and platform.machine() == "arm64"


def transcribe_with_mlx(media_path: str) -> dict:
    import mlx_whisper

    result = mlx_whisper.transcribe(
        media_path,
        path_or_hf_repo=MLX_MODEL,
        verbose=False,
        word_timestamps=False,
    )

    return {
        "language": result.get("language", "en"),
        "segments": [
            {
                "start": segment["start"],
                "end": segment["end"],
                "text": segment["text"],
            }
            for segment in result.get("segments", [])
        ],
    }


def transcribe_with_faster_whisper(media_path: str) -> dict:
    from faster_whisper import WhisperModel

    model = WhisperModel(FASTER_WHISPER_MODEL, device="auto", compute_type="default")
    segments, info = model.transcribe(media_path, vad_filter=True, word_timestamps=False)

    return {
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


def main() -> int:
    if len(sys.argv) not in (3, 4):
        print(
            "usage: transcribe_local.py <media_path> <output_json> [mlx|faster-whisper|auto]",
            file=sys.stderr,
        )
        return 1

    media_path = sys.argv[1]
    output_path = sys.argv[2]
    backend = sys.argv[3] if len(sys.argv) == 4 else "auto"

    if backend == "auto":
        backend = "mlx" if prefers_mlx() else "faster-whisper"

    if backend == "mlx":
        payload = transcribe_with_mlx(media_path)
    elif backend == "faster-whisper":
        payload = transcribe_with_faster_whisper(media_path)
    else:
        print(f"unsupported backend: {backend}", file=sys.stderr)
        return 1

    with open(output_path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
