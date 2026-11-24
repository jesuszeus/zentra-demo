/* Compras, procura y proveedores (M12): requisición → aprobación → orden de compra → recepción. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'req';

  const flujo = (estado) => {
    const pasos = ['Requisición', 'Aprobación', 'Orden de compra', 'Recepción'];
    const n = { 'Por aprobar': 1, 'Convertida': 2, 'Enviada': 3, 'Recibida': 4 }[estado] || 0;
    return `<div class="flex items-center gap-1">${pasos.map((p, i) => `<span title="${p}" class="h-1.5 w-6 rounded-full ${i < n ? 'bg-blue-600' : 'bg-slate-200'}"></span>`).join('')}</div>`;
  };

  function proveedor(p) {
    U.editar({ title: p ? 'Editar proveedor' : 'Nuevo proveedor', icon: 'factory', okMsg: p ? 'Proveedor actualizado' : 'Proveedor creado',
      fields: [{ k: 'nombre', label: 'Razón social', req: true, span: true }, { k: 'rif', label: 'RIF', req: true, ph: 'J-00000000-0' }, { k: 'tel', label: 'Teléfono' },
               { k: 'contacto', label: 'Persona de contacto' }, { k: 'pago', label: 'Condición de pago', type: 'select', options: ['Contado', 'Crédito 15 días', 'Crédito 30 días', 'Crédito 45 días'] },
               { k: 'entrega', label: 'Tiempo de entrega', ph: 'Ej.: 3 días' }, { k: 'calif', label: 'Calificación (1–5)', type: 'number', min: 1, step: '0.1' }],
      data: p || { pago: 'Contado', entrega: '3 días', calif: 4 },
      extra: p ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar proveedor', 'Se elimina ' + h(p.nombre) + '. Solo es posible si no tiene órdenes ni productos asociados.', () =>
        U.run(() => S.eliminar('proveedores', p.id, { mod: 'Compras', label: (x) => x.nombre, enUso: (x) => S.s.ordenes.some(o => o.prov === x.id) || S.s.productos.some(pr => pr.prov === x.id), motivo: 'No se puede eliminar: tiene órdenes o productos asociados' }), 'Proveedor eliminado'), 'Eliminar'), 30) }] : [],
      onSave: (v) => { if (v.calif > 5) S.err('La calificación máxima es 5'); S.guardar('proveedores', Object.assign(p ? { id: p.id } : {}, v), { prefijo: 'PR', seq: 'prov', w: 1, mod: 'Compras', label: (x) => x.nombre }); } });
  }

  Z.views.compras = {
    title: 'Compras y proveedores',
    desc: 'Requisiciones por departamento, aprobación, órdenes de compra y recepción',
    nuevaReq(prodId) {
      const p = prodId ? S.prod(prodId) : null;
      U.modal({
        title: 'Nueva requisición', icon: 'clipboard-list',
        body: `<div class="space-y-4">
          ${U.field('Departamento solicitante', `<select id="rq-d" class="input">${U.options(['Farmacia', 'Pabellón', 'Hospitalización', 'Cocina', 'Laboratorio'], p && p.cat === 'Alimentos' ? 'Cocina' : 'Farmacia')}</select>`)}
          ${U.field('Producto', `<select id="rq-p" class="input">${S.s.productos.map(x => `<option value="${x.id}" ${x.id === prodId ? 'selected' : ''}>${h(x.nombre)} · exist. ${S.stock(x.id)} / mín. ${x.min}</option>`).join('')}</select>`)}
          ${U.field('Cantidad', `<input id="rq-q" type="number" min="1" class="input" value="${p ? Math.max(p.min * 2 - S.stock(p.id), 10) : 20}">`)}
          <p class="text-xs text-slate-500" id="rq-prov"></p></div>`,
        onOpen(b) { const upd = () => { const x = S.prod(b.querySelector('#rq-p').value); b.querySelector('#rq-prov').textContent = 'Proveedor preferido: ' + S.prov(x.prov).nombre + ' · ' + S.prov(x.prov).pago; }; b.addEventListener('change', upd); upd(); },
        actions: [{ label: 'Cancelar' }, { label: 'Enviar a aprobación', primary: true, icon: 'send', onClick: (b) => {
          const r = U.run(() => S.crearRequisicion(b.querySelector('#rq-d').value, [{ prod: b.querySelector('#rq-p').value, qty: b.querySelector('#rq-q').value }]), (r) => r.id + ' enviada a aprobación');
          if (!r) return false;
          tab = 'req'; if (Z.app.current !== 'compras') Z.app.go('compras');
        } }]
      });
    },
    render(root) {
      const s = S.s;
      root.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Requisiciones por aprobar', s.requisiciones.filter(r => r.estado === 'Por aprobar').length, 'clipboard-list', 'amber', 'Flujo de aprobación')}
          ${U.kpi('Órdenes por recibir', s.ordenes.filter(o => o.estado === 'Enviada').length, 'truck', 'blue', 'Recepción contra orden')}
          ${U.kpi('Comprado este mes', F.usd(s.ordenes.reduce((a, o) => a + o.items.reduce((b, i) => b + i.qty * i.costo, 0), 0)), 'shopping-bag', 'emerald', s.ordenes.length + ' órdenes')}
          ${U.kpi('Proveedores activos', s.proveedores.length, 'factory', 'indigo', 'Con precios y condiciones')}
        </div>
        ${U.tabs('cmp', [{ id: 'req', label: 'Requisiciones', icon: 'clipboard-list' }, { id: 'oc', label: 'Órdenes de compra', icon: 'file-text' }, { id: 'prov', label: 'Proveedores', icon: 'factory' }], tab)}
        <div id="cmp-body"></div>`;
      const body = root.querySelector('#cmp-body');

      if (tab === 'req') {
        body.innerHTML = U.card('Requisiciones de los departamentos', U.table(['N.º', 'Fecha', 'Departamento', 'Productos', 'Avance', 'Estado', ''],
          s.requisiciones.map(r => `<tr><td class="mono">${r.id}</td><td class="whitespace-nowrap">${F.fecha(r.fecha)}</td><td class="font-semibold">${h(r.depto)}</td>
            <td>${r.items.map(i => `${h(S.prod(i.prod).nombre)} × ${i.qty}`).join('<br>')}</td><td>${flujo(r.estado === 'Convertida' ? (s.ordenes.find(o => o.id === r.oc) || {}).estado || 'Convertida' : r.estado)}</td><td>${U.badge(r.estado)}</td>
            <td class="text-right whitespace-nowrap">${r.estado === 'Por aprobar' ? `<button class="btn-ghost btn-sm" data-act="rechazar" data-id="${r.id}">${U.icon('x')} Rechazar</button> <button class="btn-ok btn-sm" data-act="aprobar" data-id="${r.id}">${U.icon('check')} Aprobar y generar OC</button>` : r.estado === 'Rechazada' ? `<span class="text-xs text-red-600">${h(r.motivo || '')}</span>` : `<span class="mono">${h(r.oc || '')}</span>`}</td></tr>`)),
          { icon: 'clipboard-list', flush: true, right: `<button class="btn-primary btn-sm" data-act="nueva">${U.icon('plus')} Nueva requisición</button>` });
      } else if (tab === 'oc') {
        body.innerHTML = U.card('Órdenes de compra', U.table(['N.º', 'Fecha', 'Proveedor', 'Destino', 'Productos', { t: 'Total', cls: 'num' }, 'Estado', ''],
          s.ordenes.map(o => `<tr><td class="mono">${o.id}</td><td class="whitespace-nowrap">${F.fecha(o.fecha)}</td><td class="font-semibold">${h(S.prov(o.prov).nombre)}</td><td>${S.alm(o.alm).nombre}</td>
            <td>${o.items.map(i => `${h(S.prod(i.prod).nombre)} × ${i.qty}`).join('<br>')}</td><td class="num">${F.usd(o.items.reduce((a, i) => a + i.qty * i.costo, 0))}</td><td>${U.badge(o.estado)}</td>
            <td class="text-right whitespace-nowrap">${o.estado === 'Enviada' ? `<button class="btn-ghost btn-sm" data-act="cancelar" data-id="${o.id}" title="Cancelar orden">${U.icon('ban')}</button> <button class="btn-primary btn-sm" data-act="recibir" data-id="${o.id}">${U.icon('package-check')} Recibir</button>` : `<button class="btn-ghost btn-sm" data-act="pdf">${U.icon('file-text')} PDF</button>`}</td></tr>`)),
          { icon: 'file-text', flush: true });
      } else {
        body.innerHTML = `<div class="flex justify-end mb-4"><button class="btn-primary btn-sm" data-act="nprov">${U.icon('plus')} Nuevo proveedor</button></div><div class="grid grid-cols-1 md:grid-cols-2 gap-4">${s.proveedores.map(p => {
          const ocs = s.ordenes.filter(o => o.prov === p.id);
          return U.card('', `<div class="flex items-start gap-3"><div class="kpi-icon indigo">${U.icon('factory', 'w-5 h-5')}</div><div class="min-w-0 flex-1">
            <div class="flex items-start gap-2"><div class="flex-1 min-w-0"><p class="font-black text-slate-900">${h(p.nombre)}</p><p class="mono">${h(p.rif)} · ${h(p.tel || '')}</p></div><button class="btn-ghost btn-sm" data-act="eprov" data-id="${p.id}">${U.icon('pencil')} Editar</button></div>
            <div class="grid grid-cols-2 gap-3 mt-3 text-sm"><div><span class="field-label">Condición</span>${h(p.pago)}</div><div><span class="field-label">Entrega</span>${h(p.entrega)}</div>
            <div><span class="field-label">Contacto</span>${h(p.contacto)}</div><div><span class="field-label">Calificación</span><span class="text-amber-500">${'★'.repeat(Math.round(p.calif))}${'☆'.repeat(5 - Math.round(p.calif))}</span> ${p.calif}</div></div>
            <p class="text-xs text-slate-500 mt-3">${ocs.length} órdenes · ${s.productos.filter(x => x.prov === p.id).length} productos con este proveedor como preferido</p></div></div>`);
        }).join('')}</div>`;
      }

      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        ({
          nueva: () => Z.views.compras.nuevaReq(),
          aprobar: () => { const oc = U.run(() => S.aprobarRequisicion(id), (oc) => 'Orden ' + oc.id + ' generada y enviada al proveedor'); if (oc) { tab = 'oc'; Z.app.refresh(); } },
          recibir: () => U.confirm('Recibir ' + id, 'Se ingresa la mercancía al almacén destino con un lote nuevo y se registra la entrada en el kardex.', () => U.run(() => S.recibirOC(id), 'Mercancía recibida e ingresada al inventario'), 'Recibir'),
          pdf: () => U.soon('la orden de compra se envía en PDF al proveedor'),
          rechazar: () => U.prompt('Rechazar ' + id, 'Motivo', (m) => S.rechazarRequisicion(id, m), { icon: 'x', saveLabel: 'Rechazar', okMsg: 'Requisición rechazada', ph: 'Ej.: hay existencia en almacén central' }),
          cancelar: () => U.confirm('Cancelar ' + id, 'La orden se cancela y se notifica al proveedor.', () => U.run(() => S.cancelarOC(id), 'Orden cancelada'), 'Cancelar orden'),
          nprov: () => proveedor(null),
          eprov: () => proveedor(S.prov(id))
        })[b.dataset.act]();
      };
    }
  };
})();
