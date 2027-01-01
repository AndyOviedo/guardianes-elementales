"""Voces japonesas de los especiales, con VOICEVOX CORE (https://github.com/VOICEVOX/voicevox_core).
Uso: python -I generar.py carpeta_voicevox salida [personaje [text|evo|agotada|danza|elige|elige2|uno|dos|tres|prisa|fin]]
La carpeta lleva lib/ (paquete voicevox_core), d/ (onnxruntime y diccionario) y m/ (modelos .vvm).
Las frases de la selección (elige) salen también en mp3 si se convierten después con ffmpeg.
Al publicar hay que nombrar a cada voz: están en assets/CREDITOS.md."""
import sys, wave, io
sys.stdout.reconfigure(encoding='utf8')
from pathlib import Path
VV, OUT = Path(sys.argv[1]).resolve(), Path(sys.argv[2])
sys.path.insert(0, str(VV / 'lib')); sys.path.insert(0, str(VV.parent / 'pylib'))
import numpy as np
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

# modelo, voz, nombre del especial, frase al evolucionar un ataque, y cómo lo dice
VOICES = {
    # Joven, fuerte y enérgica: 四国めたん (ツンツン)
    'fuego': dict(vvm=0, style=6, text='紅蓮、大災厄！', evo='進化完了！燃えてきた！', elige=('薪は足りてる？今日は全部、燃やすよ！', '寒いなら、そばにおいで。火傷しても、知らないけど！'), speed=1.0, pitch=0.02, inton=1.6, vol=1.3),
    # Joven, tranquila y decidida: 冥鳴ひまり
    'hielo': dict(vvm=1, style=14, text='絶対、零度。', evo='進化、完了。', danza='こおりの、じょてい。ここに。', elige=('静かに。氷が、割れる音がする。', '熱くならないで。冷静な方が、勝つの。'), speed=1.0, pitch=-0.01, inton=1.05, vol=1.1),
    # Joven, voz normal: 春日部つむぎ
    'luz': dict(vvm=0, style=8, text='天界の、審判！', evo='進化完了です！', elige=('私より速いのは、朝日だけです！', '暗いのが怖い？大丈夫、私がいます！'), prisa='スピードを、上げましょう！', fin='ああ、楽しかったです！', speed=1.0, pitch=0.0, inton=1.25, vol=1.15),
    # Joven y seductora: 九州そら (セクシー)
    'oscuridad': dict(vvm=2, style=17, text='深紅の、月蝕。', evo='進化完了。うふふ。', agotada='もう、限界。疲れたわ。', danza='まそう、らんぶ！', elige=('あら、私を選ぶの？いい趣味ね。', '影の中へ、いらっしゃい。'), speed=1.5, pitch=-0.02, inton=1.2, vol=1.15),
    # Chico joven y animado: 玄野武宏 (喜び)
    'rayo': dict(vvm=10, style=39, text='終焉の、嵐！', evo='よっしゃ、進化完了！', elige=('まばたきするなよ？もう終わってるぜ！', '右と左、どっちの銃が好みだ？'), speed=1.0, pitch=0.03, inton=1.5, vol=1.3),
    # Joven, sereno y seguro: 玄野武宏 (喜び), más grave y contenido
    'agua': dict(vvm=10, style=39, text='海神の、大津波！', evo='進化、完了だ！', elige=('波は、待ってくれないぞ。行こう。', '深く息を吸え。潜るぞ！'), speed=1.0, pitch=-0.05, inton=1.15, vol=1.25),
    # Elfo de voz suave: 冥鳴ひまり, más grave
    'viento': dict(vvm=1, style=14, text='永遠の、大嵐！', evo='進化完了。いい風だ。', elige=('風が、君の名前を運んできた。', '地図はいらない。風に聞けばいい。'), speed=1.0, pitch=-0.06, inton=1.3, vol=1.2),
    # Rudo y potente: 玄野武宏 (ツンギレ), muy grave
    'tierra': dict(vvm=10, style=40, text='巨神の、怒り！', evo='進化完了！かかってこい！', elige=('山は動かない？なら、俺が動かす！', '飯は食ったか？腹が減っては、戦えんぞ！'), speed=1.0, pitch=-0.09, inton=1.5, vol=1.4),
    # Tranquilo y misterioso: 玄野武宏 (悲しみ)
    'tiempo': dict(vvm=10, style=41, text='トキの、終焉。', evo='進化、完了。時間だ。', danza='無限の、刹那！', uno='いち。', dos='に。', tres='さん！！', elige=('この会話、もう三回目だ。', '急ぐな。時間なら、いくらでもある。俺にはな。'), speed=1.0, pitch=0.0, inton=1.1, vol=1.2),
    # Seco y seguro: 玄野武宏 (ツンギレ), más agudo y cortante
    'metal': dict(vvm=10, style=40, text='砕け散れ、磁極崩壊！', evo='進化完了！出力、最大だ！', elige=('心配するな。引きつけるのは、得意だ。', '鋼は、決して折れない。俺もだ。'), speed=1.0, pitch=0.04, inton=1.15, vol=1.25),
    # Dulce y alegre: 雨晴はう
    'flora': dict(vvm=0, style=10, text='古代樹の、目覚め！', evo='進化完了！満開です！', elige=('お花を踏んだら、怒っちゃいますよ？', 'この子たち、お腹が空いてるみたい！'), speed=1.0, pitch=0.0, inton=1.35, vol=1.2),
    # Grave y solemne: 玄野武宏 (悲しみ), muy grave
    'astral': dict(vvm=10, style=41, text='銀河、終焉。', evo='進化完了。星々が、応えた。', danza='超新星、爆発！', elige=('見上げろ。あの星も、私のものだ。', 'お前の足は、まだ地に着いているか？'), speed=1.0, pitch=-0.1, inton=1.35, vol=1.3),
}

