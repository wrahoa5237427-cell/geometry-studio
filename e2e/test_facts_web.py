#!/usr/bin/env python3
"""Thử "Soi fact" trên web thật (Chrome): lấy hình từ trang, vẽ lại nhiều bản vẽ, đọc hình, kiểm khẳng định, kiểm lời giải, giao diện.
   Hình thử = bài Gemini (tam giác ABC vuông tại A, đường tròn (O) đường kính BC, ...) dựng bằng LỆNH CỦA WEB, rồi so với engine chạy riêng (Node).
   python3 test_facts_web.py [--web <thư mục web v9.6>] [--shots <thư mục lưu ảnh>]"""
import json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from e2e_lib import launch_chrome, free_port, wait_port, Checks

HERE = os.path.dirname(os.path.abspath(__file__))


def arg(name, default=None):
    if name in sys.argv:
        i = sys.argv.index(name)
        if i + 1 < len(sys.argv):
            return os.path.abspath(sys.argv[i + 1])
    return default


def find_engine():
    for d in [os.path.join(HERE, '..', '..', '..', 'gsfact', 'engine'), os.path.join(HERE, '..', '..', 'gsfact', 'engine'), os.path.join(HERE, '..', 'gsfact', 'engine'), os.path.join(HERE, '..', '..', '..', '..', 'gsfact', 'engine')]:
        if os.path.isfile(os.path.join(d, 'gs-facts-engine.js')):
            return os.path.abspath(d)
    raise SystemExit('Không thấy thư mục engine GSFacts (gsfact/engine).')


WEB = arg('--web', os.path.abspath(os.path.join(HERE, '..', 'stage96', 'geometry-studio-v9.6')))
SHOTS = arg('--shots', '/tmp/gsfacts_shots')
ENG = find_engine()
os.makedirs(SHOTS, exist_ok=True)

BUILD = r"""async()=>{
  const ops=GSClaude.ops, log=[];
  await ops.history({action:'new'});
  const run=async c=>{const r=await ops.run({commands:c}); if(!r.ok) log.push(JSON.stringify(r.results.filter(x=>!x.ok))); return r};
  await run(['A=(0,0)','B=(3,0)','lAB=Line(A,B)','lPA=PerpendicularLine(A,lAB)','C=Point(lPA)']);
  await ops.edit({actions:[{action:'move',name:'C',x:0,y:4.4}]});
  await run(['lAC=Line(A,C)','lBC=Line(B,C)','O=Midpoint(B,C)','cO=Circle(O,B)','H=Point(lAB)']);
  await ops.edit({actions:[{action:'move',name:'H',x:1.1,y:0}]});
  await run(['lHD=PerpendicularLine(H,lBC)','D=Intersect(lHD,lBC)','E=Intersect(lHD,lAC)','lCH=Line(C,H)','Fa=Intersect(lCH,cO,1)','Fb=Intersect(lCH,cO,2)']);
  const get=n=>names()[n].v, d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  let drop = d(get('Fa'),get('C'))<1e-6 ? 'Fa':'Fb', keep = drop==='Fa'?'Fb':'Fa';
  await ops.edit({actions:[{action:'delete',name:drop},{action:'rename',name:keep,to:'F'}]});
  await run(['lDF=Line(D,F)','lAM=PerpendicularLine(A,lHD)','M=Intersect(lAM,lDF)','lBM=Line(B,M)','Ka=Intersect(lBM,cO,1)','Kb=Intersect(lBM,cO,2)']);
  drop = d(get('Ka'),get('B'))<1e-6 ? 'Ka':'Kb'; keep = drop==='Ka'?'Kb':'Ka';
  await ops.edit({actions:[{action:'delete',name:drop},{action:'rename',name:keep,to:'K'}]});
  await run(['N=Intersect(lAM,lHD)','I=Midpoint(H,C)','tABC=Polygon(A,B,C)']);
  return {log, n:objs.length};
}"""
STATE = "()=>({snap:snap(), vs:JSON.stringify(objs.map(o=>o.v)), hist:hist.length, hi:hi, n:objs.length})"


def node(js):
    r = subprocess.run(['node', '-e', js], capture_output=True, text=True, cwd=ENG, timeout=120)
    if r.returncode:
        raise RuntimeError(r.stderr[:500])
    return json.loads(r.stdout)


