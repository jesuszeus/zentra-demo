/* Citas y agenda médica (M05). */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  const HORAS = []; for (let x = 8; x < 17; x++) { if (x === 12 || x === 13) continue; HORAS.push(String(x).padStart(2, '0') + ':00', String(x).padStart(2, '0') + ':30'); }
  const COLOR = { Programada: 'border-blue-200 bg-blue-50 text-blue-800', 'En espera': 'border-amber-200 bg-amber-50 text-amber-800', 'En consulta': 'border-indigo-200 bg-indigo-50 text-indigo-800',
    Atendida: 'border-emerald-200 bg-emerald-50 text-emerald-800', Inasistencia: 'border-red-200 bg-red-50 text-red-700 line-through', Cancelada: 'border-slate-200 bg-slate-50 text-slate-400 line-through' };

  Z.acc.agendar = function (medId, hora, pacId) {
    U.modal({
      title: 'Agendar cita', icon: 'calendar-plus',
      body: `<div class="space-y-4">
        ${U.field('Paciente', `<select id="ag-p" class="input">${S.s.pacientes.map(p => `<option value="${p.id}" ${p.id === pacId ? 'selected' : ''}>${h(p.nombre)} · ${h(p.cedula)}</option>`).join('')}</select>`)}
        <div class="grid grid-cols-2 gap-4">
          ${U.field('Médico', `<select id="ag-m" class="input">${S.s.medicos.map(m => `<option value="${m.id}" ${m.id === medId ? 'selected' : ''}>${h(m.nombre)} · ${h(m.esp)}</option>`).join('')}</select>`)}
          ${U.field('Hora', `<select id="ag-h" class="input">${U.options(HORAS, hora || '11:30')}</select>`)}
        </div>
        ${U.field('Motivo', '<input id="ag-mo" class="input" value="Consulta de primera vez">')}
        <label class="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked class="accent-blue-600"> Enviar recordatorio por correo 24 h antes</label>
      </div>`,
      actions: [{ label: 'Cancelar' }, { label: 'Agendar', primary: true, icon: 'check', onClick: (b) => {
        const c = U.run(() => S.agendarCita(b.querySelector('#ag-p').value, b.querySelector('#ag-m').value, b.querySelector('#ag-h').value, b.querySelector('#ag-mo').value), 'Cita agendada · recordatorio por correo programado');
        if (c && Z.app.current !== 'citas' && Z.app.can('citas')) Z.app.go('citas');
        if (!c) return false;
      } }]
    });
  };

  function acciones(c) {
    const p = S.pac(c.pac), m = S.med(c.med);
    const acts = [{ label: 'Cerrar' }];
    if (['Programada', 'En espera'].includes(c.estado)) {
      acts.push({ label: 'Cancelar cita', icon: 'calendar-x', onClick: () => setTimeout(() => U.confirm('Cancelar cita', 'La cita de las ' + c.hora + ' queda cancelada y el horario se libera.', () => { S.estadoCita(c.id, 'Cancelada'); U.toast('Cita cancelada'); }, 'Cancelar cita'), 30) });
      acts.push({ label: 'Reprogramar', icon: 'pencil', onClick: () => setTimeout(() => U.editar({ title: 'Reprogramar ' + c.id, icon: 'calendar-clock', okMsg: 'Cita reprogramada',
        intro: `<p class="text-sm mb-4"><b>${h(p.nombre)}</b> · hoy</p>`,
        fields: [{ k: 'med', label: 'Médico', type: 'select', options: () => S.s.medicos.map(x => ({ v: x.id, l: x.nombre + ' · ' + x.esp })), span: true },
                 { k: 'hora', label: 'Hora', type: 'select', options: HORAS }, { k: 'motivo', label: 'Motivo', req: true }],
        data: c, onSave: (v) => S.editarCita(c.id, v.med, v.hora, v.motivo) }), 30) });
      acts.push({ label: 'Inasistencia', onClick: () => S.estadoCita(c.id, 'Inasistencia') });
      if (c.estado === 'Programada') acts.push({ label: 'Llegó · en espera', onClick: () => S.estadoCita(c.id, 'En espera') });
      acts.push({ label: 'Pasar a consulta', primary: true, icon: 'stethoscope', onClick: () => { const cta = S.llegadaCita(c.id); U.toast('Cuenta ' + cta.id + ' abierta con el cargo de la consulta'); } });
    } else if (c.estado === 'En consulta') {
      acts.push({ label: 'Abrir historia', icon: 'file-heart', onClick: () => { Z.views.hce.select(c.pac); Z.app.go('hce'); } });
      acts.push({ label: 'Finalizar consulta', primary: true, icon: 'check', onClick: () => S.estadoCita(c.id, 'Atendida') });
    }
    U.modal({ title: 'Cita ' + c.hora + ' · ' + c.id, icon: 'calendar-days',
      body: `<div class="space-y-2 text-sm"><p class="text-lg font-black text-slate-900">${h(p.nombre)}</p><p class="text-slate-500">${h(p.cedula)} · ${F.edad(p.nac)} · ${h(p.seguro)}</p>
        <p>${U.icon('user-round', 'w-4 h-4 inline text-slate-400')} ${h(m.nombre)} · ${h(m.esp)} · Consultorio ${h(m.cons)}</p><p>${U.icon('message-square', 'w-4 h-4 inline text-slate-400')} ${h(c.motivo)}</p>
        <p>${U.badge(c.estado)}</p>${p.alergias.length ? `<p>${p.alergias.map(a => U.badge('Alergia: ' + a, 'red')).join(' ')}</p>` : ''}</div>`, actions: acts });
  }

  const horasLibres = (med) => HORAS.filter(hr => !S.s.citas.some(c => c.med === med && c.hora === hr && !['Cancelada', 'Inasistencia'].includes(c.estado)));
  function esperar() {
    U.editar({ title: 'Agregar a lista de espera', icon: 'hourglass', saveLabel: 'Agregar', okMsg: 'Agregado a la lista de espera',
      fields: [{ k: 'pac', label: 'Paciente', type: 'select', span: true, options: () => S.s.pacientes.map(p => ({ v: p.id, l: p.nombre })) },
               { k: 'med', label: 'Médico', type: 'select', options: () => S.s.medicos.map(m => ({ v: m.id, l: m.nombre })) }, { k: 'motivo', label: 'Motivo', def: 'Consulta' }],
      foot: '<p class="text-[11px] text-slate-500 mt-3">Cuando se libere un horario del médico, se le asigna desde esta lista.</p>', onSave: (v) => S.agregarEspera(v.pac, v.med, v.motivo) });
  }
  function asignar(e) {
    const libres = horasLibres(e.med);
    if (!libres.length) return U.toast('El médico no tiene horarios libres hoy', 'err');
    U.editar({ title: 'Asignar horario · ' + S.pac(e.pac).nombre, icon: 'calendar-check', saveLabel: 'Agendar cita', okMsg: 'Cita agendada desde la lista de espera',
      fields: [{ k: 'hora', label: 'Horario libre con ' + S.med(e.med).nombre, type: 'select', options: libres, span: true }], onSave: (v) => S.asignarEspera(e.id, v.hora) });
  }

  Z.views.citas = {
    title: 'Citas y agenda médica',
    desc: 'Agenda del día por médico, llegada, inasistencias y recordatorios',
    render(root) {
      const s = S.s, cnt = (e) => s.citas.filter(c => c.estado === e).length;
      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-5 gap-4">
          ${U.kpi('Citas hoy', s.citas.length, 'calendar-days', 'blue')}
          ${U.kpi('Por llegar', cnt('Programada'), 'clock', 'indigo')}
          ${U.kpi('En espera', cnt('En espera'), 'armchair', 'amber')}
          ${U.kpi('Atendidas', cnt('Atendida') + cnt('En consulta'), 'check-circle-2', 'emerald')}
          ${U.kpi('Inasistencias', cnt('Inasistencia'), 'user-x', 'red')}
        </div>
        ${U.card('Agenda de hoy · ' + F.hoyLargo(), `<div class="table-wrap"><table class="ztable min-w-[860px]">
          <thead><tr><th class="w-20">Hora</th>${s.medicos.map(m => `<th><span class="block text-slate-700 normal-case tracking-normal text-xs font-black">${h(m.nombre)}</span><span class="normal-case tracking-normal font-semibold text-slate-400">${h(m.esp)} · ${h(m.cons)} · ${s.citas.filter(x => x.med === m.id && !['Cancelada', 'Inasistencia'].includes(x.estado)).length}/${m.cupo || 16} cupos</span></th>`).join('')}</tr></thead>
          <tbody>${HORAS.map(hr => `<tr><td class="mono font-bold">${hr}</td>${s.medicos.map(m => {
            const c = s.citas.find(x => x.med === m.id && x.hora === hr && !['Cancelada', 'Inasistencia'].includes(x.estado)) || s.citas.find(x => x.med === m.id && x.hora === hr && x.estado === 'Inasistencia');
            return `<td class="!p-1.5">${c ? `<button data-act="cita" data-id="${c.id}" class="w-full text-left border rounded-lg px-2 py-1.5 text-xs ${COLOR[c.estado]}"><b class="block truncate">${h(S.pac(c.pac).nombre)}</b><span class="opacity-80">${h(c.estado)}</span></button>`
              : `<button data-act="libre" data-m="${m.id}" data-h="${hr}" class="w-full h-9 rounded-lg border border-dashed border-transparent hover:border-blue-300 hover:bg-blue-50/50 text-[11px] text-transparent hover:text-blue-500 font-bold">+ Agendar</button>`}</td>`;
          }).join('')}</tr>`).join('')}</tbody></table></div>`,
          { icon: 'calendar-days', flush: true, right: `<div class="flex gap-2"><button class="btn-ghost btn-sm" data-act="gcal">${U.icon('refresh-cw')} Google Calendar</button><button class="btn-primary btn-sm" data-act="nueva">${U.icon('calendar-plus')} Agendar</button></div>` })}
      ${U.card('Lista de espera <span class="text-slate-400 ml-1">' + s.listaEspera.length + '</span>', U.table(['Registrada', 'Paciente', 'Médico solicitado', 'Motivo', 'Horarios libres', ''],
          s.listaEspera.map(e => `<tr><td class="whitespace-nowrap">${F.hora(e.fecha)}</td><td class="font-semibold">${h(S.pac(e.pac).nombre)}</td><td>${h(S.med(e.med).nombre)}</td><td>${h(e.motivo)}</td><td>${horasLibres(e.med).length}</td>
            <td>${U.rowActions([{ act: 'qesp', id: e.id, icon: 'x', title: 'Quitar' }, { act: 'aesp', id: e.id, label: 'Asignar horario', icon: 'calendar-check', cls: 'btn-primary' }])}</td></tr>`), 'Nadie en espera'), { icon: 'hourglass', flush: true, right: `<button class="btn-ghost btn-sm" data-act="esp">${U.icon('plus')} Agregar a la lista</button>` })}
      `;
      root.onclick = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        ({
          esp: () => esperar(), qesp: () => { S.quitarEspera(b.dataset.id); U.toast('Retirado de la lista'); }, aesp: () => asignar(s.listaEspera.find(x => x.id === b.dataset.id)),
          cita: () => acciones(s.citas.find(c => c.id === b.dataset.id)),
          libre: () => Z.acc.agendar(b.dataset.m, b.dataset.h),
          nueva: () => Z.acc.agendar(),
          gcal: () => U.toast('En Zentra la agenda de cada médico se sincroniza con Google Calendar.', 'info')
        })[b.dataset.act]();
      };
    }
  };
})();
