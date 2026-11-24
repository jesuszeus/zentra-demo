/* Quirófano y monitor de sala de espera (M08), con el estilo del monitor del SADQ. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  const FASES = ['Preoperatorio', 'En cirugía', 'Recuperación'];
  const FASE_UI = { Preoperatorio: ['amber', 'clock', '#f59e0b'], 'En cirugía': ['red', 'scissors', '#ef4444'], Recuperación: ['green', 'heart-pulse', '#10b981'] };
  const iniciales = (n) => n.split(' ').filter(Boolean).map(x => x[0] + '.').join(' ');

  setInterval(() => {
    const c = document.getElementById('tv-clock'); if (c) c.textContent = new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }, 1000);

  Z.views.quirofano = {
    title: 'Quirófano',
    desc: 'Programación quirúrgica, fases y consumo de insumos',
    render(root) {
      const s = S.s, act = s.cirugias.filter(c => c.pac);
      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Quirófanos activos', act.length + '<span class="text-base text-slate-400">/5</span>', 'heart-pulse', 'blue')}
          ${U.kpi('En cirugía', act.filter(c => c.fase === 'En cirugía').length, 'scissors', 'red')}
          ${U.kpi('Preoperatorio', act.filter(c => c.fase === 'Preoperatorio').length, 'clock', 'amber')}
          ${U.kpi('Recuperación', act.filter(c => c.fase === 'Recuperación').length, 'activity', 'emerald')}
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="card-title">${U.icon('activity', 'w-4 h-4 text-blue-600')} Estado en tiempo real de quirófanos (01 – 05)</h3>
          ${Z.app.can('monitor') ? `<a href="#/monitor" class="btn-ghost btn-sm">${U.icon('tv')} Ver monitor de sala</a>` : ''}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          ${s.cirugias.map(c => {
            if (!c.pac) return `<div class="rounded-2xl border-2 border-dashed border-slate-200 p-5 text-center flex flex-col items-center gap-2">
              <p class="mono font-bold tracking-widest">QUIRÓFANO 0${c.qf}</p><div class="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">${U.icon('check')}</div>
              <p class="font-black text-slate-400 tracking-widest text-sm">DISPONIBLE</p><p class="text-[11px] text-slate-400">Sala sanitizada, estéril y lista.</p>
              <button class="btn-ghost btn-sm mt-2" data-act="prog" data-qf="${c.qf}">Programar cirugía</button></div>`;
            const [col, ic] = FASE_UI[c.fase], p = S.pac(c.pac);
            return `<div class="card p-5 flex flex-col gap-2">
              <div class="flex items-center justify-between"><p class="mono font-bold tracking-widest">QF 0${c.qf}</p>${U.badge(c.fase, col)}</div>
              <p class="font-black text-slate-900 leading-tight">${h(p.nombre)}</p><p class="text-xs text-slate-500">${h(c.proc)}</p>
              <p class="text-xs text-slate-500">${U.icon('user-round', 'w-3.5 h-3.5 inline')} ${h(c.cirujano)} · ${c.hora}</p>
              ${c.kit ? `<p class="text-xs text-blue-700 font-bold">${U.icon('package-open', 'w-3.5 h-3.5 inline')} ${h(c.kit)}</p>` : ''}
              <div class="flex gap-1 mt-1">${FASES.map(f => `<span class="h-1.5 flex-1 rounded-full ${FASES.indexOf(f) <= FASES.indexOf(c.fase) ? 'bg-blue-600' : 'bg-slate-200'}"></span>`).join('')}</div>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${c.fase !== 'Recuperación' ? `<button class="btn-primary btn-sm flex-1" data-act="next" data-qf="${c.qf}">${U.icon(FASE_UI[FASES[FASES.indexOf(c.fase) + 1]][1])} ${FASES[FASES.indexOf(c.fase) + 1]}</button>` : `<button class="btn-ok btn-sm flex-1" data-act="fin" data-qf="${c.qf}">${U.icon('check')} Finalizar</button>`}
                <button class="btn-soft btn-sm" data-act="kit" data-qf="${c.qf}" title="Cargar kit quirúrgico">${U.icon('package-open')} Kit</button>
                <button class="btn-ghost btn-sm" data-act="dev" data-qf="${c.qf}" data-pac="${c.pac}" title="Devolver sobrantes">${U.icon('undo-2')}</button>
                <button class="btn-ghost btn-sm" data-act="hoja" data-qf="${c.qf}" title="Hoja quirúrgica">${U.icon('file-pen-line')}${c.hoja ? ' ✓' : ''}</button>
                <button class="btn-ghost btn-sm" data-act="ins" data-pac="${c.pac}" title="Consumo de insumos">${U.icon('package-plus')}</button>
                <button class="btn-ghost btn-sm" data-act="edit" data-qf="${c.qf}" title="Editar cirugía">${U.icon('pencil')}</button>
                ${c.fase === 'Preoperatorio' ? `<button class="btn-ghost btn-sm" data-act="cancel" data-qf="${c.qf}" title="Cancelar cirugía">${U.icon('ban')}</button>` : ''}
              </div></div>`;
          }).join('')}
        </div>
        ${U.card('Lista de verificación de seguridad quirúrgica', `<div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">${[['Entrada', ['Identidad confirmada', 'Sitio marcado', 'Consentimiento firmado', 'Alergias revisadas']], ['Pausa quirúrgica', ['Equipo presentado', 'Profilaxis antibiótica', 'Imágenes disponibles']], ['Salida', ['Conteo de gasas e instrumental', 'Muestras rotuladas', 'Plan de recuperación']]]
          .map(([t, it]) => `<div class="rounded-xl border border-slate-100 p-4"><p class="font-black text-xs uppercase tracking-wider text-slate-500 mb-2">${t}</p>${it.map(x => `<label class="flex items-center gap-2 py-1"><input type="checkbox" class="accent-blue-600" checked> ${x}</label>`).join('')}</div>`).join('')}</div>`, { icon: 'clipboard-check' })}
      `;
      root.onclick = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return; const qf = +b.dataset.qf;
        ({
          next: () => { const c = s.cirugias.find(x => x.qf === qf); const nf = FASES[FASES.indexOf(c.fase) + 1]; S.faseCirugia(qf, nf); U.toast('QF 0' + qf + ' → ' + nf + ' · el monitor de sala ya lo muestra'); },
          fin: () => { S.faseCirugia(qf, 'Finalizada'); U.toast('Quirófano 0' + qf + ' liberado'); },
          ins: () => { const pac = b.dataset.pac; if (!S.cuentaAbiertaDe(pac)) return U.toast('El paciente no tiene cuenta abierta', 'err');
            const c = s.cirugias.find(x => x.pac === pac);
            U.editar({ title: 'Consumo de insumos por fase', icon: 'package-plus', saveLabel: 'Cargar a la cuenta', okMsg: 'Insumo cargado en la fase indicada · Pabellón descontado',
              fields: [{ k: 'fase', label: 'Fase', type: 'select', options: ['Preoperatorio', 'Intraoperatorio', 'Recuperación'], span: true, def: c.fase === 'En cirugía' ? 'Intraoperatorio' : c.fase }, { k: 'prod', label: 'Insumo', type: 'select', span: true, options: () => s.productos.filter(x => S.stock(x.id, 'PAB') > 0).map(x => ({ v: x.id, l: x.nombre + ' · Pabellón ' + S.stock(x.id, 'PAB') })) }, { k: 'qty', label: 'Cantidad', type: 'number', min: 1, req: true, def: 1 }],
              onSave: (v) => S.consumoFase(pac, v.fase, v.prod, v.qty) }); },
          kit: () => U.editar({ title: 'Cargar kit quirúrgico · QF 0' + qf, icon: 'package-open', saveLabel: 'Cargar kit a la cuenta', okMsg: 'Kit cargado · inventario de Pabellón descontado',
            fields: [{ k: 'k', label: 'Kit', type: 'select', span: true, options: () => s.kits.map(x => ({ v: x.id, l: x.nombre + ' · ' + x.items.length + ' artículos' })) }],
            foot: `<div class="mt-4 text-xs text-slate-500 space-y-1" id="kit-det"></div>`,
            onOpen: (b) => { const f = () => { const kk = s.kits.find(x => x.id === b.querySelector('#f-k').value); b.querySelector('#kit-det').innerHTML = kk.items.map(i => h(S.prod(i.prod).nombre) + ' × <b>' + i.qty + '</b> <span class="text-slate-400">(Pabellón: ' + S.stock(i.prod, 'PAB') + ')</span>').join('<br>'); }; b.querySelector('#f-k').addEventListener('change', f); f(); },
            onSave: (v) => S.cargarKit(qf, v.k) }),
          dev: () => { const cta = S.cuentaAbiertaDe(b.dataset.pac); if (!cta) return U.toast('El paciente no tiene cuenta abierta', 'err');
            const ins = cta.items.map((i, ix) => ({ i, ix })).filter(x => x.i.t === 'I');
            if (!ins.length) return U.toast('No hay insumos cargados para devolver', 'info');
            U.editar({ title: 'Devolver sobrantes · ' + cta.id, icon: 'undo-2', saveLabel: 'Registrar devolución', okMsg: 'Devolución registrada · vuelve a su lote y al kardex',
              intro: '<p class="text-sm text-slate-500 mb-4">Indique cuántas unidades NO se usaron. Se descuentan de la cuenta y regresan a Pabellón.</p>',
              fields: ins.map(x => ({ k: 'r' + x.ix, label: x.i.desc + ' · cargado ' + x.i.qty, type: 'number', min: 0, def: 0 })),
              onSave: (v) => { let n = 0; ins.slice().reverse().forEach(x => { const q = +v['r' + x.ix] || 0; if (q > 0) { S.devolverCargo(cta.id, x.ix, q); n++; } }); if (!n) S.err('Indique al menos una cantidad devuelta'); } }); },
          hoja: () => { const c = s.cirugias.find(x => x.qf === qf); U.editar({ title: 'Hoja quirúrgica · QF 0' + qf, icon: 'file-pen-line', wide: true, okMsg: 'Hoja quirúrgica guardada y enviada a la historia clínica',
              intro: `<p class="text-sm mb-4"><b>${h(S.pac(c.pac).nombre)}</b> · ${h(c.proc)} · ${h(c.cirujano)}</p>`,
              fields: [{ k: 'anestesia', label: 'Tipo de anestesia', type: 'select', options: ['General', 'Regional', 'Local', 'Sedación'], req: true }, { k: 'ayudante', label: 'Ayudante / instrumentista' },
                       { k: 'inicio', label: 'Inicio', type: 'time' }, { k: 'fin', label: 'Fin', type: 'time' },
                       { k: 'hallazgos', label: 'Hallazgos y técnica', type: 'textarea', req: true, span: true }, { k: 'complicaciones', label: 'Complicaciones', span: true, ph: 'Dejar vacío si no hubo' },
                       { k: 'conteo', label: 'Conteo de gasas e instrumental correcto', type: 'checkbox' }],
              data: c.hoja || { anestesia: 'General', conteo: true, inicio: c.hora }, onSave: (v) => S.guardarHoja(qf, v) }); },
          edit: () => { const c = s.cirugias.find(x => x.qf === qf); U.editar({ title: 'Editar cirugía · QF 0' + qf, icon: 'pencil', okMsg: 'Cirugía actualizada · el monitor ya lo refleja',
              intro: `<p class="text-sm mb-4"><b>${h(S.pac(c.pac).nombre)}</b> · ${U.badge(c.fase)}</p>`,
              fields: [{ k: 'proc', label: 'Procedimiento', req: true, span: true }, { k: 'cirujano', label: 'Cirujano', type: 'select', options: () => s.medicos.map(m => m.nombre) }, { k: 'hora', label: 'Hora', type: 'time' }],
              data: c, onSave: (v) => S.editarCirugia(qf, v.proc, v.cirujano, v.hora) }); },
          cancel: () => U.prompt('Cancelar cirugía · QF 0' + qf, 'Motivo de la cancelación', (m) => S.cancelarCirugia(qf, m), { icon: 'ban', saveLabel: 'Cancelar cirugía', okMsg: 'Cirugía cancelada · quirófano disponible', ph: 'Ej.: paciente no cumplió ayuno' }),
          prog: () => U.modal({ title: 'Programar cirugía · QF 0' + qf, icon: 'calendar-plus', body: `<div class="space-y-4">
              ${U.field('Paciente', `<select id="pg-p" class="input">${s.pacientes.map(p => `<option value="${p.id}">${h(p.nombre)}</option>`).join('')}</select>`)}
              ${U.field('Procedimiento', '<input id="pg-x" class="input" value="Hernioplastia inguinal">')}
              <div class="grid grid-cols-2 gap-4">${U.field('Cirujano', `<select id="pg-c" class="input">${U.options(s.medicos.map(m => m.nombre), 'Dr. José Atencio')}</select>`)}${U.field('Hora', '<input id="pg-h" type="time" class="input" value="14:00">')}</div></div>`,
            actions: [{ label: 'Cancelar' }, { label: 'Programar', primary: true, icon: 'check', onClick: (bd) => U.run(() => S.programarCirugia(qf, bd.querySelector('#pg-p').value, bd.querySelector('#pg-x').value, bd.querySelector('#pg-c').value, bd.querySelector('#pg-h').value), 'Cirugía programada · cargo de quirófano en la cuenta') }] })
        })[b.dataset.act]();
      };
    }
  };

  Z.views.monitor = {
    title: 'Monitor de sala de espera',
    desc: 'Pantalla para familiares · estado de quirófanos en tiempo real',
    render(root) {
      const s = S.s, act = s.cirugias.filter(c => c.pac);
      root.innerHTML = `
        <div class="monitor p-5 sm:p-8 min-h-[70vh] flex flex-col gap-6" id="tv">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="flex items-center gap-3"><div class="bg-blue-600 p-3 rounded-2xl text-white">${U.icon('activity', 'w-6 h-6')}</div>
              <div><p class="text-xl sm:text-2xl font-black text-white">Monitor de sala de espera</p><p class="text-[11px] font-bold uppercase tracking-widest text-slate-400">Estado de quirófanos en tiempo real</p></div></div>
            <div class="flex items-center gap-4"><div class="text-right"><p id="tv-clock" class="text-3xl sm:text-4xl font-black text-white tabular-nums">${new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
              <p class="text-[11px] font-bold uppercase tracking-widest text-slate-400">${F.hoyLargo()}</p></div>
              <button class="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700" data-act="fs">${U.icon('maximize')} Pantalla completa</button></div>
          </div>
          <p class="text-xs text-slate-400 flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Actualizado en vivo desde Quirófano</p>
          ${act.length ? `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 flex-1 content-start">${act.map(c => {
            const [, ic, color] = FASE_UI[c.fase];
            return `<div class="qf p-5 flex items-center gap-4"><div class="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style="background:${color}22;color:${color}">${U.icon(ic, 'w-7 h-7')}</div>
              <div class="min-w-0"><p class="text-[11px] font-bold tracking-widest text-slate-400">QUIRÓFANO 0${c.qf}</p><p class="text-2xl font-black text-white tracking-wide">${h(iniciales(S.pac(c.pac).nombre))}</p>
              <p class="text-sm font-black uppercase tracking-wider" style="color:${color}">${c.fase}</p></div></div>`;
          }).join('')}</div>` : `<div class="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2">${U.icon('users', 'w-12 h-12')}<p class="font-black text-lg text-slate-300">No hay cirugías activas en este momento</p></div>`}
          <div class="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-[11px] text-slate-400 flex gap-2">${U.icon('shield-check', 'w-4 h-4 shrink-0')}
            Zentra · Monitor de sala. Solo se muestran iniciales para proteger la confidencialidad de los datos de salud del paciente. Queda prohibida su reproducción o divulgación.</div>
        </div>`;
      root.onclick = (e) => { const b = e.target.closest('[data-act="fs"]'); if (b) { const el = document.getElementById('tv'); if (el.requestFullscreen) el.requestFullscreen().catch(() => U.toast('El navegador no permitió la pantalla completa', 'info')); } };
    }
  };
})();
