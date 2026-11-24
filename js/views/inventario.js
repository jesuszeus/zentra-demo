/* Inventario multialmacén (M03): existencias por lote, alertas, transferencias y kardex. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'existencias', alm = '', q = '', kprod = '';

  function transferir(prodId) {
    U.modal({
      title: 'Transferencia entre almacenes', icon: 'arrow-left-right',
      body: `<div class="space-y-4">
        ${U.field('Producto', `<select id="tr-p" class="input">${S.s.productos.map(p => `<option value="${p.id}" ${p.id === prodId ? 'selected' : ''}>${h(p.nombre)}</option>`).join('')}</select>`)}
        <div class="grid grid-cols-2 gap-4">
          ${U.field('Origen', `<select id="tr-o" class="input">${U.options(S.s.almacenes.map(a => ({ v: a.id, l: a.nombre })), 'CEN')}</select>`)}
          ${U.field('Destino', `<select id="tr-d" class="input">${U.options(S.s.almacenes.map(a => ({ v: a.id, l: a.nombre })), 'PAB')}</select>`)}
        </div>
        ${U.field('Cantidad', '<input id="tr-q" type="number" min="1" value="10" class="input">')}
        <p class="text-xs text-slate-500" id="tr-disp"></p></div>`,
      onOpen(b) {
        const upd = () => { b.querySelector('#tr-disp').textContent = 'Disponible en origen: ' + S.stock(b.querySelector('#tr-p').value, b.querySelector('#tr-o').value) + ' (sale primero el lote que vence antes)'; };
        b.addEventListener('change', upd); upd();
      },
      actions: [{ label: 'Cancelar' }, { label: 'Transferir', primary: true, icon: 'check', onClick: (b) => {
        const r = U.run(() => { S.transferir(b.querySelector('#tr-p').value, b.querySelector('#tr-o').value, b.querySelector('#tr-d').value, b.querySelector('#tr-q').value); return 1; }, 'Transferencia registrada en el kardex');
        if (!r) return false;
      } }]
    });
  }

  const CATS = ['Antibióticos', 'Soluciones', 'Analgésicos', 'Gastrointestinal', 'Anticoagulantes', 'Material médico', 'Quirúrgico', 'Alimentos', 'Otros'];
  function producto(p) {
    U.editar({ title: p ? 'Editar producto · ' + p.id : 'Nuevo producto', icon: 'package', okMsg: p ? 'Producto actualizado' : 'Producto creado',
      fields: [{ k: 'nombre', label: 'Nombre y presentación', req: true, span: true, ph: 'Ej.: Ibuprofeno 400 mg · tableta' },
               { k: 'codigo', label: 'Código de barras', req: true }, { k: 'cat', label: 'Categoría', type: 'select', options: CATS },
               { k: 'unidad', label: 'Unidad', req: true, ph: 'unidad, vial, caja…' }, { k: 'precio', label: 'Precio de venta (USD)', type: 'number', step: '0.01', min: 0, req: true },
               { k: 'min', label: 'Existencia mínima', type: 'number', min: 0, req: true }, { k: 'prov', label: 'Proveedor preferido', type: 'select', options: () => S.s.proveedores.map(x => ({ v: x.id, l: x.nombre })) }],
      data: p || { cat: 'Material médico', unidad: 'unidad', precio: 1, min: 10, codigo: '7591234' + String(Date.now()).slice(-6) },
      extra: p ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar producto', 'Se elimina ' + h(p.nombre) + ' del catálogo. Solo es posible sin existencia.', () =>
        U.run(() => S.eliminar('productos', p.id, { mod: 'Inventario', label: (x) => x.nombre, enUso: (x) => S.stock(x.id) > 0, motivo: 'No se puede eliminar: tiene existencia. Haga un ajuste de salida primero.' }), 'Producto eliminado'), 'Eliminar'), 30) }] : [],
      onSave: (v) => S.guardar('productos', Object.assign(p ? { id: p.id } : { lotes: [] }, v), { prefijo: 'I', seq: 'prod', mod: 'Inventario', label: (x) => x.nombre }) });
  }
  function ajuste(prodId) {
    U.editar({ title: 'Ajuste de inventario', icon: 'sliders-horizontal', saveLabel: 'Registrar ajuste', okMsg: 'Ajuste registrado en el kardex',
      fields: [{ k: 'prod', label: 'Producto', type: 'select', span: true, options: () => S.s.productos.map(x => ({ v: x.id, l: x.nombre + ' · exist. ' + S.stock(x.id) })) },
               { k: 'tipo', label: 'Tipo', type: 'select', options: ['Entrada', 'Salida'] }, { k: 'alm', label: 'Almacén', type: 'select', options: () => S.s.almacenes.map(a => ({ v: a.id, l: a.nombre })) },
               { k: 'qty', label: 'Cantidad', type: 'number', min: 1, req: true }, { k: 'motivo', label: 'Motivo', type: 'select', options: ['Conteo físico', 'Donación recibida', 'Vencimiento', 'Rotura o daño', 'Error de registro'] },
               { k: 'lote', label: 'Lote (entradas)', ph: 'Se genera si se deja vacío' }, { k: 'vence', label: 'Vencimiento (entradas)', type: 'date' }],
      data: { prod: prodId, tipo: 'Entrada', alm: 'FAR', qty: 10, motivo: 'Conteo físico' },
      foot: '<p class="text-[11px] text-slate-500 mt-3">En Zentra los ajustes requieren aprobación del jefe de almacén; en la demo se aplican al momento.</p>',
      onSave: (v) => S.ajuste(v.prod, v.tipo, v.qty, v.alm, v.lote, v.vence, v.motivo) });
  }

  Z.views.inventario = {
    title: 'Inventario multialmacén',
    desc: 'Existencias por almacén y lote, vencimientos, transferencias y kardex',
    showKardex(prodId) { tab = 'kardex'; kprod = prodId || ''; },
    render(root) {
      const s = S.s;
      const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const prods = s.productos.filter(p => !q || norm(p.nombre + p.codigo + p.cat).includes(norm(q)));
      const bajo = s.productos.filter(p => S.stock(p.id) < p.min).length;
      const valor = s.productos.reduce((a, p) => a + S.stock(p.id) * p.precio, 0);
      const venc = s.productos.reduce((a, p) => a + p.lotes.filter(l => F.dias(l.vence) <= 60).length, 0);

      root.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Productos activos', s.productos.length, 'package', 'blue', s.almacenes.length + ' almacenes')}
          ${U.kpi('Valor del inventario', F.usd(valor), 'coins', 'emerald', 'A precio de venta')}
          ${U.kpi('Bajo mínimo', bajo, 'alert-triangle', 'red', 'Generan requisición')}
          ${U.kpi('Lotes por vencer', venc, 'calendar-clock', 'amber', 'En los próximos 60 días')}
        </div>
        ${U.tabs('inv', [{ id: 'existencias', label: 'Existencias', icon: 'boxes' }, { id: 'lotes', label: 'Lotes y vencimientos', icon: 'calendar-clock' }, { id: 'kardex', label: 'Kardex', icon: 'scroll-text' }], tab)}
        <div id="inv-body"></div>`;
      const body = root.querySelector('#inv-body');
      const filtros = `<div class="p-4 border-b border-slate-100 flex flex-wrap gap-3">
          <div class="relative flex-1 min-w-[200px]"><input id="iq" class="input pl-9" placeholder="Buscar por código, nombre o categoría…" value="${h(q)}"><span class="absolute left-3 top-3 text-slate-400">${U.icon('search')}</span></div>
          <select id="ialm" class="input !w-auto">${U.options([{ v: '', l: 'Todos los almacenes' }].concat(s.almacenes.map(a => ({ v: a.id, l: a.nombre }))), alm)}</select></div>`;

      if (tab === 'existencias') {
        body.innerHTML = U.card('Catálogo de insumos', filtros + U.table(['Código', 'Producto', 'Categoría', { t: 'Precio', cls: 'num' }, { t: 'Existencia', cls: 'num' }, { t: 'Mínimo', cls: 'num' }, 'Estado', ''],
          prods.filter(p => !alm || S.stock(p.id, alm) > 0).map(p => {
            const st = S.stock(p.id, alm || undefined), total = S.stock(p.id), low = total < p.min;
            return `<tr><td class="mono">${p.codigo}</td><td class="font-bold text-slate-800">${h(p.nombre)}<div class="text-[11px] text-slate-400 font-normal">${s.almacenes.map(a => S.stock(p.id, a.id) ? a.id + ' ' + S.stock(p.id, a.id) : '').filter(Boolean).join(' · ')}</div></td>
              <td>${h(p.cat)}</td><td class="num">${F.usd(p.precio)}</td><td class="num font-bold">${F.num(st)} <span class="text-slate-400 font-normal">${p.unidad}</span></td><td class="num text-slate-500">${p.min}</td>
              <td>${low ? U.badge('Bajo mínimo', 'red') : U.badge('Normal', 'green')}</td>
              <td class="text-right whitespace-nowrap"><button class="btn-ghost btn-sm" data-act="edit" data-id="${p.id}" title="Editar producto">${U.icon('pencil')}</button>
                <button class="btn-ghost btn-sm" data-act="aj" data-id="${p.id}" title="Ajuste de inventario">${U.icon('sliders-horizontal')}</button>
                <button class="btn-ghost btn-sm" data-act="tr" data-id="${p.id}" title="Transferir">${U.icon('arrow-left-right')}</button>
                <button class="btn-ghost btn-sm" data-act="kx" data-id="${p.id}" title="Kardex">${U.icon('scroll-text')}</button>
                ${low && Z.app.can('compras') ? `<button class="btn-soft btn-sm" data-act="pedir" data-id="${p.id}">${U.icon('shopping-cart')} Pedir</button>` : ''}</td></tr>`;
          })), { icon: 'boxes', flush: true, right: `<div class="flex gap-2"><button class="btn-ghost btn-sm" data-act="scan">${U.icon('scan-barcode')} Escanear</button><button class="btn-ghost btn-sm" data-act="aj">${U.icon('sliders-horizontal')} Ajuste</button><button class="btn-ghost btn-sm" data-act="tr">${U.icon('arrow-left-right')} Transferir</button><button class="btn-primary btn-sm" data-act="nuevo">${U.icon('plus')} Nuevo producto</button></div>` });
      } else if (tab === 'lotes') {
        const rows = s.productos.flatMap(p => p.lotes.map(l => ({ p, l }))).filter(x => !alm || x.l.alm === alm).sort((a, b) => a.l.vence.localeCompare(b.l.vence));
        body.innerHTML = U.card('Lotes ordenados por vencimiento (FEFO)', filtros + U.table(['Producto', 'Lote', 'Almacén', { t: 'Cantidad', cls: 'num' }, 'Vence', 'Estado'],
          rows.map(({ p, l }) => { const d = F.dias(l.vence); return `<tr><td class="font-semibold">${h(p.nombre)}</td><td class="mono">${h(l.lote)}</td><td>${S.alm(l.alm).nombre}</td><td class="num">${l.qty}</td><td class="whitespace-nowrap">${F.fecha(l.vence)}</td>
            <td>${d <= 30 ? U.badge('Vence en ' + d + ' días', 'red') : d <= 60 ? U.badge('Vence en ' + d + ' días', 'amber') : U.badge('Vigente', 'green')}</td></tr>`; })), { icon: 'calendar-clock', flush: true });
      } else {
        const rows = s.kardex.filter(k => (!kprod || k.prod === kprod) && (!alm || k.alm === alm));
        body.innerHTML = U.card('Kardex de movimientos', `<div class="p-4 border-b border-slate-100 flex flex-wrap gap-3">
            <select id="kprod" class="input !w-auto flex-1 min-w-[200px]">${U.options([{ v: '', l: 'Todos los productos' }].concat(s.productos.map(p => ({ v: p.id, l: p.nombre }))), kprod)}</select>
            <select id="ialm" class="input !w-auto">${U.options([{ v: '', l: 'Todos los almacenes' }].concat(s.almacenes.map(a => ({ v: a.id, l: a.nombre }))), alm)}</select></div>` +
          U.table(['N.º', 'Fecha', 'Tipo', 'Producto', 'Lote', { t: 'Cant.', cls: 'num' }, 'Almacén', 'Referencia', 'Usuario'],
            rows.map(k => `<tr><td class="mono">${k.id}</td><td class="whitespace-nowrap">${F.fechaHora(k.fecha)}</td><td>${U.badge(k.tipo)}</td><td class="font-semibold">${h(S.prod(k.prod).nombre)}</td><td class="mono">${h(k.lote)}</td>
              <td class="num font-bold ${k.tipo === 'Salida' ? 'text-red-600' : 'text-emerald-600'}">${k.tipo === 'Salida' ? '−' : '+'}${k.qty}</td><td>${k.alm}</td><td class="mono">${h(k.ref)}</td><td class="text-xs">${h(k.user)}</td></tr>`), 'Sin movimientos'),
          { icon: 'scroll-text', flush: true, right: `<button class="btn-ghost btn-sm" data-act="xls">${U.icon('file-spreadsheet')} Exportar</button>` });
      }

      const iq = root.querySelector('#iq');
      if (iq) iq.addEventListener('input', () => { q = iq.value; const pos = iq.selectionStart; Z.app.refresh(); const n = document.getElementById('iq'); n.focus(); n.setSelectionRange(pos, pos); });
      root.onchange = (e) => {
        if (e.target.id === 'ialm') { alm = e.target.value; Z.app.refresh(); }
        if (e.target.id === 'kprod') { kprod = e.target.value; Z.app.refresh(); }
      };
      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; if (tab !== 'kardex') kprod = ''; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        ({
          tr: () => transferir(id),
          edit: () => producto(S.prod(id)),
          nuevo: () => producto(null),
          aj: () => ajuste(id),
          kx: () => { tab = 'kardex'; kprod = id; Z.app.refresh(); },
          pedir: () => { Z.views.compras.nuevaReq(id); },
          scan: () => U.toast('En Zentra el lector de código de barras busca el producto al instante.', 'info'),
          xls: () => U.soon('el kardex se exporta en Excel y PDF')
        })[b.dataset.act]();
      };
    }
  };
})();
