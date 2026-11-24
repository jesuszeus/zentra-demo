/* Configuración y auditoría (M16) + usuarios, roles y permisos (M01). Todo editable en memoria. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'usuarios', mod = '';
  const AREAS = ['Consulta', 'Hospitalización', 'Laboratorio', 'Imagenología', 'Quirófano', 'Cocina', 'Admisión', 'Emergencia'];

  function usuario(u) {
    U.editar({ title: u ? 'Editar usuario · ' + u.user : 'Nuevo usuario', icon: 'user-cog', okMsg: u ? 'Usuario actualizado' : 'Usuario creado · ya puede iniciar sesión con él',
      fields: [{ k: 'nombre', label: 'Nombre completo', req: true, span: true }, { k: 'user', label: 'Usuario', req: true, ph: 'ej.: jperez' },
               { k: 'pass', label: u ? 'Nueva contraseña (opcional)' : 'Contraseña', type: 'text', req: !u, ph: u ? 'Dejar vacío para no cambiar' : 'mínimo 6 caracteres' },
               { k: 'rol', label: 'Rol', type: 'select', options: () => Object.entries(S.s.roles).map(([k, r]) => ({ v: k, l: r.label })) },
               { k: 'correo', label: 'Correo', type: 'email' }, { k: 'activo', label: 'Usuario activo', type: 'checkbox' }],
      data: u ? Object.assign({}, u, { pass: '' }) : { rol: 'caja', activo: true },
      foot: '<p class="text-[11px] text-slate-400 mt-4">En Zentra la contraseña se guarda cifrada y administración y caja usan doble factor. En la demo se muestra en claro porque es ficticia.</p>',
      onSave: (v) => { if (v.pass && v.pass.length < 6) S.err('La contraseña debe tener al menos 6 caracteres'); S.guardarUsuario(v, u && u.user); } });
  }
  function servicio(sv) {
    U.editar({ title: sv ? 'Editar servicio' : 'Nuevo servicio', icon: 'stethoscope', okMsg: sv ? 'Servicio actualizado · los cargos nuevos usan este precio' : 'Servicio creado',
      fields: [{ k: 'nombre', label: 'Nombre', req: true, span: true }, { k: 'precio', label: 'Precio (USD)', type: 'number', step: '0.01', min: 0, req: true },
               { k: 'area', label: 'Área', type: 'select', options: AREAS }, { k: 'iva', label: 'Gravado con IVA', type: 'checkbox' }],
      data: sv || { area: 'Consulta', precio: 10, iva: false },
      extra: sv ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar servicio', 'Se elimina ' + h(sv.nombre) + ' del tarifario.', () =>
        U.run(() => S.eliminar('servicios', sv.id, { mod: 'Configuración', label: (x) => x.nombre, enUso: (x) => ['S01', 'S02', 'S09', 'S11'].includes(x.id) || S.s.cuentas.some(c => c.estado === 'Abierta' && c.items.some(i => i.ref === x.id)), motivo: 'No se puede eliminar: lo usan cuentas abiertas o procesos automáticos (consulta, cama, quirófano, admisión)' }), 'Servicio eliminado'), 'Eliminar'), 30) }] : [],
      onSave: (v) => S.guardar('servicios', Object.assign(sv ? { id: sv.id } : {}, v), { prefijo: 'S', seq: 'srv', mod: 'Configuración', label: (x) => 'Servicio ' + x.nombre }) });
  }
  function medico(m) {
    U.editar({ title: m ? 'Editar médico' : 'Nuevo médico', icon: 'user-round', okMsg: m ? 'Médico actualizado' : 'Médico creado · ya aparece en la agenda',
      fields: [{ k: 'nombre', label: 'Nombre', req: true, span: true, ph: 'Dr. / Dra. …' }, { k: 'esp', label: 'Especialidad', req: true }, { k: 'cons', label: 'Consultorio', req: true, ph: 'C-106' }, { k: 'cupo', label: 'Cupo diario de citas', type: 'number', min: 1, def: 16 }],
      data: m || {},
      extra: m ? [{ label: 'Eliminar', icon: 'trash-2', onClick: () => setTimeout(() => U.confirm('Eliminar médico', 'Se elimina ' + h(m.nombre) + ' de la agenda.', () =>
        U.run(() => S.eliminar('medicos', m.id, { mod: 'Configuración', label: (x) => x.nombre, enUso: (x) => S.s.citas.some(c => c.med === x.id && !['Cancelada'].includes(c.estado)), motivo: 'No se puede eliminar: tiene citas en la agenda' }), 'Médico eliminado'), 'Eliminar'), 30) }] : [],
      onSave: (v) => S.guardar('medicos', Object.assign(m ? { id: m.id } : {}, v), { prefijo: 'M', seq: 'med', w: 1, mod: 'Configuración', label: (x) => x.nombre }) });
  }

  Z.views.configuracion = {
    title: 'Configuración',
    desc: 'Usuarios, roles y permisos, tarifario, médicos, parámetros y bitácora de auditoría',
    open(t) { tab = t; },
    render(root) {
      const s = S.s, P = s.params;
      root.innerHTML = `
        ${U.tabs('cfg', [{ id: 'usuarios', label: 'Usuarios', icon: 'users' }, { id: 'roles', label: 'Roles y permisos', icon: 'shield-check' }, { id: 'servicios', label: 'Tarifario', icon: 'tags' },
          { id: 'medicos', label: 'Médicos', icon: 'stethoscope' }, { id: 'params', label: 'Parámetros', icon: 'sliders-horizontal' }, { id: 'bitacora', label: 'Bitácora', icon: 'scroll-text' }].concat(Z.cfgExtra.tabList()), tab)}
        <div id="cfg-body"></div>`;
      const body = root.querySelector('#cfg-body');

      if (tab === 'usuarios') {
        body.innerHTML = U.card('Usuarios del sistema', U.table(['Usuario', 'Nombre', 'Rol', 'Correo', 'Contraseña de prueba', 'Estado', ''],
          s.usuarios.map(u => `<tr><td class="mono font-bold">${h(u.user)}${S.session.user === u.user ? ' <span class="text-[10px] text-blue-600">(usted)</span>' : ''}</td><td class="font-semibold">${h(u.nombre)}</td><td>${U.badge(s.roles[u.rol].label, 'indigo')}</td>
            <td class="text-xs">${h(u.correo || '—')}</td><td class="mono">${h(u.pass)}</td><td>${U.badge(u.activo ? 'Activo' : 'Inactivo')}</td>
            <td>${U.rowActions([{ act: 'toggle', id: u.user, icon: u.activo ? 'user-x' : 'user-check', title: u.activo ? 'Desactivar' : 'Activar' }, { act: 'euser', id: u.user, icon: 'pencil', label: 'Editar' }])}</td></tr>`)),
          { icon: 'users', flush: true, right: `<button class="btn-primary btn-sm" data-act="nuser">${U.icon('user-plus')} Nuevo usuario</button>` }) +
          `<p class="text-xs text-slate-500 mt-3">${U.icon('info', 'w-3.5 h-3.5 inline -mt-0.5')} Pruebe: cree un usuario, cierre sesión y entre con él. Si desactiva un usuario, no podrá iniciar sesión.</p>`;
      } else if (tab === 'roles') {
        const roles = Object.entries(s.roles), mods = Z.app.ALL.filter(i => i.id !== 'monitor');
        body.innerHTML = U.card('Matriz de permisos por rol (editable)', `<div class="table-wrap"><table class="ztable"><thead><tr><th>Módulo</th>${roles.map(([, r]) => `<th class="text-center">${h(r.label)}</th>`).join('')}</tr></thead>
          <tbody>${mods.map(m => `<tr><td class="font-semibold whitespace-nowrap">${U.icon(m.icon, 'w-4 h-4 inline text-slate-400 mr-1')} ${m.label} <span class="mono">${m.mod}</span></td>${roles.map(([k, r]) => `<td class="text-center">${r.mods === '*'
            ? `<span class="text-emerald-600" title="El administrador tiene todos los permisos">${U.icon('check', 'w-4 h-4 inline')}</span>`
            : `<input type="checkbox" class="accent-blue-600 w-4 h-4 cursor-pointer" data-perm="${k}:${m.id}" ${r.mods.includes(m.id) ? 'checked' : ''}>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          <p class="text-[11px] text-slate-500 p-4 border-t border-slate-100">Marque o desmarque y el menú de ese rol cambia al instante. En Zentra los permisos llegan al nivel de acción (ver, crear, editar, anular, aprobar).</p>`,
          { icon: 'shield-check', flush: true });
      } else if (tab === 'servicios') {
        body.innerHTML = U.card('Tarifario de servicios', U.table(['Código', 'Servicio', 'Área', { t: 'Precio USD', cls: 'num' }, { t: 'Precio Bs', cls: 'num' }, 'IVA', ''],
          s.servicios.map(x => `<tr><td class="mono">${x.id}</td><td class="font-semibold">${h(x.nombre)}</td><td>${U.badge(x.area, 'slate')}</td><td class="num font-bold">${F.usd(x.precio)}</td><td class="num text-slate-500">${F.bs(x.precio * P.tasaBCV)}</td>
            <td>${x.iva ? U.badge('Gravado', 'amber') : U.badge('Exento', 'green')}</td><td>${U.rowActions([{ act: 'eserv', id: x.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`)),
          { icon: 'tags', flush: true, right: `<button class="btn-primary btn-sm" data-act="nserv">${U.icon('plus')} Nuevo servicio</button>` });
      } else if (tab === 'medicos') {
        body.innerHTML = U.card('Médicos y consultorios', U.table(['Código', 'Nombre', 'Especialidad', 'Consultorio', { t: 'Citas hoy', cls: 'num' }, ''],
          s.medicos.map(m => `<tr><td class="mono">${m.id}</td><td class="font-semibold">${h(m.nombre)}</td><td>${h(m.esp)}</td><td>${h(m.cons)}</td><td class="num">${s.citas.filter(c => c.med === m.id && c.estado !== 'Cancelada').length}</td>
            <td>${U.rowActions([{ act: 'emed', id: m.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`)),
          { icon: 'stethoscope', flush: true, right: `<button class="btn-primary btn-sm" data-act="nmed">${U.icon('plus')} Nuevo médico</button>` });
      } else if (tab === 'params') {
        const fields = [{ k: 'tasaBCV', label: 'Tasa BCV del día (Bs por USD)', type: 'number', step: '0.01', min: 0.01, req: true, help: 'En Zentra se consulta automáticamente al BCV cada mañana.' },
          { k: 'ivaPct', label: 'IVA general (%)', type: 'number', step: '0.5', min: 0, req: true }, { k: 'igtfPct', label: 'IGTF sobre divisas (%)', type: 'number', step: '0.5', min: 0, req: true },
          { k: 'nextFactura', label: 'Próximo número de factura', type: 'number', min: 1, req: true, help: 'No puede retroceder.' },
          { k: 'razon', label: 'Razón social', req: true, span: true }, { k: 'rif', label: 'RIF', req: true }, { k: 'direccion', label: 'Dirección fiscal', req: true }];
        body.innerHTML = U.card('Parámetros del sistema', U.form(fields, Object.assign({}, P, { ivaPct: +(P.iva * 100).toFixed(2), igtfPct: +(P.igtf * 100).toFixed(2) })) +
          `<p data-err class="hidden mt-4 text-sm font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2"></p>
           <div class="flex justify-end mt-5"><button class="btn-primary" data-act="params">${U.icon('save')} Guardar parámetros</button></div>`, { icon: 'sliders-horizontal' });
        body._fields = fields;
      } else if (tab === 'bitacora') {
        const mods = [...new Set(s.bitacora.map(b => b.mod))].sort(), rows = s.bitacora.filter(b => !mod || b.mod === mod);
        body.innerHTML = U.card('Bitácora de auditoría <span class="text-slate-400 ml-1">' + s.bitacora.length + '</span>',
          `<div class="p-4 border-b border-slate-100 flex flex-wrap gap-3 items-center"><select id="bmod" class="input !w-auto">${U.options([{ v: '', l: 'Todos los módulos' }].concat(mods.map(m => ({ v: m, l: m }))), mod)}</select>
            <span class="text-[11px] text-slate-400 flex items-center gap-1">${U.icon('lock', 'w-3.5 h-3.5')} Registros inmutables: nadie, ni el administrador, puede editarlos ni borrarlos</span></div>` +
          U.table(['Fecha y hora', 'Usuario', 'Rol', 'Módulo', 'Acción', 'Referencia'],
            rows.map(b => `<tr><td class="whitespace-nowrap mono">${F.fechaHora(b.fecha)}</td><td class="font-semibold">${h(b.user)}</td><td class="text-xs">${h(b.rol)}</td><td>${U.badge(b.mod, 'slate')}</td><td>${h(b.accion)}</td><td class="mono">${h(b.ref)}</td></tr>`)),
          { icon: 'scroll-text', flush: true, right: `<button class="btn-ghost btn-sm" data-act="exp">${U.icon('download')} Exportar</button>` });
      } else { Z.cfgExtra.render(tab, body); }

      root.onchange = (e) => {
        if (e.target.id === 'bmod') { mod = e.target.value; Z.app.refresh(); }
        if (e.target.dataset.perm) { const [r, m] = e.target.dataset.perm.split(':'); S.togglePermiso(r, m); U.toast('Permiso de ' + s.roles[r].label + ' actualizado'); }
      };
      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        if (Z.cfgExtra.act(b, id)) return;
        ({
          nuser: () => usuario(null),
          euser: () => usuario(s.usuarios.find(u => u.user === id)),
          toggle: () => { const u = s.usuarios.find(x => x.user === id); U.run(() => S.guardarUsuario(Object.assign({}, u, { pass: '', activo: !u.activo }), u.user), u.activo ? 'Usuario desactivado' : 'Usuario activado'); },
          nserv: () => servicio(null), eserv: () => servicio(s.servicios.find(x => x.id === id)),
          nmed: () => medico(null), emed: () => medico(s.medicos.find(x => x.id === id)),
          params: () => {
            const bx = body.querySelector('[data-err]');
            try { const v = U.readForm(body, body._fields);
              S.setParams({ tasaBCV: v.tasaBCV, iva: v.ivaPct / 100, igtf: v.igtfPct / 100, nextFactura: v.nextFactura, razon: v.razon, rif: v.rif, direccion: v.direccion });
              U.toast('Parámetros guardados · las facturas nuevas los usan'); }
            catch (er) { if (!er.demo) throw er; bx.textContent = er.message; bx.classList.remove('hidden'); }
          },
          exp: () => U.soon('la bitácora se exporta firmada en PDF y Excel para auditoría')
        })[b.dataset.act]();
      };
    }
  };
})();
