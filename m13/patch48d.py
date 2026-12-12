import sys, os
R = os.path.dirname(os.path.abspath(__file__))
path = f'{R}/src/rel.js'
s = open(path, encoding='utf8').read()
old = " return String((typeof TN!=='undefined'&&TN[o.t])||o.t).toLowerCase()+' '+o.n}"
new = " return(LINEOK.has(o.t)?'đường ':String((typeof TN!=='undefined'&&TN[o.t])||o.t).toLowerCase()+' ')+o.n}"
if s.count(old) != 1: sys.exit('LỖI lname: %d' % s.count(old))
open(path, 'w', encoding='utf8').write(s.replace(old, new))
print('OK')
