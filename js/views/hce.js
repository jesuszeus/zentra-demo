/* Historia clínica electrónica (M07). */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let sel = null;
  const TIPO_COLOR = { Ingreso: 'blue', Evolución: 'indigo', Enfermería: 'cyan', Resultado: 'green', Egreso: 'amber', Posoperatorio: 'violet', Consulta: 'slate' };
  const PLANTILLAS = {
    'Plantilla general': 'Paciente estable, afebril. Tolera vía oral. Se mantiene tratamiento y se solicita control de laboratorio.',
    'Medicina interna': 'S: \nO: PA, FC, FR, SatO2 en rango. Examen físico sin focalidad.\nA: \nP: Continuar tratamiento, control de paraclínicos, vigilancia de signos de alarma.',
    'Cardiología': 'S: Dolor torácico / disnea: \nO: Ruidos cardíacos rítmicos, sin soplos. ECG: \nA: \nP: Antiagregación, control de enzimas cardíacas, ecocardiograma.',
    'Traumatología': 'S: Dolor en región: \nO: Movilidad, sensibilidad y pulsos distales conservados. Rx: \nA: \nP: Analgesia, inmovilización, control radiológico en 48 h.',
    'Pediatría': 'S: Madre refiere: \nO: Peso: __ kg. Talla: __ cm. Hidratado, activo.\nA: \nP: Dosis por peso, signos de alarma explicados a los padres, control en 48 h.',
    'Cirugía general': 'S: Dolor en herida / abdomen: \nO: Herida limpia, sin signos de infección. Abdomen blando.\nA: Posoperatorio día __.\nP: Dieta progresiva, deambulación, curas diarias, retiro de puntos.'
  };
  const examenes = () => S.s.servicios.filter(x => ['Laboratorio', 'Imagenología'].includes(x.area)).map(x => x.nombre);
  const CIE = [['K29.7', 'Gastritis no especificada'], ['R10.4', 'Dolor abdominal'], ['J18.9', 'Neumonía no especificada'], ['I10', 'Hipertensión esencial'], ['E11.9', 'Diabetes mellitus tipo 2'], ['N39.0', 'Infección de vías urinarias'], ['A09', 'Gastroenteritis infecciosa'], ['J45.9', 'Asma no especificada'], ['K80.2', 'Cálculo de vesícula'], ['S72.0', 'Fractura del cuello del fémur']];

  Z.views.hce = {
    title: 'Historia clínica',
    desc: 'Antecedentes, evolución, signos vitales, diagnósticos CIE-10 y órdenes médicas',
    select(id) { sel = id; },
    render(root) {
      const s = S.s;
      const internados = s.camas.filter(c => c.pac).map(c => c.pac);
      const lista = [...new Set(internados.concat(Object.keys(s.hce)).concat(s.pacientes.map(p => p.id)))];
      if (!sel || !S.pac(sel)) sel = internados[0] || lista[0];
      const p = S.pac(sel), hc = s.hce[p.id] || { vitales: null, dx: [], evol: [], meds: [] }, cama = s.camas.find(c => c.pac === p.id);
      const labs = s.ordenesLab.filter(o => o.pac === p.id);
      S.auditarAcceso(p.id);
      const v = hc.vitales;

      root.innerHTML = `
        <div class="card p-4 flex flex-wrap items-center gap-3">
          <span class="field-label !mb-0">Paciente</span>
          <select id="hce-p" class="input !w-auto flex-1 min-w-[220px]">${lista.map(id => { const x = S.pac(id); const cm = s.camas.find(c => c.pac === id); return `<option value="${id}" ${id === sel ? 'selected' : ''}>${h(x.nombre)}${cm ? ' · cama ' + cm.id : ''}</option>`; }).join('')}</select>
          <span class="text-[11px] text-slate-400 flex items-center gap-1">${U.icon('lock', 'w-3.5 h-3.5')} Acceso restringido al equipo tratante · cada lectura queda en bitácora</span>
        </div>

        <div class="rounded-2xl border px-5 py-3 flex flex-wrap items-center gap-2 ${p.alergias.length ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}">
          ${U.icon(p.alergias.length ? 'alert-octagon' : 'shield-check', 'w-5 h-5 shrink-0')}<p class="text-sm font-bold mr-1">${p.alergias.length ? 'ALERGIAS:' : 'Sin alergias conocidas'}</p>
          ${p.alergias.map((a, i) => `<span class="inline-flex items-center gap-1 bg-white border border-red-200 rounded-lg pl-2 pr-1 py-0.5 text-xs font-bold">${h(a)}<button data-act="del" data-c="alergias" data-i="${i}" class="text-red-400 hover:text-red-700" title="Quitar">${U.icon('x', 'w-3 h-3')}</button></span>`).join('')}
          <button class="ml-auto btn-ghost btn-sm" data-act="add" data-c="alergias">${U.icon('plus')} Alergia</button>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div class="space-y-6 min-w-0">
            ${U.card('Identificación', `<p class="text-lg font-black text-slate-900">${h(p.nombre)}</p><p class="text-sm text-slate-500">${h(p.cedula)} · ${F.edad(p.nac)} · ${p.sexo === 'F' ? 'F' : 'M'} · Grupo ${h(p.sangre || '—')}</p>
              <div class="flex flex-wrap gap-1.5 mt-2">${cama ? U.badge('Cama ' + cama.id, 'blue') + U.badge('Dieta ' + cama.dieta, 'cyan') : U.badge('Ambulatorio', 'slate')}</div>
              <p class="field-label mt-4">Antecedentes</p><p class="text-sm">${h(p.antecedentes.join(' · ') || 'Sin antecedentes registrados')}</p>
              <div class="flex items-center justify-between mt-3"><p class="field-label !mb-0">Medicación activa</p><button class="link text-xs" data-act="add" data-c="meds">+ Indicar</button></div>
              <ul class="text-sm space-y-1 mt-1">${hc.meds.length ? hc.meds.map((m, i) => `<li class="flex items-start gap-2">${U.icon('pill', 'w-3.5 h-3.5 mt-0.5 text-violet-500 shrink-0')}<span class="flex-1">${h(m)}</span><button data-act="del" data-c="meds" data-i="${i}" class="text-slate-300 hover:text-red-600" title="Suspender">${U.icon('x', 'w-3.5 h-3.5')}</button></li>`).join('') : '<li class="text-slate-400">Sin medicación activa</li>'}</ul>`, { icon: 'id-card' })}
            ${U.card('Signos vitales', v ? `<div class="grid grid-cols-3 gap-3 text-center">${[['PA', v.pa, 'mmHg'], ['FC', v.fc, 'lpm'], ['FR', v.fr, 'rpm'], ['Temp.', v.temp, '°C'], ['SatO₂', v.sat, '%'], ['Glicemia', v.glic, 'mg/dl']]
              .map(([l, x, u]) => `<div class="rounded-xl bg-slate-50 border border-slate-100 py-2"><p class="text-[10px] font-black text-slate-400 uppercase">${l}</p><p class="text-lg font-black text-slate-800">${h(x)}</p><p class="text-[10px] text-slate-400">${u}</p></div>`).join('')}</div>`
              : '<p class="text-sm text-slate-400">Sin registro de signos vitales.</p>', { icon: 'heart-pulse' })}
            ${U.card('Diagnósticos (CIE-10)', hc.dx.length ? `<ul class="space-y-2">${hc.dx.map((d, i) => `<li class="flex gap-2 text-sm items-start"><span class="mono font-bold text-blue-700">${h(d.cie)}</span><span class="flex-1">${h(d.desc)}</span><button data-act="del" data-c="dx" data-i="${i}" class="text-slate-300 hover:text-red-600" title="Quitar">${U.icon('x', 'w-3.5 h-3.5')}</button></li>`).join('')}</ul>` : '<p class="text-sm text-slate-400">Sin diagnósticos.</p>',
              { icon: 'tags', right: `<button class="btn-ghost btn-sm" data-act="add" data-c="dx">${U.icon('plus')} Agregar</button>` })}
          </div>

          <div class="xl:col-span-2 space-y-6 min-w-0">
            ${U.card('Nueva nota', `<div class="space-y-3">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                ${U.field('Tipo', `<select id="nt-t" class="input">${U.options(['Evolución', 'Enfermería', 'Interconsulta'])}</select>`)}
                ${U.field('PA', `<input id="nt-pa" class="input" value="${v ? h(v.pa) : '120/80'}">`)}
                ${U.field('FC', `<input id="nt-fc" class="input" type="number" value="${v ? v.fc : 80}">`)}
                ${U.field('Temp.', `<input id="nt-tp" class="input" type="number" step="0.1" value="${v ? v.temp : 36.6}">`)}
              </div>
              <select id="nt-tpl" class="input">${U.options(Object.keys(PLANTILLAS))}</select>
              <textarea id="nt-n" rows="4" class="input" placeholder="Subjetivo, objetivo, análisis y plan…">${h(PLANTILLAS['Plantilla general'])}</textarea>
              <div class="flex flex-wrap gap-2 justify-end">
                <button class="btn-ghost btn-sm" data-act="farm">${U.icon('pill')} Orden de farmacia</button>
                <button class="btn-ghost btn-sm" data-act="lab">${U.icon('flask-conical')} Orden de laboratorio</button>
                ${cama ? `<button class="btn-ghost btn-sm" data-act="dieta">${U.icon('utensils')} Orden de dieta</button>` : ''}
                <button class="btn-primary btn-sm" data-act="nota">${U.icon('save')} Firmar nota</button>
              </div></div>`, { icon: 'pen-line' })}

            ${labs.length ? U.card('Laboratorio', U.table(['Orden', 'Examen', 'Estado', 'Resultado'], labs.map(o => `<tr><td class="mono">${o.id}</td><td>${h(o.examen)}</td><td>${U.badge(o.estado)}</td><td class="text-xs">${h(o.resultado || '—')}</td></tr>`)), { icon: 'flask-conical', flush: true }) : ''}

            ${U.card('Evolución', hc.evol.length ? `<ol class="relative border-l-2 border-slate-100 ml-2 space-y-5">${hc.evol.map(e => `
              <li class="pl-5 relative"><span class="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-white border-2 border-blue-500"></span>
                <div class="flex flex-wrap items-center gap-2 mb-1">${U.badge(e.tipo, TIPO_COLOR[e.tipo] || 'slate')}<span class="text-xs font-bold text-slate-700">${h(e.autor)}</span><span class="text-[11px] text-slate-400">${F.fechaHora(e.fecha)}</span></div>
                <p class="text-sm text-slate-700">${h(e.nota)}</p></li>`).join('')}</ol>` : '<p class="text-sm text-slate-400">Sin notas.</p>',
              { icon: 'history', right: `<button class="btn-ghost btn-sm" data-act="print">${U.icon('printer')} Imprimir historia</button>` })}
          </div>
        </div>`;

      root.querySelector('#hce-p').onchange = (e) => { sel = e.target.value; Z.app.refresh(); };
      root.onchange = (e) => { if (e.target.id === 'nt-tpl') root.querySelector('#nt-n').value = PLANTILLAS[e.target.value]; };
      root.onclick = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const val = (id) => root.querySelector('#' + id).value;
        ({
          nota: () => U.run(() => S.agregarEvolucion(p.id, val('nt-n').trim(), { pa: val('nt-pa'), fc: +val('nt-fc'), temp: +val('nt-tp') }, val('nt-t')), 'Nota firmada y registrada'),
          lab: () => U.modal({ title: 'Orden de laboratorio', icon: 'flask-conical', body: U.field('Examen', `<select id="ol-e" class="input">${U.options(examenes())}</select>`) +
              '<p class="text-[11px] text-slate-500 mt-3">La orden llega a la cola de laboratorio y, si el paciente tiene cuenta abierta, el examen se carga a la cuenta.</p>',
            actions: [{ label: 'Cancelar' }, { label: 'Emitir orden', primary: true, icon: 'send', onClick: (bd) => U.run(() => S.ordenLab(p.id, bd.querySelector('#ol-e').value), (o) => 'Orden ' + o.id + ' enviada a laboratorio') }] }),
          dieta: () => U.modal({ title: 'Orden de dieta · cama ' + cama.id, icon: 'utensils', body: U.field('Dieta', `<select id="od-d" class="input">${U.options(['Normal', 'Blanda', 'Líquida', 'Hiposódica', 'Hipoglucídica', 'Renal', 'Absoluta (NPO)'], cama.dieta)}</select>`) +
              (p.alergias.length ? `<p class="text-xs text-red-700 font-bold mt-3">Cocina recibirá la alerta: ${h(p.alergias.join(', '))}</p>` : ''),
            actions: [{ label: 'Cancelar' }, { label: 'Enviar a cocina', primary: true, icon: 'send', onClick: (bd) => U.run(() => S.ordenDieta(p.id, bd.querySelector('#od-d').value), 'Dieta enviada a cocina') }] }),
          farm: () => U.editar({ title: 'Orden de farmacia · ' + p.nombre, icon: 'pill', saveLabel: 'Enviar a farmacia', okMsg: 'Orden enviada a farmacia (Inventario → Órdenes de farmacia)',
            intro: p.alergias.length ? `<p class="text-xs text-red-700 font-bold mb-4">Alergias: ${h(p.alergias.join(', '))}</p>` : '',
            fields: [{ k: 'prod', label: 'Medicamento o insumo', type: 'select', span: true, options: () => S.s.productos.filter(x => x.cat !== 'Alimentos').map(x => ({ v: x.id, l: x.nombre + ' · disp. ' + S.stock(x.id, 'FAR') })) }, { k: 'qty', label: 'Cantidad', type: 'number', min: 1, req: true }], data: { qty: 3 },
            foot: '<p class="text-[11px] text-slate-500 mt-3">Farmacia despacha y el cargo llega solo a la cuenta abierta del paciente.</p>', onSave: (v) => S.ordenFarmacia(p.id, v.prod, v.qty) }),
          print: () => U.soon('la historia clínica se imprime en PDF con firma y sello'),
          del: () => { const c = b.dataset.c; U.run(() => S.hceLista(p.id, c, 'del', +b.dataset.i), { dx: 'Diagnóstico retirado', meds: 'Medicación suspendida', alergias: 'Alergia retirada' }[c]); },
          add: () => {
            const c = b.dataset.c;
            if (c === 'dx') return U.editar({ title: 'Agregar diagnóstico', icon: 'tags', okMsg: 'Diagnóstico agregado',
              fields: [{ k: 'sel', label: 'Catálogo CIE-10 (frecuentes)', type: 'select', span: true, options: [{ v: '', l: '— Escribir manualmente —' }].concat(CIE.map(x => ({ v: x[0] + '|' + x[1], l: x[0] + ' · ' + x[1] }))) },
                       { k: 'cie', label: 'Código', ph: 'K29.7' }, { k: 'desc', label: 'Descripción', ph: 'Gastritis' }],
              onSave: (v) => { const [cie, desc] = v.sel ? v.sel.split('|') : [v.cie.toUpperCase(), v.desc]; if (!cie || !desc) S.err('Elija del catálogo o escriba código y descripción'); S.hceLista(p.id, 'dx', 'add', { cie, desc }); } });
            if (c === 'meds') return U.prompt('Indicar medicación', 'Medicamento, dosis y frecuencia', (x) => S.hceLista(p.id, 'meds', 'add', x), { icon: 'pill', saveLabel: 'Indicar', okMsg: 'Medicación indicada', ph: 'Ej.: Omeprazol 40 mg IV OD' });
            U.prompt('Agregar alergia', 'Alergia', (x) => S.hceLista(p.id, 'alergias', 'add', x), { icon: 'alert-octagon', saveLabel: 'Agregar', okMsg: 'Alergia registrada en la ficha y enviada a cocina', ph: 'Ej.: Látex', intro: '<p class="text-sm text-slate-600 mb-4">La alergia se actualiza en la ficha del paciente y en las comandas pendientes de cocina.</p>' });
          }
        })[b.dataset.act]();
      };
    }
  };
})();
