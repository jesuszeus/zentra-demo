/* Facturación, cobro y caja (M13) con medio fiscal simulado (M17). */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'cobrar', filtro = '';

  function ticket(f) {
    const p = S.pac(f.pac) || { nombre: '—', cedula: '' }, P = S.s.params;
    return `<div class="ticket space-y-1">
      ${f.estado === 'Anulada' ? `<p class="text-center font-bold text-red-600">*** ANULADA · ${h(f.anulacion.nc)} ***</p>` : ''}
      <p class="text-center font-bold">${h(P.razon.toUpperCase())}</p><p class="text-center">RIF ${h(P.rif)} · ${h(P.direccion)}</p>
      <p class="text-center">FACTURA ${f.id} · N.º CONTROL ${f.control}</p><p>${F.fechaHora(f.fecha)}</p>
      <p>CLIENTE: ${h(p.nombre)} · ${h(p.rif || p.cedula)}</p>${p.dirFiscal ? `<p>DIR. FISCAL: ${h(p.dirFiscal)}</p>` : ''}${f.pagador && f.pagador !== 'Paciente' ? `<p>PAGADOR: ${h(f.pagador)}</p>` : ''}<p>----------------------------------------</p>
      ${f.items.map(i => `<div class="flex justify-between gap-2"><span>${i.qty} × ${h(i.desc)}${i.iva ? ' (G)' : ' (E)'}</span><span>${F.usd(i.qty * i.precio)}</span></div>`).join('')}
      <p>----------------------------------------</p>
      <div class="flex justify-between"><span>SUBTOTAL</span><span>${F.usd(f.subtotal)}</span></div>
      ${f.descMonto ? `<div class="flex justify-between"><span>DESCUENTO ${f.descPct} %</span><span>− ${F.usd(f.descMonto)}</span></div>` : ''}
      <div class="flex justify-between"><span>IVA ${Math.round((f.ivaPct != null ? f.ivaPct : 0.16) * 100)} % (G)</span><span>${F.usd(f.ivaMonto)}</span></div>
      ${f.igtf ? `<div class="flex justify-between"><span>IGTF 3 %</span><span>${F.usd(f.igtf)}</span></div>` : ''}
      <div class="flex justify-between font-bold"><span>TOTAL USD</span><span>${F.usd(f.total + (f.igtf || 0))}</span></div>
      ${f.anticipo ? `<div class="flex justify-between"><span>ANTICIPO APLICADO</span><span>− ${F.usd(f.anticipo)}</span></div>` : ''}
      <div class="flex justify-between"><span>TASA BCV</span><span>${F.bs(f.tasa)}</span></div>
      <div class="flex justify-between font-bold"><span>TOTAL Bs</span><span>${F.bs((f.total + (f.igtf || 0)) * f.tasa)}</span></div>
      <p class="text-center pt-1">(E) exento · (G) gravado · MH DEMO-0001</p>
    </div>`;
  }

  Z.acc.ticket = function (fid) {
    U.modal({ title: 'Comprobante ' + fid, icon: 'receipt', body: ticket(S.factura(fid)), actions: [{ label: 'Cerrar' }, { label: 'Enviar por correo', icon: 'mail', primary: true, onClick: () => U.soon('la factura se envía en PDF al correo del paciente') }] });
  };

  Z.acc.emitirFiscal = function (fid) {
    const f = S.factura(fid);
    U.modal({
      title: 'Emisión por medio fiscal', icon: 'printer',
      body: `<div id="fx-wait" class="text-center py-6 space-y-3">
          <div class="w-10 h-10 mx-auto border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
          <p class="text-sm font-bold text-slate-700">Enviando al medio fiscal…</p><p class="text-xs text-slate-400">Impresora fiscal de caja · adaptador SENIAT (simulado)</p></div>
        <div id="fx-ok" class="hidden space-y-3"><div class="flex items-center gap-2 text-emerald-700 text-sm font-bold">${U.icon('check-circle-2')} Comprobante emitido · control ${f.control}</div>${ticket(f)}</div>`,
      onOpen(b) { setTimeout(() => { b.querySelector('#fx-wait').classList.add('hidden'); b.querySelector('#fx-ok').classList.remove('hidden'); }, 1100); },
      actions: [{ label: 'Cerrar' }, { label: 'Cobrar ahora', primary: true, icon: 'banknote', onClick: () => setTimeout(() => Z.acc.cobrar(fid), 30) }]
    });
  };

  Z.acc.cobrar = function (fid) {
    const f = S.factura(fid), P = S.s.params;
    if (f.pagador && f.pagador !== 'Paciente') return Z.facExtra.cobrarSeguro(f);
    const due = Math.max(0, f.total - (f.anticipo || 0));
    if (!P.cajaAbierta) { U.toast('La caja está cerrada. Ábrala en la pestaña Caja del día.', 'err'); return; }
    U.modal({
      title: 'Cobrar ' + f.id, icon: 'banknote',
      body: `<div class="rounded-xl bg-slate-50 border border-slate-200 p-4 flex justify-between items-end mb-4">
          <div><p class="field-label !mb-0">${f.anticipo ? 'Saldo a cobrar' : 'Total factura'}</p><p class="text-2xl font-black text-slate-900">${F.usd(due)}</p>${f.anticipo ? `<p class="text-[11px] text-emerald-700 font-bold">Total ${F.usd(f.total)} − anticipo ${F.usd(f.anticipo)}</p>` : ''}</div>
          <div class="text-right"><p class="text-xs text-slate-500">Tasa BCV ${F.bs(f.tasa)}</p><p class="font-bold text-slate-700">${F.bs(due * f.tasa)}</p></div></div>
        <div class="grid grid-cols-2 gap-4">
          ${U.field('Pago en divisas (USD)', `<input id="cb-usd" type="number" min="0" step="0.01" max="${due}" value="${Math.min(50, due).toFixed(2)}" class="input">`)}
          ${U.field('Medio en divisas', `<select id="cb-md" class="input">${U.options(['Efectivo USD', 'Zelle'])}</select>`)}
          <div class="col-span-2">${U.field('Medio para el resto en Bs', `<select id="cb-mb" class="input">${U.options(['Transferencia Bs', 'Pago móvil Bs', 'Punto de venta Bs'])}</select>`)}</div>
        </div>
        <div class="flex gap-2 mt-3"><button type="button" class="btn-ghost btn-sm" data-q="${due}">Todo en USD</button><button type="button" class="btn-ghost btn-sm" data-q="0">Todo en Bs</button></div>
        <div class="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-sm space-y-1.5" id="cb-res"></div>`,
      onOpen(b) {
        const inp = b.querySelector('#cb-usd');
        const calc = () => {
          const d = Math.min(Math.max(0, +inp.value || 0), due), r = due - d, ig = d * P.igtf;
          b.querySelector('#cb-res').innerHTML = `
            <div class="flex justify-between"><span>En divisas</span><b>${F.usd(d)}</b></div>
            <div class="flex justify-between text-amber-700"><span>IGTF ${Math.round(P.igtf * 100)} % sobre divisas</span><b>${F.usd(ig)}</b></div>
            <div class="flex justify-between"><span>Resto en bolívares</span><b>${F.bs(r * f.tasa)} <span class="text-slate-400 font-normal">(${F.usd(r)})</span></b></div>
            <div class="flex justify-between border-t border-blue-100 pt-1.5 text-slate-900"><span class="font-bold">El cliente paga</span><b>${F.usd(d + ig)} + ${F.bs(r * f.tasa)}</b></div>`;
        };
        inp.addEventListener('input', calc); calc();
        b.querySelectorAll('[data-q]').forEach(x => x.onclick = () => { inp.value = (+x.dataset.q).toFixed(2); calc(); });
      },
      actions: [{ label: 'Cancelar' }, { label: 'Registrar cobro', primary: true, icon: 'check', onClick: (b) => {
        const r = U.run(() => { S.cobrar(fid, b.querySelector('#cb-usd').value, b.querySelector('#cb-md').value, b.querySelector('#cb-mb').value); return 1; }, 'Factura ' + fid + ' cobrada');
        if (!r) return false;
      } }]
    });
  };

  /* Factura directa: sin cuenta previa, paciente + líneas de servicio */
  function facturaDirecta() {
    const servOpts = () => S.s.servicios.map(s => `<option value="${s.id}">${h(s.nombre)} · ${F.usd(s.precio)}${s.iva ? ' · IVA' : ''}</option>`).join('');
    const linea = () => `<div class="flex gap-2 items-center" data-line><select class="input flex-1" data-s>${servOpts()}</select><input type="number" min="1" value="1" class="input !w-20" data-q><button type="button" class="btn-ghost btn-sm" data-del>${U.icon('x')}</button></div>`;
    U.modal({
      title: 'Factura directa', icon: 'file-plus', wide: true,
      body: `<div class="space-y-4">
        ${U.field('Paciente', `<select id="fd-p" class="input">${S.s.pacientes.map(p => `<option value="${p.id}">${h(p.nombre)} · ${h(p.cedula)}</option>`).join('')}</select>`)}
        <div><span class="field-label">Conceptos</span><div class="space-y-2" id="fd-lines">${linea()}</div>
          <button type="button" class="btn-soft btn-sm mt-2" id="fd-add">${U.icon('plus')} Agregar línea</button></div>
        ${U.field('Descuento (%)', '<input id="fd-d" type="number" min="0" max="100" value="0" class="input !w-32">')}
        <div class="rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-sm" id="fd-tot"></div>
        <p data-err class="hidden text-sm font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2"></p></div>`,
      onOpen(b) {
        const lines = () => [...b.querySelectorAll('[data-line]')].map(l => ({ serv: l.querySelector('[data-s]').value, qty: +l.querySelector('[data-q]').value }));
        const tot = () => { const items = lines().map(l => { const sv = S.s.servicios.find(x => x.id === l.serv); return { qty: l.qty || 0, precio: sv.precio, iva: sv.iva }; });
          const t = S.totales(items, +b.querySelector('#fd-d').value); b.querySelector('#fd-tot').innerHTML = `Subtotal <b>${F.usd(t.subtotal)}</b> · Descuento <b>${F.usd(t.descMonto)}</b> · IVA <b>${F.usd(t.ivaMonto)}</b> · <span class="text-base">Total <b>${F.usd(t.total)}</b></span>`; };
        b.addEventListener('input', tot); b.addEventListener('change', tot);
        b.querySelector('#fd-add').onclick = () => { b.querySelector('#fd-lines').insertAdjacentHTML('beforeend', linea()); U.icons(); tot(); };
        b.addEventListener('click', (e) => { const d = e.target.closest('[data-del]'); if (d && b.querySelectorAll('[data-line]').length > 1) { d.closest('[data-line]').remove(); tot(); } });
        tot(); b._lines = lines;
      },
      actions: [{ label: 'Cancelar' }, { label: 'Emitir factura', primary: true, icon: 'printer', onClick: (b) => {
        try { const f = S.facturaDirecta(b.querySelector('#fd-p').value, b._lines(), { descuento: +b.querySelector('#fd-d').value || 0 }); tab = 'cobrar'; setTimeout(() => Z.acc.emitirFiscal(f.id), 60); }
        catch (e) { if (!e.demo) throw e; const x = b.querySelector('[data-err]'); x.textContent = e.message; x.classList.remove('hidden'); return false; }
      } }]
    });
  }

  function anular(fid) {
    U.prompt('Anular ' + fid, 'Motivo de la anulación', (m) => { const nc = S.anularFactura(fid, m); U.toast('Factura anulada · nota de crédito ' + nc); },
      { icon: 'ban', saveLabel: 'Anular factura', okMsg: false, intro: '<p class="text-sm text-slate-600 mb-4">Se emite una nota de crédito por el total por el medio fiscal. El correlativo no se reutiliza.</p>', ph: 'Ej.: error en los datos del cliente' });
  }

  Z.views.facturacion = {
    title: 'Facturación y caja',
    desc: 'Facturas con número de control, tasa BCV, IVA, IGTF, anulaciones y cierre de caja',
    focus: null,
    render(root) {
      const s = S.s, P = s.params, hoy = new Date().toISOString().slice(0, 10);
      const abiertas = s.cuentas.filter(c => c.estado === 'Abierta' && c.items.length);
      const porCobrar = s.facturas.filter(f => f.estado === 'Por cobrar');
      const pagadasHoy = s.facturas.filter(f => f.estado === 'Pagada' && f.fecha.slice(0, 10) === hoy);
      const porMedio = {}; pagadasHoy.forEach(f => f.pagos.filter(p => !/^(Pago de aseguradora|Retención)/.test(p.medio)).forEach(p => { porMedio[p.medio] = (porMedio[p.medio] || 0) + p.usd; }));
      const focus = Z.views.facturacion.focus; Z.views.facturacion.focus = null;
      if (focus) tab = 'cobrar';

      root.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Tasa BCV del día', F.bs(P.tasaBCV), 'landmark', 'indigo', Z.app.can('configuracion') ? 'Editable en Configuración' : 'Fijada por administración')}
          ${U.kpi('Cobrado hoy', F.usd(pagadasHoy.reduce((a, f) => a + f.total, 0)), 'circle-dollar-sign', 'emerald', pagadasHoy.length + ' facturas')}
          ${U.kpi('Por cobrar', porCobrar.length, 'hourglass', 'amber', F.usd(porCobrar.reduce((a, f) => a + f.total, 0)))}
          ${U.kpi('Caja 01', P.cajaAbierta ? 'Abierta' : 'Cerrada', P.cajaAbierta ? 'lock-open' : 'lock', P.cajaAbierta ? 'blue' : 'red', 'Próximo control 00-' + String(P.nextControl).padStart(6, '0'))}
        </div>
        <div class="flex flex-wrap items-end justify-between gap-3">
          ${U.tabs('fac', [{ id: 'cobrar', label: 'Cuentas y cobro', icon: 'wallet' }, { id: 'facturas', label: 'Facturas emitidas', icon: 'receipt' }, { id: 'caja', label: 'Caja del día', icon: 'calculator' }].concat(Z.facExtra.tabList), tab)}
          <button class="btn-primary btn-sm mb-1" data-act="directa">${U.icon('file-plus')} Factura directa</button>
        </div>
        <div id="fac-body"></div>`;
      const body = root.querySelector('#fac-body');

      if (tab === 'cobrar') {
        body.innerHTML = `<div class="grid grid-cols-1 2xl:grid-cols-2 gap-6">
          ${U.card('Cuentas abiertas listas para facturar', U.table(['Cuenta', 'Paciente', 'Tipo', { t: 'Total', cls: 'num' }, ''],
            abiertas.map(c => `<tr><td class="mono">${c.id}</td><td class="font-semibold">${h(S.pac(c.pac).nombre)}</td><td>${U.badge(c.tipo, 'cyan')}</td><td class="num">${F.usd(S.totales(c.items).total)}</td>
              <td>${U.rowActions([{ act: 'ver', id: c.pac, label: 'Detalle', icon: 'eye' }, { act: 'facturar', id: c.id, label: 'Facturar', icon: 'receipt', cls: 'btn-primary' }])}</td></tr>`), 'No hay cuentas abiertas con cargos'), { icon: 'wallet', flush: true })}
          ${U.card('Facturas por cobrar', U.table(['Factura', 'Paciente', { t: 'USD', cls: 'num' }, { t: 'Bs', cls: 'num' }, ''],
            porCobrar.map(f => `<tr class="${f.id === focus ? 'bg-blue-50' : ''}"><td class="mono">${f.id}</td><td class="font-semibold">${h(S.pac(f.pac).nombre)}</td><td class="num">${F.usd(f.total)}</td><td class="num text-slate-500">${F.bs(f.total * f.tasa)}</td>
              <td>${U.rowActions([{ act: 'anular', id: f.id, icon: 'ban', title: 'Anular' }, { act: 'cobrar', id: f.id, label: 'Cobrar', icon: 'banknote', cls: 'btn-primary' }])}</td></tr>`), 'Nada por cobrar'), { icon: 'hourglass', flush: true })}
        </div>`;
      } else if (tab === 'facturas') {
        const lista = s.facturas.filter(f => !filtro || f.estado === filtro);
        body.innerHTML = U.card('Facturas emitidas', `<div class="p-4 border-b border-slate-100 flex flex-wrap gap-2">${['', 'Pagada', 'Por cobrar', 'Anulada'].map(e => `<button class="${filtro === e ? 'btn-primary' : 'btn-ghost'} btn-sm" data-act="filtro" data-id="${e}">${e || 'Todas'} (${e ? s.facturas.filter(f => f.estado === e).length : s.facturas.length})</button>`).join('')}</div>` +
          U.table(['Factura', 'Control', 'Fecha', 'Paciente', { t: 'Subtotal', cls: 'num' }, { t: 'Desc.', cls: 'num' }, { t: 'IVA', cls: 'num' }, { t: 'IGTF', cls: 'num' }, { t: 'Total USD', cls: 'num' }, 'Pago', 'Estado', ''],
          lista.map(f => `<tr class="${f.estado === 'Anulada' ? 'opacity-60' : ''}"><td class="mono">${f.id}</td><td class="mono">${f.control}</td><td class="whitespace-nowrap">${F.fechaHora(f.fecha)}</td><td class="font-semibold">${h(S.pac(f.pac) ? S.pac(f.pac).nombre : '—')}</td>
            <td class="num">${F.usd(f.subtotal)}</td><td class="num">${f.descMonto ? F.usd(f.descMonto) : '—'}</td><td class="num">${F.usd(f.ivaMonto)}</td><td class="num">${F.usd(f.igtf)}</td><td class="num font-bold">${F.usd(f.total)}</td>
            <td class="text-xs">${h(f.pagos.map(p => p.medio).join(' + ') || '—')}</td><td>${U.badge(f.estado)}${f.anulacion ? `<div class="mono">${h(f.anulacion.nc)}</div>` : ''}</td>
            <td>${U.rowActions([{ act: 'ticket', id: f.id, icon: 'eye', title: 'Ver comprobante' }, f.estado !== 'Anulada' && { act: 'anular', id: f.id, icon: 'ban', title: 'Anular' }])}</td></tr>`), 'Sin facturas'),
          { icon: 'receipt', flush: true, right: `<button class="btn-ghost btn-sm" data-act="libro">${U.icon('book-open')} Libro de ventas</button>` });
      } else if (tab === 'caja') {
        const ultimo = s.cierres[0];
        body.innerHTML = `<div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
          ${U.card('Arqueo por medio de pago', U.table(['Medio', { t: 'USD', cls: 'num' }, { t: 'Equivalente Bs', cls: 'num' }],
            Object.entries(porMedio).map(([m, v]) => `<tr><td class="font-semibold">${h(m)}</td><td class="num">${F.usd(v)}</td><td class="num text-slate-500">${F.bs(v * P.tasaBCV)}</td></tr>`)
              .concat([`<tr class="bg-slate-50"><td class="font-black">Total</td><td class="num font-black">${F.usd(Object.values(porMedio).reduce((a, b) => a + b, 0))}</td><td class="num font-bold">${F.bs(Object.values(porMedio).reduce((a, b) => a + b, 0) * P.tasaBCV)}</td></tr>`]), 'Sin cobros hoy'),
            { icon: 'calculator', flush: true, cls: 'xl:col-span-2' })}
          ${U.card('Caja 01', `<div class="space-y-3 text-sm">
            <div class="flex justify-between"><span class="text-slate-500">Estado</span>${U.badge(P.cajaAbierta ? 'Abierta' : 'Cerrada', P.cajaAbierta ? 'green' : 'red')}</div>
            <div class="flex justify-between"><span class="text-slate-500">Cajero</span><b>${h(S.user())}</b></div>
            <div class="flex justify-between"><span class="text-slate-500">Facturas cobradas</span><b>${pagadasHoy.length}</b></div>
            <div class="flex justify-between"><span class="text-slate-500">Anuladas hoy</span><b>${s.facturas.filter(f => f.estado === 'Anulada').length}</b></div>
            <div class="flex justify-between"><span class="text-slate-500">IGTF recaudado</span><b>${F.usd(pagadasHoy.reduce((a, f) => a + (f.igtf || 0), 0))}</b></div>
            ${ultimo ? `<p class="text-xs text-slate-400 pt-2 border-t border-slate-100">Último cierre: ${F.fechaHora(ultimo.fecha)} · ${F.usd(ultimo.total)}</p>` : ''}
            ${P.cajaAbierta ? `<button class="btn-danger w-full mt-2" data-act="cerrar">${U.icon('lock')} Cerrar caja</button>` : `<button class="btn-ok w-full mt-2" data-act="abrircaja">${U.icon('lock-open')} Abrir caja</button>`}
          </div>`, { icon: 'lock' })}
        </div>`;
      } else { Z.facExtra.render(tab, body); }

      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        if (Z.facExtra.act(b, id)) return;
        ({
          facturar: () => Z.acc.facturar(id),
          cobrar: () => Z.acc.cobrar(id),
          anular: () => anular(id),
          directa: () => facturaDirecta(),
          filtro: () => { filtro = id; Z.app.refresh(); },
          ver: () => { Z.views.pacientes.select(id); Z.app.go('pacientes'); },
          ticket: () => Z.acc.ticket(id),
          libro: () => { tab = 'libros'; Z.app.refresh(); },
          cerrar: () => U.editar({ title: 'Cuadre de caja', icon: 'calculator', saveLabel: 'Cerrar caja', saveIcon: 'lock', okMsg: false,
            intro: `<p class="text-sm text-slate-600 mb-4">Cajero: <b>${h(S.user())}</b>. Efectivo USD esperado según el sistema: <b>${F.usd(porMedio['Efectivo USD'] || 0)}</b>.</p>`,
            fields: [{ k: 'cont', label: 'Efectivo USD contado en caja', type: 'number', min: 0, step: '0.01', req: true, span: true, def: (porMedio['Efectivo USD'] || 0).toFixed(2) }],
            onSave: (v) => {
            const c = S.cerrarCaja(v.cont);
            U.modal({ title: 'Cierre de caja', icon: 'lock', body: `<div class="space-y-2 text-sm">${Object.entries(c.porMedio).map(([m, v]) => `<div class="flex justify-between"><span>${h(m)}</span><b>${F.usd(v)}</b></div>`).join('')}
              <div class="flex justify-between border-t pt-2"><span>Efectivo contado vs esperado</span><b class="${c.dif ? 'text-red-600' : 'text-emerald-600'}">${F.usd(c.contado)} / ${F.usd(c.esperado)} · ${c.dif === 0 ? 'cuadra' : (c.dif > 0 ? 'sobrante ' : 'faltante ') + F.usd(Math.abs(c.dif))}</b></div>
              <div class="flex justify-between"><span>IGTF</span><b>${F.usd(c.igtf)}</b></div><div class="flex justify-between text-base"><span class="font-black">Total facturado</span><b>${F.usd(c.total)}</b></div>
              <p class="text-xs text-slate-400">${c.facturas} facturas · ${h(c.user)} · ${F.fechaHora(c.fecha)}</p></div>`, actions: [{ label: 'Cerrar' }, { label: 'Imprimir arqueo', primary: true, icon: 'printer', onClick: () => U.soon('el arqueo se imprime y se archiva en PDF') }] });
          } }),
          abrircaja: () => { S.abrirCaja(); U.toast('Caja abierta'); }
        })[b.dataset.act]();
      };
    }
  };
})();
