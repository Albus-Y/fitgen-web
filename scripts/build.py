"""从仓库内的 Markdown 与模板生成 OpenSim 汇报；仅使用 Python 标准库。"""
from pathlib import Path
import html
import json
import re
import shutil
from urllib.parse import quote

REPO = Path(__file__).resolve().parents[1]
CONTENT = REPO / 'content' / 'opensim-note'
ROOT = REPO / 'dist' / 'opensim-note'
SECOND_CONTENT = REPO / 'content' / 'pamela-kyrapro' / 'index.md'
SECOND_ROOT = REPO / 'dist' / 'pamela-kyrapro-report'
FOURTH_CONTENT = REPO / 'content' / 'pamela-kyrapro-1123' / 'index.md'
FOURTH_ROOT = REPO / 'dist' / 'pamela-kyrapro-1123'
ATOMIC_CONTENT = REPO / 'content' / 'atomic-report-1102'
ATOMIC_ROOT = REPO / 'dist' / 'atomic-report-1102'
image_files = json.loads((CONTENT / 'images.json').read_text(encoding='utf-8'))

def inline(text):
    # 数学公式与代码先整体保护，避免公式中的下划线等被当成 Markdown。
    tokens = []
    def protect(match):
        tokens.append(match.group())
        return f'\x00{len(tokens)-1}\x00'
    text = re.sub(r'`[^`]+`|\$[^$\n]+\$', protect, text)
    text = html.escape(text)
    text = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', text)
    for i, token in enumerate(tokens):
        value = '<code>' + html.escape(token[1:-1]) + '</code>' if token.startswith('`') else html.escape(token)
        text = text.replace(f'\x00{i}\x00', value)
    return text

def render_markdown(md, image_prefix='assets/'):
    lines = md.splitlines()
    out, i = [], 0
    while i < len(lines):
        line = lines[i].strip()
        if not line:
            i += 1
            continue
        if line == '$$':
            block = []
            i += 1
            while i < len(lines) and lines[i].strip() != '$$':
                block.append(lines[i])
                i += 1
            out.append('<div class="math-block">$$\n' + html.escape('\n'.join(block)) + '\n$$</div>')
        elif line.startswith('```'):
            block = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith('```'):
                block.append(lines[i])
                i += 1
            out.append('<pre><code>' + html.escape('\n'.join(block)) + '</code></pre>')
        elif match := re.fullmatch(r'!\[\[(.+?)\]\]', line):
            name = match[1]
            path = 'assets/' + image_files[name]
            alt = 'MTU几何与动力学关系图解' if name.startswith('MTU') else '原文问题截图'
            out.append(f'<figure><button class="image-button" aria-label="放大{alt}"><img src="{path}" alt="{alt}"></button><figcaption>{alt} · 点击放大</figcaption></figure>')
        elif match := re.fullmatch(r'!\[([^\]]*)\]\((?:<([^>]+)>|([^\)]+))\)', line):
            alt = match[1] or '汇报配图'
            image_name = match[2] or match[3]
            image_path = image_prefix + quote(image_name, safe='/')
            out.append(f'<figure><button class="image-button" aria-label="放大{html.escape(alt)}"><img src="{image_path}" alt="{html.escape(alt)}"></button><figcaption>{html.escape(alt)} · 点击放大</figcaption></figure>')
        elif line.startswith('#'):
            match = re.match(r'(#{1,6})\s*(.+)', line)
            # 源文第三级标题在独立页面内仍保留层级。
            level = len(match[1])
            out.append(f'<h{level}>{inline(match[2])}</h{level}>')
        elif line.startswith('>'):
            quotes = []
            while i < len(lines) and lines[i].strip().startswith('>'):
                quotes.append(re.sub(r'^>\s?', '', lines[i].strip()))
                i += 1
            out.append('<blockquote><p>' + inline(' '.join(quotes)) + '</p></blockquote>')
            continue
        elif line.startswith('|'):
            rows = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                row = lines[i].strip()
                if not re.fullmatch(r'[|\s:\-]+', row):
                    rows.append([inline(c.strip()) for c in row.strip('|').split('|')])
                i += 1
            out.append('<div class="table-wrap"><table><thead><tr>' + ''.join('<th>'+c+'</th>' for c in rows[0]) + '</tr></thead><tbody>' + ''.join('<tr>'+''.join('<td>'+c+'</td>' for c in row)+'</tr>' for row in rows[1:]) + '</tbody></table></div>')
            continue
        elif re.match(r'^(- |\d+\. )', line):
            ordered = bool(re.match(r'^\d+\.', line))
            tag = 'ol' if ordered else 'ul'
            items = []
            pattern = r'^\d+\.\s+' if ordered else r'^-\s+'
            while i < len(lines) and re.match(pattern, lines[i].strip()):
                items.append('<li>' + inline(re.sub(pattern, '', lines[i].strip())) + '</li>')
                i += 1
            start_number = re.match(r"^(\d+)", line)[1] if ordered else None
            start = ' start="{}"'.format(start_number) if ordered else ''
            out.append(f'<{tag}{start}>' + ''.join(items) + f'</{tag}>')
            continue
        else:
            out.append('<p>' + inline(line) + '</p>')
        i += 1
    return '\n'.join(out)

