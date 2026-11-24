/* Extensiones de Inventario (M03): almacenes con cadena de frío, ajustes con aprobación y conteo físico. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let cntAlm = 'FAR';

  function almacen(a) {
    U.editar({ title: a ? 'Editar almacén · ' + a.id : 'Nuevo almacén', icon: 'warehouse', okMsg: a ? 'Almacén actualizado' : 'Almacén creado',
      fields: [{ k: 'id', label: 'Código (3 letras)', req: true, ph: 'LAB', ro: !!a }, { k: 'nombre', label: 'Nombre', req: true },
               { k: 'tipo', label: 'Tipo de almacenamiento', type: 'select', options: ['Ambiente', 'Frío', 'Controlado'] }, { k: 'temp', label: 'Temperatura', ph: '2–8 °C' },
               { k: 'ubic', label: 'Ubicación y estantes', req: true, span: true, ph: 'Piso, estantes, racks…' }],
      data: a || { tipo: 'Ambiente', temp: '15–25 °C' },
      extra: a ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar almacén', 'Se elimina ' + h(a.nombre) + '. Solo es posible sin existencias.', () =>
        U.run(() => S.eliminarAlmacen(a.id), 'Almacén eliminado'), 'Eliminar'), 30) }] : [],
      onSave: (v) => S.guardarAlmacen(v, a && a.id) });
  }

  const X = {
    tabList() {
      const n = S.s.ajustesPend.filter(a => a.estado === 'Por aprobar').length;
      return [{ id: 'alm', label: 'Almacenes', icon: 'warehouse' }, { id: 'aprob', label: 'Ajustes por aprobar' + (n ? ' (' + n + ')' : ''), icon: 'badge-check' }, { id: 'conteo', label: 'Conteo físico', icon: 'clipboard-check' },
              { id: 'farm', label: 'Órdenes de farmacia' + (S.s.ordenesFarmacia.filter(o => o.estado === 'Pendiente').length ? ' (' + S.s.ordenesFarmacia.filter(o => o.estado === 'Pendiente').length + ')' : ''), icon: 'pill' }];
    },
    render(tab, body) {
      const s = S.s;
      if (tab === 'alm') {
        body.innerHTML = U.card('Almacenes y ubicaciones', U.table(['Código', 'Almacén', 'Tipo', 'Temperatura', 'Ubicación', { t: 'Productos', cls: 'num' }, { t: 'Unidades', cls: 'num' }, ''],
          s.almacenes.map(a => { const ps = s.productos.filter(p => S.stock(p.id, a.id) > 0);
            return `<tr><td class="mono">${a.id}</td><td class="font-semibold">${h(a.nombre)}</td><td>${U.badge(a.tipo || 'Ambiente', a.tipo === 'Frío' ? 'cyan' : a.tipo === 'Controlado' ? 'violet' : 'slate')}${a.tipo === 'Frío' ? ' ❄' : ''}</td><td>${h(a.temp || '—')}</td><td class="text-xs">${h(a.ubic || '—')}</td>
              <td class="num">${ps.length}</td><td class="num">${F.num(ps.reduce((x, p) => x + S.stock(p.id, a.id), 0))}</td><td>${U.rowActions([{ act: 'ealm', id: a.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`; })),
          { icon: 'warehouse', flush: true, right: `<button class="btn-primary btn-sm" data-act="nalm">${U.icon('plus')} Nuevo almacén</button>` });
      } else if (tab === 'aprob') {
        body.innerHTML = U.card('Ajustes de inventario', `<p class="px-5 py-3 text-xs text-slate-500 border-b border-slate-100">Toda salida por ajuste y toda entrada de 100 unidades o más requieren aprobación del jefe de almacén.</p>` +
          U.table(['N.º', 'Fecha', 'Producto', 'Tipo', { t: 'Cant.', cls: 'num' }, 'Almacén', 'Motivo', 'Solicita', 'Estado', ''],
          s.ajustesPend.map(a => `<tr><td class="mono">${a.id}</td><td class="whitespace-nowrap">${F.fechaHora(a.fecha)}</td><td class="font-semibold">${h(S.prod(a.prod).nombre)}</td><td>${U.badge(a.tipo)}</td><td class="num">${a.qty}</td><td>${h(a.alm)}</td><td class="text-xs">${h(a.motivo)}</td><td class="text-xs">${h(a.user)}</td>
            <td>${U.badge(a.estado, a.estado === 'Aprobado' ? 'green' : a.estado === 'Rechazado' ? 'red' : 'amber')}</td>
            <td>${a.estado === 'Por aprobar' ? U.rowActions([{ act: 'rech', id: a.id, icon: 'x', label: 'Rechazar' }, { act: 'apr', id: a.id, icon: 'check', label: 'Aprobar', cls: 'btn-ok' }]) : ''}</td></tr>`), 'Sin ajustes'), { icon: 'badge-check', flush: true });
      } else if (tab === 'farm') {
        body.innerHTML = U.card('Órdenes de farmacia (desde la historia clínica)', U.table(['Orden', 'Fecha', 'Paciente', 'Medicamento', { t: 'Cant.', cls: 'num' }, 'Indica', 'Estado', ''],
          s.ordenesFarmacia.map(o => `<tr><td class="mono">${o.id}</td><td class="whitespace-nowrap">${F.fechaHora(o.fecha)}</td><td class="font-semibold">${h(S.pac(o.pac).nombre)}</td><td>${h(S.prod(o.prod).nombre)}</td><td class="num">${o.qty}</td><td class="text-xs">${h(o.user)}</td>
            <td>${U.badge(o.estado, o.estado === 'Despachada' ? 'green' : 'amber')}</td>
            <td>${o.estado === 'Pendiente' ? U.rowActions([{ act: 'desp', id: o.id, label: 'Despachar y cargar a cuenta', icon: 'send', cls: 'btn-primary' }]) : ''}</td></tr>`), 'Sin órdenes'), { icon: 'pill', flush: true });
      } else {
        const prods = s.productos.filter(p => p.lotes.some(l => l.alm === cntAlm));
        const done = s.conteos[0];
        body.innerHTML = U.card('Conteo físico y conciliación', `<div class="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
            <select id="cnt-alm" class="input !w-auto">${U.options(s.almacenes.map(a => ({ v: a.id, l: a.nombre })), cntAlm)}</select>
            <span class="text-xs text-slate-500">Escriba lo contado. Zentra calcula la diferencia y la concilia con ajustes que quedan en el kardex.</span></div>` +
          U.table(['Producto', 'Lotes', { t: 'Sistema', cls: 'num' }, { t: 'Contado', cls: 'num' }, { t: 'Diferencia', cls: 'num' }],
            prods.map(p => `<tr><td class="font-semibold">${h(p.nombre)}</td><td class="mono">${h(p.lotes.filter(l => l.alm === cntAlm).map(l => l.lote).join(', '))}</td><td class="num">${S.stock(p.id, cntAlm)}</td>
              <td class="num"><input type="number" min="0" class="input !w-24 !py-1 text-right" data-cnt="${p.id}" data-sys="${S.stock(p.id, cntAlm)}" value="${S.stock(p.id, cntAlm)}"></td><td class="num font-bold" data-dif="${p.id}">0</td></tr>`), 'Sin existencias en este almacén') +
          `<div class="p-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3"><span class="text-xs text-slate-500">${done ? 'Último conteo: ' + F.fechaHora(done.fecha) + ' · ' + h(S.alm(done.alm).nombre) + ' · ' + done.difs + ' diferencias' : 'Sin conteos en esta sesión'}</span>
            <button class="btn-primary" data-act="conciliar">${U.icon('check')} Conciliar diferencias</button></div>`, { icon: 'clipboard-check', flush: true });
        body.oninput = (e) => { const i = e.target.closest('[data-cnt]'); if (!i) return; const d = (+i.value || 0) - (+i.dataset.sys), c = body.querySelector('[data-dif="' + i.dataset.cnt + '"]');
          c.textContent = (d > 0 ? '+' : '') + d; c.className = 'num font-bold ' + (d < 0 ? 'text-red-600' : d > 0 ? 'text-emerald-600' : ''); };
        body.onchange = (e) => { if (e.target.id === 'cnt-alm') { cntAlm = e.target.value; Z.app.refresh(); } };
      }
    },
    act(b, id) {
      const a = {
        nalm: () => almacen(null), ealm: () => almacen(S.alm(id)),
        apr: () => U.confirm('Aprobar ' + id, 'Se aplica el ajuste y queda en el kardex con el aprobador.', () => U.run(() => S.resolverAjuste(id, true), 'Ajuste aprobado y aplicado'), 'Aprobar'),
        rech: () => U.prompt('Rechazar ' + id, 'Motivo', (m) => S.resolverAjuste(id, false, m), { icon: 'x', saveLabel: 'Rechazar', okMsg: 'Ajuste rechazado', ph: 'Ej.: verificar con conteo físico' }),
        desp: () => U.run(() => S.despacharFarmacia(id), 'Medicamento despachado y cargado a la cuenta del paciente'),
        conciliar: () => { const body = document.getElementById('inv-body') || b.closest('main'); const cont = {};
          document.querySelectorAll('[data-cnt]').forEach(i => { cont[i.dataset.cnt] = +i.value || 0; });
          const n = U.run(() => S.conteoFisico(cntAlm, cont)); if (n !== null) U.toast(n ? 'Conteo conciliado: ' + n + ' diferencias ajustadas en el kardex' : 'Conteo conciliado: sin diferencias', n ? 'ok' : 'info'); }
      }[b.dataset.act];
      if (!a) return false; a(); return true;
    }
  };
  Z.invExtra = X;
})();
