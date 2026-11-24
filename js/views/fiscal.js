/* Extensiones de Facturación (M13) y fiscal (M17): notas de crédito/débito, aseguradoras con retenciones,
   libros de ventas y compras, agente fiscal, contingencia con talonario y conciliación. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let libro = 'ventas';

  const X = {
    tabList: [{ id: 'notas', label: 'Notas CR/DB', icon: 'file-diff' }, { id: 'seguros', label: 'Aseguradoras', icon: 'shield-plus' },
              { id: 'libros', label: 'Libros', icon: 'book-open' }, { id: 'fiscal', label: 'Fiscal SENIAT', icon: 'printer' }],

    cobrarSeguro(f) {
      U.editar({ title: 'Cobro a aseguradora · ' + f.id, icon: 'shield-plus', saveLabel: 'Registrar pago', okMsg: 'Pago de la aseguradora registrado',
        intro: `<div class="rounded-xl bg-slate-50 border border-slate-200 p-4 mb-4 text-sm"><p><b>${h(f.pagador)}</b> · paciente ${h(S.pac(f.pac).nombre)}</p>
          <p class="text-lg font-black mt-1">${F.usd(f.total)} <span class="text-xs font-semibold text-slate-500">≈ ${F.bs(f.total * f.tasa)}</span></p></div>`,
        fields: [{ k: 'ret', label: 'Retenciones (IVA / ISLR) en USD', type: 'number', min: 0, step: '0.01', def: 0, help: 'Lo que la aseguradora retiene como agente de retención. Se descuenta del pago.' },
                 { k: 'ref', label: 'Referencia de la transferencia', req: true, ph: 'Ej.: TRF-00123456' }],
        onSave: (v) => S.cobrarSeguro(f.id, v.ret || 0, v.ref) });
    },

    render(tab, body) {
      const s = S.s, P = s.params;
      if (tab === 'notas') {
        body.innerHTML = `<div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
          ${U.card('Notas de crédito', U.table(['N.º', 'Factura', 'Fecha', 'Motivo', { t: 'Monto', cls: 'num' }],
            s.notasCredito.map(n => `<tr><td class="mono">${n.id}</td><td class="mono">${h(n.factura)}</td><td class="whitespace-nowrap">${F.fecha(n.fecha)}</td><td class="text-xs">${h(n.motivo)}</td><td class="num">− ${F.usd(n.monto)}</td></tr>`), 'Sin notas de crédito. Se generan al anular una factura.'), { icon: 'file-minus', flush: true })}
          ${U.card('Notas de débito', U.table(['N.º', 'Factura', 'Fecha', 'Concepto', { t: 'Monto', cls: 'num' }],
            s.notasDebito.map(n => `<tr><td class="mono">${n.id}</td><td class="mono">${h(n.factura)}</td><td class="whitespace-nowrap">${F.fecha(n.fecha)}</td><td class="text-xs">${h(n.concepto)}</td><td class="num">+ ${F.usd(n.monto)}</td></tr>`), 'Sin notas de débito'),
            { icon: 'file-plus', flush: true, right: `<button class="btn-primary btn-sm" data-act="nd">${U.icon('plus')} Nueva nota de débito</button>` })}
        </div>`;
      } else if (tab === 'seguros') {
        const seg = s.facturas.filter(f => f.pagador && f.pagador !== 'Paciente' && f.estado !== 'Anulada');
        const grupos = {}; seg.forEach(f => { (grupos[f.pagador] = grupos[f.pagador] || []).push(f); });
        const pend = seg.filter(f => f.estado === 'Por cobrar');
        body.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          ${U.kpi('Por cobrar a aseguradoras', F.usd(pend.reduce((a, f) => a + f.total, 0)), 'shield-plus', 'amber', pend.length + ' facturas')}
          ${U.kpi('Cobrado', F.usd(seg.filter(f => f.estado === 'Pagada').reduce((a, f) => a + f.total - (f.retencion || 0), 0)), 'check-circle-2', 'emerald', 'Neto de retenciones')}
          ${U.kpi('Retenciones', F.usd(seg.reduce((a, f) => a + (f.retencion || 0), 0)), 'percent', 'indigo', 'IVA e ISLR retenido')}</div>
          ${Object.keys(grupos).length ? Object.entries(grupos).map(([nom, fs]) => U.card(nom, U.table(['Factura', 'Fecha', 'Paciente', { t: 'Total', cls: 'num' }, { t: 'Retención', cls: 'num' }, 'Estado', ''],
            fs.map(f => `<tr><td class="mono">${f.id}</td><td class="whitespace-nowrap">${F.fecha(f.fecha)}</td><td class="font-semibold">${h(S.pac(f.pac).nombre)}</td><td class="num">${F.usd(f.total)}</td><td class="num">${f.retencion ? F.usd(f.retencion) : '—'}</td><td>${U.badge(f.estado)}${f.pagos[0] && f.pagos[0].ref ? `<div class="mono">${h(f.pagos[0].ref)}</div>` : ''}</td>
              <td>${f.estado === 'Por cobrar' ? U.rowActions([{ act: 'pseg', id: f.id, label: 'Registrar pago', icon: 'banknote', cls: 'btn-primary' }]) : ''}</td></tr>`)), { icon: 'shield-plus', flush: true, cls: 'mb-6' })).join('')
            : U.card('Aseguradoras', '<p class="text-center text-sm text-slate-400 py-6">No hay facturas a aseguradoras. Al facturar a un paciente con seguro, elija al seguro como pagador.</p>')}`;
      } else if (tab === 'libros') {
        const num = (x) => `<td class="num">${x ? F.usd(x) : '—'}</td>`;
        let rows, head, tot;
        if (libro === 'ventas') {
          const L = s.facturas.slice().reverse().map(f => { const an = f.estado === 'Anulada', d = 1 - (f.descPct || 0) / 100;
            const ex = f.items.filter(i => !i.iva).reduce((a, i) => a + i.qty * i.precio, 0) * d, gr = f.items.filter(i => i.iva).reduce((a, i) => a + i.qty * i.precio, 0) * d;
            return { fecha: f.fecha, doc: f.id, control: f.control, cli: S.pac(f.pac) ? S.pac(f.pac).nombre : '—', ex: an ? 0 : ex, gr: an ? 0 : gr, iva: an ? 0 : f.ivaMonto, total: an ? 0 : f.total, nota: an ? 'Anulada' : (f.fiscal === 'Contingencia' ? 'Contingencia' : '') }; });
          s.notasDebito.forEach(n => L.push({ fecha: n.fecha, doc: n.id, control: '', cli: 'Nota de débito sobre ' + n.factura, ex: n.monto, gr: 0, iva: 0, total: n.monto, nota: 'ND' }));
          s.notasCredito.forEach(n => L.push({ fecha: n.fecha, doc: n.id, control: '', cli: 'Nota de crédito sobre ' + n.factura, ex: -n.monto, gr: 0, iva: 0, total: -n.monto, nota: 'NC' }));
          L.sort((a, b) => a.fecha.localeCompare(b.fecha));
          head = ['Fecha', 'Documento', 'Control', 'Cliente', { t: 'Base exenta', cls: 'num' }, { t: 'Base gravada', cls: 'num' }, { t: 'IVA', cls: 'num' }, { t: 'Total', cls: 'num' }, 'Nota'];
          rows = L.map(r => `<tr class="${r.nota === 'Anulada' ? 'opacity-50' : ''}"><td class="whitespace-nowrap">${F.fecha(r.fecha)}</td><td class="mono">${h(r.doc)}</td><td class="mono">${h(r.control)}</td><td class="font-semibold">${h(r.cli)}</td>${num(r.ex)}${num(r.gr)}${num(r.iva)}<td class="num font-bold">${F.usd(r.total)}</td><td>${r.nota ? U.badge(r.nota, r.nota === 'Anulada' ? 'red' : 'slate') : ''}</td></tr>`);
          const sum = (k) => L.reduce((a, r) => a + r[k], 0);
          tot = `<tr class="bg-slate-50 font-black"><td colspan="4">Totales del período</td><td class="num">${F.usd(sum('ex'))}</td><td class="num">${F.usd(sum('gr'))}</td><td class="num">${F.usd(sum('iva'))}</td><td class="num">${F.usd(sum('total'))}</td><td></td></tr>`;
        } else {
          const L = s.cuentasPagar.slice().reverse();
          head = ['Fecha', 'Proveedor', 'RIF', 'Orden', 'Cuenta', { t: 'Base', cls: 'num' }, { t: 'IVA', cls: 'num' }, { t: 'Total', cls: 'num' }];
          rows = L.map(c => `<tr><td class="whitespace-nowrap">${F.fecha(c.emision)}</td><td class="font-semibold">${h(S.prov(c.prov).nombre)}</td><td class="mono">${h(S.prov(c.prov).rif || '')}</td><td class="mono">${h(c.oc)}</td><td class="mono">${c.id}</td>${num(c.monto)}<td class="num">—</td><td class="num font-bold">${F.usd(c.monto)}</td></tr>`);
          tot = `<tr class="bg-slate-50 font-black"><td colspan="5">Total compras</td><td class="num">${F.usd(L.reduce((a, c) => a + c.monto, 0))}</td><td class="num">—</td><td class="num">${F.usd(L.reduce((a, c) => a + c.monto, 0))}</td></tr>`;
        }
        body.innerHTML = U.card('Libro de ' + libro, `<div class="p-4 border-b border-slate-100 flex gap-2">${['ventas', 'compras'].map(x => `<button class="${libro === x ? 'btn-primary' : 'btn-ghost'} btn-sm" data-act="lib" data-id="${x}">Libro de ${x}</button>`).join('')}
          <span class="text-[11px] text-slate-400 self-center ml-2">Se arma solo con las facturas, notas y recepciones. Medicamentos e insumos van como exentos.</span></div>` + U.table(head, rows.concat([tot]), 'Sin registros'),
          { icon: 'book-open', flush: true, right: `<div class="flex gap-1.5"><button class="btn-ghost btn-sm" data-act="exp">${U.icon('file-text')} PDF</button><button class="btn-ghost btn-sm" data-act="exp">${U.icon('file-spreadsheet')} Excel</button></div>` });
      } else {
        const F0 = P.fiscal, pend = s.facturas.filter(f => f.fiscal === 'Contingencia');
        const card = (ic, t, v, ok, sub) => `<div class="card p-4 flex items-start gap-3"><div class="kpi-icon ${ok ? 'emerald' : 'amber'}">${U.icon(ic, 'w-5 h-5')}</div><div><p class="field-label !mb-0">${t}</p><p class="font-black text-slate-900">${v}</p><p class="text-xs text-slate-500">${sub}</p></div></div>`;
        body.innerHTML = `
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${card('monitor-check', 'Agente local en caja', 'Conectado', true, 'Servicio puente con la impresora · v1.4')}
            ${card('printer', 'Impresora fiscal', h(F0.impresora), true, F0.ultimaPrueba ? 'Última prueba ' + F.fechaHora(F0.ultimaPrueba) : 'Sin pruebas en esta sesión')}
            ${card('cloud', 'Plataforma digital SENIAT', F0.contingencia ? 'Modo contingencia' : 'En línea', !F0.contingencia, F0.contingencia ? 'Las facturas salen por talonario' : 'Las facturas se confirman al emitir')}
          </div>
          <div class="grid grid-cols-1 xl:grid-cols-3 gap-6 mt-6 items-start">
            ${U.card('Operación fiscal', `<div class="space-y-4 text-sm">
              <label class="flex items-start gap-3 rounded-xl border ${F0.contingencia ? 'border-amber-300 bg-amber-50' : 'border-slate-200'} p-3 cursor-pointer"><input type="checkbox" class="accent-amber-600 w-4 h-4 mt-0.5" data-act="conting" ${F0.contingencia ? 'checked' : ''}>
                <span><b>Modo contingencia (talonario)</b><br><span class="text-xs text-slate-500">Úselo si falla la impresora o la conexión. Las facturas toman un número de talonario y quedan por conciliar.</span></span></label>
              <button class="btn-soft w-full" data-act="prueba">${U.icon('printer')} Imprimir prueba en la impresora fiscal</button>
              <p class="text-[11px] text-slate-400">Próximo control: <span class="mono">00-${String(P.nextControl).padStart(6, '0')}</span> · Próximo talonario: <span class="mono">TAL-${String(P.nextTal).padStart(5, '0')}</span></p></div>`, { icon: 'shield-check' })}
            ${U.card('Conciliación de talonario', U.table(['Factura', 'Talonario', 'Fecha', { t: 'Total', cls: 'num' }, ''],
              pend.map(f => `<tr><td class="mono">${f.id}</td><td class="mono">${h(f.control)}</td><td class="whitespace-nowrap">${F.fechaHora(f.fecha)}</td><td class="num">${F.usd(f.total)}</td>
                <td>${U.rowActions([{ act: 'conciliar', id: f.id, label: 'Conciliar', icon: 'refresh-cw', cls: 'btn-primary' }])}</td></tr>`), 'Todo conciliado con el SENIAT'),
              { icon: 'refresh-cw', flush: true, cls: 'xl:col-span-2' })}
          </div>`;
      }
    },

    act(b, id) {
      const s = S.s;
      const a = {
        nd: () => U.editar({ title: 'Nueva nota de débito', icon: 'file-plus', okMsg: 'Nota de débito emitida por el medio fiscal',
          fields: [{ k: 'f', label: 'Factura', type: 'select', span: true, options: () => s.facturas.filter(f => f.estado !== 'Anulada').map(f => ({ v: f.id, l: f.id + ' · ' + (S.pac(f.pac) ? S.pac(f.pac).nombre : '') + ' · ' + F.usd(f.total) })) },
                   { k: 'c', label: 'Concepto', req: true, span: true, ph: 'Ej.: diferencial cambiario' }, { k: 'm', label: 'Monto (USD)', type: 'number', min: 0.01, step: '0.01', req: true }],
          onSave: (v) => S.notaDebito(v.f, v.c, v.m) }),
        pseg: () => X.cobrarSeguro(S.factura(id)),
        lib: () => { libro = id; Z.app.refresh(); },
        exp: () => U.soon('el libro se exporta en PDF y Excel con el formato del SENIAT'),
        conting: () => { S.setContingencia(b.checked); U.toast(b.checked ? 'Contingencia activada: las facturas saldrán por talonario' : 'Contingencia desactivada'); },
        prueba: () => { S.pruebaFiscal(); U.toast('Página de prueba enviada a la impresora fiscal'); },
        conciliar: () => U.run(() => S.conciliarFiscal(id), 'Factura conciliada con el SENIAT · control definitivo asignado')
      }[b.dataset.act];
      if (!a) return false; a(); return true;
    }
  };
  Z.facExtra = X;
})();