def build_atomic_report():
    """生成 2026-11-02 原子动作切分第二次汇报的多页报告。"""
    ATOMIC_ROOT.mkdir(parents=True, exist_ok=True)
    template = (REPO / 'templates' / 'atomic-report-1102.html').read_text(encoding='utf-8')
    metadata = json.loads((ATOMIC_CONTENT / 'pages.json').read_text(encoding='utf-8'))
    pages = []
    for page in metadata:
        raw = (ATOMIC_CONTENT / page['source']).read_text(encoding='utf-8')
        heading, _, body = raw.partition('\n')
        if not heading.startswith('# '):
            raise ValueError('页面必须以一级标题开头：' + page['source'])
        pages.append((page['filename'], page['short'], heading[2:], body.strip()))

    total_pages = len(pages)
    for index, (filename, short, title, md) in enumerate(pages):
        links = []
        for n, page in enumerate(pages):
            current = 'aria-current="page"' if n == index else ''
            active = 'active' if n == index else ''
            links.append('<a href="{}" class="nav-item {}" {}><span class="nav-number">0{}</span><span>{}</span><span class="nav-arrow">↗</span></a>'.format(page[0], active, current, n + 1, html.escape(page[1])))
        prev = '<a href="{}"><small>← 上一页</small><span>{}</span></a>'.format(pages[index - 1][0], html.escape(pages[index - 1][1])) if index else '<span></span>'
        nxt = '<a class="next" href="{}"><small>下一页 →</small><span>{}</span></a>'.format(pages[index + 1][0], html.escape(pages[index + 1][1])) if index < len(pages) - 1 else '<a class="next" href="../index.html#reports"><small>返回首页 ↗</small><span>项目汇报</span></a>'
        values = {
            'body': render_markdown(md, image_prefix=''),
            'page_number': str(index + 1),
            'total_pages': str(total_pages),
            'title': html.escape(title),
            'short': html.escape(short),
            'nav': ''.join(links),
            'prev': prev,
            'next': nxt,
        }
        document = re.sub(r'\{\{([a-z_]+)\}\}', lambda m: values[m[1]], template)
        (ATOMIC_ROOT / filename).write_text(document, encoding='utf-8')
        print('已生成 dist/atomic-report-1102/' + filename)
    shutil.copyfile(ATOMIC_CONTENT / '原文.md', ATOMIC_ROOT / '原文.md')
    assets_source = ATOMIC_CONTENT / 'assets'
    assets_target = ATOMIC_ROOT / 'assets'
    if assets_source.is_dir():
        shutil.copytree(assets_source, assets_target, dirs_exist_ok=True)

def build_arrangement_design():
    source = REPO / 'content' / 'arrangement-agent' / 'index.md'
    heading, _, markdown = source.read_text(encoding='utf-8').partition('\n')
    if not heading.startswith('# '):
        raise ValueError('编排设计稿必须以一级标题开头')
    toc = []

    def section_anchor(match):
        section_id = f'section-{len(toc) + 1}'
        label = match[1]
        toc.append(f'<a class="nav-item" href="#{section_id}">{label}</a>')
        return f'<h2 id="{section_id}">{label}</h2>'

    body = re.sub(r'<h2>(.*?)</h2>', section_anchor, render_markdown(markdown))
    values = {'title': html.escape(heading[2:]), 'body': body, 'nav': '\n'.join(toc)}
    template = (REPO / 'templates' / 'arrangement-agent.html').read_text(encoding='utf-8')
    target = REPO / 'dist' / 'arrangement-agent' / 'index.html'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(re.sub(r'\{\{(title|body|nav)\}\}', lambda m: values[m[1]], template), encoding='utf-8')
    print('已生成 dist/arrangement-agent/index.html')

