import re, os
class Patcher:
    def __init__(s, text):
        s.t = text; s.orig = text.split('\n'); s.log = []
    def seg(s, a, b):  # đoạn gốc theo số dòng (1-based), dùng làm chuỗi `old`
        return '\n'.join(s.orig[a-1:b])
    def rep(s, old, new, label, count=1):
        n = s.t.count(old)
        assert n == count, f'[{label}] mong {count} chỗ khớp, thấy {n}: {old[:90]!r}'
        s.t = s.t.replace(old, new); s.log.append(label)
    def rep_re(s, pat, new, label, count=1, flags=0):
        n = len(re.findall(pat, s.t, flags))
        assert n == count, f'[{label}] regex mong {count}, thấy {n}'
        s.t = re.sub(pat, lambda m: new, s.t, flags=flags); s.log.append(label)
