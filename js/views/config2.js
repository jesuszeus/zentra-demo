/* Extensiones de Configuración: seguridad y sesiones (M01), correo (M02), histórico de tasas, catálogos y personalización (M16). */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  const ACC = [['ver', 'Ver'], ['crear', 'Crear'], ['editar', 'Editar'], ['anular', 'Anular / eliminar'], ['aprobar', 'Aprobar']];
  const TEMAS = { blue: ['#2563eb', 'Azul SADQ'], emerald: ['#059669', 'Verde clínica'], violet: ['#7c3aed', 'Violeta'], teal: ['#0d9488', 'Turquesa'] };
  let subCorreo = 'cola';

  function plantilla(p) {
    U.editar({ title: 'Plantilla · ' + p.nombre, icon: 'mail', wide: true, okMsg: 'Plantilla actualizada · se usa en los próximos envíos',
      intro: '<p class="text-xs text-slate-500 mb-4">Variables disponibles: ' + p.vars.map(v => '<span class="mono">{{' + v + '}}</span>').join(' ') + '</p>',
      fields: [{ k: 'asunto', label: 'Asunto', req: true, span: true }, { k: 'cuerpo', label: 'Cuerpo del mensaje', type: 'textarea', rows: 6, req: true, span: true }], data: p,
      onSave: (v) => S.guardarPlantilla(p.id, v) });
  }
  function seguro(sg) {
    U.editar({ title: sg ? 'Editar seguro' : 'Nuevo seguro / pagador', icon: 'shield-plus', okMsg: sg ? 'Seguro actualizado' : 'Seguro creado · ya aparece en las fichas',
      fields: [{ k: 'nombre', label: 'Nombre del seguro o pagador', req: true, span: true }], data: sg || {},
      extra: sg ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar seguro', 'Se elimina ' + h(sg.nombre) + '. Solo si ningún paciente lo usa.', () =>
        U.run(() => S.eliminar('seguros', sg.id, { mod: 'Configuración', label: (x) => x.nombre, enUso: (x) => S.s.pacientes.some(p => p.seguro === x.nombre) || x.nombre === 'Particular', motivo: 'No se puede eliminar: hay pacientes con este seguro (o es el pagador por defecto)' }), 'Seguro eliminado'), 'Eliminar'), 30) }] : [],
      onSave: (v) => { const dup = S.s.seguros.some(x => x.nombre.toLowerCase() === v.nombre.toLowerCase() && (!sg || x.id !== sg.id)); if (dup) S.err('Ya existe ese seguro');
        if (sg) { S.s.pacientes.forEach(p => { if (p.seguro === sg.nombre) p.seguro = v.nombre; }); }
        S.guardar('seguros', Object.assign(sg ? { id: sg.id } : {}, v), { prefijo: 'SG', seq: 'sg', w: 1, mod: 'Configuración', label: (x) => 'Seguro ' + x.nombre }); } });
  }

  const X = {
    tabList: () => [{ id: 'acciones', label: 'Permisos por acción', icon: 'key-round' }, { id: 'sesiones', label: 'Sesiones y accesos', icon: 'log-in' }, { id: 'correo', label: 'Correo', icon: 'mail' },
                    { id: 'tasas', label: 'Histórico de tasas', icon: 'landmark' }, { id: 'catalogos', label: 'Catálogos', icon: 'shield-plus' }, { id: 'personalizar', label: 'Personalizar', icon: 'palette' }],
    render(tab, body) {
      const s = S.s, P = s.params;
      if (tab === 'acciones') {
        const roles = Object.entries(s.roles);
        body.innerHTML = U.card('Permisos por acción', `<div class="table-wrap"><table class="ztable"><thead><tr><th>Acción</th>${roles.map(([, r]) => `<th class="text-center">${h(r.label)}</th>`).join('')}</tr></thead><tbody>
          ${ACC.map(([a, l]) => `<tr><td class="font-semibold">${l}</td>${roles.map(([k, r]) => `<td class="text-center">${r.mods === '*' ? `<span class="text-emerald-600">${U.icon('check', 'w-4 h-4 inline')}</span>` : `<input type="checkbox" class="accent-blue-600 w-4 h-4 cursor-pointer" data-act="acc" data-id="${k}:${a}" ${s.acciones[k].includes(a) ? 'checked' : ''}>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          <p class="text-[11px] text-slate-500 p-4 border-t border-slate-100">Pruébelo: quite "Anular" a Caja y entre como <span class="mono">caja</span>; al anular una factura, Zentra lo bloquea. "Aprobar" controla requisiciones y ajustes de inventario.</p>`, { icon: 'key-round', flush: true });
      } else if (tab === 'sesiones') {
        body.innerHTML = `<div class="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          ${U.card('Seguridad de acceso', `<label class="flex items-start gap-3 text-sm cursor-pointer"><input type="checkbox" class="accent-blue-600 w-4 h-4 mt-0.5" data-act="dobleF" ${P.doble ? 'checked' : ''}>
            <span><b>Doble factor para administración y caja</b><br><span class="text-xs text-slate-500">Tras la clave se pide un código de 6 dígitos. En la demo el código es <span class="mono">123456</span>.</span></span></label>
            <p class="text-xs text-slate-500 mt-4">Recuperación de contraseña y verificación de correo: desde la pantalla de acceso, "¿Olvidó su contraseña?".</p>`, { icon: 'shield-check' })}
          ${U.card('Accesos al sistema', U.table(['Fecha', 'Usuario', 'Resultado', 'Detalle'], s.accesos.slice(0, 40).map(a => `<tr><td class="whitespace-nowrap">${F.fechaHora(a.fecha)}</td><td class="mono font-bold">${h(a.user)}</td><td>${U.badge(a.resultado, a.resultado === 'Fallido' ? 'red' : a.resultado === 'Correcto' ? 'green' : 'slate')}</td><td class="text-xs">${h(a.motivo || '')}</td></tr>`), 'Sin accesos'),
            { icon: 'log-in', flush: true, cls: 'xl:col-span-2' })}</div>`;
      } else if (tab === 'correo') {
        const cola = s.colaCorreo;
        body.innerHTML = `<div class="flex gap-2 mb-4">${[['cola', 'Cola de envío (' + cola.length + ')'], ['pl', 'Plantillas']].map(([k, l]) => `<button class="${subCorreo === k ? 'btn-primary' : 'btn-ghost'} btn-sm" data-act="subc" data-id="${k}">${l}</button>`).join('')}</div>` +
          (subCorreo === 'cola' ? U.card('Cola de envío con reintentos', U.table(['N.º', 'Fecha', 'Plantilla', 'Destinatario', 'Asunto', 'Intentos', 'Estado', ''],
            cola.map(m => `<tr><td class="mono">${m.id}</td><td class="whitespace-nowrap">${F.fechaHora(m.fecha)}</td><td>${U.badge((s.plantillasCorreo.find(p => p.id === m.plantilla) || { nombre: m.plantilla }).nombre, 'slate')}</td><td class="text-xs">${h(m.dest || '—')}</td><td class="text-xs max-w-[240px]">${h(m.asunto)}</td><td class="num">${m.intentos}</td>
              <td>${U.badge(m.estado, m.estado === 'Enviado' ? 'green' : 'red')}${m.error ? `<div class="text-[11px] text-red-600">${h(m.error)}</div>` : ''}</td>
              <td>${U.rowActions([{ act: 'vermail', id: m.id, icon: 'eye', title: 'Ver mensaje' }, m.estado === 'Fallido' && { act: 'retry', id: m.id, label: 'Reintentar', icon: 'refresh-cw', cls: 'btn-primary' }])}</td></tr>`), 'Sin correos'), { icon: 'mail', flush: true })
          : U.card('Plantillas de correo', U.table(['Plantilla', 'Asunto', 'Se envía cuando', ''], s.plantillasCorreo.map(p => `<tr><td class="font-semibold">${h(p.nombre)}</td><td class="text-xs">${h(p.asunto)}</td><td class="text-xs">${h(p.cuando)}</td><td>${U.rowActions([{ act: 'epl', id: p.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`)), { icon: 'file-text', flush: true }));
      } else if (tab === 'tasas') {
        body.innerHTML = U.card('Histórico de tasa BCV', U.table(['Fecha', { t: 'Bs por USD', cls: 'num' }, { t: 'Variación', cls: 'num' }, 'Registró'],
          s.tasas.slice().reverse().map((t, i, arr) => { const prev = arr[i + 1]; const v = prev ? ((t.tasa / prev.tasa - 1) * 100) : null;
            return `<tr><td class="whitespace-nowrap">${F.fecha(t.fecha)}</td><td class="num font-bold">${F.bs(t.tasa)}</td><td class="num ${v > 0 ? 'text-red-600' : 'text-emerald-600'}">${v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(2) + ' %'}</td><td class="text-xs">${h(t.user)}</td></tr>`; })),
          { icon: 'landmark', flush: true, right: `<span class="text-xs text-slate-500">Vigente: <b>${F.bs(P.tasaBCV)}</b> · cámbiela en Parámetros</span>` });
      } else if (tab === 'catalogos') {
        body.innerHTML = U.card('Seguros y pagadores', U.table(['Código', 'Nombre', { t: 'Pacientes', cls: 'num' }, ''],
          s.seguros.map(x => `<tr><td class="mono">${x.id}</td><td class="font-semibold">${h(x.nombre)}</td><td class="num">${s.pacientes.filter(p => p.seguro === x.nombre).length}</td><td>${U.rowActions([{ act: 'eseg', id: x.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`)),
          { icon: 'shield-plus', flush: true, right: `<button class="btn-primary btn-sm" data-act="nseg">${U.icon('plus')} Nuevo seguro</button>` });
        body.innerHTML += '<div class="h-6"></div>' + U.card('Plantillas de documentos', U.table(['Documento', 'Texto', ''], s.plantillasDoc.map(p => `<tr><td class="font-semibold whitespace-nowrap">${h(p.nombre)}</td><td class="text-xs max-w-[520px]">${h(p.cuerpo)}</td><td>${U.rowActions([{ act: 'edoc', id: p.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`)), { icon: 'file-text', flush: true });
      } else {
        body.innerHTML = U.card('Personalización de la interfaz', `<div class="space-y-5 max-w-xl"><div><span class="field-label">Color de acento</span><div class="flex flex-wrap gap-3 mt-1">${Object.entries(TEMAS).map(([k, [c, n]]) => `<button class="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold ${P.acento === k ? 'border-slate-900 ring-2 ring-slate-200' : 'border-slate-200 hover:border-slate-400'}" data-act="tema" data-id="${k}"><span class="w-5 h-5 rounded-full" style="background:${c}"></span>${n}</button>`).join('')}</div></div>
          <div><span class="field-label">Nombre de la institución (menú lateral)</span><div class="flex gap-2"><input id="inst-n" class="input" value="${h(P.nombreInst)}"><button class="btn-primary" data-act="inst">${U.icon('save')} Guardar</button></div></div></div>`, { icon: 'palette' });
      }
    },
    act(b, id) {
      const s = S.s;
      const a = {
        acc: () => { const [r, ac] = id.split(':'); S.toggleAccion(r, ac); U.toast('Permiso "' + ac + '" de ' + s.roles[r].label + ' actualizado'); },
        dobleF: () => { S.setParams({ doble: b.checked }); U.toast(b.checked ? 'Doble factor activado' : 'Doble factor desactivado'); },
        subc: () => { subCorreo = id; Z.app.refresh(); },
        retry: () => U.run(() => S.reintentarCorreo(id), 'Correo reenviado'),
        vermail: () => { const m = s.colaCorreo.find(x => x.id === id); U.modal({ title: 'Mensaje ' + id, icon: 'mail', body: `<p class="text-xs text-slate-500">Para: ${h(m.dest || '—')}</p><p class="font-bold mt-1">${h(m.asunto)}</p><pre class="mt-3 text-sm whitespace-pre-wrap font-sans text-slate-700">${h(m.cuerpo)}</pre>`, actions: [{ label: 'Cerrar' }] }); },
        epl: () => plantilla(s.plantillasCorreo.find(p => p.id === id)),
        edoc: () => { const p = s.plantillasDoc.find(x => x.id === id); U.editar({ title: 'Plantilla · ' + p.nombre, icon: 'file-text', wide: true, okMsg: 'Plantilla de documento actualizada',
          fields: [{ k: 'nombre', label: 'Nombre', req: true, span: true }, { k: 'cuerpo', label: 'Texto (variables entre {{ }})', type: 'textarea', rows: 5, req: true, span: true }], data: p,
          onSave: (v) => S.guardar('plantillasDoc', Object.assign({ id: p.id }, v), { mod: 'Configuración', label: (x) => 'Plantilla ' + x.nombre }) }); },
        nseg: () => seguro(null), eseg: () => seguro(s.seguros.find(x => x.id === id)),
        tema: () => { S.setParams({ acento: id }); U.toast('Color actualizado'); },
        inst: () => { const v = document.getElementById('inst-n').value.trim(); if (!v) return U.toast('Escriba el nombre', 'err'); S.setParams({ nombreInst: v }); U.toast('Nombre actualizado'); }
      }[b.dataset.act];
      if (!a) return false; a(); return true;
    }
  };
  Z.cfgExtra = X;
})();
