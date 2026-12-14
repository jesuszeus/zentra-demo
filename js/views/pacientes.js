/* Pacientes y cuentas de ingreso (M04): alta, edición, baja, cargos y corrección de cargos. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let sel = null, q = '';

  const SEGUROS = ['Particular', 'Seguros Horizonte', 'Seguros Lago (ficticio)', 'Mapfre Salud (ficticio)'];
  const CAMPOS = [
    { k: 'cedula', label: 'Cédula / pasaporte', req: true, ph: 'V-12345678' },
    { k: 'nac', label: 'Fecha de nacimiento', type: 'date' },
    { k: 'nombre', label: 'Nombre completo', req: true, span: true, ph: 'Nombres y apellidos' },
    { k: 'sexo', label: 'Sexo', type: 'select', options: [{ v: 'F', l: 'Femenino' }, { v: 'M', l: 'Masculino' }] },
    { k: 'sangre', label: 'Grupo sanguíneo', type: 'select', options: ['', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] },
    { k: 'tel', label: 'Teléfono', ph: '0414-0000000' },
    { k: 'correo', label: 'Correo', type: 'email', ph: 'paciente@correo.com' },
    { k: 'rif', label: 'RIF (datos fiscales)', ph: 'V-12345678-0' }, { k: 'dirFiscal', label: 'Dirección fiscal', ph: 'Para la factura' },
    { k: 'seguro', label: 'Seguro / pagador', type: 'select', options: () => S.s.seguros.map(x => x.nombre) },
    { k: 'alergiasTxt', label: 'Alergias', ph: 'Separadas por coma' },
    { k: 'antecedentesTxt', label: 'Antecedentes', span: true, ph: 'Separados por coma' }
  ];
  const lista = (t) => t ? t.split(',').map(x => x.trim()).filter(Boolean) : [];

  Z.acc = Z.acc || {};
  Z.acc.nuevoPaciente = function (onDone) {
    U.editar({ title: 'Registrar paciente', icon: 'user-plus', fields: CAMPOS, data: { nac: '1990-01-15', seguro: 'Particular' }, saveLabel: 'Registrar', okMsg: 'Paciente registrado',
      foot: '<p class="text-[11px] text-slate-400 mt-4">Zentra valida duplicados por cédula antes de crear el expediente.</p>',
      onSave: (v) => { const p = S.registrarPaciente(Object.assign(v, { alergias: lista(v.alergiasTxt), antecedentes: lista(v.antecedentesTxt) })); if (onDone) onDone(p); } });
  };
  Z.acc.editarPaciente = function (id) {
    const p = S.pac(id);
    U.editar({ title: 'Editar ficha · ' + p.id, fields: CAMPOS, data: Object.assign({}, p, { alergiasTxt: p.alergias.join(', '), antecedentesTxt: p.antecedentes.join(', ') }),
      extra: [{ label: 'Eliminar', icon: 'trash-2', onClick: () => { setTimeout(() => U.confirm('Eliminar paciente', 'Se elimina ' + h(p.nombre) + '. Solo es posible si no tiene cuentas, citas ni facturas.', () => U.run(() => { S.eliminarPaciente(id); sel = null; }, 'Paciente eliminado'), 'Eliminar'), 30); } }],
      onSave: (v) => S.editarPaciente(id, { cedula: v.cedula, nombre: v.nombre, nac: v.nac, sexo: v.sexo, sangre: v.sangre, tel: v.tel, correo: v.correo, rif: v.rif, dirFiscal: v.dirFiscal, seguro: v.seguro, alergias: lista(v.alergiasTxt), antecedentes: lista(v.antecedentesTxt) }) });
  };

  Z.acc.cargo = function (cuentaId) {
    const c = S.cuenta(cuentaId);
    U.modal({
      title: 'Cargar a la cuenta ' + c.id, icon: 'plus-circle',
      body: `${U.tabs('cg', [{ id: 'I', label: 'Insumo o medicamento', icon: 'pill' }, { id: 'S', label: 'Servicio', icon: 'stethoscope' }], 'I')}
        <div class="pt-4 space-y-4" data-pane="I">
          ${U.field('Producto', `<select id="cg-prod" class="input">${S.s.productos.filter(p => p.cat !== 'Alimentos').map(p => `<option value="${p.id}">${h(p.nombre)} · ${F.usd(p.precio)} · disp. ${S.stock(p.id, 'FAR')}</option>`).join('')}</select>`)}
          <div class="grid grid-cols-2 gap-4">${U.field('Cantidad', '<input id="cg-qi" type="number" min="1" value="2" class="input">')}
          ${U.field('Despacha', `<select id="cg-alm" class="input">${U.options(S.s.almacenes.filter(a => a.id !== 'COC').map(a => ({ v: a.id, l: a.nombre })), 'FAR')}</select>`)}</div>
          <p class="text-[11px] text-slate-500 bg-slate-50 rounded-lg p-2.5">${U.icon('info', 'w-3.5 h-3.5 inline -mt-0.5')} Al cargar, Zentra descuenta el lote que vence primero (FEFO) y deja el movimiento en el kardex.</p>
        </div>
        <div class="pt-4 space-y-4 hidden" data-pane="S">
          ${U.field('Servicio', `<select id="cg-serv" class="input">${S.s.servicios.map(s => `<option value="${s.id}">${h(s.nombre)} · ${F.usd(s.precio)}${s.iva ? ' · IVA' : ''}</option>`).join('')}</select>`)}
          ${U.field('Cantidad', '<input id="cg-qs" type="number" min="1" value="1" class="input">')}
          <div id="cg-ejec-box">${U.field('Personal que atendió al paciente', '<select id="cg-ejec" class="input"></select>')}<p class="text-[11px] text-slate-500 mt-1">Se registra al atender, no al facturar: de aquí sale el pago en nómina del personal.</p></div>
        </div>`,
      onOpen(b) {
        const pintarEjec = () => {
          const sid = b.querySelector('#cg-serv').value, lista = Z.ejecutores ? Z.ejecutores(sid) : [], box = b.querySelector('#cg-ejec-box');
          box.classList.toggle('hidden', !lista.length);
          b.querySelector('#cg-ejec').innerHTML = '<option value="">— Sin asignar —</option>' + U.options(lista.map(x => ({ v: x.id, l: x.nombre + ' · ' + x.cargo })), Z.ejecutorDefault(sid));
        };
        b.querySelector('#cg-serv').addEventListener('change', pintarEjec); pintarEjec();
        b.addEventListener('click', (e) => {
          const t = e.target.closest('[data-tab]'); if (!t) return;
          const id = t.dataset.tab.split(':')[1];
          b.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('active', x === t));
          b.querySelectorAll('[data-pane]').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== id));
        });
      },
      actions: [{ label: 'Cancelar' }, { label: 'Cargar', primary: true, icon: 'check', onClick: (b) => {
        const insumo = !b.querySelector('[data-pane="I"]').classList.contains('hidden');
        const r = insumo
          ? U.run(() => { S.cargarInsumo(c.id, b.querySelector('#cg-prod').value, b.querySelector('#cg-qi').value, b.querySelector('#cg-alm').value); return 1; }, 'Insumo cargado y descontado del inventario')
          : U.run(() => { S.cargarServicio(c.id, b.querySelector('#cg-serv').value, b.querySelector('#cg-qs').value, false, b.querySelector('#cg-ejec').value || null); return 1; }, 'Servicio cargado');
        if (!r) return false;
      } }]
    });
  };

  /* Revisión antes de facturar: cargos, descuento y pagador */
  Z.acc.facturar = function (cuentaId) {
    const c = S.cuenta(cuentaId), p = S.pac(c.pac);
    const resumen = (d) => { const t = S.totales(c.items, d); return `
      <div class="flex justify-between"><span>Subtotal</span><b>${F.usd(t.subtotal)}</b></div>
      ${t.descMonto ? `<div class="flex justify-between text-emerald-700"><span>Descuento ${d} %</span><b>− ${F.usd(t.descMonto)}</b></div>` : ''}
      <div class="flex justify-between"><span>IVA ${Math.round(S.s.params.iva * 100)} % sobre ${F.usd(t.base)} gravado</span><b>${F.usd(t.ivaMonto)}</b></div>
      <div class="flex justify-between border-t border-blue-100 pt-1.5 text-base"><span class="font-black">Total</span><b>${F.usd(t.total)} <span class="text-xs text-slate-500 font-semibold">≈ ${F.bs(t.total * S.s.params.tasaBCV)}</span></b></div>`; };
    U.editar({
      title: 'Revisar y facturar ' + c.id, icon: 'receipt', wide: true, saveLabel: 'Emitir factura', saveIcon: 'printer', okMsg: 'Factura emitida',
      intro: `<p class="text-sm mb-3"><b>${h(p.nombre)}</b> · ${h(p.cedula)} · ${h(p.seguro)}</p>
        ${U.table(['Concepto', { t: 'Cant.', cls: 'num' }, { t: 'Precio', cls: 'num' }, { t: 'Total', cls: 'num' }], c.items.map(i => `<tr><td>${h(i.desc)}${i.iva ? ' <span class="text-[10px] text-amber-600 font-bold">IVA</span>' : ''}</td><td class="num">${i.qty}</td><td class="num">${F.usd(i.precio)}</td><td class="num">${F.usd(i.qty * i.precio)}</td></tr>`))}<div class="h-4"></div>`,
      fields: [{ k: 'descuento', label: 'Descuento (%)', type: 'number', min: 0, step: '1', def: 0 },
               { k: 'pagador', label: 'Pagador', type: 'select', options: ['Paciente', p.seguro !== 'Particular' ? p.seguro : null].filter(Boolean) }],
      foot: `<div class="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-sm space-y-1.5" id="fx-res">${resumen(0)}</div>`,
      onOpen(b) { b.querySelector('#f-descuento').addEventListener('input', (e) => { b.querySelector('#fx-res').innerHTML = resumen(Math.min(100, Math.max(0, +e.target.value || 0))); }); },
      onSave: (v) => {
        if (v.descuento > 100) S.err('El descuento no puede superar 100 %');
        const f = S.facturar(cuentaId, { descuento: v.descuento || 0, pagador: v.pagador });
        Z.views.facturacion.focus = f.id; Z.app.go('facturacion'); setTimeout(() => Z.acc.emitirFiscal(f.id), 80);
      }
    });
  };

  function cuentaHtml(c) {
    const t = S.totales(c.items), abierta = c.estado === 'Abierta';
    return `<div class="space-y-3">
      <div class="flex flex-wrap items-center gap-2"><span class="mono">${c.id}</span>${U.badge(c.tipo, 'cyan')}${U.badge(c.estado)}<span class="text-[11px] text-slate-400 ml-auto">Abierta ${F.fecha(c.abierta)}</span></div>
      ${U.table(['Concepto', { t: 'Cant.', cls: 'num' }, { t: 'Precio', cls: 'num' }, { t: 'Total', cls: 'num' }, ''],
        c.items.map((i, ix) => `<tr><td>${i.t === 'I' ? U.icon('pill', 'w-3.5 h-3.5 inline text-violet-500 mr-1') : U.icon('stethoscope', 'w-3.5 h-3.5 inline text-blue-500 mr-1')}${h(i.desc)}${i.iva ? ' <span class="text-[10px] text-amber-600 font-bold">IVA</span>' : ''}${i.fase ? ' <span class="text-[10px] text-indigo-600 font-bold">' + h(i.fase) + '</span>' : ''}${i.ejecutor && S.emp ? `<div class="text-[11px] text-emerald-700 font-semibold">Atendió: ${h((S.emp(i.ejecutor) || {}).nombre || i.ejecutor)}</div>` : ''}${i.lotes ? `<div class="mono">Lote ${i.lotes.map(l => h(l.lote)).join(', ')}</div>` : ''}</td><td class="num">${i.qty}</td><td class="num">${F.usd(i.precio)}</td><td class="num font-semibold">${F.usd(i.qty * i.precio)}</td>
          <td class="text-right">${abierta ? `<button class="btn-ghost btn-sm" data-act="quitar" data-id="${c.id}" data-ix="${ix}" title="Quitar cargo">${U.icon('x')}</button>` : ''}</td></tr>`), 'Sin cargos todavía')}
      ${(c.anticipos || []).length ? `<div class="text-xs rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2">Anticipos recibidos: ${c.anticipos.map(a => F.usd(a.monto) + ' (' + h(a.medio) + ')').join(', ')} · saldo estimado <b>${F.usd(Math.max(0, t.total - c.anticipos.reduce((x, a) => x + a.monto, 0)))}</b></div>` : ''}${c.estado === 'Cerrada' ? `<p class="text-xs text-slate-500">Cuenta cerrada sin cargos${c.devuelto ? ' · anticipos devueltos ' + F.usd(c.devuelto) : ''}.</p>` : ''}
      <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div class="text-sm"><span class="text-slate-500">Total estimado</span> <b class="text-lg text-slate-900 ml-1">${F.usd(t.total)}</b> <span class="text-xs text-slate-400">≈ ${F.bs(t.total * S.s.params.tasaBCV)}</span></div>
        ${abierta ? `<div class="flex flex-wrap gap-2"><button class="btn-ghost btn-sm" data-act="cerrarcta" data-id="${c.id}">${U.icon('lock')} Cerrar</button><button class="btn-ghost btn-sm" data-act="anticipo" data-id="${c.id}">${U.icon('hand-coins')} Anticipo</button><button class="btn-soft btn-sm" data-act="cargo" data-id="${c.id}">${U.icon('plus')} Cargar</button>
          ${Z.app.can('facturacion') ? `<button class="btn-primary btn-sm" data-act="facturar" data-id="${c.id}" ${c.items.length ? '' : 'disabled'}>${U.icon('receipt')} Facturar</button>` : ''}</div>` : `<a class="link text-sm" href="#/facturacion">Ver factura ${h(c.factura || '')} →</a>`}
      </div></div>`;
  }

  Z.views.pacientes = {
    title: 'Pacientes y cuentas',
    desc: 'Maestro de pacientes, cuentas de ingreso y cargos',
    select(id) { sel = id; },
    render(root) {
      const s = S.s;
      if (!sel || !S.pac(sel)) sel = s.pacientes[0] && s.pacientes[0].id;
      const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const filtrados = s.pacientes.filter(x => !q || norm(x.nombre + ' ' + x.cedula + ' ' + x.id).includes(norm(q)));
      const p = S.pac(sel);
      const cuentas = p ? s.cuentas.filter(c => c.pac === p.id) : [], cama = p && s.camas.find(c => c.pac === p.id);

      root.innerHTML = `
      <div class="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        ${U.card('Pacientes <span class="text-slate-400 font-bold ml-1">' + s.pacientes.length + '</span>', `
          <div class="p-4 border-b border-slate-100"><div class="relative"><input id="pq" class="input pl-9" placeholder="Buscar por nombre o cédula…" value="${h(q)}">
          <span class="absolute left-3 top-3 text-slate-400">${U.icon('search')}</span></div></div>
          <ul class="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
            ${filtrados.map(x => { const ab = S.cuentaAbiertaDe(x.id); return `<li><button class="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-50 ${x.id === sel ? 'bg-blue-50/70' : ''}" data-act="sel" data-id="${x.id}">
              <div class="avatar !w-9 !h-9 !text-xs">${h(x.nombre.split(' ').map(n => n[0]).slice(0, 2).join(''))}</div>
              <div class="min-w-0 flex-1"><p class="text-sm font-bold text-slate-800 truncate">${h(x.nombre)}</p><p class="mono">${h(x.cedula)} · ${h(x.id)}</p></div>
              ${ab ? U.badge('Cuenta', 'blue') : ''}</button></li>`; }).join('') || '<li class="p-6 text-center text-sm text-slate-400">Sin resultados</li>'}
          </ul>`, { icon: 'users', flush: true, cls: 'xl:col-span-2', right: `<button class="btn-primary btn-sm" data-act="nuevo">${U.icon('user-plus')} Registrar</button>` })}

        <div class="xl:col-span-3 space-y-6 min-w-0">
          ${!p ? U.card('', '<p class="text-center text-sm text-slate-400 py-8">No hay pacientes. Registre uno.</p>') : U.card('Ficha del paciente', `
            <div class="flex flex-wrap items-start gap-4">
              <div class="avatar !w-14 !h-14 !text-lg">${h(p.nombre.split(' ').map(n => n[0]).slice(0, 2).join(''))}</div>
              <div class="flex-1 min-w-[200px]"><p class="text-lg font-black text-slate-900">${h(p.nombre)}</p>
                <p class="text-sm text-slate-500">${h(p.cedula)} · ${F.edad(p.nac) || 'edad sin registrar'} · ${p.sexo === 'F' ? 'Femenino' : 'Masculino'} · Grupo ${h(p.sangre || '—')}</p>
                <div class="flex flex-wrap gap-1.5 mt-2">${p.alergias.length ? p.alergias.map(a => U.badge('Alergia: ' + a, 'red')).join('') : U.badge('Sin alergias conocidas', 'green')}${cama ? U.badge('Cama ' + cama.id, 'blue') : ''}</div>
              </div>
              <div class="flex flex-wrap gap-2">
                <button class="btn-ghost btn-sm" data-act="editar" data-id="${p.id}">${U.icon('pencil')} Editar</button>
                ${Z.app.can('hce') ? `<a class="btn-ghost btn-sm" href="#/hce" data-act="hce" data-id="${p.id}">${U.icon('file-heart')} Historia</a>` : ''}
                ${Z.app.can('citas') ? `<button class="btn-ghost btn-sm" data-act="cita" data-id="${p.id}">${U.icon('calendar-plus')} Cita</button>` : ''}
                ${!S.cuentaAbiertaDe(p.id) ? `<button class="btn-soft btn-sm" data-act="abrir" data-id="${p.id}">${U.icon('folder-plus')} Abrir cuenta</button>` : ''}
              </div>
            </div>
            <dl class="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 text-sm">
              <div><dt class="field-label">Teléfono</dt><dd>${h(p.tel || '—')}</dd></div>
              <div><dt class="field-label">Pagador</dt><dd>${h(p.seguro)}</dd></div>
              <div><dt class="field-label">Correo</dt><dd class="truncate">${h(p.correo || '—')}</dd></div>
              <div><dt class="field-label">Datos fiscales</dt><dd class="truncate">${h(p.rif || '—')}<span class="block text-[11px] text-slate-400">${h(p.dirFiscal || '')}</span></dd></div>
              <div><dt class="field-label">Antecedentes</dt><dd>${h(p.antecedentes.join(', ') || '—')}</dd></div>
            </dl>`, { icon: 'id-card' })}

          ${p ? U.card('Cuentas de ingreso', cuentas.length ? cuentas.map(cuentaHtml).join('<hr class="my-5 border-slate-100">') :
            `<div class="text-center py-6 text-sm text-slate-500">${U.icon('wallet', 'w-8 h-8 mx-auto text-slate-300 mb-2')}Este paciente no tiene cuentas.<br>Se abre una al pasar a consulta, ingresarlo a cama o programar cirugía, o con "Abrir cuenta".</div>`, { icon: 'wallet' }) : ''}
        </div>
      </div>`;

      const pq = root.querySelector('#pq');
      pq.addEventListener('input', () => { q = pq.value; const pos = pq.selectionStart; Z.app.refresh(); const n = document.getElementById('pq'); n.focus(); n.setSelectionRange(pos, pos); });
      root.onclick = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const id = b.dataset.id;
        ({
          sel: () => { sel = id; Z.app.refresh(); },
          nuevo: () => Z.acc.nuevoPaciente((np) => { sel = np.id; q = ''; }),
          editar: () => Z.acc.editarPaciente(id),
          cita: () => Z.acc.agendar(null, null, id),
          abrir: () => U.editar({ title: 'Abrir cuenta', icon: 'folder-plus', saveLabel: 'Abrir', okMsg: 'Cuenta abierta',
            fields: [{ k: 'tipo', label: 'Tipo de atención', type: 'select', options: ['Ambulatoria', 'Emergencia', 'Consulta', 'Imagenología', 'Laboratorio'], span: true }],
            onSave: (v) => { const c = S.abrirCuenta(id, v.tipo); S.tx('Cuenta ' + c.tipo.toLowerCase() + ' abierta', ['Cuentas', 'Bitácora'], c.id); S.emit(); } }),
          cargo: () => Z.acc.cargo(id),
          anticipo: () => U.editar({ title: 'Anticipo a la cuenta ' + id, icon: 'hand-coins', saveLabel: 'Registrar anticipo', okMsg: 'Anticipo registrado · se descontará al facturar',
            fields: [{ k: 'm', label: 'Monto (USD)', type: 'number', min: 0.01, step: '0.01', req: true }, { k: 'medio', label: 'Medio', type: 'select', options: ['Efectivo USD', 'Zelle', 'Transferencia Bs', 'Punto de venta Bs'] }], data: { m: 50 },
            onSave: (v) => S.registrarAnticipo(id, v.m, v.medio) }),
          cerrarcta: () => U.confirm('Cerrar cuenta ' + id, 'Solo se pueden cerrar cuentas sin cargos. Si tiene anticipos, se devuelven al paciente.', () => U.run(() => S.cerrarCuenta(id), (dev) => dev ? 'Cuenta cerrada · devolver ' + F.usd(dev) + ' al paciente' : 'Cuenta cerrada'), 'Cerrar cuenta'),
          quitar: () => { const c = S.cuenta(id), it = c.items[+b.dataset.ix];
            U.confirm('Quitar cargo', 'Se quita <b>' + h(it.desc) + ' × ' + it.qty + '</b> de la cuenta ' + c.id + (it.t === 'I' ? '. Las unidades vuelven a su lote en el inventario y el kardex registra la devolución.' : '.'), () => U.run(() => S.quitarCargo(id, +b.dataset.ix), 'Cargo quitado'), 'Quitar'); },
          facturar: () => Z.acc.facturar(id),
          hce: () => { Z.views.hce.select(id); }
        })[b.dataset.act]();
      };
    }
  };
})();
