/* Contabilidad (M18): asientos automáticos desde facturación, compras, esterilización y nómina; plan de cuentas y balanza. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'asientos', filtro = '', abierto = null;
  const ORIG = { FA: ['Facturación', 'blue'], CP: ['Compras', 'amber'], NO: ['Nómina', 'violet'], ES: ['Esterilización', 'indigo'], MN: ['Manual', 'slate'] };
  const num = (n) => n ? new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) : '—';

  function manual() {
    const cuentas = () => Z.PUC.filter(c => c.tipo !== 'Clase').map(c => ({ v: c.cod, l: c.cod + ' · ' + c.nombre }));
    U.editar({ title: 'Asiento manual', icon: 'book-plus', wide: true, saveLabel: 'Contabilizar', okMsg: 'Asiento contabilizado',
      fields: [{ k: 'desc', label: 'Descripción', req: true, span: true }, { k: 'debe', label: 'Cuenta al debe', type: 'select', options: cuentas }, { k: 'haber', label: 'Cuenta al haber', type: 'select', options: cuentas },
        { k: 'monto', label: 'Monto (USD)', type: 'number', min: 0.01, step: '0.01', req: true }],
      data: { debe: '1-1-01', haber: '4-1-01' }, foot: '<p class="text-[11px] text-slate-500 mt-3">El sistema valida la partida doble: el debe siempre debe ser igual al haber.</p>',
      onSave: (v) => S.asientoManual(v) });
  }

  Z.views.contabilidad = {
    title: 'Contabilidad',
    desc: 'Asientos automáticos con partida doble, plan de cuentas y balanza de comprobación',
    render(root) {
      const s = S.s, A = s.asientos;
      const tot = A.reduce((a, x) => { x.lineas.forEach(l => { a.d += l.debe; a.h += l.haber; }); return a; }, { d: 0, h: 0 });
      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Asientos', A.length, 'book-open', 'blue', 'Automáticos: ' + A.filter(a => a.origen !== 'MN').length)}
          ${U.kpi('Total debe', F.usd(tot.d), 'arrow-down-to-line', 'emerald')}
          ${U.kpi('Total haber', F.usd(tot.h), 'arrow-up-from-line', 'indigo')}
          ${U.kpi('Cuadre', Math.abs(tot.d - tot.h) < 0.01 ? 'Debe = Haber' : 'Descuadrado', 'scale', Math.abs(tot.d - tot.h) < 0.01 ? 'emerald' : 'red', 'Validado en cada asiento')}
        </div>
        ${U.tabs('ct', [{ id: 'asientos', label: 'Asientos', icon: 'book-open' }, { id: 'puc', label: 'Plan de cuentas', icon: 'list-tree' }, { id: 'balanza', label: 'Balanza de comprobación', icon: 'scale' }], tab)}
        <div id="ct-body"></div>`;
      const body = root.querySelector('#ct-body');
      if (tab === 'asientos') {
        const lista = A.filter(a => !filtro || a.origen === filtro);
        const chips = `<div class="flex flex-wrap gap-2 mb-3">${[['', 'Todos']].concat(Object.keys(ORIG).map(k => [k, ORIG[k][0]])).map(([k, l]) => `<button class="${filtro === k ? 'btn-primary' : 'btn-ghost'} btn-sm" data-filtro="${k}">${l}</button>`).join('')}</div>`;
        body.innerHTML = chips + U.card('Libro diario', U.table(['Asiento', 'Fecha', 'Origen', 'Documento', 'Descripción', { t: 'Debe', cls: 'num' }, { t: 'Haber', cls: 'num' }, ''],
          lista.map(a => {
            const D = a.lineas.reduce((x, l) => x + l.debe, 0), o = ORIG[a.origen] || ['', 'slate'];
            const det = abierto === a.id ? `<tr><td colspan="8" class="!bg-slate-50 !p-0">${U.table(['Cuenta', 'Nombre', { t: 'Debe', cls: 'num' }, { t: 'Haber', cls: 'num' }],
              a.lineas.map(l => `<tr><td class="mono">${l.cuenta}</td><td>${h(Z.ctaNombre(l.cuenta))}</td><td class="num">${num(l.debe)}</td><td class="num">${num(l.haber)}</td></tr>`))}</td></tr>` : '';
            return `<tr><td class="mono font-bold">${a.id}</td><td>${F.fecha(a.fecha)}</td><td>${U.badge(o[0], o[1])}</td><td class="mono">${h(a.doc)}</td><td>${h(a.desc)}</td><td class="num">${num(D)}</td><td class="num">${num(D)}</td>
              <td>${U.rowActions([{ act: 'det', id: a.id, icon: abierto === a.id ? 'chevron-up' : 'chevron-down', title: 'Ver líneas' }])}</td></tr>${det}`;
          }), 'Sin asientos'), { icon: 'book-open', flush: true, right: `<button class="btn-primary btn-sm" data-act="manual">${U.icon('plus')} Asiento manual</button>` });
      } else if (tab === 'puc') {
        body.innerHTML = U.card('Plan Único de Cuentas', U.table(['Código', 'Cuenta', 'Tipo', 'Naturaleza'],
          Z.PUC.map(c => `<tr><td class="mono ${c.tipo === 'Clase' ? 'font-black' : ''}">${c.cod}</td><td class="${c.tipo === 'Clase' ? 'font-black' : ''}">${h(c.nombre)}</td><td>${U.badge(c.tipo, c.tipo === 'Clase' ? 'indigo' : c.tipo === 'Auxiliar' ? 'slate' : 'blue')}</td><td>${c.nat}</td></tr>`)),
          { icon: 'list-tree', flush: true }) + '<p class="text-xs text-slate-500 mt-3">Estructura heredada de SIMACH (hasta 6 niveles / 23 caracteres). Las cuentas por paciente, proveedor y trabajador se crean como auxiliares automáticamente.</p>';
      } else {
        const m = {};
        A.forEach(a => a.lineas.forEach(l => { const k = l.cuenta; m[k] = m[k] || { d: 0, h: 0 }; m[k].d += l.debe; m[k].h += l.haber; }));
        const filas = Object.keys(m).sort();
        body.innerHTML = U.card('Balanza de comprobación', U.table(['Cuenta', 'Nombre', { t: 'Debe', cls: 'num' }, { t: 'Haber', cls: 'num' }, { t: 'Saldo', cls: 'num' }],
          filas.map(k => `<tr><td class="mono">${k}</td><td>${h(Z.ctaNombre(k))}</td><td class="num">${num(m[k].d)}</td><td class="num">${num(m[k].h)}</td><td class="num font-bold">${num(Math.abs(m[k].d - m[k].h))} ${m[k].d >= m[k].h ? 'D' : 'H'}</td></tr>`)
            .concat([`<tr class="font-black"><td colspan="2">Totales</td><td class="num">${num(tot.d)}</td><td class="num">${num(tot.h)}</td><td></td></tr>`])), { icon: 'scale', flush: true });
      }
      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const f = e.target.closest('[data-filtro]'); if (f) { filtro = f.dataset.filtro; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'manual') manual();
        else if (b.dataset.act === 'det') { abierto = abierto === +b.dataset.id ? null : +b.dataset.id; Z.app.refresh(); }
      };
    }
  };
})();
