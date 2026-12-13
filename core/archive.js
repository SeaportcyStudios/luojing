/**
 * 罗经 · 我的卦象 · 本地存档
 * ============================================================
 * 只存结构化数据，不存图片/HTML：
 *   { id, ts, timeStr, date, dayGz, monthZhi, dayZhi,
 *     shiYou, question, r:{...}, duan:{...}, status:'pending'|'hit'|'miss', v:1 }
 * 存储位置：localStorage，单机、不上传。
 * ============================================================ */
(function () {
  var D = window.Diting = window.Diting || {};
  if (D.archive) return;

  var KEY = 'luojing:hexArchive';
  var VERSION = 1;
  var MAX = 200;
  var listeners = [];

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { v: VERSION, items: [] };
      var o = JSON.parse(raw);
      if (Array.isArray(o)) return { v: VERSION, items: o };   /* 兼容早期数组 */
      if (!o || !Array.isArray(o.items)) return { v: VERSION, items: [] };
      return { v: VERSION, items: o.items };
    } catch (e) { return { v: VERSION, items: [] }; }
  }
  function write(o) {
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](o.items); } catch (e) {}
    }
  }
  function signature(rec) {
    var r = rec.r || {};
    var ben = (r.ben && r.ben.name) || '';
    var bian = (r.bian && r.bian.name) || '';
    var moving = ((r.ben && r.ben.lines) || []).filter(function (l) { return l.moving; })
      .map(function (l) { return l.pos; }).join(',');
    /* 每次起卦唯一身份：同一卦、同一问事、不同时间也不能合并成一张卡。
       旧记录没有 castId 时退回 ts / 时间，仍保持各自独立。 */
    var cast = rec.castId || rec.castAt || rec.ts || ((rec.date || '') + '|' + (rec.timeStr || ''));
    return [cast, rec.date || '', rec.question || '', ben, bian, moving].join('|');
  }

  var api = {
    VERSION: VERSION,
    MAX: MAX,

    list: function () {
      var items = read().items.slice();
      items.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
      return items;
    },
    count: function () { return read().items.length; },
    get: function (id) {
      var items = read().items;
      for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
      return null;
    },
    find: function (rec) {
      var items = read().items;
      var sig = signature(rec);
      for (var i = 0; i < items.length; i++) if (signature(items[i]) === sig) return items[i].id;
      return null;
    },
    has: function (rec) {
      var items = read().items;
      var sig = signature(rec);
      for (var i = 0; i < items.length; i++) if (signature(items[i]) === sig) return true;
      return false;
    },
    add: function (rec) {
      var o = read();
      if (o.items.length >= MAX) return { ok: false, reason: 'full' };
      var sig = signature(rec);
      for (var i = 0; i < o.items.length; i++) {
        if (signature(o.items[i]) === sig) return { ok: false, reason: 'dupe', id: o.items[i].id };
      }
      var item = rec;
      item.id = 'hx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      item.ts = Date.now();
      item.v = VERSION;
      item.status = item.status || 'pending';
      o.items.unshift(item);
      write(o);
      return { ok: true, id: item.id, item: item };
    },
    remove: function (id) {
      var o = read();
      var before = o.items.length;
      o.items = o.items.filter(function (x) { return x.id !== id; });
      if (o.items.length !== before) { write(o); return true; }
      return false;
    },
    setStatus: function (id, status) {
      if (['pending', 'hit', 'miss'].indexOf(status) < 0) return false;
      var o = read();
      for (var i = 0; i < o.items.length; i++) {
        if (o.items[i].id === id) { o.items[i].status = status; write(o); return true; }
      }
      return false;
    },
    clear: function () { write({ v: VERSION, items: [] }); },
    onChange: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (x) { return x !== fn; });
      };
    }
  };

  D.archive = api;
})();
