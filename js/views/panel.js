/* Panel de control (M14) — indicadores calculados en vivo del estado en memoria. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  Z.views = Z.views || {};

  Z.kpis = function () {
    const s = S.s, hoy = new Date().toISOString().slice(0, 10);
    const camas = s.camas, ocup = camas.filter(c => c.pac).length;
    const facHoy = s.facturas.filter(f => f.fecha.slice(0, 10) === hoy && f.estado === 'Pagada');
    const usd = facHoy.reduce((a, f) => a + f.total, 0);
    const bajo = s.productos.filter(p => S.stock(p.id) < p.min);
    const vencer = s.productos.flatMap(p => p.lotes.filter(l => F.dias(l.vence) <= 60).map(l => ({ p, l })));
    return {
      ocup, camas: camas.length, pctOcup: Math.round(ocup / camas.length * 100),
      citas: s.citas.length, citasPend: s.citas.filter(c => ['Programada', 'En espera'].includes(c.estado)).length,
      usd, bs: facHoy.reduce((a, f) => a + f.total * f.tasa, 0), facturas: facHoy.length,
      porCobrar: s.facturas.filter(f => f.estado === 'Por cobrar').length,
      cuentas: s.cuentas.filter(c => c.estado === 'Abierta').length,
      bajo, vencer, qf: s.cirugias.filter(c => c.pac).length,
      labPend: s.ordenesLab.filter(o => o.estado !== 'Validada').length,
      comPend: s.comandas.filter(c => c.estado === 'Pendiente').length
    };
  };

  Z.views.panel = {
    title: 'Panel de control general',
    desc: 'Estado de la clínica en tiempo real',
    render(root) {
      const k = Z.kpis(), s = S.s;
      const dias = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return i === 6 ? 'Hoy (en curso)' : d.toLocaleDateString('es-VE', { weekday: 'short', day: 'numeric' }); });
      const serie = s.historico.concat([k.usd]);

      root.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4">
          ${U.kpi('Ocupación de camas', k.pctOcup + '<span class="text-base text-slate-400">%</span>', 'bed-double', 'blue', k.ocup + ' de ' + k.camas + ' camas')}
          ${U.kpi('Cobrado hoy', F.usd(k.usd), 'circle-dollar-sign', 'emerald', F.bs(k.bs) + ' · ' + k.facturas + ' facturas')}
          ${U.kpi('Citas de hoy', k.citas, 'calendar-check', 'indigo', k.citasPend + ' por atender')}
          ${U.kpi('Cuentas abiertas', k.cuentas, 'wallet', 'amber', k.porCobrar + ' facturas por cobrar')}
          ${U.kpi('Quirófanos activos', k.qf + '<span class="text-base text-slate-400">/5</span>', 'heart-pulse', 'blue', 'Monitor de sala en vivo')}
          ${U.kpi('Bajo mínimo', k.bajo.length, 'alert-triangle', 'red', k.vencer.length + ' lotes vencen en 60 días')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
          ${U.card('Ingresos últimos 7 días (USD)', '<div class="h-64"><canvas id="ch-ing"></canvas></div>', { icon: 'trending-up', cls: 'xl:col-span-2' })}
          ${U.card('Ocupación por piso', '<div class="h-64"><canvas id="ch-ocup"></canvas></div>', { icon: 'building-2' })}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
          ${U.card('Pendientes operativos', `
            <ul class="divide-y divide-slate-100 text-sm">
              ${[['Facturas por cobrar', k.porCobrar, 'facturacion', 'receipt'], ['Órdenes de laboratorio sin validar', k.labPend, 'laboratorio', 'flask-conical'],
                 ['Comandas de cocina pendientes', k.comPend, 'cocina', 'utensils'], ['Requisiciones por aprobar', s.requisiciones.filter(r => r.estado === 'Por aprobar').length, 'compras', 'clipboard-list'],
                 ['Requisiciones en cotización', s.requisiciones.filter(r => r.estado === 'En cotización').length, 'compras', 'scale'],
                 ['Órdenes de compra por recibir', s.ordenes.filter(o => ['Enviada', 'Recibida parcial'].includes(o.estado)).length, 'compras', 'truck'],
                 ['Cuentas por pagar vencidas', s.cuentasPagar.filter(c => c.estado === 'Pendiente' && c.vence < new Date().toISOString().slice(0, 10)).length, 'compras', 'wallet'],
                 ['Camas en limpieza', s.camas.filter(c => c.estado === 'Limpieza').length, 'hospitalizacion', 'spray-can'],
                 ['Órdenes de mantenimiento abiertas', s.ordenesTrabajo.filter(o => o.estado !== 'Cerrada').length, 'mantenimiento', 'wrench']].filter(x => Z.app.can(x[2]))
                .map(([l, n, v, ic]) => `<li><a href="#/${v}" class="flex items-center gap-3 py-2.5 hover:text-blue-700">${U.icon(ic, 'w-4 h-4 text-slate-400')}<span class="flex-1">${l}</span>${U.badge(String(n), n ? 'amber' : 'green')}</a></li>`).join('')}
            </ul>`, { icon: 'list-checks' })}
          ${U.card('Alertas de inventario', U.table(['Producto', { t: 'Existencia', cls: 'num' }, 'Alerta'],
            k.bajo.map(p => `<tr><td class="font-semibold">${h(p.nombre)}</td><td class="num">${S.stock(p.id)} / ${p.min}</td><td>${U.badge('Bajo mínimo', 'red')}</td></tr>`)
              .concat(k.vencer.slice(0, 4).map(({ p, l }) => `<tr><td class="font-semibold">${h(p.nombre)}<div class="mono">Lote ${h(l.lote)} · ${S.alm(l.alm).nombre}</div></td><td class="num">${l.qty}</td><td>${U.badge('Vence en ' + F.dias(l.vence) + ' d', 'amber')}</td></tr>`)), 'Sin alertas'), { icon: 'package-search', flush: true, cls: 'xl:col-span-2', right: `<a href="#/inventario" class="link text-xs">Ver inventario →</a>` })}
        </div>

        ${U.card('Actividad reciente', U.table(['Hora', 'Usuario', 'Módulo', 'Acción', 'Ref.'],
          s.bitacora.slice(0, 8).map(b => `<tr><td class="mono">${F.hora(b.fecha)}</td><td>${h(b.user)}</td><td>${U.badge(b.mod, 'slate')}</td><td>${h(b.accion)}</td><td class="mono">${h(b.ref)}</td></tr>`)),
          { icon: 'history', flush: true, right: `<a href="#/configuracion" class="link text-xs">Bitácora completa →</a>` })}
      `;

      const pisos = [...new Set(s.camas.map(c => c.piso))];
      U.chart('ch-ing', { type: 'bar', data: { labels: dias, datasets: [{ label: 'USD', data: serie, backgroundColor: serie.map((_, i) => i === 6 ? '#2563eb' : '#bfdbfe'), borderRadius: 8 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#f1f5f9' } }, x: { grid: { display: false } } } } });
      U.chart('ch-ocup', { type: 'bar', data: { labels: pisos.map(p => p.split(' · ')[0]), datasets: [
        { label: 'Ocupadas', data: pisos.map(p => s.camas.filter(c => c.piso === p && c.pac).length), backgroundColor: '#2563eb', borderRadius: 6 },
        { label: 'Disponibles', data: pisos.map(p => s.camas.filter(c => c.piso === p && !c.pac).length), backgroundColor: '#e2e8f0', borderRadius: 6 }] },
        options: { maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true, ticks: { stepSize: 1 } }, y: { stacked: true, grid: { display: false } } } } });
    }
  };
})();
