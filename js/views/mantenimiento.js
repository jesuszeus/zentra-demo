/* Mantenimiento y órdenes de trabajo (M11). */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'ot', fEst = '';

  function reportar(activoId) {
    U.editar({ title: 'Reportar falla / nueva orden', icon: 'wrench', saveLabel: 'Crear orden', okMsg: 'Orden de trabajo creada · mantenimiento notificado',
      fields: [{ k: 'activo', label: 'Equipo o activo', type: 'select', span: true, options: () => S.s.activos.map(a => ({ v: a.id, l: a.id + ' · ' + a.nombre + ' · ' + a.area })) },
               { k: 'tipo', label: 'Tipo', type: 'select', options: ['Correctivo', 'Preventivo'] }, { k: 'prioridad', label: 'Prioridad', type: 'select', options: ['Alta', 'Media', 'Baja'] },
               { k: 'desc', label: 'Descripción de la falla o trabajo', type: 'textarea', req: true, span: true }],
      data: { activo: activoId, tipo: 'Correctivo', prioridad: 'Media' }, onSave: (v) => S.crearOT(v) });
  }
  function activo(a) {
    U.editar({ title: a ? 'Editar activo · ' + a.id : 'Nuevo activo', icon: 'cpu', okMsg: a ? 'Activo actualizado' : 'Activo registrado',
      fields: [{ k: 'nombre', label: 'Equipo', req: true, span: true }, { k: 'area', label: 'Área / ubicación', req: true }, { k: 'marca', label: 'Marca' },
               { k: 'serial', label: 'Serial', req: true }, { k: 'prox', label: 'Próximo preventivo', type: 'date', req: true }],
      data: a || { prox: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10) },
      extra: a ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar activo', 'Se da de baja ' + h(a.nombre) + '.', () =>
        U.run(() => S.eliminar('activos', a.id, { mod: 'Mantenimiento', label: (x) => x.nombre, enUso: (x) => S.s.ordenesTrabajo.some(o => o.activo === x.id), motivo: 'No se puede eliminar: tiene órdenes de trabajo en su historial' }), 'Activo dado de baja'), 'Eliminar'), 30) }] : [],
      onSave: (v) => S.guardar('activos', Object.assign(a ? { id: a.id } : { costo: 0 }, v), { prefijo: 'EQ-', seq: 'eq', w: 3, mod: 'Mantenimiento', label: (x) => x.nombre }) });
  }

  Z.views.mantenimiento = {
    title: 'Mantenimiento',
    desc: 'Activos, plan preventivo y órdenes de trabajo',
    render(root) {
      const s = S.s, O = s.ordenesTrabajo, A = s.activos, eq = (id) => A.find(a => a.id === id) || { nombre: id, area: '' };
      const abiertas = O.filter(o => o.estado !== 'Cerrada'), vencidos = A.filter(a => F.dias(a.prox) < 0).length;
      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Órdenes abiertas', abiertas.length, 'wrench', 'amber', abiertas.filter(o => o.prioridad === 'Alta').length + ' de prioridad alta')}
          ${U.kpi('Cerradas', O.length - abiertas.length, 'check-circle-2', 'emerald')}
          ${U.kpi('Activos', A.length, 'cpu', 'blue')}
          ${U.kpi('Preventivos vencidos', vencidos, 'calendar-x', 'red', A.filter(a => F.dias(a.prox) >= 0 && F.dias(a.prox) <= 7).length + ' vencen esta semana')}
        </div>
        <div class="flex flex-wrap items-end justify-between gap-3">
          ${U.tabs('mt', [{ id: 'ot', label: 'Órdenes de trabajo', icon: 'clipboard-list' }, { id: 'act', label: 'Activos y preventivo', icon: 'cpu' }, { id: 'costos', label: 'Costos por área y equipo', icon: 'coins' }], tab)}
          <div class="flex gap-2 mb-1"><button class="btn-ghost btn-sm" data-act="prev">${U.icon('calendar-check')} Generar preventivas</button><button class="btn-primary btn-sm" data-act="rep">${U.icon('alert-triangle')} Reportar falla</button></div>
        </div>
        <div id="mt-body"></div>`;
      const body = root.querySelector('#mt-body');
      if (tab === 'ot') {
        const lista = O.filter(o => !fEst || o.estado === fEst);
        body.innerHTML = U.card('Órdenes de trabajo', `<div class="p-4 border-b border-slate-100 flex flex-wrap gap-2">${['', 'Reportada', 'Aprobada', 'Asignada', 'En proceso', 'Cerrada'].map(e => `<button class="${fEst === e ? 'btn-primary' : 'btn-ghost'} btn-sm" data-act="f" data-id="${e}">${e || 'Todas'}</button>`).join('')}</div>` +
          U.table(['OT', 'Fecha', 'Equipo', 'Tipo', 'Prioridad', 'Descripción', 'Técnico', 'Estado', ''],
          lista.map(o => `<tr><td class="mono">${o.id}</td><td class="whitespace-nowrap">${F.fecha(o.fecha)}</td><td class="font-semibold">${h(eq(o.activo).nombre)}<div class="text-[11px] text-slate-400">${h(eq(o.activo).area)}</div></td>
            <td>${U.badge(o.tipo)}</td><td>${U.badge(o.prioridad)}</td><td class="text-xs max-w-[240px]">${h(o.desc)}${o.solucion ? `<div class="text-emerald-700">✓ ${h(o.solucion)} · ${F.usd(o.costo + (o.costoRep || 0))}${o.repuestos ? ' · repuestos: ' + h(o.repuestos) : ''}</div>` : ''}</td><td class="text-xs">${h(o.tecnico || '—')}</td><td>${U.badge(o.estado)}</td>
            <td>${o.estado === 'Reportada' ? U.rowActions([{ act: 'apr', id: o.id, label: 'Aprobar', icon: 'check', cls: 'btn-ok' }])
              : o.estado === 'Aprobada' ? U.rowActions([{ act: 'asig', id: o.id, label: 'Asignar', icon: 'user-plus', cls: 'btn-soft' }])
              : o.estado === 'Asignada' ? U.rowActions([{ act: 'ini', id: o.id, label: 'Iniciar', icon: 'play', cls: 'btn-soft' }])
              : o.estado === 'En proceso' ? U.rowActions([{ act: 'cerrar', id: o.id, label: 'Cerrar', icon: 'check', cls: 'btn-ok' }]) : ''}</td></tr>`), 'Sin órdenes'),
          { icon: 'clipboard-list', flush: true });
      } else if (tab === 'act') {
        body.innerHTML = U.card('Activos y plan preventivo', U.table(['Código', 'Equipo', 'Área', 'Marca / serial', 'Próximo preventivo', { t: 'Costo acumulado', cls: 'num' }, ''],
          A.map(a => { const d = F.dias(a.prox); return `<tr><td class="mono">${a.id}</td><td class="font-semibold">${h(a.nombre)}</td><td>${h(a.area)}</td><td class="text-xs">${h(a.marca || '—')}<div class="mono">${h(a.serial)}</div></td>
            <td class="whitespace-nowrap">${F.fecha(a.prox)} ${d < 0 ? U.badge('Vencido', 'red') : d <= 7 ? U.badge('En ' + d + ' d', 'amber') : ''}</td><td class="num">${F.usd(a.costo || 0)}</td>
            <td>${U.rowActions([{ act: 'rep', id: a.id, icon: 'alert-triangle', title: 'Reportar falla' }, { act: 'eact', id: a.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`; })),
          { icon: 'cpu', flush: true, right: `<button class="btn-ghost btn-sm" data-act="nact">${U.icon('plus')} Nuevo activo</button>` });
      } else {
        const cerr = O.filter(o => o.estado === 'Cerrada'), tot = (o) => (o.costo || 0) + (o.costoRep || 0), porArea = {};
        cerr.forEach(o => { const a = eq(o.activo).area || '—'; porArea[a] = porArea[a] || { n: 0, c: 0 }; porArea[a].n++; porArea[a].c += tot(o); });
        body.innerHTML = `<div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
          ${U.card('Costo de mantenimiento por área', U.table(['Área', { t: 'Órdenes cerradas', cls: 'num' }, { t: 'Costo', cls: 'num' }], Object.entries(porArea).sort((a, b) => b[1].c - a[1].c).map(([a, v]) => `<tr><td class="font-semibold">${h(a)}</td><td class="num">${v.n}</td><td class="num font-bold">${F.usd(v.c)}</td></tr>`).concat([`<tr class="bg-slate-50"><td class="font-black">Total</td><td class="num">${cerr.length}</td><td class="num font-black">${F.usd(cerr.reduce((a, o) => a + tot(o), 0))}</td></tr>`]), 'Sin órdenes cerradas'), { icon: 'building-2', flush: true })}
          ${U.card('Costo acumulado por equipo', U.table(['Equipo', 'Área', { t: 'Costo acumulado', cls: 'num' }], A.slice().sort((a, b) => (b.costo || 0) - (a.costo || 0)).map(a => `<tr><td class="font-semibold">${h(a.nombre)}</td><td>${h(a.area)}</td><td class="num">${F.usd(a.costo || 0)}</td></tr>`)), { icon: 'cpu', flush: true })}</div>`;
      }
      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        ({
          f: () => { fEst = id; Z.app.refresh(); },
          rep: () => reportar(id),
          nact: () => activo(null), eact: () => activo(A.find(a => a.id === id)),
          asig: () => U.editar({ title: 'Asignar ' + id, icon: 'user-plus', saveLabel: 'Asignar', okMsg: 'Técnico asignado',
            fields: [{ k: 't', label: 'Técnico', type: 'select', options: s.tecnicos, span: true }], onSave: (v) => S.avanzarOT(id, v.t) }),
          apr: () => { S.avanzarOT(id); U.toast('Orden aprobada · falta asignar técnico'); },
          prev: () => U.run(() => S.generarPreventivas(), (n) => n + ' órdenes preventivas generadas'),
          ini: () => { S.avanzarOT(id); U.toast(id + ' en proceso'); },
          cerrar: () => U.editar({ title: 'Cerrar ' + id, icon: 'check', saveLabel: 'Cerrar orden', okMsg: 'Orden cerrada · costo sumado al activo',
            fields: [{ k: 'sol', label: 'Solución aplicada', type: 'textarea', req: true, span: true }, { k: 'costo', label: 'Mano de obra (USD)', type: 'number', min: 0, step: '0.01', def: 0 },
                     { k: 'rep', label: 'Repuestos usados', ph: 'Ej.: fuente 12 V, compresor' }, { k: 'costoRep', label: 'Costo de repuestos (USD)', type: 'number', min: 0, step: '0.01', def: 0 }],
            onSave: (v) => S.cerrarOT(id, v.costo, v.sol, v.rep, v.costoRep) })
        })[b.dataset.act]();
      };
    }
  };
})();
