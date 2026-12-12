# lớp áp bản vá v9 lên app.js của bản chính: đổi Ineq -> IneqG, bỏ qua / thay một số bước theo nhãn
import re
from framework import Patcher
T = lambda s: re.sub(r"(?<![A-Za-z0-9_])Ineq(?![A-Za-z0-9_])", "IneqG", s)

class TP(Patcher):
    def __init__(s, text, skip=(), ovr=None):
        super().__init__(text); s.skip = set(skip); s.ovr = ovr or {}
    def rep(s, old, new, label, count=1):
        if label in s.skip:
            s.log.append('(bỏ qua) ' + label); return
        if label in s.ovr:
            o = s.ovr[label]; old, new = o[0], o[1]; count = o[2] if len(o) > 2 else 1
        super().rep(T(old), T(new), label, count)
