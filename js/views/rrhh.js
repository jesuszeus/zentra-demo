/* RRHH y nómina (M19): trabajadores, nómina regular, bono compensatorio, pagos por servicios atendidos y archivo bancario. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'trab', verNomina = null;
  const ROLES = ['Médico', 'Enfermería', 'Imagenología', 'Farmacia', 'Administrativo', 'Limpieza'];

  function descargar(nombre, texto) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain' }));
    a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  }
  function ficha(e) {
    U.editar({ title: e ? 'Ficha de ' + e.nombre : 'Nuevo trabajador', icon: 'user-round', wide: true, okMsg: e ? 'Ficha actualizada' : 'Trabajador creado',
      fields: [{ k: 'nombre', label: 'Nombre completo', req: true, span: true }, { k: 'cedula', label: 'Cédula', req: true, ph: 'V-12345678' },
        { k: 'cargo', label: 'Cargo', req: true }, { k: 'depto', label: 'Departamento', req: true }, { k: 'rol', label: 'Función clínica / área', type: 'select', options: ROLES },
        { k: 'tipo', label: 'Tipo de pago', type: 'select', options: ['Nómina', 'Honorarios'] },
        { k: 'sueldo', label: 'Sueldo mensual (USD)', type: 'number', min: 0, step: '0.01', def: 0 }, { k: 'bono', label: 'Bono compensatorio mensual (USD)', type: 'number', min: 0, step: '0.01', def: 0 },
        { k: 'cuenta', label: 'Cuenta bancaria (20 dígitos)', req: true, span: true }, { k: 'ausencias', label: 'Ausencias del período (días)', type: 'number', min: 0, def: 0 }],
      data: e || { rol: 'Administrativo', tipo: 'Nómina', cuenta: '0105' }, onSave: (v) => S.guardarEmpleado(v, e && e.id) });
  }
  function dialogoNomina() {
    const t = new Date(), y = t.getFullYear(), m = String(t.getMonth() + 1).padStart(2, '0');
    U.editar({ title: 'Procesar nómina quincenal', icon: 'calculator', saveLabel: 'Calcular y contabilizar', okMsg: 'Nómina calculada y contabilizada',
      fields: [{ k: 'desde', label: 'Desde', type: 'date', req: true, def: y + '-' + m + '-01' }, { k: 'hasta', label: 'Hasta', type: 'date', req: true, def: y + '-' + m + '-15' }],
      foot: `<p class="text-[11px] text-slate-500 mt-3">Calcula sueldo, deducciones de ley (IVSS ${S.s.nominaParams.ivss} %, RPE ${S.s.nominaParams.rpe} %, FAOV ${S.s.nominaParams.faov} %) y suma los honorarios por servicios que cada persona atendió y que ya fueron facturados. Genera el asiento contable.</p>`,
      onSave: (v) => { verNomina = S.procesarNomina(v.desde, v.hasta).id; } });
  }
  const emp = (id) => S.emp(id) || { nombre: id, cedula: '' };

  Z.views.rrhh = {
    title: 'RRHH y nómina',
    desc: 'Personal, nómina, bono compensatorio y pago de servicios atendidos',
    render(root) {
      const s = S.s, E = s.empleados;
      const porLiq = s.comisiones.filter(c => c.estado === 'Por liquidar');
      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Trabajadores activos', E.filter(e => e.activo).length, 'users-round', 'blue', E.filter(e => e.tipo === 'Honorarios').length + ' por honorarios')}
          ${U.kpi('Servicios por liquidar', porLiq.length, 'stethoscope', 'amber', F.usd(porLiq.reduce((a, c) => a + c.monto, 0)) + ' pasan a la próxima nómina')}
          ${U.kpi('Nóminas procesadas', s.nominas.length, 'file-spreadsheet', 'emerald', s.nominas[0] ? 'Última: ' + s.nominas[0].id : 'Aún ninguna')}
          ${U.kpi('Bonos compensatorios', s.bonos.length, 'badge-dollar-sign', 'indigo', 'Tasa BCV hoy: ' + s.params.tasaBCV)}
        </div>
        ${U.tabs('rh', [{ id: 'trab', label: 'Trabajadores', icon: 'users' }, { id: 'serv', label: 'Servicios atendidos', icon: 'stethoscope' }, { id: 'nom', label: 'Nómina', icon: 'calculator' }, { id: 'bono', label: 'Bono compensatorio', icon: 'badge-dollar-sign' }], tab)}
        <div id="rh-body"></div>`;
      const body = root.querySelector('#rh-body');

      if (tab === 'trab') {
        body.innerHTML = U.card('Personal', U.table(['Ficha', 'Nombre', 'Cargo', 'Función', 'Pago', { t: 'Sueldo / mes', cls: 'num' }, { t: 'Bono / mes', cls: 'num' }, 'Usuario', ''],
          E.map(e => `<tr><td class="mono">${e.id}</td><td class="font-semibold">${h(e.nombre)}<div class="mono">${h(e.cedula)}</div></td><td>${h(e.cargo)}<div class="text-xs text-slate-400">${h(e.depto)}</div></td>
            <td>${U.badge(e.rol, 'blue')}</td><td>${U.badge(e.tipo, e.tipo === 'Nómina' ? 'green' : 'violet')}</td><td class="num">${e.tipo === 'Nómina' ? F.usd(e.sueldo) : '—'}</td><td class="num">${e.bono ? F.usd(e.bono) : '—'}</td>
            <td class="text-xs">${h(e.user || '—')}</td><td>${U.rowActions([{ act: 'edit', id: e.id, icon: 'pencil', title: 'Editar' }])}</td></tr>`)),
          { icon: 'users', flush: true, right: `<button class="btn-primary btn-sm" data-act="nuevo">${U.icon('plus')} Nuevo trabajador</button>` });
      } else if (tab === 'serv') {
        body.innerHTML = `<div class="callout mb-4 text-sm bg-blue-50 border border-blue-200 text-blue-900 rounded-xl p-3">${U.icon('info', 'w-4 h-4 inline')} Quien atiende al paciente (consulta, enfermería, rayos X…) queda asociado al cargo en el momento de la atención, no al imprimir la factura. Al facturar, su parte se acumula aquí y se paga con la nómina.</div>` +
          U.card('Servicios facturados con personal que los atendió', U.table(['Código', 'Fecha', 'Factura', 'Servicio', 'Atendió', { t: 'Base', cls: 'num' }, { t: '%', cls: 'num' }, { t: 'A pagar', cls: 'num' }, 'Estado'],
            s.comisiones.map(c => `<tr><td class="mono">${c.id}</td><td>${F.fecha(c.fecha)}</td><td class="mono">${c.factura}</td><td>${h(c.serv)}</td><td class="font-semibold">${h(emp(c.emp).nombre)}</td>
              <td class="num">${F.usd(c.base)}</td><td class="num">${c.pct} %</td><td class="num font-bold">${F.usd(c.monto)}</td>
              <td>${U.badge(c.estado + (c.nomina ? ' · ' + c.nomina : ''), c.estado === 'Por liquidar' ? 'amber' : c.estado === 'Liquidada' ? 'green' : 'slate')}</td></tr>`),
            'Aún no hay servicios facturados con personal asignado. Cargue una consulta de enfermería a un paciente y facture.'), { icon: 'stethoscope', flush: true });
      } else if (tab === 'nom') {
        const n = s.nominas.find(x => x.id === verNomina) || s.nominas[0];
        body.innerHTML = U.card('Nóminas procesadas', U.table(['Nómina', 'Período', { t: 'Bruto', cls: 'num' }, { t: 'Deducciones', cls: 'num' }, { t: 'Honorarios', cls: 'num' }, { t: 'Neto', cls: 'num' }, 'Asiento', ''],
          s.nominas.map(x => `<tr><td class="mono">${x.id}</td><td>${x.desde} → ${x.hasta}</td><td class="num">${F.usd(x.totales.bruto)}</td><td class="num">${F.usd(x.totales.ded)}</td><td class="num">${F.usd(x.totales.hon)}</td><td class="num font-bold">${F.usd(x.totales.neto)}</td><td class="mono">${x.asiento}</td>
            <td>${U.rowActions([{ act: 'ver', id: x.id, icon: 'eye', title: 'Ver detalle' }, { act: 'txt', id: x.id, icon: 'download', label: 'Archivo bancario', cls: 'btn-soft' }])}</td></tr>`), 'Aún no hay nóminas'),
          { icon: 'calculator', flush: true, right: `<button class="btn-primary btn-sm" data-act="procesar">${U.icon('play')} Procesar quincena</button>` }) +
          (n ? '<div class="h-6"></div>' + U.card('Detalle ' + n.id, U.table(['Trabajador', { t: 'Sueldo', cls: 'num' }, { t: 'Ausencias', cls: 'num' }, { t: 'IVSS', cls: 'num' }, { t: 'RPE', cls: 'num' }, { t: 'FAOV', cls: 'num' }, { t: 'Honorarios', cls: 'num' }, { t: 'Neto', cls: 'num' }],
            n.filas.map(f => `<tr><td class="font-semibold">${h(emp(f.emp).nombre)}<div class="mono">${f.emp}</div></td><td class="num">${F.usd(f.sueldo)}</td><td class="num">${f.descAus ? '− ' + F.usd(f.descAus) : '—'}</td><td class="num">${F.usd(f.ded.ivss)}</td><td class="num">${F.usd(f.ded.rpe)}</td><td class="num">${F.usd(f.ded.faov)}</td>
              <td class="num">${f.hon ? F.usd(f.hon) + ' <span class="text-xs text-slate-400">(' + f.nHon + ')</span>' : '—'}</td><td class="num font-bold">${F.usd(f.neto)}</td></tr>`)), { icon: 'list', flush: true }) : '');
      } else {
        body.innerHTML = U.card('Bono compensatorio (pagos anexos)', U.table(['Bono', 'Fecha', { t: 'Tasa BCV', cls: 'num' }, { t: 'Trabajadores', cls: 'num' }, { t: 'Total USD', cls: 'num' }, { t: 'Total Bs', cls: 'num' }, 'Asiento', ''],
          s.bonos.map(b => `<tr><td class="mono">${b.id}</td><td>${F.fechaHora(b.fecha)}</td><td class="num">${b.tasa}</td><td class="num">${b.filas.length}</td><td class="num">${F.usd(b.totalUsd)}</td><td class="num font-bold">${F.bs(b.totalBs)}</td><td class="mono">${b.asiento}</td>
            <td>${U.rowActions([{ act: 'txtb', id: b.id, icon: 'download', label: 'Archivo bancario', cls: 'btn-soft' }])}</td></tr>`), 'Aún no hay bonos calculados'),
          { icon: 'badge-dollar-sign', flush: true, right: `<button class="btn-primary btn-sm" data-act="bono">${U.icon('play')} Calcular bono de la quincena</button>` }) +
          '<p class="text-xs text-slate-500 mt-3">Hoy la gerencia de RRHH calcula este bono a mano en una hoja de cálculo. Aquí sale automático: mitad del bono mensual, menos la parte proporcional de los días de ausencia, convertido a bolívares con la tasa BCV del día.</p>';
      }

      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id;
        ({
          nuevo: () => ficha(null), edit: () => ficha(S.emp(id)), procesar: () => dialogoNomina(),
          ver: () => { verNomina = id; Z.app.refresh(); },
          txt: () => descargar('NOMINA_' + id + '.TXT', S.archivoBanco('nomina', id)),
          txtb: () => descargar('BONOCOMP_' + id + '.TXT', S.archivoBanco('bono', id)),
          bono: () => U.run(() => S.procesarBono(), 'Bono calculado y contabilizado')
        })[b.dataset.act]();
      };
    }
  };
})();