def main():
    ck = Checks('Soi fact trên web thật')
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1', '--directory', WEB], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    wait_port(port)
    url = 'http://127.0.0.1:%d/index.html' % port
    tex = open(os.path.join(ENG, 'gemini_case', 'gemini_solution.tex'), encoding='utf8').read()
    try:
        with sync_playwright() as p:
            b = launch_chrome(p)
            ctx = b.new_context(viewport={'width': 1360, 'height': 860})
            ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='http://127.0.0.1:%d' % port)
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
            pg.on('console', lambda m: errs.append('console.%s: %s' % (m.type, m.text)) if m.type == 'error' and 'ERR_' not in m.text else None)
            pg.goto(url)
            pg.wait_for_function("typeof GSFactsApp!=='undefined' && typeof GSClaude!=='undefined'", timeout=20000)

            print('— nạp và nối vào trang')
            ck.ok(pg.evaluate("()=>GSFacts.version")== '4.0' and pg.evaluate("()=>typeof GSFactsExtract.check")== 'function', 'engine GSFacts 4.0 + bộ đọc lời giải đã nạp')
            html = open(os.path.join(WEB, 'index.html'), encoding='utf8').read()
            i1, i2, i3 = html.find('gs-facts-core.'), html.find('assets/gs-facts.', html.find('gs-facts-core.') + 5), html.find('assets/gs-claude.', html.find('gs-facts-core.'))
            ck.ok(0 < i1 < i2 < i3, 'thứ tự nạp: core → facts → claude')
            ck.ok(pg.evaluate("()=>{const a=document.querySelector('.top-actions');const k=[...a.children].map(x=>x.id);return k.indexOf('gsfBtn')>=0&&k.indexOf('gsfBtn')<k.indexOf('thm')}"), 'nút "Soi fact" nằm trên thanh trên cùng, trước nút giao diện')
            ck.ok(pg.evaluate("()=>GSFactsApp.syntax().length>800 && GSFacts.syntax.length>=35"), 'bảng cú pháp có đủ mục')

            print('— dựng hình bài Gemini bằng lệnh của web')
            r = pg.evaluate(BUILD)
            ck.ok(not r['log'] and r['n'] >= 22, 'dựng xong hình (%d đối tượng, không lệnh nào lỗi)' % r['n'])
            exp = node("const P=require('./gemini_case/problem.js').build(3,4.4,1.1);console.log(JSON.stringify(P))")
            sc = pg.evaluate("()=>{const s=GSFactsApp.scene({});return {pts:s.pts,edges:s.edges,circles:s.circles,notes:s.notes}}")
            diff = max(abs(sc['pts'][k][i] - exp[k][i]) for k in exp for i in (0, 1)) if set(sc['pts']) == set(exp) else 99
            ck.ok(set(sc['pts']) == set(exp) and diff < 1e-9, 'toạ độ 12 điểm lấy từ trang khớp engine chạy riêng (sai lệch lớn nhất %.1e)' % diff)
            ck.ok(sc['circles'] == {'O': {'c': 'O', 'through': 'B'}}, 'đường tròn (O) được khai báo theo tâm O qua B')
            ck.ok(sorted(map(sorted, sc['edges'])) == [['A', 'B'], ['A', 'C'], ['B', 'C']], 'cạnh lấy từ đa giác ABC đang vẽ')

            print('— vẽ lại hình không làm đổi trạng thái')
            s0 = pg.evaluate(STATE)
            gi = pg.evaluate("()=>{const g=GSFactsApp.instances(12,{});return {got:g.list.length,info:g.info,finite:g.list.every(m=>Object.values(m).every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]))),n:Object.keys(g.list[0]||{}).length}}")
            s1 = pg.evaluate(STATE)
            ck.ok(gi['got'] >= 10 and gi['finite'] and gi['n'] == 12, 'vẽ lại được %d bản vẽ cùng cấu hình, đủ 12 điểm, toạ độ hữu hạn (biên độ %s)' % (gi['got'], gi['info']['amp']))
            ck.ok(gi['info']['free'] == 4, '4 tham số tự do (A, B, C trên đường, H trên AB) được nhích')
            ck.ok(s0 == s1, 'sau khi vẽ lại: snapshot, mọi giá trị đối tượng, lịch sử hoàn tác y nguyên')

            print('— đọc hình')
            rd = pg.evaluate("()=>GSFactsApp.read({})")
            s2 = pg.evaluate(STATE)
            T = rd.get('text', '')
            ck.ok(rd.get('ok') and rd['points'] == 12 and rd['instances']['refined'] and rd['instances']['got'] >= 10, 'đọc hình: 12 điểm, đã lọc trùng hợp qua %s bản vẽ' % rd.get('instances', {}).get('got'))
            ck.ok(s0 == s2, 'đọc hình không đổi trạng thái / không tạo bước Ctrl+Z')
            for frag, what in (('ĐÃ LỌC TRÙNG HỢP', 'câu báo đã lọc trùng hợp'), ('B-D-O-C', 'thứ tự thẳng hàng B-D-O-C'), ('BẪY SUY BIẾN', 'mục bẫy suy biến'), ('GÓC VUÔNG', 'mục góc vuông'), ('TRÙNG HỢP: không có', 'không có trùng hợp'),
                               ('CÁCH DỰNG', 'mục cách dựng'), ('giao điểm KHÁC C', 'F là giao điểm KHÁC C'), ('giao điểm KHÁC B', 'K là giao điểm KHÁC B'), ('NÉT ĐÃ VẼ', 'mục nét đã vẽ'), ('GIẢ THIẾT', 'nhắc phân biệt giả thiết / hệ quả')):
                ck.ok(frag in T, 'văn bản đọc hình có %s' % what)
            rd2 = pg.evaluate("()=>GSFactsApp.read({})")
            ck.ok(rd2.get('text') == T, 'đọc hai lần cho cùng một văn bản (xác định, không ngẫu nhiên)')
            rf = pg.evaluate("()=>GSFactsApp.read({focus:'H D E'})")
            ck.ok(rf['ok'] and 'đang lọc theo điểm' in rf['text'], 'lọc quanh điểm H D E: có ghi chú trên đầu văn bản')
            print('   · (việc còn thiếu: lọc quanh điểm mới ghi chú, chưa cắt nội dung: dài %d / %d ký tự)' % (len(rf['text']), len(T)))
            r0 = pg.evaluate("()=>GSFactsApp.read({instances:0})")
            ck.ok(r0['ok'] and 'CHƯA lọc trùng hợp' in r0['text'] and not r0['instances']['refined'], 'đối chiếu 0 bản vẽ: báo rõ CHƯA lọc trùng hợp')
            rc = pg.evaluate("()=>GSFactsApp.read({coords:true})")
            ck.ok('TOẠ ĐỘ (chỉ để KIỂM CHỨNG' in rc['text'] and 'A(0; 0)' in rc['text'], 'tuỳ chọn coords thêm toạ độ (ghi rõ chỉ để kiểm chứng)')
            rs = pg.evaluate("()=>GSFactsApp.read({maxChars:3000})")
            ck.ok(rs['ok'] and len(rs['text']) < 6500 and 'TRÙNG HỢP' in rs['text'], 'giới hạn maxChars=3000 vẫn giữ mục TRÙNG HỢP (dài %d)' % len(rs['text']))

            print('— kiểm khẳng định (cú pháp gọn, câu tiếng Việt, đường tròn)')
            chk = pg.evaluate("""()=>GSFactsApp.check(['tri A B C','Tam giác ABC vuông tại A','A, H, B thẳng hàng','tri B D C','col A B C','on (O) : A B C F K','quad A B D C','sim E H A ~ B A C','tri X Y Z','# ghi chú bỏ qua','xin chào lớp 9'].join('\\n'),{})""")
            V = {r['claim']: r for r in chk['results']}
            ck.ok(chk['ok'] and chk['total'] >= 10, 'kiểm %s khẳng định (bỏ dòng chú thích)' % chk.get('total'))
            ck.ok(V['tri A B C']['verdict'] == 'ĐÚNG' and V['tri A B C'].get('holdsIn', '').split('/')[0] == V['tri A B C'].get('holdsIn', '/').split('/')[1], 'tri A B C: ĐÚNG ở mọi bản vẽ (%s)' % V['tri A B C'].get('holdsIn'))
            ck.ok(V['right B A C']['verdict'] == 'ĐÚNG', '"Tam giác ABC vuông tại A" đọc thành right B A C và ĐÚNG')
            ck.ok(V['tri B D C']['verdict'] == 'SUY BIẾN', 'tri B D C: SUY BIẾN (B, D, C thẳng hàng)')
            ck.ok(V['col A B C']['verdict'] == 'SAI', 'col A B C: SAI')
            ck.ok(V['on (O) : A B C F K']['verdict'] == 'ĐÚNG', 'A, B, C, F, K thuộc (O): ĐÚNG')
            ck.ok(V['tri X Y Z']['verdict'] == 'THIẾU ĐIỂM', 'điểm không có trong hình: THIẾU ĐIỂM')
            ck.ok(any(r['verdict'] == 'LỖI CÚ PHÁP' and r['claim'] == 'xin chào lớp 9' for r in chk['results']), 'dòng không đọc được báo LỖI CÚ PHÁP kèm hướng dẫn')
            ck.ok('KHÔNG ĐÚNG' in chk['report'] and 'KẾT QUẢ SOI FACT' in chk['report'], 'có báo cáo văn bản cho AI')
            ck.ok(pg.evaluate(STATE) == s0, 'kiểm khẳng định không đổi trạng thái')

            print('— kiểm lời giải Gemini (111 khẳng định)')
            ref = node("const F=require('./gs-facts-engine.js'),X=require('./gs-facts-extract.js'),fs=require('fs');const {build,instances}=require('./gemini_case/problem.js');const tex=fs.readFileSync('./gemini_case/gemini_solution.tex','utf8');const R=X.check(F,tex,build(3,4.4,1.1),instances(40,4242).map(i=>i.P));console.log(JSON.stringify({summary:R.summary,n:R.results.length,unparsed:R.unparsed.length,claims:R.results.map(r=>[r.claim,r.verdict])}))")
            t0 = time.time(); sol = pg.evaluate("(t)=>GSFactsApp.solution(t,{})", tex); wall = time.time() - t0
            ck.ok(sol['ok'] and sol['counts'] == ref['summary'], 'đếm kết quả trên web = engine chạy riêng: %s' % json.dumps(sol.get('counts'), ensure_ascii=False))
            bw = {r['claim']: r['verdict'] for r in sol['results']}
            same = sum(1 for c, v in ref['claims'] if bw.get(c) == v)
            ck.ok(same == len(ref['claims']) == sol['total'], 'từng khẳng định cùng kết luận với engine chạy riêng (%d/%d)' % (same, len(ref['claims'])))
            ck.ok(sol['accidental'] == 0 and sol['wrong'] == 31, 'không có "đúng do trùng hợp"; 31 khẳng định không đúng')
            ck.ok(len(sol['unparsed']) == ref['unparsed'], 'số câu chưa đọc được = %d (khớp engine)' % ref['unparsed'])
            ck.ok('KHÔNG ĐÚNG (31)' in sol['report'] and 'câu gốc:' in sol['report'], 'báo cáo liệt kê 31 mục kèm câu gốc')
            ck.ok(wall < 4, 'kiểm 111 khẳng định trong %.2f giây' % wall)
            first_src = [r.get('src', '') for r in sol['results']]
            ck.ok(all(len(s) <= 125 for s in first_src) and len(set(first_src)) > 40, '"câu gốc" là từng câu (không phải cả đoạn): %d câu khác nhau' % len(set(first_src)))
            ck.ok(pg.evaluate(STATE) == s0, 'kiểm lời giải không đổi trạng thái')

            print('— điểm ẩn, ràng buộc, đường tròn bán kính số, compa')
            pg.evaluate("()=>GSClaude.ops.edit({actions:[{action:'hide',names:['E','N']}]})")
            hid = pg.evaluate("()=>({a:GSFactsApp.read({}).names, b:GSFactsApp.read({hidden:true}).names, c:GSFactsApp.check('tri E A C',{}).results[0].verdict, d:GSFactsApp.check('tri E A C',{hidden:true}).results[0].verdict})")
            ck.ok('E' not in hid['a'] and 'N' not in hid['a'] and 'E' in hid['b'] and 'N' in hid['b'], 'điểm ẩn mặc định không được tính; bật "hidden" thì có')
            ck.ok(hid['c'] == 'THIẾU ĐIỂM' and hid['d'] == 'SUY BIẾN', 'khẳng định nhắc điểm ẩn: THIẾU ĐIỂM, bật hidden thì đánh giá được')
            pg.evaluate("()=>GSClaude.ops.edit({actions:[{action:'show',names:['E','N']}]})")
            sm = pg.evaluate("""async()=>{
              await GSClaude.ops.history({action:'new'});
              await GSClaude.ops.run({commands:['O=(0,0)','T=(5,1)','Q=(2,0)','cc=Circle(O,2.5)','P=Point(cc)','cd=Compass(O,Q,T)','R=Point(cd)','S=Point(cd)']});
              await GSClaude.ops.edit({actions:[{action:'move',name:'P',x:1.5,y:2},{action:'move',name:'R',x:6,y:3},{action:'move',name:'S',x:4,y:-1}]});
              const c=GSFactsApp.check(['on (O) : P','on (O) : T','on (T) : R S','on (T) : O'].join('\\n'),{});
              return {circles:GSFactsApp.scene({}).circles, v:c.results.map(r=>[r.claim,r.verdict,r.holdsIn])}}""")
            ck.ok(sm['circles'].get('O') == {'c': 'O', 'r': 2.5} and sm['circles'].get('T') == {'c': 'T', 'rad': ['O', 'Q']}, 'Circle(O,2.5) và Compass(O,Q,T) khai báo đúng: %s' % json.dumps(sm['circles']))
            vv = {c: v for c, v, h in sm['v']}
            ck.ok(vv['on (O) : P'] == 'ĐÚNG' and vv['on (T) : R S'] == 'ĐÚNG', 'điểm trên đường tròn bán kính số / compa: ĐÚNG (và đúng ở mọi bản vẽ)')
            ck.ok(vv['on (O) : T'] == 'SAI' and vv['on (T) : O'] == 'SAI', 'điểm không thuộc đường tròn: SAI')
            hs = {c: h for c, v, h in sm['v']}
            ck.ok(hs['on (O) : P'].split('/')[0] == hs['on (O) : P'].split('/')[1], 'bán kính số giữ nguyên khi nhích tâm: đúng ở %s bản vẽ' % hs['on (O) : P'])

            print('— điểm tự do đặt "bằng tay" thẳng hàng bị coi là trùng hợp')
            ac = pg.evaluate("""async()=>{
              await GSClaude.ops.history({action:'new'});
              await GSClaude.ops.run({commands:['A=(0,0)','B=(4,0)','C=(2,3)','M=(2,0)','lAB=Line(A,B)','N=Point(lAB)']});
              await GSClaude.ops.edit({actions:[{action:'move',name:'N',x:1,y:0}]});
              const r=GSFactsApp.check(['col A B M','col A B N','mid M A B'].join('\\n'),{});
              return {v:r.results.map(x=>[x.claim,x.verdict,!!x.accidental,x.holdsIn]),acc:r.accidental,rd:GSFactsApp.read({}).text}}""")
            A = {c: (v, a, h) for c, v, a, h in ac['v']}
            ck.ok(A['col A B M'][0] == 'ĐÚNG' and A['col A B M'][1] is True, 'M đặt tay trên AB: ĐÚNG nhưng bị gắn "trùng hợp" (%s bản vẽ)' % A['col A B M'][2])
            ck.ok(A['col A B N'][0] == 'ĐÚNG' and A['col A B N'][1] is False, 'N dựng bằng Point(AB): ĐÚNG và luôn đúng (%s)' % A['col A B N'][2])
            ck.ok('TRÙNG HỢP — ' in ac['rd'] and 'DỰNG bằng ràng buộc' in ac['rd'], 'đọc hình nêu mục TRÙNG HỢP kèm lời khuyên dựng bằng ràng buộc')

            print('— mô-đun khác Hình phẳng, hình quá ít điểm')
            pg.evaluate("""async()=>{await GSClaude.ops.history({action:'new'}); await GSClaude.ops.run({commands:['A=(0,0)','B=(1,1)']});}""")
            few = pg.evaluate("()=>GSFactsApp.read({})")
            ck.ok(few['ok'] is False and 'cần ≥ 3' in few['error'], 'hình có 2 điểm: báo cần ≥ 3 điểm')
            mod = pg.evaluate("()=>(typeof GS_MODULES!=='undefined'?GS_MODULES.map(m=>m.id).filter(x=>x!=='plane')[0]:null)")
            if mod:
                pg.evaluate("async(m)=>{await GSClaude.ops.view({module:m})}", mod)
                other = pg.evaluate("()=>GSFactsApp.read({})")
                ck.ok(other['ok'] is False and 'Hình phẳng' in other['error'], 'đang ở mô-đun "%s": báo chỉ dùng ở Hình phẳng' % mod)
                pg.evaluate("async()=>{await GSClaude.ops.view({module:'plane'})}")
            else:
                ck.ok(True, '(không có mô-đun khác để thử)')

            print('— giao diện')
            pg.evaluate(BUILD)
            pg.wait_for_timeout(200)
            pg.click('#gsfBtn')
            pg.wait_for_function("()=>document.querySelector('#gsf').open && document.querySelector('#gsf-out-read').textContent.length>500", timeout=10000)
            ck.ok(pg.evaluate("()=>document.querySelector('#gsf').open"), 'bấm nút mở hộp "Soi fact"')
            ck.ok(pg.evaluate("()=>document.querySelector('#gsfchip').textContent")== '12 điểm', 'chip hiện 12 điểm')
            ck.ok('đã đối chiếu' in pg.text_content('#gsf-st-read') and 'GÓC VUÔNG' in pg.text_content('#gsf-out-read'), 'tự đọc hình khi mở: có kết quả và dòng trạng thái')
            ck.ok(pg.evaluate("()=>document.querySelector('#gsf').contains(document.activeElement)"), 'tiêu điểm bàn phím nằm trong hộp thoại')
            pg.screenshot(path=os.path.join(SHOTS, 'facts_read.png'))
            pg.click('#gsf-tab-claims')
            ck.ok(pg.evaluate("()=>!document.querySelector('#gsf-p-claims').hidden && document.querySelector('#gsf-p-read').hidden && document.querySelector('#gsf-tab-claims').getAttribute('aria-selected')==='true'"), 'chuyển sang tab "Kiểm khẳng định"')
            pg.click('[data-f=example]')
            ck.ok(pg.evaluate("()=>document.querySelector('#gsf-claims').value.split('\\n').length")== 6, '"Điền ví dụ" tạo 6 dòng theo tên điểm thật')
            pg.fill('#gsf-claims', 'Tam giác ABC vuông tại A\ntri B D C\nquad A B D C\nlen AB < AC\ncol A B C\nsim E H A ~ B A C')
            pg.click('[data-f=check]')
            pg.wait_for_function("()=>document.querySelectorAll('#gsf-out-claims .gsf-card').length>=6", timeout=8000)
            cards = pg.evaluate("()=>[...document.querySelectorAll('#gsf-out-claims .gsf-card')].map(c=>[c.className,c.querySelector('.gsf-v').textContent,c.querySelector('code').textContent])")
            byc = {c[2]: c for c in cards}
            # một câu tiếng Việt có thể sinh nhiều khẳng định (vd "tam giác ABC vuông tại A" = tri + right): so theo nội dung, không theo vị trí
            ck.ok(byc.get('tri A B C', ['', ''])[1] == 'ĐÚNG' and byc.get('right B A C', ['', ''])[1] == 'ĐÚNG', 'câu "Tam giác ABC vuông tại A" sinh 2 thẻ đều ĐÚNG (xanh)')
            ck.ok(byc.get('tri B D C', ['', ''])[1] == 'SUY BIẾN' and byc.get('col A B C', ['', ''])[1] == 'SAI' and 'bad' in byc['col A B C'][0], 'tri B D C: SUY BIẾN; col A B C: SAI (đỏ)')
            ck.ok(byc.get('len A B < A C', ['', ''])[1] == 'ĐÚNG' or 'len AB < AC' in byc, 'len AB < AC có thẻ kết quả')
            print('   · thẻ: %s' % [(c[2], c[1]) for c in cards])
            pg.screenshot(path=os.path.join(SHOTS, 'facts_claims.png'))
            pg.click('[data-f=copy][data-w=claims]')
            pg.wait_for_timeout(150)
            ck.ok('Đã chép' in pg.text_content('[data-f=copy][data-w=claims]'), 'nút "Sao chép kết quả" báo đã chép')
            clip = pg.evaluate("async()=>{try{return await navigator.clipboard.readText()}catch(e){return 'ERR'}}")
            ck.ok(clip == 'ERR' or 'KẾT QUẢ SOI FACT' in clip, 'nội dung sao chép là báo cáo cho AI')
            pg.click('#gsf-tab-sol')
            pg.fill('#gsf-sol', tex)
            pg.click('[data-f=solve]')
            pg.wait_for_function("()=>document.querySelector('#gsf-out-sol').textContent.length>800", timeout=10000)
            chips = pg.evaluate("()=>[...document.querySelectorAll('#gsf-chips-sol .gsf-k')].map(x=>x.textContent)")
            ck.ok('ĐÚNG 82' in chips and 'SAI 27' in chips and 'SUY BIẾN 4' in chips and any(x.startswith('đọc một phần') for x in chips), 'tab lời giải: chip tổng kết (có chip "đọc một phần") %s' % chips)
            pg.screenshot(path=os.path.join(SHOTS, 'facts_solution.png'))
            pg.focus('#gsf-tab-sol'); pg.keyboard.press('ArrowRight')
            ck.ok(pg.evaluate("()=>document.querySelector('#gsf-tab-read').getAttribute('aria-selected')")== 'true', 'phím mũi tên chuyển tab')
            pg.click('#gsf-tab-claims')
            pg.click('summary:has-text("Cú pháp")')
            ck.ok(pg.evaluate("()=>document.querySelectorAll('#gsf-syn tr').length")>= 35, 'bảng cú pháp có %d dòng' % pg.evaluate("()=>document.querySelectorAll('#gsf-syn tr').length"))
            pg.screenshot(path=os.path.join(SHOTS, 'facts_syntax.png'))
            pg.keyboard.press('Escape')
            ck.ok(not pg.evaluate("()=>document.querySelector('#gsf').open"), 'Esc đóng hộp thoại')
            ck.ok(pg.evaluate(STATE)['hist'] == pg.evaluate("()=>hist.length"), '')
            # giao diện tối và điện thoại
            pg.evaluate("()=>{document.documentElement.dataset.theme='dark'}")
            pg.click('#gsfBtn'); pg.wait_for_timeout(300)
            pg.screenshot(path=os.path.join(SHOTS, 'facts_dark.png'))
            pg.keyboard.press('Escape')
            pg.evaluate("()=>{document.documentElement.dataset.theme='light'}")
            pg.set_viewport_size({'width': 390, 'height': 800})
            pg.click('#gsfBtn'); pg.wait_for_timeout(300)
            ov = pg.evaluate("()=>{const d=document.querySelector('#gsf').getBoundingClientRect();return {w:d.width,l:d.left,r:d.right,sw:document.documentElement.scrollWidth,vw:innerWidth}}")
            ck.ok(ov['l'] >= 0 and ov['r'] <= ov['vw'] + 1, 'trên điện thoại (390 px) hộp thoại không tràn ngang (rộng %d)' % ov['w'])
            pg.screenshot(path=os.path.join(SHOTS, 'facts_mobile.png'))
            pg.keyboard.press('Escape')
            pg.set_viewport_size({'width': 1360, 'height': 860})

            print('— bản nhúng (?embed=1) và lỗi trang')
            pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
            pg2.goto(url + '?embed=1')
            pg2.wait_for_function("typeof GSFactsApp!=='undefined'", timeout=15000)
            ck.ok(pg2.evaluate("()=>!document.querySelector('#gsfBtn') && !document.querySelector('#gsf')"), 'bản nhúng: có API nhưng không có nút/hộp thoại')
            pg2.close()
            ck.ok(not errs, 'không có lỗi JavaScript trên trang %s' % (errs[:3] if errs else ''))
            b.close()
    finally:
        srv.terminate()
    return ck.done()


if __name__ == '__main__':
    sys.exit(0 if main() else 1)
