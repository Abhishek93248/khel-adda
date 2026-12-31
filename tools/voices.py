"""Records public/voice/*.mp3 from public/lines.js. Only needed after changing the spoken lines.

Usage: python tools/voices.py <kokoro-multi-lang-v1_0 folder> [clip name prefixes]
Needs: pip install sherpa-onnx numpy soundfile, plus node and ffmpeg. The Kokoro model (Apache 2.0) comes from the
sherpa-onnx releases page. The lines are written as sounds, so no Hindi text analysis is needed.
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np, sherpa_onnx, soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
model, only = sys.argv[1], tuple(sys.argv[2:]) or ('',)  # clips whose names start with one of these
clips = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import { CLIPS } from './public/lines.js'; process.stdout.write(JSON.stringify(CLIPS))"], cwd=ROOT))

VOWELS = {'aa': 'aː', 'ai': 'ɛː', 'au': 'ɔː', 'ii': 'iː', 'uu': 'uː', 'a': 'ə', 'i': 'ɪ', 'u': 'ʊ', 'e': 'eː', 'o': 'oː'}
CONS = {'chh': 'ʧʰ', 'ch': 'ʧ', 'kh': 'kʰ', 'gh': 'ɡʰ', 'jh': 'ʤʰ', 'Th': 'ʈʰ', 'Dh': 'ɖʰ', 'Rh': 'ɽʰ', 'th': 'tʰ', 'dh': 'dʰ', 'ph': 'pʰ', 'bh': 'bʰ', 'sh': 'ʃ', 'ng': 'ŋɡ',
        'k': 'k', 'g': 'ɡ', 'j': 'ʤ', 'T': 'ʈ', 'D': 'ɖ', 'R': 'ɽ', 't': 't', 'd': 'd', 'n': 'n', 'N': 'ɳ', 'p': 'p', 'f': 'f', 'b': 'b', 'm': 'm', 'y': 'j', 'r': 'r', 'l': 'l', 'v': 'v', 's': 's', 'z': 'z', 'h': 'h'}
TOKEN = re.compile('|'.join(sorted([*VOWELS, *CONS, 'M'], key=len, reverse=True)))

def sounds(word):
    parts, at = [], 0
    while at < len(word):
        m = TOKEN.match(word, at)
        if not m: raise ValueError(f'{word}: cannot read {word[at:]}')
        k, at = m.group(), m.end()
        if k == 'M': parts[-1] = (parts[-1][0], parts[-1][1].replace('ː', '̃ː') if 'ː' in parts[-1][1] else parts[-1][1] + '̃')
        else: parts.append(('v', VOWELS[k]) if k in VOWELS else ('c', CONS[k]))
    # Hindi stresses the heaviest syllable: long vowels, then closed ones; a light or plain last syllable gives way.
    v = [i for i, p in enumerate(parts) if p[0] == 'v']
    def weight(n):
        i, after = v[n], (v[n + 1] if n + 1 < len(v) else len(parts)) - v[n] - 1
        return (2 if 'ː' in parts[i][1] else 1) + (1 if after > (1 if n + 1 < len(v) else 0) else 0) - (0.6 if n == len(v) - 1 and len(v) > 1 else 0)
    if v: i = v[max(range(len(v)), key=lambda n: (weight(n), n))]; parts[i] = ('v', 'ˈ' + parts[i][1])
    return ''.join(p[1] for p in parts)

words = sorted({w for c in clips for w in re.findall(r'[A-Za-z]+', c[2])})
fake = {}  # the engine only looks up plain lower-case words
for n, w in enumerate(words): fake[w] = 'zq' + ''.join(chr(97 + int(d)) for d in f'{n:04d}') + 'x'
tmp = tempfile.mkdtemp(); lex = os.path.join(tmp, 'lexicon.txt')
with open(lex, 'w', encoding='utf8', newline='\n') as f:
    for w in words: f.write(f'{fake[w]} {" ".join(sounds(w))}\n')
if '--show' in sys.argv: print('\n'.join(f'{w:14} {sounds(w)}' for w in words)); sys.exit()

M = lambda f: os.path.join(model, f)
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
    model=M('model.onnx'), voices=M('voices.bin'), tokens=M('tokens.txt'), data_dir=M('espeak-ng-data'), dict_dir=M('dict'), lexicon=lex + ',' + M('lexicon-zh.txt')), num_threads=max(2, (os.cpu_count() or 4) // 2))))

# speaker: Kokoro voice, speed, pitch, tone
CAST = {'c': (33, 1.12, 1.0, 'treble=g=3:f=3200'), 't': (34, 0.98, 0.84, 'bass=g=4:f=180'), 'm': (31, 1.14, 0.97, 'treble=g=4:f=2800'), 'p': (32, 1.1, 1.08, 'treble=g=3:f=3500'), 'k': (32, 1.06, 1.36, 'treble=g=2:f=3500')}
out = os.path.join(ROOT, 'public', 'voice'); os.makedirs(out, exist_ok=True); total = 0
for name, who, say in clips:
    if only and not name.startswith(only): continue
    sid, speed, pitch, tone = CAST[who]; calm = name.startswith('teach-')
    a = tts.generate(re.sub(r'[A-Za-z]+', lambda m: fake[m.group()], say), sid=sid, speed=(0.98 if calm else speed) / (1 if pitch == 1 else pitch ** 0.5))
    x = np.asarray(a.samples, dtype=np.float32); loud = np.flatnonzero(np.abs(x) > 0.02)
    if len(loud) < 2000: raise RuntimeError(f'{name}: nothing was spoken')
    x = x[max(0, loud[0] - 480):loud[-1] + 2400]; wav = os.path.join(tmp, 'a.wav'); sf.write(wav, x, a.sample_rate)
    shift = '' if pitch == 1 else f'asetrate={int(a.sample_rate * pitch)},aresample=24000,atempo={1 / pitch ** 0.5:.4f},'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', f'{shift}highpass=f=90,{tone},acompressor=threshold=-20dB:ratio=4:attack=4:release=90:makeup=5dB,loudnorm=I=-15:TP=-1.5:LRA=7', '-ar', '24000', '-ac', '1', '-b:a', '40k', os.path.join(out, f'{name}.mp3')], check=True)
    size = os.path.getsize(os.path.join(out, f'{name}.mp3')); total += size; print(f'{name:16} {len(x) / a.sample_rate:5.2f} s {size // 1024:4} KB', flush=True)
print(f'{total / 1e6:.1f} MB')
