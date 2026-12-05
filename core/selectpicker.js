/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * 罗经全量版 · 下拉选择器
 * © 2026 Seaportcy Studios. All rights reserved.
 * ============================================================
 * 替代原生 <select>：选项少时列表比系统滚轮更快。
 * 原生 select 隐藏，值写回并派发 change，模块代码不动。
 * ============================================================
 */
(function () {
  'use strict';

  var el = null;
  var state = { target: null, options: [], value: null, index: 0, opts: {} };

  function build() {
    if (el) return el;
    el = document.createElement('div');
    el.className = 'dp-mask sp-mask';
    el.innerHTML =
      '<div class="dp-panel sp-panel" role="dialog" aria-modal="true">' +
        '<div class="dp-head">' +
          '<span class="dp-title sp-title">选择</span>' +
          '<button class="dp-close" type="button" aria-label="关闭">✕</button>' +
        '</div>' +
        '<div class="sp-list" role="listbox" tabindex="-1"></div>' +
      '</div>';
    document.body.appendChild(el);

    el.addEventListener('click', function (e) {
      if (e.target === el) { close(); return; }
      var b = e.target.closest('button');
      if (b && b.classList.contains('dp-close')) { close(); return; }

      var item = e.target.closest('.sp-item');
      if (item) {
        state.index = +item.getAttribute('data-i');
        commit();
      }
    });

    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var n = state.options.length;
        state.index = (state.index + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
        paint();
        scrollToOn();
        return;
      }
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
    });

    return el;
  }

  function paint() {
    var list = el.querySelector('.sp-list');
    list.innerHTML = state.options.map(function (o, i) {
      return '<div class="sp-item' + (i === state.index ? ' on' : '') +
        '" role="option" aria-selected="' + (i === state.index) + '" data-i="' + i + '">' +
        '<span>' + o.text + '</span>' +
        '<i class="sp-tick"></i></div>';
    }).join('');
  }

  function scrollToOn() {
    var on = el.querySelector('.sp-item.on');
    if (on) on.scrollIntoView({ block: 'nearest' });
  }

  function open(opts) {
    opts = opts || {};
    state.opts = opts;
    state.target = opts.target || null;
    state.options = opts.options || [];
    state.value = opts.value;
    state.index = Math.max(0, state.options.findIndex(function (o) { return o.value === opts.value; }));

    build();
    if (el.parentNode) el.parentNode.removeChild(el);

    document.body.appendChild(el);

    el.querySelector('.sp-title').textContent = opts.title || '选择';

    paint();

    el.classList.remove('show');

    void el.offsetHeight;   // 强制重排，让起始状态先生效

    el.classList.add('show');
    document.documentElement.style.overflow = 'hidden';

    setTimeout(function () {
      var list = el.querySelector('.sp-list');
      if (list) list.focus();
      scrollToOn();
    }, 60);
  }

  function close() {
    if (!el) return;
    el.classList.remove('show');
    document.documentElement.style.overflow = '';
    state.target = null;
  }

  function commit() {
    var o = state.options[state.index];
    if (!o) { close(); return; }
    var t = state.target;
    if (t) {
      t.value = o.value;
      t.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (state.opts.onPick) state.opts.onPick(o);
    close();
  }

  /* ---------- 渐进增强 ---------- */
  function attach(select) {
    if (!select || select.dataset.spAttached === '1') return;
    select.dataset.spAttached = '1';

    select.style.display = 'none';

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'dp-trigger sp-trigger';
    trigger.innerHTML = '<span class="dp-trigger-text"></span>' +
      '<i class="dp-trigger-icon"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
      '<path d="M4.5 6.5L8 10l3.5-3.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg></i>';
    select.parentNode.insertBefore(trigger, select.nextSibling);

    function render() {
      var opt = select.options[select.selectedIndex];
      trigger.querySelector('.dp-trigger-text').textContent = opt ? opt.textContent : '—';
    }
    render();
    select.addEventListener('change', render);

    trigger.addEventListener('click', function () {
      var opts = Array.prototype.map.call(select.options, function (o) {
        return { value: o.value, text: o.textContent };
      });
      var lab = select.closest('.row') && select.closest('.row').querySelector('label');
      open({
        title: lab ? lab.textContent.trim().split('\n')[0] : '选择',
        options: opts,
        value: select.value,
        target: select
      });
    });
  }

  function attachAll(root) {
    (root || document).querySelectorAll('select').forEach(function (s) {
      attach(s);
    });
  }

  window.Diting = window.Diting || {};
  window.Diting.selectpicker = { open: open, close: close, attach: attach, attachAll: attachAll };
})();
