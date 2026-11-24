/* Lencería (M10): stock limpio, en uso y en lavandería, con su ciclo de movimientos. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  const TIPOS = ['Entrega a piso', 'Envío a lavandería', 'Recepción de lavandería', 'Merma'];
  const PISOS = ['Piso 2', 'Piso 3', 'UCI', 'Quirófano', 'Emergencia'];

  function mover(artId, tipo) {
    U.editar({ title: 'Movimiento de lencería', icon: 'repeat', saveLabel: 'Registrar', okMsg: 'Movimiento registrado',
      fields: [{ k: 'art', label: 'Pieza', type: 'select', span: true, options: () => S.s.lenceria.map(a => ({ v: a.id, l: a.nombre + ' · limpias ' + a.limpio + ' · en uso ' + a.uso + ' · lavandería ' + a.lavanderia })) },
               { k: 'tipo', label: 'Movimiento', type: 'select', options: TIPOS }, { k: 'qty', label: 'Cantidad', type: 'number', min: 1, req: true },
               { k: 'piso', label: 'Piso (entregas)', type: 'select', options: PISOS }],
      data: { art: artId, tipo: tipo || 'Entrega a piso', qty: 10, piso: 'Piso 2' },
      foot: '<p class="text-[11px] text-slate-500 mt-3">Ciclo: limpias → en uso (entrega a piso) → lavandería (envío) → limpias (recepción). La merma descuenta de lo que está en lavandería.</p>',
      onSave: (v) => S.moverLenceria(v.tipo, v.art, v.qty, v.piso) });
  }
  function pieza(a) {
    U.editar({ title: a ? 'Editar pieza' : 'Nueva pieza', icon: 'shirt', okMsg: a ? 'Pieza actualizada' : 'Pieza creada',
      fields: [{ k: 'nombre', label: 'Nombre', req: true, span: true }, { k: 'limpio', label: 'Limpias (conteo)', type: 'number', min: 0, req: true },
               { k: 'min', label: 'Mínimo de limpias', type: 'number', min: 0, req: true }, { k: 'uso', label: 'En uso (conteo)', type: 'number', min: 0, req: true },
               { k: 'lavanderia', label: 'En lavandería (conteo)', type: 'number', min: 0, req: true }],
      data: a || { limpio: 0, uso: 0, lavanderia: 0, min: 10 },
      foot: '<p class="text-[11px] text-slate-500 mt-3">Editar los conteos equivale a un inventario físico y queda en la bitácora.</p>',
      onSave: (v) => S.guardar('lenceria', Object.assign(a ? { id: a.id } : {}, v), { prefijo: 'LN-', seq: 'lin', mod: 'Lencería', label: (x) => x.nombre }) });
  }

  Z.views.lenceria = {
    title: 'Lencería',
    desc: 'Ropa hospitalaria y quirúrgica: entregas a piso, lavandería y mermas',
    render(root) {
      const s = S.s, L = s.lenceria, sum = (k) => L.reduce((a, x) => a + x[k], 0);
      const mermas = s.movLenceria.filter(m => m.tipo === 'Merma').reduce((a, m) => a + m.qty, 0);
      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Limpias', sum('limpio'), 'sparkles', 'emerald', L.filter(x => x.limpio < x.min).length + ' piezas bajo mínimo')}
          ${U.kpi('En uso en pisos', sum('uso'), 'bed-double', 'blue')}
          ${U.kpi('En lavandería', sum('lavanderia'), 'washing-machine', 'amber')}
          ${U.kpi('Mermas', mermas, 'trash-2', 'red', 'En esta sesión y hoy')}
        </div>
        ${U.card('Existencias por pieza', U.table(['Pieza', { t: 'Limpias', cls: 'num' }, { t: 'En uso', cls: 'num' }, { t: 'Lavandería', cls: 'num' }, { t: 'Total', cls: 'num' }, 'Estado', ''],
          L.map(a => `<tr><td class="font-semibold">${h(a.nombre)}<div class="mono">${a.id}</div></td><td class="num font-bold">${a.limpio}</td><td class="num">${a.uso}</td><td class="num">${a.lavanderia}</td><td class="num text-slate-500">${a.limpio + a.uso + a.lavanderia}</td>
            <td>${a.limpio < a.min ? U.badge('Bajo mínimo (' + a.min + ')', 'red') : U.badge('Normal', 'green')}</td>
            <td>${U.rowActions([{ act: 'mov', id: a.id, icon: 'repeat', label: 'Mover', cls: 'btn-soft' }, { act: 'edit', id: a.id, icon: 'pencil', title: 'Editar' }])}</td></tr>`)),
          { icon: 'shirt', flush: true, right: `<div class="flex gap-2"><button class="btn-ghost btn-sm" data-act="nueva">${U.icon('plus')} Nueva pieza</button><button class="btn-primary btn-sm" data-act="mov">${U.icon('repeat')} Registrar movimiento</button></div>` })}
        ${U.card('Movimientos', U.table(['Fecha', 'Movimiento', 'Pieza', { t: 'Cant.', cls: 'num' }, 'Piso', 'Usuario'],
          s.movLenceria.map(m => `<tr><td class="whitespace-nowrap">${F.fechaHora(m.fecha)}</td><td>${U.badge(m.tipo, { 'Entrega a piso': 'blue', 'Envío a lavandería': 'amber', 'Recepción de lavandería': 'green', 'Merma': 'red' }[m.tipo])}</td>
            <td class="font-semibold">${h((L.find(a => a.id === m.art) || { nombre: m.art }).nombre)}</td><td class="num">${m.qty}</td><td>${h(m.piso)}</td><td class="text-xs">${h(m.user)}</td></tr>`), 'Sin movimientos'),
          { icon: 'history', flush: true })}`;
      root.onclick = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        ({ mov: () => mover(id || L[0].id), edit: () => pieza(L.find(a => a.id === id)), nueva: () => pieza(null) })[b.dataset.act]();
      };
    }
  };
})();