def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    template = (REPO / 'templates' / 'opensim-note.html').read_text(encoding='utf-8')
    metadata = json.loads((CONTENT / 'pages.json').read_text(encoding='utf-8'))
    pages = []
    for page in metadata:
        raw = (CONTENT / page['source']).read_text(encoding='utf-8')
        heading, _, body = raw.partition('\n')
        if not heading.startswith('# '):
            raise ValueError('页面必须以一级标题开头：' + page['source'])
        pages.append((page['filename'], page['short'], heading[2:], body.strip()))
    total_pages = len(pages)
    for index, (filename, short, title, md) in enumerate(pages):
        links = []
        for n, page in enumerate(pages):
            current = 'aria-current="page"' if n == index else ''
            active = 'active' if n == index else ''
            links.append('<a href="{}" class="nav-item {}" {}><span class="nav-number">0{}</span><span>{}</span><span class="nav-arrow">↗</span></a>'.format(page[0], active, current, n + 1, html.escape(page[1])))
        prev = '<a href="{}"><small>← 上一页</small><span>{}</span></a>'.format(pages[index-1][0], html.escape(pages[index-1][1])) if index else '<span></span>'
        nxt = '<a class="next" href="{}"><small>下一页 →</small><span>{}</span></a>'.format(pages[index+1][0], html.escape(pages[index+1][1])) if index < len(pages)-1 else '<a class="next" href="index.html"><small>返回首页 ↗</small><span>完整链路</span></a>'
        values = {'body': render_markdown(md), 'page_number': str(index+1), 'total_pages': str(total_pages), 'title': html.escape(title), 'short': html.escape(short), 'nav': ''.join(links), 'prev': prev, 'next': nxt}
        document = re.sub(r'\{\{([a-z_]+)\}\}', lambda m: values[m[1]], template)
        (ROOT / filename).write_text(document, encoding='utf-8')
        print('已生成 dist/opensim-note/' + filename)
    shutil.copyfile(CONTENT / '原文.md', ROOT / '原文.md')
    build_second_report()
    build_fourth_report()
    build_atomic_report()
    build_arrangement_design()

def build_second_report():
    """Build the independent 2026-10-26 report, one page per major heading."""
    raw = SECOND_CONTENT.read_text(encoding='utf-8')
    heading, _, body = raw.partition('\n')
    if not heading.startswith('# '):
        raise ValueError('第二次汇报必须以一级标题开头：' + str(SECOND_CONTENT))
    SECOND_ROOT.mkdir(parents=True, exist_ok=True)
    template = (REPO / 'templates' / 'pamela-report.html').read_text(encoding='utf-8')
    assets_source = SECOND_CONTENT.parent / 'assets'
    assets_target = SECOND_ROOT / 'assets'
    if assets_source.is_dir():
        shutil.copytree(assets_source, assets_target, dirs_exist_ok=True)
    sections = []
    current_title = None
    current_lines = []
    for line in body.splitlines():
        match = re.match(r'^##\s+(.+)$', line.strip())
        if match:
            if current_title is not None:
                sections.append((current_title, '\n'.join(current_lines).strip()))
            current_title = match[1].strip()
            current_lines = []
        elif current_title is not None:
            current_lines.append(line)
    if current_title is not None:
        sections.append((current_title, '\n'.join(current_lines).strip()))
    if not sections:
        sections = [(heading[2:], body.strip())]
    names = ['index.html'] + [f'{i:02d}.html' for i in range(2, len(sections) + 1)]
    report_pages = list(zip(names, sections))
    for index, (filename, (section_title, section_body)) in enumerate(report_pages):
        nav = []
        for nav_index, (nav_filename, (nav_title, _)) in enumerate(report_pages):
            active = 'active' if nav_index == index else ''
            current = 'aria-current="page"' if nav_index == index else ''
            nav.append('<a href="{}" class="nav-item {}" {}><span class="nav-number">{:02d}</span><span>{}</span><span class="nav-arrow">↗</span></a>'.format(nav_filename, active, current, nav_index + 1, html.escape(nav_title)))
        previous = '<a href="{}"><small>← 上一页</small><span>{}</span></a>'.format(report_pages[index - 1][0], html.escape(report_pages[index - 1][1][0])) if index else '<span></span>'
        following = '<a class="next" href="{}"><small>下一页 →</small><span>{}</span></a>'.format(report_pages[index + 1][0], html.escape(report_pages[index + 1][1][0])) if index < len(report_pages) - 1 else '<a class="next" href="../index.html#reports"><small>返回首页 ↗</small><span>项目汇报</span></a>'
        values = {
            'title': html.escape(section_title), 'body': render_markdown(section_body, 'assets/'),
            'page_number': str(index + 1), 'page_number_padded': f'{index + 1:02d}',
            'total_pages': str(len(report_pages)), 'nav': ''.join(nav),
            'prev': previous, 'next': following,
        }
        document = re.sub(r'\{\{([a-z_]+)\}\}', lambda m: values[m[1]], template)
        (SECOND_ROOT / filename).write_text(document, encoding='utf-8')
        print('已生成 dist/pamela-kyrapro-report/' + filename)
    # 仅清理已经退出目录的旧章节，现有页面直接重写。
    for old in SECOND_ROOT.glob('[0-9][0-9].html'):
        if old.name not in names:
            old.unlink()
    shutil.copyfile(SECOND_CONTENT, SECOND_ROOT / '原文.md')

