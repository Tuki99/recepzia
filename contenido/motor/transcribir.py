# Transcribe una locución con marcas de tiempo por palabra (faster-whisper, en local).
# Uso: python transcribir.py audio.wav [modelo] > palabras.json
import json
import sys

from faster_whisper import WhisperModel

modelo = sys.argv[2] if len(sys.argv) > 2 else "base"
m = WhisperModel(modelo, device="cpu", compute_type="int8", download_root="/cache/whisper")
segmentos, _ = m.transcribe(sys.argv[1], language="es", word_timestamps=True)
print(json.dumps([{"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segmentos for w in s.words], ensure_ascii=False))
