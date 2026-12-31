"""在构建阶段还原可直接拖动的整课 MP4。常规构建只用标准库。

同一份 AAC 同时用于视频和独立配乐。分片中的每条记录为两个小端
uint32（本片字节数、紧随其后的 AAC 字节数）和本片字节。
还原仅复制数据，不在 CI 转码，也不在浏览器中拼接 Blob。
"""
from hashlib import sha256
import json
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'content' / 'flow-45'
WEB = ROOT / 'dist' / 'flow-45'
MOVIES = ('Flow45', 'Same45')
RECORD = struct.Struct('<II')
MAX_PART = 48 * 1024 * 1024


def digest(path):
    h = sha256()
    with path.open('rb') as src:
        for block in iter(lambda: src.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def build_movies():
    for name in MOVIES:
        meta = json.loads((MEDIA / (name + '.json')).read_text('utf-8'))
        target = WEB / (name + '.mp4')
        pending = target.with_suffix('.mp4.tmp')
        music = WEB / (name + '.m4a')
        if digest(music) != meta['audio_sha256']:
            raise ValueError(f'{music.name} 与视频音轨不匹配')
        with music.open('rb') as sound, pending.open('wb') as out:
            sound.seek(meta['start'])
            for part in meta['parts']:
                with (MEDIA / part).open('rb') as src:
                    while True:
                        header = src.read(RECORD.size)
                        if not header:
                            break
                        n, m = RECORD.unpack(header)
                        if n + m > MAX_PART:
                            raise ValueError(f'{part} 记录超出范围')
                        out.write(src.read(n))
                        out.write(sound.read(m))
            if sound.read(1):
                raise ValueError(f'{name} 仍有未写入的音频')
        if digest(pending) != meta['sha256']:
            raise ValueError(f'{name} 视频校验失败，请检查分片和音轨')
        pending.replace(target)
        print(f'已还原并校验 {target.name}（{target.stat().st_size:,} 字节）')


def pack(name, folder):
    """只在更换素材时运行。输入同名的网页 MP4 与未重编码的 M4A。"""
    import shutil
    import subprocess
    movie = folder / (name + '.mp4')
    music = folder / (name + '.m4a')
    # 只在制作端使用 ffprobe 查找音频包。要求 M4A 的 mdat 在文件尾。
    packets = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'a:0',
        '-show_entries', 'packet=pos,size', '-of', 'json', str(movie)
    ]))['packets']
    start = music.stat().st_size - sum(int(p['size']) for p in packets)
    if not packets or start < 8:
        raise ValueError('音轨无效')
    parts = []
    MEDIA.mkdir(exist_ok=True)
    WEB.mkdir(exist_ok=True)
    part = bytearray()

    def flush():
        path = MEDIA / f'{name}.{len(parts) + 1:02}.bin'
        path.write_bytes(part)
        parts.append(path.name)
        part.clear()

    with movie.open('rb') as video, music.open('rb') as audio:
        audio.seek(start)
        for p in packets + [{'pos': movie.stat().st_size, 'size': 0}]:
            n, m = int(p['pos']) - video.tell(), int(p['size'])
            if n < 0 or n + m + RECORD.size > MAX_PART:
                raise ValueError('需要音画交织的 MP4')
            if len(part) + n + RECORD.size > MAX_PART:
                flush()
            part.extend(RECORD.pack(n, m))
            part.extend(video.read(n))
            if video.read(m) != audio.read(m):
                raise ValueError('请使用完全相同的 AAC 音轨和 faststart 封装')
        if part:
            flush()
    shutil.copyfile(music, WEB / music.name)
    manifest = dict(parts=parts, start=start, sha256=digest(movie), audio_sha256=digest(music))
    (MEDIA / (name + '.json')).write_text(
        json.dumps(manifest, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pack', type=Path, help='更新两套网页视频和音轨时指定源目录')
    args = parser.parse_args()
    if args.pack:
        for title in MOVIES:
            pack(title, args.pack)
    build_movies()
