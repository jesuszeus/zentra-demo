/* Laboratorio (M15) y Cocina y dietas (M09). */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  const RESULTADOS = {
    'Hematología completa': 'Hb 13,2 g/dl · Hto 40 % · Leucocitos 9.800/mm³ · Plaquetas 245.000',
    'Química sanguínea (6 parámetros)': 'Glicemia 118 mg/dl · Urea 32 · Creatinina 0,9 · Colesterol 182 · TG 140 · Ácido úrico 5,1',
    'Rayos X de tórax PA': 'Campos pulmonares sin infiltrados. Silueta cardíaca normal.',
    'Ecografía abdominal': 'Hígado, vesícula y riñones de aspecto ecográfico normal.'
  };
  const examenes = () => S.s.servicios.filter(x => ['Laboratorio', 'Imagenología'].includes(x.area)).map(x => x.nombre);
  const TURNOS = ['Desayuno', 'Almuerzo', 'Merienda', 'Cena'];
  let fLab = '', tabCoc = 'comandas', tabLab = 'cola';

  function resultado(o, corregir) {
    U.editar({ title: (corregir ? 'Corregir resultado ' : 'Resultado ') + o.id, icon: 'badge-check', saveLabel: corregir ? 'Guardar corrección' : 'Validar y publicar', saveIcon: 'check',
      okMsg: corregir ? 'Resultado corregido · la historia muestra la corrección' : 'Resultado validado · ya aparece en la historia clínica',
      intro: `<p class="text-sm font-bold mb-1">${h(o.examen)} · ${h(S.pac(o.pac).nombre)}</p><p class="text-xs text-slate-500 mb-3">Referencia: ${h((S.s.servicios.find(z => z.nombre === o.examen) || {}).ref || '—')}</p>`,
      fields: [{ k: 'r', label: 'Resultado', type: 'textarea', rows: 4, req: true, span: true }], data: { r: o.resultado || RESULTADOS[o.examen] || 'Dentro de límites normales.' },
      onSave: (v) => S.estadoLab(o.id, 'Validada', v.r) });
  }

  Z.views.laboratorio = {
    title: 'Laboratorio clínico',
    desc: 'Órdenes, toma de muestra, resultados y validación',
    render(root) {
      const s = S.s, o = s.ordenesLab, n = (e) => o.filter(x => x.estado === e).length;
      const lista = o.filter(x => !fLab || x.estado === fLab);
      root.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          ${U.kpi('Pendientes', n('Pendiente'), 'test-tube', 'amber', 'Por tomar muestra')}
          ${U.kpi('En proceso', n('En proceso'), 'flask-conical', 'blue', 'En análisis')}
          ${U.kpi('Validadas', n('Validada'), 'badge-check', 'emerald', 'Visibles en la historia')}
        </div>
        ${U.tabs('lab', [{ id: 'cola', label: 'Cola de órdenes', icon: 'list' }].concat(Z.labExtra.tabList()), tabLab)}
        ${tabLab !== 'cola' ? '<div id="lab-extra"></div>' : U.card('Cola de órdenes', `<div class="p-4 border-b border-slate-100 flex flex-wrap gap-2">${['', 'Pendiente', 'En proceso', 'Validada'].map(e => `<button class="${fLab === e ? 'btn-primary' : 'btn-ghost'} btn-sm" data-act="f" data-id="${e}">${e || 'Todas'}</button>`).join('')}</div>` +
          U.table(['Orden', 'Hora', 'Paciente', 'Origen', 'Examen', 'Estado', 'Resultado', ''],
          lista.map(x => `<tr><td class="mono">${x.id}</td><td class="mono">${F.hora(x.fecha)}</td><td class="font-semibold">${h(S.pac(x.pac).nombre)}</td><td>${h(x.origen)}</td><td>${h(x.examen)}</td><td>${U.badge(x.estado)}</td>
            <td class="text-xs max-w-[260px]">${h(x.resultado || '—')}</td>
            <td>${x.estado === 'Pendiente' ? U.rowActions([{ act: 'muestra', id: x.id, label: 'Tomar muestra', icon: 'test-tube', cls: 'btn-soft' }])
              : x.estado === 'En proceso' ? U.rowActions([{ act: 'res', id: x.id, label: 'Resultado', icon: 'badge-check', cls: 'btn-primary' }])
              : U.rowActions([{ act: 'corr', id: x.id, icon: 'pencil', title: 'Corregir resultado' }, { act: 'pdf', id: x.id, icon: 'mail', title: 'Enviar' }])}</td></tr>`), 'Sin órdenes'),
          { icon: 'flask-conical', flush: true, right: `<div class="flex gap-2"><button class="btn-ghost btn-sm" data-act="lis">${U.icon('plug')} Conector LIS</button><button class="btn-primary btn-sm" data-act="nueva">${U.icon('plus')} Nueva orden</button></div>` })}`;
      if (tabLab !== 'cola') Z.labExtra.render(tabLab, root.querySelector('#lab-extra'));
      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tabLab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id, x = o.find(y => y.id === id);
        if (Z.labExtra.act(b, id)) return;
        ({
          f: () => { fLab = id; Z.app.refresh(); },
          nueva: () => U.editar({ title: 'Nueva orden de laboratorio', icon: 'flask-conical', saveLabel: 'Crear orden', okMsg: 'Orden creada',
            fields: [{ k: 'pac', label: 'Paciente', type: 'select', span: true, options: () => s.pacientes.map(p => ({ v: p.id, l: p.nombre + ' · ' + p.cedula })) },
                     { k: 'ex', label: 'Examen', type: 'select', span: true, options: examenes }],
            foot: '<p class="text-[11px] text-slate-500 mt-3">Si el paciente tiene una cuenta abierta, el examen se carga automáticamente a su cuenta.</p>',
            onSave: (v) => S.ordenLab(v.pac, v.ex) }),
          muestra: () => { S.estadoLab(id, 'En proceso'); Z.labExtra.etiqueta(x); },
          res: () => resultado(x, false),
          corr: () => resultado(x, true),
          pdf: () => U.soon('el resultado se envía en PDF al paciente y al médico tratante'),
          lis: () => U.toast('En Zentra los equipos del laboratorio envían resultados por el conector LIS.', 'info')
        })[b.dataset.act]();
      };
    }
  };

  Z.views.cocina = {
    title: 'Cocina y dietas',
    desc: 'Comandas desde hospitalización, menú del día por dieta y alertas de alergias',
    render(root) {
      const s = S.s, pend = s.comandas.filter(c => c.estado === 'Pendiente');
      const porDieta = {}; pend.forEach(c => { porDieta[c.dieta] = (porDieta[c.dieta] || 0) + 1; });
      root.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          ${U.kpi('Comandas pendientes', pend.length, 'utensils', 'amber')}
          ${U.kpi('Despachadas', s.comandas.length - pend.length, 'check-circle-2', 'emerald')}
          ${U.kpi('Con alergias', pend.filter(c => c.alergias.length).length, 'alert-octagon', 'red', 'Requieren preparación aparte')}
        </div>
        ${U.tabs('coc', [{ id: 'comandas', label: 'Comandas', icon: 'clipboard-list' }, { id: 'menu', label: 'Menú del día', icon: 'chef-hat' }, { id: 'hist', label: 'Despachadas', icon: 'history' }].concat(Z.cocExtra.tabList()), tabCoc)}
        <div id="coc-body"></div>`;
      const body = root.querySelector('#coc-body');
      if (tabCoc === 'comandas') {
        body.innerHTML = `<div class="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div class="xl:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${pend.length ? pend.map(c => { const m = s.menus.find(x => x.dieta === c.dieta); const plato = m ? (m[{ Desayuno: 'desayuno', Cena: 'cena' }[c.turno] || 'almuerzo']) : '';
              return `<div class="card p-4 space-y-2 ${c.alergias.length ? 'ring-2 ring-red-200' : ''}">
              <div class="flex items-center justify-between"><span class="font-black text-slate-800">Cama ${h(c.cama)}</span><span class="mono">${c.id}</span></div>
              <p class="text-sm font-semibold">${h(S.pac(c.pac).nombre)}</p>
              <div class="flex flex-wrap gap-1.5">${U.badge(c.dieta, 'cyan')}${U.badge(c.turno, 'slate')}${c.alergias.map(a => U.badge('Alergia: ' + a, 'red')).join('')}</div>
              ${plato ? `<p class="text-xs text-slate-500">${U.icon('soup', 'w-3.5 h-3.5 inline')} ${h(plato)}</p>` : ''}${c.nota ? `<p class="text-xs text-amber-700 font-semibold">Nota: ${h(c.nota)}</p>` : ''}
              <button class="btn-ok btn-sm w-full mt-1" data-act="desp" data-id="${c.id}">${U.icon('send')} Despachar a piso</button></div>`; }).join('')
              : `<div class="card p-8 text-center text-sm text-slate-400 sm:col-span-2">Sin comandas pendientes.</div>`}
          </div>
          ${U.card('Producción por dieta', `<ul class="space-y-2 text-sm">${Object.entries(porDieta).map(([d, n]) => `<li class="flex justify-between"><span>${h(d)}</span><b>${n}</b></li>`).join('') || '<li class="text-slate-400">—</li>'}</ul>
            <div class="grid grid-cols-1 gap-2 mt-4"><button class="btn-soft w-full" data-act="gen">${U.icon('refresh-cw')} Generar comandas desde el censo</button>
            <button class="btn-ghost w-full" data-act="manual">${U.icon('plus')} Comanda manual</button></div>
            <p class="text-[11px] text-slate-400 mt-3">Las comandas nacen del censo de camas y de la orden de dieta en la historia clínica.</p>`, { icon: 'chef-hat' })}
        </div>`;
      } else if (tabCoc === 'menu') {
        body.innerHTML = U.card('Menú del día por dieta', U.table(['Dieta', 'Desayuno', 'Almuerzo', 'Cena', ''],
          s.menus.map(m => `<tr><td>${U.badge(m.dieta, 'cyan')}</td><td>${h(m.desayuno)}</td><td>${h(m.almuerzo)}</td><td>${h(m.cena)}</td><td>${U.rowActions([{ act: 'menu', id: m.dieta, icon: 'pencil', title: 'Editar' }])}</td></tr>`)), { icon: 'chef-hat', flush: true });
      } else if (tabCoc === 'hist') {
        body.innerHTML = U.card('Comandas despachadas', U.table(['Comanda', 'Cama', 'Paciente', 'Dieta', 'Turno'],
          s.comandas.filter(c => c.estado === 'Despachada').map(c => `<tr><td class="mono">${c.id}</td><td>${h(c.cama)}</td><td>${h(S.pac(c.pac).nombre)}</td><td>${U.badge(c.dieta, 'cyan')}</td><td>${h(c.turno)}</td></tr>`), 'Ninguna todavía'), { icon: 'history', flush: true });
      } else { Z.cocExtra.render(tabCoc, body); }
      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tabCoc = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        if (Z.cocExtra.act(b, id)) return;
        ({
          desp: () => { S.despachar(id); U.toast('Comanda despachada'); },
          gen: () => U.editar({ title: 'Generar comandas', icon: 'refresh-cw', saveLabel: 'Generar', okMsg: 'Comandas generadas desde el censo',
            fields: [{ k: 't', label: 'Turno', type: 'select', options: TURNOS, def: 'Cena', span: true }], onSave: (v) => S.generarComandas(v.t) }),
          manual: () => U.editar({ title: 'Comanda manual', icon: 'plus', saveLabel: 'Crear', okMsg: 'Comanda creada',
            fields: [{ k: 'cama', label: 'Cama', type: 'select', options: () => s.camas.filter(c => c.pac).map(c => ({ v: c.id, l: c.id + ' · ' + S.pac(c.pac).nombre + ' · ' + c.dieta })) },
                     { k: 't', label: 'Turno', type: 'select', options: TURNOS, def: 'Merienda' }, { k: 'nota', label: 'Nota para cocina', span: true, ph: 'Ej.: sin cebolla, porción pequeña' }],
            onSave: (v) => S.comandaManual(v.cama, v.t, v.nota) }),
          menu: () => U.editar({ title: 'Menú · dieta ' + id, icon: 'chef-hat', okMsg: 'Menú actualizado',
            fields: [{ k: 'desayuno', label: 'Desayuno', req: true, span: true }, { k: 'almuerzo', label: 'Almuerzo', req: true, span: true }, { k: 'cena', label: 'Cena', req: true, span: true }],
            data: s.menus.find(m => m.dieta === id), onSave: (v) => S.guardarMenu(id, v) })
        })[b.dataset.act]();
      };
    }
  };
})();
