const F=require('./gs-facts-engine.js');
// Hình của Câu 24 (vd27): Q ở AB, R ở phần kéo dài của AC, QR cắt BC tại D
const pts={A:[3.6,5.6],B:[0,0],C:[5.6,0],D:[3.6,0],Q:[1.4,2.2],R:[4.9,-0.9],M:[2.8,0]};
console.log(F.check(pts,{type:'polygon',names:['B','C','R','Q']}).explain);
console.log(F.check(pts,{type:'polygon',names:['B','Q','C','R']}).explain);
console.log(F.check({A:[0,0],B:[1,0],C:[3,0]},{type:'triangle',names:['A','B','C']}).explain);
console.log(F.check({A:[0,0],B:[1,0],C:[3,0],D:[4,0]},{type:'order',names:['A','C','B','D']}).explain);
const T={A:[0,0],B:[4,0],C:[0,3],D:[10,0],E:[13,-9],F:[11,1]};
console.log(F.similar(T,['A','B','C'],['D','E','F']).explain);
console.log(F.describe({A:[0,0],B:[4,0],C:[0,3],M:[2,0],N:[0,1.5]},{edges:[['A','B'],['B','C'],['C','A']]}));
