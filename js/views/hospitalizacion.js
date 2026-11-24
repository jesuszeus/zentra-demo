/* Hospitalización y censo de camas (M06). */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  const DIETAS = ['Normal', 'Blanda', 'Líquida', 'Hiposódica', 'Hipoglucídica', 'Renal', 'Absoluta (NPO)'];

  Z.acc.ingresar = function (camaId, pacId) {
    const libres = S.s.camas.filter(c => c.estado === 'Libre');
    const ocupados = new Set(S.s.camas.filter(c => c.pac).map(c => c.pac));
    U.modal({
      title: 'Ingreso hospitalario', icon: 'bed-double',
      body: `<div class="space-y-4">
        ${U.field('Paciente', `<select id="in-p" class="input">${S.s.pacientes.filter(p => !ocupados.has(p.id)).map(p => `<option value="${p.id}" ${p.id === pacId ? 'selected' : ''}>${h(p.nombre)} · ${h(p.cedula)}</option>`).join('')}</select>`)}
        <div class="grid grid-cols-2 gap-4">
          ${U.field('Cama', `<select id="in-c" class="input">${libres.map(c => `<option value="${h(c.id)}" ${c.id === camaId ? 'selected' : ''}>${h(c.id)} · ${h(c.piso)}</option>`).join('')}</select>`)}
          ${U.field('Dieta inicial', `<select id="in-d" class="input">${U.options(DIETAS)}</select>`)}
        </div>
        ${U.field('Diagnóstico de ingreso (CIE-10)', `<select id="in-x" class="input">${U.options(['R10.4 Dolor abdominal', 'J18.9 Neumonía', 'A09 Gastroenteritis', 'I10 Crisis hipertensiva', 'S72.0 Fractura de cadera'])}</select>`)}
        <p class="text-[11px] text-slate-500 bg-slate-50 rounded-lg p-2.5">Al ingresar, Zentra abre la cuenta de hospitalización, carga el primer día de cama y el kit de admisión, abre el episodio en la historia clínica y envía la dieta a cocina.</p>
      </div>`,
      actions: [{ label: 'Cancelar' }, { label: 'Ingresar', primary: true, icon: 'check', onClick: (b) => {
        const r = U.run(() => S.ingresarCama(b.querySelector('#in-p').value, b.querySelector('#in-c').value, b.querySelector('#in-x').value, b.querySelector('#in-d').value), (c) => 'Paciente ingresado · cuenta ' + c.id);
        if (!r) return false;
      } }]
    });
  };

  function detalle(cama) {
    const p = S.pac(cama.pac), cta = cama.cuenta ? S.cuenta(cama.cuenta) : null;
    const libres = S.s.camas.filter(c => c.estado === 'Libre');
    U.modal({
      title: 'Cama ' + cama.id + ' · ' + cama.piso, icon: 'bed-double',
      body: `<div class="space-y-3 text-sm">
        <p class="text-lg font-black text-slate-900">${h(p.nombre)}</p><p class="text-slate-500">${h(p.cedula)} · ${F.edad(p.nac)} · ${h(p.seguro)}</p>
        <div class="flex flex-wrap gap-1.5">${p.alergias.map(a => U.badge('Alergia: ' + a, 'red')).join('')}${U.badge('Dieta ' + cama.dieta, 'cyan')}${U.badge(cama.estado)}</div>
        <div class="grid grid-cols-2 gap-3"><div><span class="field-label">Diagnóstico</span>${h(cama.dx)}</div><div><span class="field-label">Ingreso</span>${F.fecha(cama.desde)} · ${-F.dias(cama.desde)} días</div>
        <div><span class="field-label">Cuenta</span>${cta ? cta.id + ' · ' + F.usd(S.totales(cta.items).total) : '—'}</div>
        <div><span class="field-label">Trasladar a</span><select id="tr-to" class="input">${libres.map(c => `<option>${h(c.id)}</option>`).join('')}</select></div></div>
      </div>`,
      actions: [
        { label: cama.estado === 'Aislamiento' ? 'Quitar aislamiento' : 'Aislamiento', icon: 'shield-alert', onClick: () => { S.aislamiento(cama.id); U.toast(cama.estado === 'Aislamiento' ? 'Aislamiento indicado' : 'Aislamiento retirado'); } },
        { label: 'Editar dx y dieta', icon: 'pencil', onClick: () => setTimeout(() => U.editar({ title: 'Episodio · cama ' + cama.id, okMsg: 'Episodio actualizado',
            fields: [{ k: 'dx', label: 'Diagnóstico (CIE-10)', req: true, span: true }, { k: 'dieta', label: 'Dieta', type: 'select', options: DIETAS, span: true, help: 'El cambio de dieta llega a las comandas pendientes de cocina.' }],
            data: cama, onSave: (v) => S.editarEpisodio(cama.id, v.dx, v.dieta) }), 30) },
        { label: 'Trasladar', icon: 'arrow-right-left', onClick: (b) => { const to = b.querySelector('#tr-to').value; if (!to) { U.toast('No hay camas libres', 'err'); return false; } U.run(() => S.trasladar(cama.id, to), 'Traslado registrado · cocina actualizada'); } },
        { label: 'Historia', icon: 'file-heart', onClick: () => { Z.views.hce.select(p.id); Z.app.go('hce'); } },
        { label: 'Cargar a cuenta', icon: 'plus', onClick: () => cta && setTimeout(() => Z.acc.cargo(cta.id), 30) },
        { label: 'Dar de alta', primary: true, icon: 'log-out', onClick: () => setTimeout(() => U.confirm('Alta médica', 'La cama pasa a limpieza y la cuenta ' + (cama.cuenta || '') + ' queda lista para facturar en caja.', () => U.run(() => S.alta(cama.id), 'Alta registrada · cuenta lista para facturar'), 'Dar de alta'), 30) }
      ]
    });
  }

  function editarCama(c) {
    const pisos = [...new Set(S.s.camas.map(x => x.piso))];
    U.editar({ title: c ? 'Editar cama ' + c.id : 'Nueva cama', icon: 'bed-double', okMsg: c ? 'Cama actualizada' : 'Cama creada',
      fields: [{ k: 'id', label: 'Número de cama', req: true, ph: 'Ej.: 305' }, { k: 'piso', label: 'Piso / servicio', type: 'select', options: pisos },
               { k: 'estado', label: 'Estado', type: 'select', options: c && c.pac ? [c.estado] : ['Libre', 'Limpieza', 'Bloqueada'] },
               { k: 'nota', label: 'Nota', ph: 'Ej.: monitor en reparación' }],
      data: c || { piso: pisos[0], estado: 'Libre' },
      extra: c && !c.pac ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar cama', 'Se elimina la cama ' + h(c.id) + ' del mapa.', () => U.run(() => S.eliminar('camas', c.id, { mod: 'Hospitalización', label: (x) => 'Cama ' + x.id }), 'Cama eliminada'), 'Eliminar'), 30) }] : [],
      onSave: (v) => S.guardarCama(v, c && c.id) });
  }

  function camaMenu(c) {
    const acts = [{ label: 'Cerrar' }, { label: 'Editar cama', icon: 'pencil', onClick: () => setTimeout(() => editarCama(c), 30) }];
    if (c.estado === 'Libre') acts.push({ label: 'Ingresar paciente', primary: true, icon: 'log-in', onClick: () => setTimeout(() => Z.acc.ingresar(c.id), 30) });
    if (c.estado === 'Limpieza') acts.push({ label: 'Marcar como lista', primary: true, icon: 'sparkles', onClick: () => { S.estadoCama(c.id, 'Libre'); U.toast('Cama ' + c.id + ' lista para ingreso'); } });
    if (c.estado === 'Bloqueada') acts.push({ label: 'Desbloquear', primary: true, icon: 'unlock', onClick: () => { S.estadoCama(c.id, 'Libre'); U.toast('Cama ' + c.id + ' disponible'); } });
    U.modal({ title: 'Cama ' + c.id + ' · ' + c.piso, icon: 'bed-double', body: `<p class="text-sm">Estado: ${U.badge(c.estado)}</p>${c.nota ? `<p class="text-sm text-slate-500 mt-2">${h(c.nota)}</p>` : ''}`, actions: acts });
  }

  Z.views.hospitalizacion = {
    title: 'Hospitalización y camas',
    desc: 'Mapa de camas en tiempo real, ingresos, traslados, altas y censo',
    render(root) {
      const s = S.s, pisos = [...new Set(s.camas.map(c => c.piso))];
      const cnt = (e) => s.camas.filter(c => c.estado === e).length, ocup = s.camas.filter(c => c.pac).length;
      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-5 gap-4">
          ${U.kpi('Ocupación', Math.round(ocup / s.camas.length * 100) + '%', 'gauge', 'blue', ocup + ' de ' + s.camas.length)}
          ${U.kpi('Libres', cnt('Libre'), 'bed-single', 'emerald')}
          ${U.kpi('Ocupadas', cnt('Ocupada'), 'bed-double', 'indigo')}
          ${U.kpi('En limpieza', cnt('Limpieza'), 'spray-can', 'amber')}
          ${U.kpi('Aislamiento / bloqueadas', cnt('Aislamiento') + ' / ' + cnt('Bloqueada'), 'shield-alert', 'red')}
        </div>
        <div class="flex flex-wrap justify-end gap-2"><button class="btn-ghost btn-sm" data-act="nueva">${U.icon('plus')} Nueva cama</button><button class="btn-primary btn-sm" data-act="ingreso">${U.icon('log-in')} Ingreso hospitalario</button></div>
        ${pisos.map(piso => U.card(h(piso), `<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3">${s.camas.filter(c => c.piso === piso).map(c => {
          const p = c.pac ? S.pac(c.pac) : null;
          return `<button class="bed bed-${c.estado}" data-act="cama" data-id="${h(c.id)}">
            <div class="flex items-center justify-between w-full"><span class="font-black text-slate-800">${U.icon('bed-double', 'w-4 h-4 inline -mt-0.5 mr-1 text-slate-400')}${h(c.id)}</span>${U.badge(c.estado)}</div>
            ${p ? `<p class="text-sm font-bold text-slate-800 leading-tight">${h(p.nombre)}</p><p class="text-[11px] text-slate-500 leading-tight">${h(c.dx)}</p>
              <div class="mt-auto flex flex-wrap gap-1">${p.alergias.length ? U.badge('Alergia', 'red') : ''}${U.badge(c.dieta, 'cyan')}</div>`
            : c.estado === 'Libre' ? `<p class="mt-auto text-xs font-bold text-emerald-700">${U.icon('plus', 'w-3.5 h-3.5 inline')} Ingresar paciente</p>`
            : c.estado === 'Bloqueada' ? `<p class="text-[11px] text-slate-500 leading-tight">${h(c.nota || 'Fuera de servicio')}</p><p class="mt-auto text-xs font-bold text-slate-500">${U.icon('lock', 'w-3.5 h-3.5 inline')} Fuera de servicio</p>`
            : `<p class="mt-auto text-xs font-bold text-amber-700">${U.icon('spray-can', 'w-3.5 h-3.5 inline')} Marcar como lista</p>`}
          </button>`;
        }).join('')}</div>`, { icon: 'building-2' })).join('')}
        ${U.card('Ocupación por servicio', U.table(['Servicio', { t: 'Camas', cls: 'num' }, { t: 'Ocupadas', cls: 'num' }, { t: 'Libres', cls: 'num' }, 'Ocupación'],
          pisos.map(p => { const t = s.camas.filter(c => c.piso === p), o = t.filter(c => c.pac).length, pc = Math.round(o / t.length * 100);
            return `<tr><td class="font-semibold">${h(p)}</td><td class="num">${t.length}</td><td class="num">${o}</td><td class="num">${t.filter(c => c.estado === 'Libre').length}</td><td><div class="flex items-center gap-2"><div class="h-2 w-32 rounded-full bg-slate-100 overflow-hidden"><div class="h-2 bg-blue-600" style="width:${pc}%"></div></div><b class="text-xs">${pc} %</b></div></td></tr>`; })), { icon: 'bar-chart-3', flush: true })}
        ${U.card('Censo diario', U.table(['Cama', 'Paciente', 'Diagnóstico', 'Días', 'Dieta', 'Cuenta', { t: 'Acumulado', cls: 'num' }],
          s.camas.filter(c => c.pac).map(c => { const cta = c.cuenta && S.cuenta(c.cuenta); return `<tr><td class="font-black">${c.id}</td><td class="font-semibold">${h(S.pac(c.pac).nombre)}</td><td class="text-xs">${h(c.dx)}</td><td>${-F.dias(c.desde)}</td><td>${U.badge(c.dieta, 'cyan')}</td><td class="mono">${c.cuenta || ''}</td><td class="num">${cta ? F.usd(S.totales(cta.items).total) : ''}</td></tr>`; })),
          { icon: 'clipboard-list', flush: true, right: `<button class="btn-ghost btn-sm" data-act="censo">${U.icon('printer')} Imprimir censo</button>` })}
      `;
      root.onclick = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'censo') return U.soon('el censo diario se imprime y se envía por correo a la dirección médica');
        if (b.dataset.act === 'nueva') return editarCama(null);
        if (b.dataset.act === 'ingreso') return Z.acc.ingresar();
        const c = s.camas.find(x => x.id === b.dataset.id);
        if (c.pac) detalle(c); else camaMenu(c);
      };
    }
  };
})();
