"""检查站内文件引用、媒体分片及发布项目绑定；不访问网络。"""
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
from urllib.parse import unquote, urlsplit

from flow_media import MOVIES, MEDIA, WEB, digest

REPO = Path(__file__).resolve().parents[1]
DIST = REPO / 'dist'


def main():
    errors = []
    manifest_text = (DIST / 'media-manifest.js').read_text(encoding='utf-8')
    prefix = 'window.FITGEN_MEDIA='
    if not manifest_text.startswith(prefix):
        raise ValueError('无法识别媒体清单格式。')
    media = json.loads(manifest_text[len(prefix):].strip().rstrip(';'))
    virtual_files = {(DIST / name).resolve() for name in media}
    chunks = 0
    for name, entry in media.items():
        if not entry.get('parts'):
            errors.append('媒体没有分片：' + name)
        for part in entry['parts']:
            chunks += 1
            if not (DIST / part).is_file():
                errors.append('缺少媒体分片：' + part)

    class References(HTMLParser):
        def __init__(self, source):
            super().__init__()
            self.source = source

        def handle_starttag(self, tag, attrs):
            for key, value in attrs:
                if key not in ('src', 'href', 'poster') or not value:
                    continue
                parsed = urlsplit(value)
                if parsed.scheme or parsed.netloc or not parsed.path:
                    continue
                path = unquote(parsed.path)
                target = ((DIST / path.lstrip('/')) if path.startswith('/') else (self.source.parent / path)).resolve()
                if not target.exists() and target not in virtual_files:
                    errors.append('{} 引用了不存在的文件：{}'.format(self.source.relative_to(REPO), value))

    pages = list(DIST.rglob('*.html'))
    for page in pages:
        References(page).feed(page.read_text(encoding='utf-8'))
    hosting = json.loads((REPO / '.openai' / 'hosting.json').read_text(encoding='utf-8'))
    if hosting.get('static', {}).get('directory') != 'dist':
        errors.append('静态发布目录必须为 dist。')
    if hosting.get('project_id') != 'appgprj_6ac9e341cf6c8191b547461c6464ecd0':
        errors.append('项目绑定与现有 FitGen Site 不一致。')
    # Pages 以发布目录计算容量。打包分片保留在 content，线上只发整片。
    for name in MOVIES:
        meta = json.loads((MEDIA / (name + '.json')).read_text('utf-8'))
        for ext, key in [('.mp4', 'sha256'), ('.m4a', 'audio_sha256')]:
            f = WEB / (name + ext)
            if not f.exists() or digest(f) != meta[key]:
                errors.append(f'{f.name} 不匹配，请运行 scripts/build.py')
    size = sum(f.stat().st_size for f in DIST.rglob('*') if f.is_file())
    print(f'发布目录 {size:,} 字节，按 1 GB 计算剩余 {(1_000_000_000 - size) / 1e6:.1f} MB。')
    if size >= 1_000_000_000:
        errors.append('静态发布目录达到 GitHub Pages 容量上限。')
    if errors:
        for error in errors:
            print('错误：' + error, file=sys.stderr)
        return 1
    print('检查通过：{} 个 HTML 页面、{} 个媒体条目、{} 个媒体分片。'.format(len(pages), len(media), chunks))
    return 0


if __name__ == '__main__':
    sys.exit(main())
