/* Extensiones de Cocina (M09): pantalla de cocina, comida del personal, horarios de corte y descarga de insumos. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  const TURNOS = ['Desayuno', 'Almuerzo', 'Merienda', 'Cena'];
  const hm = () => new Date().toTimeString().slice(0, 5);

  const X = {
    tabList: () => [{ id: 'pantalla', label: 'Pantalla de cocina', icon: 'monitor' }, { id: 'personal', label: 'Comida del personal', icon: 'users' }, { id: 'cortes', label: 'Horarios de corte', icon: 'clock' }],
    render(tab, body) {
      const s = S.s;
      if (tab === 'pantalla') {
        const pend = s.comandas.filter(c => c.estado === 'Pendiente'), dietas = [...new Set(pend.map(c => c.dieta))];
        const usados = s.kardex.filter(k => /^CM-|^PERS-/.test(k.ref));
        body.innerHTML = `<div class="monitor p-5 sm:p-6 space-y-5" id="kds">
          <div class="flex flex-wrap items-center justify-between gap-3"><div><p class="text-xl font-black text-white">Pantalla de cocina</p><p class="text-[11px] font-bold uppercase tracking-widest text-slate-400">${pend.length} comandas por preparar · actualizado en vivo desde Hospitalización</p></div>
            <button class="rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700" data-act="kfs">${U.icon('maximize', 'w-4 h-4 inline')} Pantalla completa</button></div>
          ${dietas.length ? `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">${dietas.map(d => { const L = pend.filter(c => c.dieta === d);
            return `<div class="qf p-4"><div class="flex items-center justify-between mb-3"><p class="text-lg font-black text-white">${h(d)}</p><span class="text-2xl font-black text-amber-400">${L.length}</span></div>
              ${L.map(c => `<div class="flex items-center justify-between gap-2 py-1.5 border-t border-slate-700/60"><span class="text-white font-bold">Cama ${h(c.cama)}</span><span class="text-xs text-slate-400">${h(c.turno)}</span>
                ${c.alergias.length ? `<span class="text-[11px] font-black text-red-300 bg-red-950/60 border border-red-900 rounded-md px-1.5">⚠ ${h(c.alergias.join(', '))}</span>` : ''}
                <button class="text-[11px] font-black text-emerald-300 border border-emerald-800 rounded-md px-2 py-0.5 hover:bg-emerald-900/40" data-act="kdesp" data-id="${c.id}">LISTO</button></div>`).join('')}</div>`; }).join('')}</div>`
            : '<div class="text-center text-slate-400 py-10 font-black">Todo despachado</div>'}
          <p class="text-[11px] text-slate-400">Insumos descargados del almacén de cocina: ${usados.length ? usados.slice(0, 6).map(k => h(S.prod(k.prod).nombre.split(' · ')[0]) + ' −' + k.qty).join(' · ') : 'aún ninguno'}</p></div>`;
      } else if (tab === 'personal') {
        body.innerHTML = U.card('Comida del personal', U.table(['Solicitud', 'Fecha', 'Departamento', 'Turno', { t: 'Raciones', cls: 'num' }, 'Estado', ''],
          s.comidaPersonal.map(c => `<tr><td class="mono">${c.id}</td><td class="whitespace-nowrap">${F.fechaHora(c.fecha)}</td><td class="font-semibold">${h(c.depto)}</td><td>${h(c.turno)}</td><td class="num">${c.qty}</td><td>${U.badge(c.estado, c.estado === 'Despachada' ? 'green' : 'amber')}</td>
            <td>${c.estado === 'Pendiente' ? U.rowActions([{ act: 'pdesp', id: c.id, label: 'Despachar', icon: 'send', cls: 'btn-primary' }]) : ''}</td></tr>`), 'Sin solicitudes'),
          { icon: 'users', flush: true, right: `<button class="btn-primary btn-sm" data-act="pnew">${U.icon('plus')} Nueva solicitud</button>` });
      } else {
        const now = hm();
        body.innerHTML = U.card('Horarios de corte por turno', `<p class="px-5 py-3 text-xs text-slate-500 border-b border-slate-100">Pasada la hora de corte, las comandas del turno ya no admiten cambios de dieta sin avisar a cocina.</p>` +
          U.table(['Turno', 'Hora de corte', 'Estado ahora', 'Comandas pendientes'], TURNOS.map(t => `<tr><td class="font-semibold">${t}</td><td class="mono">${h(s.cortes[t])}</td><td>${now > s.cortes[t] ? U.badge('Cerrado', 'red') : U.badge('Abierto', 'green')}</td><td class="num">${s.comandas.filter(c => c.turno === t && c.estado === 'Pendiente').length}</td></tr>`)),
          { icon: 'clock', flush: true, right: `<button class="btn-primary btn-sm" data-act="cortes">${U.icon('pencil')} Editar horarios</button>` });
      }
    },
    act(b, id) {
      const s = S.s;
      const a = {
        kfs: () => { const el = document.getElementById('kds'); if (el && el.requestFullscreen) el.requestFullscreen().catch(() => U.toast('El navegador no permitió la pantalla completa', 'info')); },
        kdesp: () => { S.despachar(id); U.toast('Comanda lista · insumos descargados del almacén de cocina'); },
        pdesp: () => U.run(() => S.despacharPersonal(id), 'Raciones despachadas · insumos descargados'),
        pnew: () => U.editar({ title: 'Comida del personal', icon: 'users', saveLabel: 'Crear solicitud', okMsg: 'Solicitud creada',
          fields: [{ k: 'depto', label: 'Departamento', type: 'select', options: ['Enfermería', 'Laboratorio', 'Pabellón', 'Administración', 'Mantenimiento'] }, { k: 'turno', label: 'Turno', type: 'select', options: TURNOS, def: 'Almuerzo' }, { k: 'qty', label: 'Raciones', type: 'number', min: 1, req: true, def: 10 }],
          onSave: (v) => S.comidaPersonal(v.depto, v.turno, v.qty) }),
        cortes: () => U.editar({ title: 'Horarios de corte', icon: 'clock', okMsg: 'Horarios actualizados',
          fields: TURNOS.map(t => ({ k: t, label: t, type: 'time', req: true })), data: Object.assign({}, s.cortes), onSave: (v) => S.guardarCortes(v) })
      }[b.dataset.act];
      if (!a) return false; a(); return true;
    }
  };
  Z.cocExtra = X;
})();
