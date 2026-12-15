#!/usr/bin/env python3
"""Đóng gói kỹ năng "giai-hinh-hoc" thành tệp .skill (zip) từ CÙNG nguồn với sổ tay của Worker.

   Nguồn:   worker/skill/giai-hinh-hoc/{SKILL.md, references/*.md, assets/*.tex}
   Bước 1:  node gen_skill_docs.mjs --skill-dir <thư mục tạm>   (thay [[giai]], [[mau]]... bằng đường dẫn tệp tương đối)
   Bước 2:  zip thành giai-hinh-hoc.skill, SKILL.md nằm trong thư mục giai-hinh-hoc/
   Bước 3:  mở lại tệp zip và kiểm: tên kỹ năng, mô tả, không còn [[...]], đủ tệp, không có tệp .bak/.pyc

   Dùng:    python3 pack_skill.py [đường_dẫn_tệp_ra.skill]      (mặc định: ./giai-hinh-hoc.skill)
   Không cần mạng, chỉ cần node và thư viện chuẩn của Python."""
import os, re, subprocess, sys, tempfile, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
NAME = 'giai-hinh-hoc'
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(NAME + '.skill')
SKIP = re.compile(r'(\.bak|\.pyc|\.log|\.aux|\.orig|~)$|(^|/)(__pycache__|\.DS_Store)(/|$)')


def fail(msg):
    print('LỖI:', msg); sys.exit(1)


with tempfile.TemporaryDirectory() as tmp:
    r = subprocess.run(['node', os.path.join(HERE, 'gen_skill_docs.mjs'), '--skill-dir', tmp], capture_output=True, text=True, cwd=HERE)
    if r.returncode: fail('gen_skill_docs.mjs: ' + (r.stderr or r.stdout)[-600:])
    root = os.path.join(tmp, NAME)
    if not os.path.isfile(os.path.join(root, 'SKILL.md')): fail('không thấy SKILL.md sau khi tạo thư mục kỹ năng')
    files = []
    for d, _, fs in os.walk(root):
        for f in fs:
            full = os.path.join(d, f); rel = os.path.relpath(full, root).replace(os.sep, '/')
            if not SKIP.search(rel): files.append((rel, full))
    files.sort()
    os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
    if os.path.exists(OUT): os.remove(OUT)
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
        for rel, full in files:
            zi = zipfile.ZipInfo(NAME + '/' + rel, date_time=(2026, 12, 14, 0, 0, 0)); zi.compress_type = zipfile.ZIP_DEFLATED; zi.external_attr = 0o644 << 16
            with open(full, 'rb') as fh: z.writestr(zi, fh.read())

# ---- kiểm lại chính tệp vừa tạo
with zipfile.ZipFile(OUT) as z:
    bad = z.testzip()
    if bad: fail('tệp zip hỏng: ' + bad)
    names = z.namelist()
    if NAME + '/SKILL.md' not in names: fail('thiếu ' + NAME + '/SKILL.md')
    md = z.read(NAME + '/SKILL.md').decode('utf8')
    m = re.match(r'^---\n(.*?)\n---\n', md, re.S)
    if not m: fail('SKILL.md không có phần đầu (front matter)')
    fm = {k.strip(): v.strip() for k, v in (ln.split(':', 1) for ln in m.group(1).split('\n') if ':' in ln)}
    if fm.get('name') != NAME: fail('name trong SKILL.md phải là ' + NAME + ', đang là ' + repr(fm.get('name')))
    if re.search(r'claude|anthropic', fm['name'], re.I): fail('tên kỹ năng không được chứa "claude" hay "anthropic"')
    d = fm.get('description', '')
    if not d or len(d) > 1024 or re.search(r'[<>]', d): fail('description trống, dài quá 1024 ký tự, hoặc có ký tự < >: %d' % len(d))
    for nme in names:
        t = z.read(nme)
        if nme.endswith(('.md', '.tex')):
            s = t.decode('utf8')
            if re.search(r'\[\[[a-z_]+\]\]', s): fail('còn chỗ giữ chỗ [[...]] chưa thay trong ' + nme)
        if SKIP.search(nme): fail('có tệp không được đóng gói: ' + nme)
    need = [NAME + '/references/trinh_bay.md', NAME + '/references/hang_loat.md', NAME + '/assets/mau_bai_IV.tex', NAME + '/assets/khung_nhieu_bai.tex']
    miss = [x for x in need if x not in names]
    if miss: fail('thiếu tệp: ' + ', '.join(miss))
    # các đường dẫn tệp mà SKILL.md nhắc tới phải có thật trong gói
    refs = set(re.findall(r'(?:references|assets)/[A-Za-z0-9_\-]+\.(?:md|tex)', md))
    absent = [r for r in refs if NAME + '/' + r not in names]
    if absent: fail('SKILL.md nhắc tới tệp không có trong gói: ' + ', '.join(absent))
    print('đã tạo %s (%d byte, %d tệp)' % (OUT, os.path.getsize(OUT), len(names)))
    for nme in names: print('  ', nme, len(z.read(nme)))
    print('description: %d ký tự; SKILL.md nhắc %d tệp, đều có trong gói' % (len(d), len(refs)))
