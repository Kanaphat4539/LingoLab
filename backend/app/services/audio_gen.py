import math
import struct
import wave
from pathlib import Path


def _generate_exam_chime_wav(filepath: Path, duration_sec: float = 9.0, base_freq: float = 440.0) -> None:
    """Create a lightweight real WAV audio track for Listening HTTP streaming."""
    sample_rate = 16000
    total_samples = int(sample_rate * duration_sec)
    filepath.parent.mkdir(parents=True, exist_ok=True)

    notes = [
        (0.0, 0.25, base_freq),
        (0.26, 0.52, base_freq * 1.25),
        (0.54, 0.85, base_freq * 1.5),
    ]

    frames = bytearray()
    for i in range(total_samples):
        t = i / sample_rate
        sample = 0.0
        for start, end, freq in notes:
            if start <= t <= end:
                env = math.sin(math.pi * (t - start) / (end - start))
                sample = 0.22 * env * math.sin(2.0 * math.pi * freq * t)
                break
        else:
            # Subtle ambient cadence pulse so waveform progress & duration feel natural
            if t > 1.1 and (int(t * 2.5) % 2 == 0):
                pulse_env = 0.03 * (0.5 + 0.5 * math.sin(2.0 * math.pi * 3.0 * t))
                sample = pulse_env * math.sin(2.0 * math.pi * (base_freq * 0.75) * t)
        val = max(-32767, min(32767, int(sample * 32767)))
        frames.extend(struct.pack("<h", val))

    with wave.open(str(filepath), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(frames))


def ensure_sample_audio_files(media_dir: Path) -> None:
    audio_dir = media_dir / "audio"
    tracks = [
        ("toeic_part2_q1.wav", 11.0, 440.0),
        ("toeic_part2_q2.wav", 9.0, 466.16),
        ("toeic_part2_q3.wav", 10.0, 493.88),
        ("toeic_part2_q4.wav", 10.0, 523.25),
        ("toeic_part3_q1.wav", 14.0, 392.0),
        ("toeic_part3_q2.wav", 13.0, 415.3),
        ("toeic_part4_q1.wav", 15.0, 440.0),
        ("toeic_part4_q2.wav", 12.0, 493.88),
    ]
    for filename, duration, freq in tracks:
        target = audio_dir / filename
        if not target.exists():
            try:
                _generate_exam_chime_wav(target, duration_sec=duration, base_freq=freq)
            except OSError:
                # Ignore disk writes on read-only serverless filesystems (served statically via CDN/public)
                break
