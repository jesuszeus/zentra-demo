/* Reportes y BI (M14). Gráficos calculados del estado en memoria; la exportación se simula. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;

  let fv = '';
  function repProg(r) {
    U.editar({ title: r ? 'Editar reporte programado' : 'Programar reporte', icon: 'calendar-clock', okMsg: r ? 'Programación actualizada' : 'Reporte programado',
      fields: [{ k: 'nombre', label: 'Reporte', type: 'select', span: true, options: ['Cierre de caja diario', 'Censo hospitalario', 'Inventario bajo mínimo', 'Indicadores gerenciales', 'Ventas por medio de pago', 'Cuentas por pagar vencidas', 'Costos de mantenimiento'] },
               { k: 'freq', label: 'Frecuencia', type: 'select', options: ['Diario 7:00 a. m.', 'Diario 6:00 p. m.', 'Lunes 8:00 a. m.', 'Semanal', 'Mensual'] }, { k: 'formato', label: 'Formato', type: 'select', options: ['PDF', 'Excel'] },
               { k: 'dest', label: 'Destinatarios', req: true, span: true, ph: 'Áreas o correos' }, { k: 'activo', label: 'Activo', type: 'checkbox' }],
      data: r || { activo: true, formato: 'PDF', freq: 'Semanal' },
      extra: r ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => { S.eliminar('reportesProg', r.id, { mod: 'Reportes', label: (x) => x.nombre }); U.toast('Programación eliminada'); } }] : [],
      onSave: (v) => S.guardar('reportesProg', Object.assign(r ? { id: r.id } : {}, v), { prefijo: 'RP-', seq: 'rp', w: 1, mod: 'Reportes', label: (x) => 'Reporte programado ' + x.nombre }) });
  }
  Z.views.reportes = {
    title: 'Reportes',
    desc: 'Indicadores operativos y gerenciales con exportación a PDF y Excel',
    render(root) {
      const s = S.s, k = Z.kpis();
      const dias = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return i === 6 ? 'Hoy (en curso)' : d.toLocaleDateString('es-VE', { weekday: 'short', day: 'numeric' }); });
      const serie = s.historico.concat([k.usd]), total7 = serie.reduce((a, b) => a + b, 0);
      const medios = {}; s.facturas.filter(f => f.estado === 'Pagada').forEach(f => f.pagos.forEach(p => { medios[p.medio] = (medios[p.medio] || 0) + p.usd; }));
      const consumo = {}; s.kardex.filter(x => x.tipo === 'Salida' && /^C-/.test(x.ref)).forEach(x => { consumo[x.prod] = (consumo[x.prod] || 0) + x.qty; });
      const top = Object.entries(consumo).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const porEsp = {}; s.citas.forEach(c => { const e = S.med(c.med).esp; porEsp[e] = (porEsp[e] || 0) + 1; });
      const ventas = s.facturas.filter(f => !fv || f.estado === fv);
      const insVend = s.cuentas.flatMap(c => c.items.filter(i => i.t === 'I'));
      const vI = insVend.reduce((a, i) => a + i.qty * i.precio, 0), cI = insVend.reduce((a, i) => a + i.qty * Math.min.apply(null, s.preciosProv.filter(x => x.prod === i.ref).map(x => x.costo).concat([i.precio])), 0);
      const margen = vI ? Math.round((vI - cI) / vI * 100) : 0, atendidas = s.citas.filter(c => ['Atendida', 'En consulta'].includes(c.estado)).length;
      const exp = `<div class="flex gap-1.5"><button class="btn-ghost btn-sm" data-act="pdf">${U.icon('file-text')} PDF</button><button class="btn-ghost btn-sm" data-act="xls">${U.icon('file-spreadsheet')} Excel</button></div>`;

      root.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Ingresos 7 días', F.usd(total7), 'trending-up', 'emerald', 'Promedio ' + F.usd(total7 / 7) + ' por día')}
          ${U.kpi('Ticket promedio', F.usd(k.facturas ? k.usd / k.facturas : 0), 'receipt', 'blue', 'Facturas de hoy')}
          ${U.kpi('Ocupación', k.pctOcup + '%', 'bed-double', 'indigo', 'Estancia media 3,2 días')}
          ${U.kpi('Margen de insumos', margen + '%', 'percent', 'emerald', 'Precio de venta vs. mejor costo de proveedor')}
          ${U.kpi('Productividad', (atendidas / s.medicos.length).toFixed(1), 'stethoscope', 'indigo', 'Consultas por médico hoy')}
          ${U.kpi('Inasistencia', Math.round(s.citas.filter(c => c.estado === 'Inasistencia').length / s.citas.length * 100) + '%', 'user-x', 'amber', 'Meta: menos de 10 %')}
        </div>
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
          ${U.card('Ingresos diarios (USD)', '<div class="h-64"><canvas id="r1"></canvas></div>', { icon: 'trending-up', right: exp })}
          ${U.card('Cobros por medio de pago', '<div class="h-64"><canvas id="r2"></canvas></div>', { icon: 'pie-chart', right: exp })}
          ${U.card('Insumos más consumidos por pacientes', '<div class="h-64"><canvas id="r3"></canvas></div>', { icon: 'package', right: exp })}
          ${U.card('Citas por especialidad', '<div class="h-64"><canvas id="r4"></canvas></div>', { icon: 'stethoscope', right: exp })}
        </div>
        ${U.card('Productividad por médico', U.table(['Médico', 'Especialidad', { t: 'Citas', cls: 'num' }, { t: 'Atendidas', cls: 'num' }, { t: 'Inasistencias', cls: 'num' }, { t: 'Cumplimiento', cls: 'num' }],
          s.medicos.map(m => { const cs = s.citas.filter(c => c.med === m.id), at = cs.filter(c => ['Atendida', 'En consulta'].includes(c.estado)).length, ia = cs.filter(c => c.estado === 'Inasistencia').length;
            return `<tr><td class="font-semibold">${h(m.nombre)}</td><td>${h(m.esp)}</td><td class="num">${cs.length}</td><td class="num">${at}</td><td class="num">${ia}</td><td class="num font-bold">${cs.length ? Math.round(at / cs.length * 100) + ' %' : '—'}</td></tr>`; })), { icon: 'stethoscope', flush: true })}
        ${U.card('Detalle de ventas', `<div class="p-4 border-b border-slate-100 flex flex-wrap gap-2">${['', 'Pagada', 'Por cobrar', 'Anulada'].map(e => `<button class="${fv === e ? 'btn-primary' : 'btn-ghost'} btn-sm" data-act="fv" data-id="${e}">${e || 'Todas'}</button>`).join('')}</div>` +
          U.table(['Factura', 'Fecha', 'Paciente', 'Pagador', 'Estado', { t: 'Total USD', cls: 'num' }, { t: 'Total Bs', cls: 'num' }],
            ventas.map(f => `<tr><td class="mono">${f.id}</td><td class="whitespace-nowrap">${F.fechaHora(f.fecha)}</td><td class="font-semibold">${h(S.pac(f.pac) ? S.pac(f.pac).nombre : '—')}</td><td class="text-xs">${h(f.pagador || 'Paciente')}</td><td>${U.badge(f.estado)}</td><td class="num">${F.usd(f.total)}</td><td class="num text-slate-500">${F.bs(f.total * f.tasa)}</td></tr>`)
              .concat(ventas.length ? [`<tr class="bg-slate-50"><td colspan="5" class="font-black">Total (${ventas.length})</td><td class="num font-black">${F.usd(ventas.reduce((a, f) => a + f.total, 0))}</td><td class="num font-bold">${F.bs(ventas.reduce((a, f) => a + f.total * f.tasa, 0))}</td></tr>`] : []), 'Sin facturas con ese estado'),
          { icon: 'receipt', flush: true, right: exp })}
        ${U.card('Reportes programados', U.table(['Reporte', 'Frecuencia', 'Destinatarios', 'Formato', 'Estado', ''],
          s.reportesProg.map(r => `<tr><td class="font-semibold">${h(r.nombre)}</td><td>${h(r.freq)}</td><td>${h(r.dest)}</td><td>${U.badge(r.formato, 'slate')}</td><td>${U.badge(r.activo ? 'Activo' : 'Pausado')}</td>
            <td>${U.rowActions([{ act: 'rprun', id: r.id, icon: 'play', title: 'Ejecutar ahora' }, { act: 'rptog', id: r.id, icon: r.activo ? 'pause' : 'play-circle', title: r.activo ? 'Pausar' : 'Activar' }, { act: 'rped', id: r.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`)),
          { icon: 'calendar-clock', flush: true, right: `<button class="btn-primary btn-sm" data-act="rpnew">${U.icon('plus')} Programar reporte</button>` })}`;

      const pal = ['#2563eb', '#10b981', '#f59e0b', '#6366f1', '#ef4444', '#06b6d4'];
      const base = { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#f1f5f9' } }, x: { grid: { display: false } } } };
      U.chart('r1', { type: 'line', data: { labels: dias, datasets: [{ data: serie, borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,.08)', fill: true, tension: .35, pointRadius: 4 }] }, options: base });
      U.chart('r2', { type: 'doughnut', data: { labels: Object.keys(medios), datasets: [{ data: Object.values(medios), backgroundColor: pal, borderWidth: 0 }] }, options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'right', labels: { boxWidth: 10 } } } } });
      U.chart('r3', { type: 'bar', data: { labels: top.map(([p]) => S.prod(p).nombre.split(' · ')[0]), datasets: [{ data: top.map(([, q]) => q), backgroundColor: '#6366f1', borderRadius: 6 }] }, options: Object.assign({}, base, { indexAxis: 'y' }) });
      U.chart('r4', { type: 'bar', data: { labels: Object.keys(porEsp), datasets: [{ data: Object.values(porEsp), backgroundColor: '#10b981', borderRadius: 6 }] }, options: base });

      root.onclick = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'fv') { fv = b.dataset.id; return Z.app.refresh(); }
        const rp = S.s.reportesProg.find(x => x.id === b.dataset.id);
        if (b.dataset.act === 'rpnew') return repProg(null);
        if (b.dataset.act === 'rped') return repProg(rp);
        if (b.dataset.act === 'rptog') { rp.activo = !rp.activo; S.audit('Reportes', (rp.activo ? 'Reporte activado: ' : 'Reporte pausado: ') + rp.nombre, rp.id); S.emit(); return U.toast(rp.activo ? 'Reporte activado' : 'Reporte pausado'); }
        if (b.dataset.act === 'rprun') { S.audit('Reportes', 'Reporte ejecutado manualmente: ' + rp.nombre, rp.id); S.notificar('Reporte generado', rp.nombre + ' (' + rp.formato + ') enviado a ' + rp.dest + '.', 'file-text', 'reportes'); S.emit(); return U.toast('Reporte generado y enviado a ' + rp.dest); }
        U.soon(b.dataset.act === 'pdf' ? 'este reporte se descarga en PDF' : 'este reporte se descarga en Excel');
      };
    }
  };
})();
