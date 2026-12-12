import sys, os
R = os.path.dirname(os.path.abspath(__file__))

def patch(path, edits):
    s = open(path, encoding='utf8').read()
    for old, new, cnt, tag in edits:
        if s.count(old) != cnt: sys.exit('LỖI %s: %d != %d' % (tag, s.count(old), cnt))
        s = s.replace(old, new)
    open(path, 'w', encoding='utf8').write(s)

patch(f'{R}/src/rel.js', [
  # hộp chọn mặc định không đánh dấu: ghi vào hình là hành động chủ động
  ("r.rec=null;r.note='';r.on=false;", "r.rec=null;r.note='';", 1, 'on0'),
  (".join(', ')+'.';r.on=true;", ".join(', ')+'.';", 1, 'on1'),
  ("r.on=true;r.rec={apply:()=>{mk('Ang'", "r.rec={apply:()=>{mk('Ang'", 1, 'on2'),
  ("data-ri=\"${i}\"${r.on?' checked':''}>", "data-ri=\"${i}\">", 1, 'on3'),
  # bộ ba đường cùng đi qua một điểm dựng sẵn: hiển nhiên, không liệt kê
  ("/* ---------- quét ---------- */\nfunction scan(scope){",
   "/* ---------- quét ---------- */\nconst thru=o=>(o.t==='Seg'||o.t==='Line'||o.t==='Ray'||o.t==='Vec')?[o.a[0],o.a[1]]:(o.t==='Perp'||o.t==='Par')?[o.a[0]]:[];\nfunction scan(scope){", 1, 'thru'),
  ("const res={scope,total,np,nl,ns,nc,trials:TRIALS,rows:[],now:0,unver:0,tooMany:false,ms:0};",
   "const res={scope,total,np,nl,ns,nc,trials:TRIALS,rows:[],now:0,unver:0,trivial:0,tooMany:false,ms:0};", 1, 'res'),
  ("for(let i=0;i<nl;i++){const a=lns[i];for(let j=i+1;j<nl;j++){const b=lns[j];",
   "const TH=new Map(lns.map(o=>[o.id,new Set(thru(o))]));\n for(let i=0;i<nl;i++){const a=lns[i];for(let j=i+1;j<nl;j++){const b=lns[j];", 1, 'TH'),
  ("for(let k=j+1;k<nl;k++)if(mCon(a.v,b.v,lns[k].v,sc)===1)cand.push({k:'con',ids:[a.id,b.id,lns[k].id]})}}",
   "for(let k=j+1;k<nl;k++){const c=lns[k];if(mCon(a.v,b.v,c.v,sc)!==1)continue;\n   if([...TH.get(a.id)].some(x=>TH.get(b.id).has(x)&&TH.get(c.id).has(x)))res.trivial++;else cand.push({k:'con',ids:[a.id,b.id,c.id]})}}}", 1, 'con'),
  (" if(R.unver)s+=` ${R.unver} bộ không kiểm chứng được vì hình bị suy biến khi kéo.`;",
   " if(R.unver)s+=` ${R.unver} bộ không kiểm chứng được vì hình bị suy biến khi kéo.`;\n if(R.trivial)s+=` ${R.trivial} bộ ba đường cùng đi qua một điểm đã dựng không được liệt kê.`;", 1, 'sum'),
  ("`Đã ghi ${done} mục.`", "`Đã ghi ${done} mục. Muốn bỏ thì đóng hộp thoại rồi bấm Hoàn tác.`", 1, 'msg'),
])
print('OK')
