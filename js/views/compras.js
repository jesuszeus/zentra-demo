/* Compras, procura y proveedores (M12): requisición → aprobación → cotizaciones y comparativo → adjudicación → OC
   → recepción contra orden (parcial) → cuentas por pagar → evaluación de proveedores. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'req', reqSel = null;

  const hoyIso = () => new Date().toISOString().slice(0, 10);
  const estrellas = (n) => `<span class="text-amber-500">${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}</span> <span class="text-xs text-slate-500">${Number(n).toFixed(1)}</span>`;
  const flujo = (estado) => {
    const pasos = ['Requisición', 'Aprobación y cotización', 'Orden de compra', 'Recepción'];
    const n = { 'Por aprobar': 1, 'En cotización': 2, 'Convertida': 3, 'Enviada': 3, 'Recibida parcial': 3.5, 'Recibida': 4 }[estado] || 0;
    return `<div class="flex items-center gap-1" title="${pasos.join(' → ')}">${pasos.map((p, i) => `<span class="h-1.5 w-6 rounded-full ${i < Math.floor(n) ? 'bg-blue-600' : i < n ? 'bg-blue-300' : 'bg-slate-200'}"></span>`).join('')}</div>`;
  };
  const prodItems = (items) => items.map(i => `${h(S.prod(i.prod).nombre)} × ${i.qty}`).join('<br>');
  const ocTotal = (o) => o.items.reduce((a, i) => a + i.qty * i.costo, 0);
  const saldoProv = (id) => S.s.cuentasPagar.filter(c => c.prov === id && c.estado === 'Pendiente').reduce((a, c) => a + c.monto, 0);

  function nuevaReq(prodId) {
    const p = prodId ? S.prod(prodId) : null;
    const deptoDef = p && p.cat === 'Alimentos' ? 'Cocina' : 'Farmacia';
    const qtyDef = p ? Math.max(p.min * 2 - S.stock(p.id), 10) : 20;
    const opts = (sel) => S.s.productos.map(x => ({ v: x.id, l: x.nombre + ' · exist. ' + S.stock(x.id) + ' / mín. ' + x.min }));
    const fila = (sel, q) => `<div class="grid grid-cols-12 gap-2 items-center req-row">
      <select class="input col-span-8 req-p">${U.options(opts(), sel)}</select>
      <input type="number" min="1" value="${q || 10}" class="input col-span-3 req-q" title="Cantidad">
      <button type="button" class="btn-ghost btn-sm col-span-1 req-del justify-center" title="Quitar">${U.icon('x')}</button>
    </div>`;
    U.modal({
      title: 'Nueva requisición', icon: 'clipboard-list', wide: true,
      body: `<div class="space-y-4">
        ${U.field('Departamento solicitante', `<select id="req-depto" class="input">${U.options(['Farmacia', 'Pabellón', 'Hospitalización', 'Cocina', 'Laboratorio'], deptoDef)}</select>`)}
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <span class="field-label !mb-0">Medicamentos e insumos solicitados</span>
            <button type="button" id="req-add" class="btn-ghost btn-sm">${U.icon('plus')} Agregar otro producto</button>
          </div>
          <div id="req-items" class="space-y-2">${fila(prodId || S.s.productos[0].id, qtyDef)}</div>
        </div>
        <p class="text-[11px] text-slate-500">Al aprobarla, Zentra pide cotización a los proveedores que ofrecen los productos de la requisición y arma el comparativo.</p>
        <p data-err class="hidden text-sm font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2"></p>
      </div>`,
      onOpen(b) {
        U.icons();
        const box = b.querySelector('#req-items');
        b.querySelector('#req-add').onclick = () => { box.insertAdjacentHTML('beforeend', fila(S.s.productos[0].id, 10)); U.icons(); };
        box.onclick = (e) => {
          const d = e.target.closest('.req-del');
          if (d && box.querySelectorAll('.req-row').length > 1) d.closest('.req-row').remove();
        };
      },
      actions: [{ label: 'Cancelar' }, {
        label: 'Enviar a aprobación', primary: true, icon: 'send',
        onClick: (b) => {
          const map = {};
          [...b.querySelectorAll('.req-row')].forEach(r => {
            const id = r.querySelector('.req-p').value, q = +r.querySelector('.req-q').value;
            map[id] = (map[id] || 0) + q;
          });
          const items = Object.keys(map).map(id => ({ prod: id, qty: map[id] }));
          try {
            S.crearRequisicion(b.querySelector('#req-depto').value, items);
            tab = 'req'; U.toast('Requisición enviada a aprobación');
            if (Z.app.current !== 'compras' && Z.app.can('compras')) Z.app.go('compras');
          } catch (e) {
            if (!e.demo) throw e;
            const err = b.querySelector('[data-err]'); err.textContent = e.message; err.classList.remove('hidden');
            return false;
          }
        }
      }]
    });
  }
  function proveedor(p) {
    U.editar({ title: p ? 'Editar proveedor' : 'Nuevo proveedor', icon: 'factory', okMsg: p ? 'Proveedor actualizado' : 'Proveedor creado',
      fields: [{ k: 'nombre', label: 'Razón social', req: true, span: true }, { k: 'rif', label: 'RIF', req: true, ph: 'J-00000000-0' }, { k: 'tel', label: 'Teléfono' },
               { k: 'contacto', label: 'Persona de contacto' }, { k: 'pago', label: 'Condición de pago', type: 'select', options: ['Contado', 'Crédito 15 días', 'Crédito 30 días', 'Crédito 45 días'] },
               { k: 'entrega', label: 'Tiempo de entrega', ph: 'Ej.: 3 días' }, { k: 'calif', label: 'Calificación (1–5)', type: 'number', min: 1, step: '0.1' }],
      data: p || { pago: 'Contado', entrega: '3 días', calif: 4 },
      extra: p ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar proveedor', 'Se elimina ' + h(p.nombre) + '. Solo es posible si no tiene órdenes ni cotizaciones.', () =>
        U.run(() => S.eliminar('proveedores', p.id, { mod: 'Compras', label: (x) => x.nombre, enUso: (x) => S.s.ordenes.some(o => o.prov === x.id) || S.s.cotizaciones.some(c => c.prov === x.id), motivo: 'No se puede eliminar: tiene órdenes o cotizaciones' }), 'Proveedor eliminado'), 'Eliminar'), 30) }] : [],
      onSave: (v) => { if (v.calif > 5) S.err('La calificación máxima es 5'); S.guardar('proveedores', Object.assign(p ? { id: p.id } : {}, v), { prefijo: 'PR', seq: 'prov', w: 1, mod: 'Compras', label: (x) => x.nombre }); } });
  }
  function precios(p) {
    const lista = S.s.preciosProv.filter(x => x.prov === p.id);
    U.editar({ title: 'Lista de precios · ' + p.nombre, icon: 'tags', wide: true, okMsg: 'Lista de precios actualizada',
      intro: '<p class="text-sm text-slate-500 mb-4">Costo unitario (USD) que ofrece este proveedor. Se usa al pedir cotizaciones.</p>',
      fields: lista.map(x => ({ k: x.prod, label: S.prod(x.prod).nombre + ' · plazo ' + x.entrega + ' d', type: 'number', step: '0.01', min: 0.01, req: true })),
      data: Object.fromEntries(lista.map(x => [x.prod, x.costo])),
      onSave: (v) => { lista.forEach(x => { x.costo = +v[x.prod]; }); S.audit('Compras', 'Lista de precios editada: ' + p.nombre, p.id); S.tx('Precios de ' + p.nombre + ' actualizados', ['Proveedores', 'Bitácora'], p.id); S.emit(); } });
  }

  function recibir(oc) {
    U.editar({ title: 'Recibir ' + oc.id + ' · ' + S.prov(oc.prov).nombre, icon: 'package-check', wide: true, saveLabel: 'Registrar recepción', okMsg: 'Recepción registrada · cuenta por pagar generada',
      intro: '<p class="text-sm text-slate-500 mb-4">Indique lo que llegó realmente. Si es menos de lo pedido, la orden queda "Recibida parcial" con el saldo pendiente.</p>',
      fields: oc.items.map(i => ({ k: i.prod, label: S.prod(i.prod).nombre + ' · pedido ' + i.qty + ' · recibido antes ' + (i.recibido || 0) + ' · pendiente ' + (i.qty - (i.recibido || 0)), type: 'number', min: 0, req: true })),
      data: Object.fromEntries(oc.items.map(i => [i.prod, i.qty - (i.recibido || 0)])),
      onSave: (v) => S.recibirOC(oc.id, v) });
  }
  function evaluar(oc) {
    U.editar({ title: 'Evaluar a ' + S.prov(oc.prov).nombre, icon: 'star', saveLabel: 'Guardar evaluación', okMsg: 'Evaluación registrada · calificación actualizada',
      intro: `<p class="text-sm text-slate-500 mb-4">Orden ${h(oc.id)} · entregada ${F.fecha(oc.recibidaFecha)} (prometida en ${oc.entrega} días).</p>`,
      fields: [{ k: 'p', label: 'Puntualidad (1–5)', type: 'number', min: 1, step: '1', req: true }, { k: 'c', label: 'Calidad del producto (1–5)', type: 'number', min: 1, step: '1', req: true }], data: { p: 4, c: 4 },
      onSave: (v) => S.evaluarProveedor(oc.id, v.p, v.c) });
  }

  /* ---------- Comparativo de cotizaciones ---------- */
  function comparativo(root, body) {
    const s = S.s;
    const conCot = s.requisiciones.filter(r => s.cotizaciones.some(c => c.req === r.id));
    if (!conCot.length) { body.innerHTML = U.card('Comparativo de cotizaciones', '<p class="text-center text-sm text-slate-400 py-8">Aún no hay cotizaciones. Apruebe una requisición para solicitarlas.</p>'); return; }
    if (!reqSel || !conCot.some(r => r.id === reqSel)) reqSel = (conCot.find(r => r.estado === 'En cotización') || conCot[0]).id;
    const r = conCot.find(x => x.id === reqSel), cots = s.cotizaciones.filter(c => c.req === r.id);
    const abierta = r.estado === 'En cotización';
    const cubiertos = new Set((r.ocs || []).flatMap(oid => (s.ordenes.find(o => o.id === oid) || { items: [] }).items.map(i => i.prod)));
    const visItems = abierta ? r.items.filter(it => !cubiertos.has(it.prod)) : r.items;
    const visCots = abierta ? cots.filter(c => c.estado === 'Recibida' && c.items.some(i => !cubiertos.has(i.prod))) : cots;
    const sumVis = (c) => c.items.filter(i => !abierta || !cubiertos.has(i.prod)).reduce((a, i) => a + i.qty * i.costo, 0);
    const totales = visCots.map(sumVis);
    const compTot = visCots.filter(c => visItems.every(it => c.items.some(i => i.prod === it.prod))).map(sumVis);
    const min = compTot.length ? Math.min.apply(null, compTot) : Math.min.apply(null, totales);
    const yaPed = (r.ocs || []).map(oid => { const o = s.ordenes.find(x => x.id === oid); return o ? `${o.id} (${o.items.map(i => h(S.prod(i.prod).nombre)).join(', ')})` : oid; });
    body.innerHTML = U.card('Comparativo de cotizaciones', `
      <div class="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
        <select id="cmp-r" class="input !w-auto min-w-[260px]">${conCot.map(x => `<option value="${x.id}" ${x.id === reqSel ? 'selected' : ''}>${x.id} · ${h(x.depto)} · ${x.estado}</option>`).join('')}</select>
        ${U.badge(r.estado)}<span class="text-xs text-slate-500">${visCots.length} cotizaciones${abierta && cubiertos.size ? ' · mostrando solo ítems pendientes' : ' · si un proveedor no ofrece un ítem, puede adjudicar de forma parcial'}</span>
      </div>
      ${abierta && yaPed.length ? `<div class="px-4 py-2 bg-emerald-50 border-b border-emerald-100 text-xs text-emerald-800">Ya solicitados: ${yaPed.join(' · ')}</div>` : ''}
      <div class="table-wrap"><table class="ztable">
        <thead><tr><th>Concepto</th>${visCots.map((c, i) => {
          const nPend = c.items.filter(x => !abierta || !cubiertos.has(x.prod)).length;
          const comp = nPend === visItems.length;
          return `<th class="text-center ${comp && totales[i] === min ? '!bg-emerald-50 !text-emerald-700' : ''}">${h(S.prov(c.prov).nombre)}
            <div class="normal-case tracking-normal font-semibold text-slate-400">${c.id} · ${U.badge(c.estado === 'Recibida' ? 'Cotizada' : c.estado, c.estado === 'Adjudicada' ? 'green' : c.estado === 'Descartada' ? 'slate' : 'blue')} ${comp ? U.badge('Completa', 'green') : U.badge('Parcial ' + nPend + '/' + visItems.length, 'amber')}</div></th>`;
        }).join('')}</tr></thead>
        <tbody>
          ${visItems.map(it => {
            const preciosIt = visCots.map(cc => cc.items.find(y => y.prod === it.prod)).filter(Boolean).map(y => y.costo);
            const best = preciosIt.length ? Math.min.apply(null, preciosIt) : 0;
            return `<tr><td class="font-semibold">${h(S.prod(it.prod).nombre)}<div class="text-[11px] text-slate-400">Cantidad ${it.qty} · precio de lista ${F.usd(S.prod(it.prod).precio)}</div></td>${visCots.map((c, i) => {
              const x = c.items.find(y => y.prod === it.prod);
              if (!x) return `<td class="text-center text-xs text-slate-400 italic">— No ofrece —</td>`;
              const comp = visItems.every(v => c.items.some(y => y.prod === v.prod));
              return `<td class="text-center ${comp && totales[i] === min ? 'bg-emerald-50/40' : ''}"><span class="${x.costo === best ? 'text-emerald-700 font-black' : ''}">${F.usd(x.costo)}</span> <span class="text-slate-400 text-xs">c/u</span>
                <div class="text-xs text-slate-500">Línea ${F.usd(x.costo * x.qty)}</div>${c.estado === 'Recibida' ? `<button class="link text-[11px]" data-act="precio" data-c="${c.id}" data-p="${it.prod}">editar precio</button>` : ''}</td>`;
            }).join('')}</tr>`;
          }).join('')}
          <tr class="bg-slate-50"><td class="font-black">Total cotizado</td>${visCots.map((c, i) => {
            const nPend = c.items.filter(x => !abierta || !cubiertos.has(x.prod)).length;
            const comp = nPend === visItems.length;
            return `<td class="text-center"><b class="text-lg">${F.usd(totales[i])}</b><div>${!comp ? U.badge('Solo ' + nPend + ' de ' + visItems.length + ' ítems', 'amber') : (totales[i] === min ? U.badge('Más económico', 'green') : '<span class="text-xs text-amber-700 font-bold">+ ' + F.usd(totales[i] - min) + ' (+' + ((totales[i] / min - 1) * 100).toFixed(1) + ' %)</span>')}</div></td>`;
          }).join('')}</tr>
          <tr><td class="font-semibold">Plazo de entrega</td>${visCots.map(c => `<td class="text-center">${c.entrega} días</td>`).join('')}</tr>
          <tr><td class="font-semibold">Condición de pago</td>${visCots.map(c => `<td class="text-center">${h(c.pago)}</td>`).join('')}</tr>
          <tr><td class="font-semibold">Calificación</td>${visCots.map(c => `<td class="text-center">${estrellas(S.prov(c.prov).calif)}</td>`).join('')}</tr>
          <tr><td class="font-semibold">Cumplimiento de entrega</td>${visCots.map(c => { const k = S.cumplimiento(c.prov); return `<td class="text-center">${k == null ? '<span class="text-slate-400">sin historial</span>' : k + ' %'}</td>`; }).join('')}</tr>
          ${abierta ? `<tr><td></td>${visCots.map(c => `<td class="text-center">${c.estado === 'Recibida' ? `<button class="btn-primary btn-sm" data-act="adj" data-c="${c.id}">${U.icon('check')} Adjudicar</button>` : ''}</td>`).join('')}</tr>` : ''}
        </tbody></table></div>`, { icon: 'scale', flush: true });
  }

  Z.views.compras = {
    title: 'Compras y proveedores',
    desc: 'Requisiciones, cotizaciones y comparativo, órdenes de compra, recepción y cuentas por pagar',
    nuevaReq,
    render(root) {
      const s = S.s, pagarPend = s.cuentasPagar.filter(c => c.estado === 'Pendiente');
      const vencida = (c) => c.estado === 'Pendiente' && c.vence < hoyIso();
      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-5 gap-4">
          ${U.kpi('Por aprobar', s.requisiciones.filter(r => r.estado === 'Por aprobar').length, 'clipboard-list', 'amber', 'Requisiciones')}
          ${U.kpi('En cotización', s.requisiciones.filter(r => r.estado === 'En cotización').length, 'scale', 'indigo', 'Por adjudicar')}
          ${U.kpi('Órdenes por recibir', s.ordenes.filter(o => ['Enviada', 'Recibida parcial'].includes(o.estado)).length, 'truck', 'blue', 'Incluye parciales')}
          ${U.kpi('Por pagar', F.usd(pagarPend.reduce((a, c) => a + c.monto, 0)), 'wallet', 'red', pagarPend.filter(vencida).length + ' vencidas')}
          ${U.kpi('Proveedores', s.proveedores.length, 'factory', 'emerald', s.preciosProv.length + ' precios en lista')}
        </div>
        ${U.tabs('cmp', [{ id: 'req', label: 'Requisiciones', icon: 'clipboard-list' }, { id: 'cot', label: 'Cotizaciones', icon: 'scale' }, { id: 'oc', label: 'Órdenes de compra', icon: 'file-text' }, { id: 'cp', label: 'Cuentas por pagar', icon: 'wallet' }, { id: 'prov', label: 'Proveedores', icon: 'factory' }], tab)}
        <div id="cmp-body"></div>`;
      const body = root.querySelector('#cmp-body');

      if (tab === 'req') {
        body.innerHTML = U.card('Requisiciones de los departamentos', U.table(['N.º', 'Fecha', 'Departamento', 'Productos', 'Avance', 'Estado', ''],
          s.requisiciones.map(r => { const oc = r.oc && s.ordenes.find(o => o.id === r.oc);
            return `<tr><td class="mono">${r.id}</td><td class="whitespace-nowrap">${F.fecha(r.fecha)}</td><td class="font-semibold">${h(r.depto)}</td><td>${prodItems(r.items)}</td><td>${flujo(oc ? oc.estado : r.estado)}</td><td>${U.badge(r.estado)}</td>
            <td>${r.estado === 'Por aprobar' ? U.rowActions([{ act: 'rechazar', id: r.id, label: 'Rechazar', icon: 'x' }, { act: 'aprobar', id: r.id, label: 'Aprobar y cotizar', icon: 'check', cls: 'btn-ok' }])
              : r.estado === 'En cotización' ? U.rowActions([{ act: 'comparar', id: r.id, label: 'Ver comparativo', icon: 'scale', cls: 'btn-primary' }])
              : r.estado === 'Rechazada' ? `<span class="text-xs text-red-600">${h(r.motivo || '')}</span>` : `<span class="mono">${h(r.oc || '')}</span>`}</td></tr>`; })),
          { icon: 'clipboard-list', flush: true, right: `<button class="btn-primary btn-sm" data-act="nueva">${U.icon('plus')} Nueva requisición</button>` });
      } else if (tab === 'cot') {
        comparativo(root, body);
      } else if (tab === 'oc') {
        body.innerHTML = U.card('Órdenes de compra', U.table(['N.º', 'Fecha', 'Proveedor', 'Destino', 'Productos (recibido / pedido)', { t: 'Total', cls: 'num' }, 'Estado', ''],
          s.ordenes.map(o => { const ev = s.evaluaciones.some(e => e.oc === o.id);
            return `<tr><td class="mono">${o.id}${o.req ? `<div class="mono">${o.req}</div>` : ''}</td><td class="whitespace-nowrap">${F.fecha(o.fecha)}</td><td class="font-semibold">${h(S.prov(o.prov).nombre)}<div class="text-[11px] text-slate-400">${h(o.pago || '')} · ${o.entrega || '—'} días</div></td><td>${S.alm(o.alm).nombre}</td>
            <td>${o.items.map(i => `${h(S.prod(i.prod).nombre)} <b>${i.recibido || 0}/${i.qty}</b> <span class="text-slate-400">@ ${F.usd(i.costo)}</span>`).join('<br>')}</td><td class="num">${F.usd(ocTotal(o))}</td><td>${U.badge(o.estado, o.estado === 'Recibida parcial' ? 'amber' : undefined)}</td>
            <td>${U.rowActions([['Enviada', 'Recibida parcial'].includes(o.estado) && { act: 'recibir', id: o.id, label: 'Recibir', icon: 'package-check', cls: 'btn-primary' }, o.estado === 'Enviada' && { act: 'cancelar', id: o.id, icon: 'ban', title: 'Cancelar orden' },
              ['Recibida', 'Recibida parcial'].includes(o.estado) && !ev && { act: 'evaluar', id: o.id, label: 'Evaluar', icon: 'star' }, { act: 'pdf', id: o.id, icon: 'file-text', title: 'PDF' }])}</td></tr>`; })),
          { icon: 'file-text', flush: true });
      } else if (tab === 'cp') {
        body.innerHTML = U.card('Cuentas por pagar', U.table(['N.º', 'Proveedor', 'Orden', 'Emisión', 'Vence', { t: 'Monto', cls: 'num' }, 'Estado', ''],
          s.cuentasPagar.map(c => `<tr><td class="mono">${c.id}</td><td class="font-semibold">${h(S.prov(c.prov).nombre)}</td><td class="mono">${h(c.oc)}</td><td class="whitespace-nowrap">${F.fecha(c.emision)}</td><td class="whitespace-nowrap">${F.fecha(c.vence)}</td>
            <td class="num font-bold">${F.usd(c.monto)}</td><td>${vencida(c) ? U.badge('Vencida', 'red') : U.badge(c.estado, c.estado === 'Pagada' ? 'green' : 'amber')}${c.medio ? `<div class="text-[11px] text-slate-400">${h(c.medio)}</div>` : ''}</td>
            <td>${c.estado === 'Pendiente' ? U.rowActions([{ act: 'pagar', id: c.id, label: 'Registrar pago', icon: 'banknote', cls: 'btn-primary' }]) : ''}</td></tr>`), 'Sin cuentas por pagar'),
          { icon: 'wallet', flush: true, right: `<span class="text-xs text-slate-500">Saldo pendiente <b class="text-slate-900">${F.usd(pagarPend.reduce((a, c) => a + c.monto, 0))}</b></span>` });
      } else {
        body.innerHTML = `<div class="flex justify-end mb-4"><button class="btn-primary btn-sm" data-act="nprov">${U.icon('plus')} Nuevo proveedor</button></div><div class="grid grid-cols-1 xl:grid-cols-2 gap-4">${s.proveedores.map(p => {
          const lista = s.preciosProv.filter(x => x.prov === p.id), cum = S.cumplimiento(p.id);
          return U.card('', `<div class="flex items-start gap-3"><div class="kpi-icon indigo">${U.icon('factory', 'w-5 h-5')}</div><div class="min-w-0 flex-1">
            <div class="flex items-start gap-2"><div class="flex-1 min-w-0"><p class="font-black text-slate-900">${h(p.nombre)}</p><p class="mono">${h(p.rif)} · ${h(p.tel || '')}</p></div><button class="btn-ghost btn-sm" data-act="eprov" data-id="${p.id}">${U.icon('pencil')} Editar</button></div>
            <div class="grid grid-cols-2 gap-3 mt-3 text-sm"><div><span class="field-label">Condición</span>${h(p.pago)}</div><div><span class="field-label">Entrega</span>${h(p.entrega)}</div>
              <div><span class="field-label">Calificación</span>${estrellas(p.calif)}</div><div><span class="field-label">Cumplimiento de entrega</span>${cum == null ? '—' : cum + ' %'}</div>
              <div><span class="field-label">Saldo por pagar</span><b>${F.usd(saldoProv(p.id))}</b></div><div><span class="field-label">Contacto</span>${h(p.contacto)}</div></div>
            <p class="field-label mt-4">Precios que ofrece (${lista.length})</p>
            <ul class="text-xs divide-y divide-slate-100 border border-slate-100 rounded-xl">${lista.slice(0, 4).map(x => `<li class="flex justify-between px-3 py-1.5"><span class="truncate pr-2">${h(S.prod(x.prod).nombre)}</span><b>${F.usd(x.costo)}</b></li>`).join('')}</ul>
            <div class="flex gap-2 mt-3"><button class="btn-soft btn-sm" data-act="precios" data-id="${p.id}">${U.icon('tags')} Ver y editar lista de precios</button></div></div></div>`);
        }).join('')}</div>`;
      }

      root.onchange = (e) => { if (e.target.id === 'cmp-r') { reqSel = e.target.value; Z.app.refresh(); } };
      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        ({
          nueva: () => nuevaReq(),
          aprobar: () => U.run(() => S.aprobarRequisicion(id), (n) => 'Aprobada · cotización solicitada a ' + n + ' proveedores') !== null && (reqSel = id, tab = 'cot', Z.app.refresh()),
          comparar: () => { reqSel = id; tab = 'cot'; Z.app.refresh(); },
          rechazar: () => U.prompt('Rechazar ' + id, 'Motivo', (m) => S.rechazarRequisicion(id, m), { icon: 'x', saveLabel: 'Rechazar', okMsg: 'Requisición rechazada', ph: 'Ej.: hay existencia en almacén central' }),
          precio: () => U.editar({ title: 'Editar precio cotizado', icon: 'pencil', okMsg: 'Precio actualizado · el comparativo se recalculó',
            intro: `<p class="text-sm mb-4">${h(S.prod(b.dataset.p).nombre)} · ${h(S.prov(s.cotizaciones.find(c => c.id === b.dataset.c).prov).nombre)}</p>`,
            fields: [{ k: 'c', label: 'Costo unitario cotizado (USD)', type: 'number', step: '0.01', min: 0.01, req: true, span: true }], data: { c: s.cotizaciones.find(c => c.id === b.dataset.c).items.find(i => i.prod === b.dataset.p).costo },
            onSave: (v) => S.editarCotizacion(b.dataset.c, b.dataset.p, v.c) }),
          adj: () => { const c = s.cotizaciones.find(x => x.id === b.dataset.c), r = s.requisiciones.find(x => x.id === c.req);
            const cub = new Set((r.ocs || []).flatMap(oid => (s.ordenes.find(o => o.id === oid) || { items: [] }).items.map(i => i.prod)));
            const sumP = (q) => q.items.filter(i => !cub.has(i.prod)).reduce((a, i) => a + i.qty * i.costo, 0);
            const tot = sumP(c), cands = s.cotizaciones.filter(x => x.req === c.req && x.estado === 'Recibida' && sumP(x) > 0).map(sumP);
            const min = cands.length ? Math.min.apply(null, cands) : tot;
            U.confirm('Adjudicar a ' + h(S.prov(c.prov).nombre), `Se genera la orden de compra por <b>${F.usd(tot)}</b> con entrega en ${c.entrega} días y pago ${h(c.pago)}.` + (tot > min + 0.005 ? `<br><br><span class="text-amber-700 font-bold">Atención: no es la cotización más económica (la mejor es ${F.usd(min)}). Quedará registrado en la bitácora.</span>` : ''),
              () => U.run(() => S.adjudicar(c.req, c.id), (oc) => 'Orden ' + oc.id + ' generada al precio cotizado') && (tab = r.estado === 'En cotización' ? 'cot' : 'oc', Z.app.refresh()), 'Adjudicar'); },
          recibir: () => recibir(s.ordenes.find(o => o.id === id)),
          cancelar: () => U.confirm('Cancelar ' + id, 'La orden se cancela y se notifica al proveedor.', () => U.run(() => S.cancelarOC(id), 'Orden cancelada'), 'Cancelar orden'),
          evaluar: () => evaluar(s.ordenes.find(o => o.id === id)),
          pagar: () => { const c = s.cuentasPagar.find(x => x.id === id);
            U.editar({ title: 'Registrar pago ' + id, icon: 'banknote', saveLabel: 'Registrar pago', okMsg: 'Pago registrado',
              intro: `<p class="text-sm mb-4">${h(S.prov(c.prov).nombre)} · orden ${h(c.oc)} · <b>${F.usd(c.monto)}</b> ≈ ${F.bs(c.monto * s.params.tasaBCV)}</p>`,
              fields: [{ k: 'm', label: 'Medio de pago', type: 'select', options: ['Transferencia Bs', 'Efectivo USD', 'Zelle', 'Cheque'], span: true }], onSave: (v) => S.pagarCP(id, v.m) }); },
          pdf: () => U.soon('la orden de compra se envía en PDF al proveedor'),
          nprov: () => proveedor(null), eprov: () => proveedor(S.prov(id)), precios: () => precios(S.prov(id))
        })[b.dataset.act]();
      };
    }
  };
})();
