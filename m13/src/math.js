/* Công thức trong giao diện, dựng bằng KaTeX (vendor/katex). Mọi hàm trả null khi KaTeX
   chưa nạp hoặc đầu vào lạ, để app dùng lại cách hiển thị chữ thường như cũ. */
(function(){
  var B=String.fromCharCode(92),cache=new Map();
  function tex(s){
    if(cache.has(s))return cache.get(s);
    var h=null;
    try{if(window.katex)h=katex.renderToString(s,{output:'htmlAndMathml',throwOnError:true,strict:'ignore'})}catch(e){}
    if(cache.size>800)cache.clear();
    cache.set(s,h);return h;
  }
  /* tên đối tượng -> TeX: A, A', A_1, AB. Tên lạ thì null. */
  function name(n){n=String(n);return /^[A-Za-z][A-Za-z0-9]*(_\w+)?'*$/.test(n)?n.replace(/_(\w+)/,'_{$1}'):null}
  /* chuỗi giá trị của app -> TeX: bình phương, dấu trừ, độ, "; ", chu vi, cung */
  function val(s){
    return String(s).split('\u00b2').join('^2').split('\u2212').join('-').split('\u00b0').join('^'+B+'circ').split('\u222b').join(B+'int')
      .split('; ').join(';'+B+',').replace(/chu vi|cung/g,function(m){return B+'text{'+m+'}'});
  }
  function row(n,rest,sep){var t=name(n),h=t&&tex(t+(sep===undefined?'=':sep)+val(rest));return h&&'<span class="kn">'+h+'</span>'}
  function num(s){s=String(s);if(/[A-Za-z\u00C0-\u1EF9]{2,}/.test(s.replace(/chu vi|cung/g,'')))return null;var h=tex('='+val(s));return h&&'<span class="kn">'+h+'</span>'}
  function nm(n){var t=name(n),h=t&&tex(t);return h||'<b>'+String(n).replace(/[&<>"]/g,function(c){return '&#'+c.charCodeAt(0)+';'})+'</b>'}
  window.GSM={tex:tex,name:name,val:val,row:row,num:num,nm:nm};
})();
