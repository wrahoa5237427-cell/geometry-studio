/* Thư viện nhúng Geometry Studio vào website khác (không phụ thuộc gói ngoài).
   const gs = GeometryStudio.mount('#chỗ-đặt', { src: 'https://geo.example.com/', height: '600px', tools: true });
   await gs.ready;  const code = await gs.getTikz({ size: 6, wrap: 'tikz' });
   await gs.run('A=(1,2)');  await gs.load(jsonString);  const json = await gs.getJson();  gs.clear();  gs.destroy(); */
(function (g) {
  function mount(target, opts) {
    opts = opts || {};
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) throw new Error('Không tìm thấy phần tử đặt Geometry Studio');
    var url = new URL(opts.src, location.href);
    url.searchParams.set('embed', '1');
    if (opts.tools) url.searchParams.set('tools', '1');
    if (opts.algebra === false) url.searchParams.set('algebra', '0');
    if (opts.props === false) url.searchParams.set('props', '0');
    var f = document.createElement('iframe');
    f.src = url.toString(); f.title = 'Geometry Studio'; f.allow = 'clipboard-write';
    f.style.cssText = 'width:100%;height:' + (opts.height || '560px') + ';border:0';
    var origin = url.origin, n = 0, pend = {}, readyRes, readyRej, ready = new Promise(function (r, j) { readyRes = r; readyRej = j; }), isReady = false;
    ready.then(function () { isReady = true; }, function () {});
    var timer = setTimeout(function () { if (!isReady) readyRej(new Error('Geometry Studio không phản hồi sau ' + ((opts.timeout || 15000) / 1000) + ' giây. Kiểm tra: (1) src đúng địa chỉ trang đã deploy; (2) config.js của Geometry Studio có allowedOrigins chứa origin của trang này (bắt buộc nếu trang của bạn đặt Referrer-Policy: no-referrer).')); }, opts.timeout || 15000);
    function onMsg(e) {
      var d = e.data;
      if (e.source !== f.contentWindow || e.origin !== origin || !d || d.gs !== 1) return;
      if (d.event === 'ready') { clearTimeout(timer); readyRes(); }
      else if (d.event === 'change') { if (opts.onChange) opts.onChange(); }
      else if (d.id && pend[d.id]) { var p = pend[d.id]; delete pend[d.id]; d.ok ? p.res(d.value) : p.rej(new Error(d.error)); }
    }
    addEventListener('message', onMsg);
    function send(op, args) {
      return new Promise(function (res, rej) {
        var id = ++n; pend[id] = { res: res, rej: rej };
        f.contentWindow.postMessage(Object.assign({ gs: 1, id: id, op: op }, args || {}), origin);
      });
    }
    // Phòng khi thông báo 'ready' đến trước lúc trang chủ lắng nghe: hỏi lại khi iframe tải xong
    f.addEventListener('load', function () { send('ping').then(function () { clearTimeout(timer); readyRes(); }, function () {}); });
    el.appendChild(f);
    var call = function (op, args) { return ready.then(function () { return send(op, args); }); };
    return {
      iframe: f, ready: ready,
      getTikz: function (o) { return call('getTikz', { options: o }); },
      optimize: function (o) { return call('gs_optimize', { options: o }); },
      evaluate: function () { return call('gs_evaluate'); },
      lint: function () { return call('gs_lint'); },
      getJson: function () { return call('getJson'); },
      load: function (json) { return call('load', { json: json }); },
      run: function (input) { return call('run', { input: input }); },
      clear: function () { return call('clear'); },
      destroy: function () { clearTimeout(timer); removeEventListener('message', onMsg); f.remove(); }
    };
  }
  g.GeometryStudio = { mount: mount };
})(window);
