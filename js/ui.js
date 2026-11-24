/* Zentra · Demo — utilidades de interfaz (formato, toasts, modales, piezas visuales). */
(function () {
  const nf = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  Z.h = esc;
  Z.fmt = {
    usd: (n) => '$ ' + nf.format(n || 0),
    bs: (n) => 'Bs ' + nf.format(n || 0),
    num: (n) => new Intl.NumberFormat('es-VE').format(n || 0),
    fecha: (iso) => iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' }) : '',
    hora: (iso) => new Date(iso).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }),
    fechaHora: (iso) => Z.fmt.fecha(iso) + ' · ' + Z.fmt.hora(iso),
    edad: (nac) => { if (!nac) return ''; const n = new Date(nac), h = new Date(); let e = h.getFullYear() - n.getFullYear(); if (h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) e--; return e + ' años'; },
    dias: (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date()) / 86400000),
    hoyLargo: () => new Date().toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  };

  const BADGE = {
    slate: 'bg-slate-100 text-slate-600 border-slate-200', blue: 'bg-blue-50 text-blue-700 border-blue-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200', amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200', indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    violet: 'bg-violet-50 text-violet-700 border-violet-200', cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200'
  };
  const ESTADO_COLOR = {
    'Abierta': 'blue', 'Facturada': 'indigo', 'Por cobrar': 'amber', 'Pagada': 'green', 'Anulada': 'red',
    'Programada': 'blue', 'En espera': 'amber', 'En consulta': 'indigo', 'Atendida': 'green', 'Inasistencia': 'red', 'Cancelada': 'slate',
    'Libre': 'green', 'Ocupada': 'blue', 'Limpieza': 'amber', 'Aislamiento': 'red',
    'Por aprobar': 'amber', 'Convertida': 'indigo', 'Enviada': 'blue', 'Recibida': 'green',
    'Pendiente': 'amber', 'En proceso': 'blue', 'Validada': 'green', 'Despachada': 'green',
    'Entrada': 'green', 'Salida': 'red', 'Preoperatorio': 'amber', 'En cirugía': 'red', 'Recuperación': 'green',
    'Rechazada': 'red', 'Bloqueada': 'slate', 'Reportada': 'amber', 'Asignada': 'blue', 'Cerrada': 'green', 'Activo': 'green', 'Inactivo': 'slate',
    'Alta': 'red', 'Media': 'amber', 'Baja': 'slate', 'Correctivo': 'red', 'Preventivo': 'blue'
  };

  const U = {
    badge(text, color) {
      color = color || ESTADO_COLOR[text] || 'slate';
      return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold whitespace-nowrap ${BADGE[color]}">${esc(text)}</span>`;
    },
    icon(name, cls) { return `<i data-lucide="${name}" class="${cls || 'w-4 h-4'}"></i>`; },
    icons() { if (window.lucide) window.lucide.createIcons(); },

    card(title, body, opts) {
      opts = opts || {};
      return `<section class="card ${opts.cls || ''}">
        ${title ? `<div class="card-head"><h3 class="card-title">${opts.icon ? U.icon(opts.icon, 'w-4 h-4 text-blue-600') : ''}${title}</h3>${opts.right || ''}</div>` : ''}
        <div class="${opts.flush ? '' : 'p-5'}">${body}</div></section>`;
    },
    kpi(label, value, icon, color, sub) {
      return `<div class="kpi-card"><div class="min-w-0"><p class="kpi-label">${label}</p>
        <p class="kpi-value kpi-${color}">${value}</p>${sub ? `<p class="text-[11px] text-slate-400 font-semibold mt-0.5 truncate">${sub}</p>` : ''}</div>
        <div class="kpi-icon ${color}">${U.icon(icon, 'w-5 h-5')}</div></div>`;
    },
    table(headers, rows, empty) {
      return `<div class="table-wrap"><table class="ztable"><thead><tr>${headers.map(h => `<th class="${h.cls || ''}">${h.t || h}</th>`).join('')}</tr></thead>
        <tbody>${rows.length ? rows.join('') : `<tr><td colspan="${headers.length}" class="text-center text-slate-400 py-8">${empty || 'Sin registros'}</td></tr>`}</tbody></table></div>`;
    },
    tabs(id, items, active) {
      return `<div class="tabs" role="tablist">${items.map(t => `<button class="tab ${t.id === active ? 'active' : ''}" data-tab="${id}:${t.id}">${t.icon ? U.icon(t.icon) : ''}${t.label}</button>`).join('')}</div>`;
    },
    field(label, input) { return `<label class="block"><span class="field-label">${label}</span>${input}</label>`; },
    options(list, sel) { return list.map(o => { const v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o; return `<option value="${esc(v)}" ${sel != null && String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`; }).join(''); },

    /* ---------- Formulario declarativo (D2) ----------
       campo: { k, label, type: text|number|date|time|select|textarea|checkbox|password|email, options, req, span, min, step, ph, help, def } */
    form(fields, data) {
      data = data || {};
      return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${fields.map(f => {
        const v = data[f.k] != null ? data[f.k] : f.def, id = 'f-' + f.k, span = f.span ? 'sm:col-span-2' : '';
        const req = f.req ? ' <span class="text-red-500">*</span>' : '';
        if (f.type === 'checkbox') return `<label class="flex items-center gap-2 text-sm font-semibold text-slate-700 ${span} sm:pt-6"><input id="${id}" type="checkbox" class="accent-blue-600 w-4 h-4" ${v ? 'checked' : ''}> ${f.label}</label>`;
        let inp;
        if (f.type === 'select') inp = `<select id="${id}" class="input">${U.options(typeof f.options === 'function' ? f.options() : f.options, v)}</select>`;
        else if (f.type === 'textarea') inp = `<textarea id="${id}" rows="${f.rows || 3}" class="input" placeholder="${esc(f.ph || '')}">${esc(v == null ? '' : v)}</textarea>`;
        else inp = `<input id="${id}" type="${f.type || 'text'}" class="input" value="${esc(v == null ? '' : v)}" ${f.step ? `step="${f.step}"` : ''} ${f.min != null ? `min="${f.min}"` : ''} placeholder="${esc(f.ph || '')}" ${f.ro ? 'readonly' : ''}>`;
        return `<label class="block ${span}"><span class="field-label">${f.label}${req}</span>${inp}${f.help ? `<span class="block text-[11px] text-slate-400 mt-1">${f.help}</span>` : ''}</label>`;
      }).join('')}</div>`;
    },
    readForm(b, fields) {
      const o = {};
      fields.forEach(f => {
        const el = b.querySelector('#f-' + f.k); if (!el) return;
        let v = f.type === 'checkbox' ? el.checked : el.value;
        if (f.type === 'number') v = v === '' ? null : +v; else if (typeof v === 'string') v = v.trim();
        if (f.req && (v === '' || v == null)) Z.store.err(f.label + ' es obligatorio');
        if (f.type === 'number' && f.min != null && v != null && v < f.min) Z.store.err(f.label + ' debe ser mayor o igual a ' + f.min);
        o[f.k] = v;
      });
      return o;
    },
    /* Modal de edición: valida y, si onSave lanza un error de negocio, queda abierto mostrando el mensaje */
    editar(o) {
      return U.modal({
        title: o.title, icon: o.icon || 'pencil', wide: o.wide, onOpen: o.onOpen,
        body: (o.intro || '') + U.form(o.fields, o.data) + (o.foot || '') + '<p data-err class="hidden mt-4 text-sm font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2"></p>',
        actions: (o.extra || []).concat([{ label: 'Cancelar' }, { label: o.saveLabel || 'Guardar', primary: true, icon: o.saveIcon || 'save', onClick: (b, close) => {
          const box = b.querySelector('[data-err]');
          try { o.onSave(U.readForm(b, o.fields), b); }
          catch (e) { if (!e.demo) throw e; box.textContent = e.message; box.classList.remove('hidden'); return false; }
          if (o.okMsg !== false) U.toast(o.okMsg || 'Cambios guardados');
        } }])
      });
    },
    /* Pide un texto (motivo) y ejecuta la acción */
    prompt(title, label, onOk, o) {
      o = o || {};
      U.editar({ title, icon: o.icon || 'message-square', intro: o.intro || '', fields: [{ k: 'v', label, type: o.type || 'text', req: true, span: true, def: o.def, ph: o.ph }],
        saveLabel: o.saveLabel || 'Confirmar', saveIcon: 'check', okMsg: o.okMsg, onSave: (v) => onOk(v.v) });
    },
    rowActions(btns) {
      return `<div class="flex justify-end gap-1 whitespace-nowrap">${btns.filter(Boolean).map(b => `<button class="${b.cls || 'btn-ghost'} btn-sm" data-act="${b.act}" data-id="${esc(b.id)}" title="${esc(b.title || b.label || '')}">${U.icon(b.icon)}${b.label ? ' ' + b.label : ''}</button>`).join('')}</div>`;
    },

    toast(msg, type) {
      const c = { ok: 'border-emerald-200 text-emerald-800 bg-emerald-50', err: 'border-red-200 text-red-800 bg-red-50', info: 'border-blue-200 text-blue-800 bg-blue-50' }[type || 'ok'];
      const ic = { ok: 'check-circle-2', err: 'alert-triangle', info: 'info' }[type || 'ok'];
      const el = document.createElement('div');
      el.className = `toast flex items-start gap-2 border ${c} rounded-xl px-4 py-3 text-sm font-semibold shadow-lg max-w-sm`;
      el.innerHTML = U.icon(ic, 'w-4 h-4 mt-0.5 shrink-0') + `<span>${esc(msg)}</span>`;
      document.getElementById('toast-container').appendChild(el); U.icons();
      setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(-6px)'; }, 3200);
      setTimeout(() => el.remove(), 3600);
    },

    /* Ejecuta una acción del store y muestra el error de negocio como toast */
    run(fn, okMsg) {
      try { const r = fn(); if (okMsg) U.toast(typeof okMsg === 'function' ? okMsg(r) : okMsg); return r; }
      catch (e) { if (e.demo) { U.toast(e.message, 'err'); return null; } throw e; }
    },

    modal(o) {
      const root = document.getElementById('modal-root');
      const wrap = document.createElement('div');
      wrap.className = 'fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4';
      wrap.innerHTML = `<div class="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" data-close></div>
        <div class="modal-panel relative bg-white w-full ${o.wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col">
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h3 class="font-black text-slate-900 flex items-center gap-2">${o.icon ? U.icon(o.icon, 'w-5 h-5 text-blue-600') : ''}${esc(o.title)}</h3>
            <button class="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400" data-close aria-label="Cerrar">${U.icon('x', 'w-5 h-5')}</button>
          </div>
          <div class="px-6 py-5 overflow-y-auto" data-body>${o.body}</div>
          ${o.actions ? `<div class="px-6 py-4 border-t border-slate-100 flex flex-wrap justify-end gap-2">${o.actions.map((a, i) => `<button class="${a.primary ? 'btn-primary' : 'btn-ghost'}" data-act-i="${i}">${a.icon ? U.icon(a.icon) : ''}${a.label}</button>`).join('')}</div>` : ''}
        </div>`;
      const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
      const onKey = (e) => { if (e.key === 'Escape') close(); };
      document.addEventListener('keydown', onKey);
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]')) return close();
        const b = e.target.closest('[data-act-i]');
        if (b) { const a = o.actions[+b.dataset.actI]; const keep = a.onClick ? a.onClick(wrap.querySelector('[data-body]'), close) : null; if (keep !== false && !a.keepOpen) close(); }
      });
      root.appendChild(wrap); U.icons();
      const first = wrap.querySelector('[data-body] input, [data-body] select, [data-body] textarea'); if (first) setTimeout(() => first.focus(), 50);
      if (o.onOpen) o.onOpen(wrap.querySelector('[data-body]'), close);
      return close;
    },
    confirm(title, text, onYes, label) {
      U.modal({ title, icon: 'help-circle', body: `<p class="text-sm text-slate-600">${text}</p>`, actions: [{ label: 'Cancelar' }, { label: label || 'Confirmar', primary: true, onClick: onYes }] });
    },
    soon(what) { U.toast('En Zentra ' + what + '. En esta demo no se descarga nada.', 'info'); },

    pulseTx() {
      const b = document.getElementById('tx-count'); if (!b) return;
      b.textContent = Z.store.s.transacciones.length; b.classList.remove('hidden');
      const btn = document.getElementById('tx-btn'); if (btn) { btn.classList.remove('pulse'); void btn.offsetWidth; btn.classList.add('pulse'); }
    },

    charts: [],
    chart(canvasId, cfg) {
      const el = document.getElementById(canvasId); if (!el || !window.Chart) return;
      U.charts.push(new Chart(el, cfg));
    },
    destroyCharts() { U.charts.forEach(c => c.destroy()); U.charts = []; }
  };

  Z.ui = U;
})();