# Ajuste fino en dB, a oído.
TRIM = {'oscuridad': -1.5}

def loudness(x, sr):
    """Volumen percibido (ITU-R BS.1770, un canal): pondera las frecuencias como el oído y salta los silencios."""
    from scipy.signal import lfilter
    def shelf(g, q, fc):
        a, w = 10 ** (g / 40), 2 * np.pi * fc / sr; al, c = np.sin(w) / (2 * q), np.cos(w); r = 2 * np.sqrt(a) * al
        b = [a * ((a + 1) + (a - 1) * c + r), -2 * a * ((a - 1) + (a + 1) * c), a * ((a + 1) + (a - 1) * c - r)]
        return b, [(a + 1) - (a - 1) * c + r, 2 * ((a - 1) - (a + 1) * c), (a + 1) - (a - 1) * c - r]
    w = 2 * np.pi * 38 / sr; al, c = np.sin(w), np.cos(w)
    y = lfilter([(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al], lfilter(*shelf(4, 0.707, 1500), x))
    n = int(sr * 0.2); p = np.array([np.mean(y[i:i + n] ** 2) for i in range(0, max(1, len(y) - n), n // 4)])
    return -0.691 + 10 * np.log10(np.mean(p[p > p.max() * 0.1]))

for v in VOICES.values(): v['elige'], v['elige2'] = v['elige']

ort = next((VV / 'd').rglob('voicevox_onnxruntime.dll'))
syn = Synthesizer(Onnxruntime.load_once(filename=str(ort)), OpenJtalk(str(next((VV / 'd').glob('open_jtalk_dic*')))))
OUT.mkdir(parents=True, exist_ok=True)
loaded = set()
for who, v, kind in [(w, v, k) for w, v in VOICES.items() for k in ('text', 'evo', 'agotada', 'danza', 'elige', 'elige2', 'uno', 'dos', 'tres', 'prisa', 'fin') if k in v]:
    if len(sys.argv) > 3 and who != sys.argv[3]: continue
    if len(sys.argv) > 4 and kind != sys.argv[4]: continue
    if v['vvm'] not in loaded:
        with VoiceModelFile.open(str(VV / 'm' / f"{v['vvm']}.vvm")) as m: syn.load_voice_model(m)
        loaded.add(v['vvm'])
    q = syn.create_audio_query(v[kind], v['style'])
    q.speed_scale, q.pitch_scale, q.intonation_scale, q.volume_scale = v['speed'] * (1.15 if kind == 'prisa' else 0.82 if kind == 'agotada' else 0.8 if kind.startswith('elige') and who == 'oscuridad' else 1), v['pitch'], v['inton'], v['vol']
    q.pre_phoneme_length, q.post_phoneme_length = 0.02, 0.1
    kana = [m.text for p in q.accent_phrases for m in p.moras]
    f0 = [m.pitch for p in q.accent_phrases for m in p.moras if m.pitch > 0]
    for p in q.accent_phrases:
        m = p.pause_mora
        if isinstance(m, dict): m['vowel_length'] = 0.22 if kind.startswith('elige') else 0.03
        elif m: m.vowel_length = 0.22 if kind.startswith('elige') else 0.03
    w = wave.open(io.BytesIO(syn.synthesis(q, v['style'])))
    sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32768
    # Compresión suave, eco corto de sala y nivel parejo entre voces.
    x = np.tanh(x / np.abs(x).max() * 1.8) / np.tanh(1.8)
    out = np.concatenate([x, np.zeros(int(sr * 0.45))])
    for delay, g in ((0.071, 0.16), (0.113, 0.12), (0.171, 0.08), (0.263, 0.05)):
        d = int(sr * delay); out[d:d + len(x)] += x * g
    out *= 10 ** ((-14 + TRIM.get(who, 0) - loudness(out, sr)) / 20)
    out = np.tanh(out / 0.95) * 0.95
    with wave.open(str(OUT / f"{ {'evo': 'evolucion_', 'agotada': 'agotada_', 'danza': 'danza_', 'elige': 'elige_', 'elige2': 'elige2_', 'uno': 'uno_', 'dos': 'dos_', 'tres': 'tres_', 'prisa': 'prisa_', 'fin': 'fin_'}.get(kind, '') }{who}.wav"), 'wb') as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes((out * 32767).astype('<i2').tobytes())
    print(who, ''.join(kana), f'{len(x) / sr:.2f}s', f'tono {np.exp(np.mean(f0)):.0f} Hz ({np.exp(min(f0)):.0f}-{np.exp(max(f0)):.0f})', f'pico {np.abs(out).max():.2f}', f'volumen {loudness(out, sr):.1f} LUFS')