def build_fourth_report():
    """Build the 2026-11-23 three-module Pamela/KyraPro report."""
    raw = FOURTH_CONTENT.read_text(encoding='utf-8')
    heading, _, body = raw.partition('\n')
    if not heading.startswith('# '):
        raise ValueError('第四次汇报必须以一级标题开头：' + str(FOURTH_CONTENT))
    FOURTH_ROOT.mkdir(parents=True, exist_ok=True)
    template = (REPO / 'templates' / 'pamela-kyrapro-1123.html').read_text(encoding='utf-8')
    sections = []
    current_title = None
    current_lines = []
    for line in body.splitlines():
        match = re.match(r'^##\s+(.+)$', line.strip())
        if match:
            if current_title is not None:
                sections.append((current_title, '\n'.join(current_lines).strip()))
            current_title = match[1].strip()
            current_lines = []
        elif current_title is not None:
            current_lines.append(line)
    if current_title is not None:
        sections.append((current_title, '\n'.join(current_lines).strip()))
    if len(sections) != 3:
        raise ValueError('第四次汇报必须包含三个模块，当前为 {}'.format(len(sections)))
    names = ['index.html', '02.html', '03.html']
    report_pages = list(zip(names, sections))
    for index, (filename, (section_title, section_body)) in enumerate(report_pages):
        nav = []
        for nav_index, (nav_filename, (nav_title, _)) in enumerate(report_pages):
            active = 'active' if nav_index == index else ''
            current = 'aria-current="page"' if nav_index == index else ''
            nav.append('<a href="{}" class="nav-item {}" {}><span class="nav-number">{:02d}</span><span>{}</span><span class="nav-arrow">↗</span></a>'.format(nav_filename, active, current, nav_index + 1, html.escape(nav_title)))
        previous = '<a href="{}"><small>← 上一页</small><span>{}</span></a>'.format(report_pages[index - 1][0], html.escape(report_pages[index - 1][1][0])) if index else '<span></span>'
        following = '<a class="next" href="{}"><small>下一页 →</small><span>{}</span></a>'.format(report_pages[index + 1][0], html.escape(report_pages[index + 1][1][0])) if index < len(report_pages) - 1 else '<a class="next" href="../index.html#reports"><small>返回首页 ↗</small><span>项目汇报</span></a>'
        values = {
            'title': html.escape(section_title), 'body': render_markdown(section_body, 'assets/'),
            'page_number': str(index + 1), 'page_number_padded': f'{index + 1:02d}',
            'total_pages': str(len(report_pages)), 'nav': ''.join(nav),
            'prev': previous, 'next': following, 'short': html.escape(section_title),
        }
        document = re.sub(r'\{\{([a-z_]+)\}\}', lambda m: values[m[1]], template)
        (FOURTH_ROOT / filename).write_text(document, encoding='utf-8')
        print('已生成 dist/pamela-kyrapro-1123/' + filename)
    shutil.copyfile(FOURTH_CONTENT, FOURTH_ROOT / '原文.md')
    style_source = FOURTH_CONTENT.parent / 'report.css'
    if style_source.is_file():
        shutil.copyfile(style_source, FOURTH_ROOT / 'report.css')
    assets_source = FOURTH_CONTENT.parent / 'assets'
    assets_target = FOURTH_ROOT / 'assets'
    if assets_source.is_dir():
        shutil.copytree(assets_source, assets_target, dirs_exist_ok=True)

if __name__ == '__main__':
    from flow_media import build_movies
    main()
    build_movies()
