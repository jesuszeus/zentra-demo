/* Zentra · Demo — acciones de los módulos nuevos y enganches con facturación y compras.
   Extiende Z.store sin reescribir store.js: envuelve cargarServicio, facturar, anularFactura y recibirOC. */
(function () {
  const S = Z.store;
  const pad = (n, w) => String(n).padStart(w, '0');
  const now = () => new Date().toISOString();
  const hoy = () => now().slice(0, 10);
  const r2 = (n) => Math.round((+n || 0) * 100) / 100;

  /* ---------- Utilidades ---------- */
  Z.ctaNombre = function (cod) {
    const e = Z.PUC.find(x => x.cod === cod); if (e) return e.nombre;
    const g = cod.split('-').slice(0, 3).join('-'), base = Z.PUC.find(x => x.cod === g);
    const aux = cod.split('-')[3];
    if (g === '1-2-01') return 'CxC paciente · cuenta ' + (aux || '');
    if (g === '2-1-03') { const emp = S.s.empleados.find(x => x.id.slice(2) === aux); return 'Por pagar a ' + (emp ? emp.nombre : 'personal ' + aux); }
    if (g === '2-1-01') return 'Proveedor ' + (aux || '');
    return base ? base.nombre : cod;
  };
  S.emp = (id) => S.s.empleados.find(e => e.id === id);
  S.empDeUsuario = () => { const u = S.usuario(); return u ? S.s.empleados.find(e => e.user === u.user) : null; };
  Z.ejecutores = (servId) => {
    const c = Z.COMISIONES[servId]; if (!c) return [];
    return S.s.empleados.filter(e => e.activo && e.rol === c.rol);
  };
  Z.ejecutorDefault = (servId) => {
    const c = Z.COMISIONES[servId]; if (!c) return null;
    const mio = S.empDeUsuario();
    return mio && mio.rol === c.rol ? mio.id : null;
  };

  /* Asiento contable con partida doble obligatoria */
  S._asiento = function (origen, doc, desc, lineas) {
    lineas = lineas.map(l => ({ cuenta: l.cuenta, debe: r2(l.debe), haber: r2(l.haber) })).filter(l => l.debe || l.haber);
    const D = r2(lineas.reduce((a, l) => a + l.debe, 0)), H = r2(lineas.reduce((a, l) => a + l.haber, 0));
    if (!lineas.length) S.err('El asiento no tiene líneas');
    if (Math.abs(D - H) > 0.01) S.err('El asiento no cuadra: Debe ' + D.toFixed(2) + ' ≠ Haber ' + H.toFixed(2));
    const a = { id: ++S.s.seq.asi, fecha: hoy(), origen, doc, desc, user: S.user(), lineas };
    S.s.asientos.unshift(a);
    S.audit('Contabilidad', 'Asiento ' + a.id + ' (' + origen + ') · ' + desc, doc);
    return a;
  };
  S.asientoManual = function (v) {
    if (!v.debe || !v.haber) S.err('Seleccione la cuenta del debe y la del haber');
    if (v.debe === v.haber) S.err('Debe y haber no pueden ser la misma cuenta');
    if (!(v.monto > 0)) S.err('Monto inválido');
    const a = S._asiento('MN', 'MANUAL', v.desc || 'Asiento manual', [{ cuenta: v.debe, debe: v.monto, haber: 0 }, { cuenta: v.haber, debe: 0, haber: v.monto }]);
    S.tx('Asiento manual ' + a.id, ['Contabilidad', 'Bitácora'], String(a.id)); S.emit(); return a;
  };

  /* ---------- Facturación: quién atendió al paciente queda en el cargo ---------- */
  const _cargar = S.cargarServicio;
  S.cargarServicio = function (cuentaId, servId, qty, silent, ejecutor) {
    _cargar.call(S, cuentaId, servId, qty, silent);
    const c = S.cuenta(cuentaId), it = c.items[c.items.length - 1];
    if (Z.COMISIONES[servId]) {
      it.ejecutor = ejecutor || Z.ejecutorDefault(servId) || null;
      if (it.ejecutor) {
        S.audit('Pacientes', 'Atendió: ' + S.emp(it.ejecutor).nombre + ' · ' + it.desc, c.id);
        if (!silent) S.tx('Servicio atribuido a ' + S.emp(it.ejecutor).nombre, ['Cuentas', 'RRHH y nómina', 'Bitácora'], c.id);
      }
    }
  };

  const _facturar = S.facturar;
  S.facturar = function (cuentaId, opts) {
    const c = S.cuenta(cuentaId), items = c ? c.items.slice() : [];
    const f = _facturar.call(S, cuentaId, opts);
    const k = 1 - (f.descPct || 0) / 100;
    const coms = [];
    items.filter(i => i.t === 'S' && Z.COMISIONES[i.ref] && i.ejecutor).forEach(i => {
      const monto = r2(i.qty * i.precio * k * Z.COMISIONES[i.ref].pct / 100);
      coms.push({ id: 'HP-' + pad(++S.s.seq.com, 4), fecha: hoy(), factura: f.id, emp: i.ejecutor, serv: i.desc, base: r2(i.qty * i.precio * k), pct: Z.COMISIONES[i.ref].pct, monto, estado: 'Por liquidar' });
    });
    S.s.comisiones.unshift.apply(S.s.comisiones, coms);
    const sinEjecutor = items.filter(i => i.t === 'S' && Z.COMISIONES[i.ref] && !i.ejecutor).length;
    if (sinEjecutor) S.notificar('Servicios sin personal asignado', 'La factura ' + f.id + ' tiene ' + sinEjecutor + ' servicio(s) sin quien lo atendió; no generan pago en nómina.', 'user-x', 'rrhh');

    /* Asiento: CxC del paciente contra ingreso de la clínica, honorarios del personal e IVA */
    const honor = r2(coms.reduce((a, x) => a + x.monto, 0));
    const neto = r2(f.total - f.ivaMonto);
    const lineas = [{ cuenta: '1-2-01-' + (f.cuenta || '').replace(/\D/g, ''), debe: f.total, haber: 0 }, { cuenta: '4-1-01', debe: 0, haber: r2(neto - honor) }];
    const porEmp = {}; coms.forEach(x => { porEmp[x.emp] = (porEmp[x.emp] || 0) + x.monto; });
    Object.keys(porEmp).forEach(id => lineas.push({ cuenta: '2-1-03-' + id.slice(2), debe: 0, haber: porEmp[id] }));
    if (f.ivaMonto) lineas.push({ cuenta: '2-2-01', debe: 0, haber: f.ivaMonto });
    const a = S._asiento('FA', f.id, 'Factura ' + f.id + ' · ' + S.pac(f.pac).nombre, lineas);
    f.asiento = a.id;
    S.tx('Factura ' + f.id + ' contabilizada (asiento ' + a.id + ')' + (coms.length ? ' y ' + coms.length + ' pago(s) a personal por liquidar' : ''), ['Contabilidad', 'RRHH y nómina'], f.id);
    S.emit(); return f;
  };

  /* Citas: al pasar a consulta queda asignado automáticamente el médico de la cita al cargo S01 */
  const _llegada = S.llegadaCita;
  S.llegadaCita = function (id) {
    const c = S.s.citas.find(x => x.id === id);
    const cta = _llegada.call(S, id);
    const emp = c ? S.s.empleados.find(e => e.med === c.med) : null;
    const it = cta && cta.items.slice().reverse().find(i => i.t === 'S' && i.ref === 'S01' && !i.ejecutor);
    if (emp && it) {
      it.ejecutor = emp.id;
      S.audit('Citas', 'Consulta atribuida a ' + emp.nombre + ' para nómina', c.id);
      S.tx('Cita ' + c.id + ' atribuida a ' + emp.nombre, ['Citas', 'Cuentas', 'RRHH y nómina'], cta.id);
    }
    return cta;
  };

  /* Laboratorio / Imagenología (Rayos X, Eco): al procesar/validar el estudio queda asignado el técnico/especialista */
  const _estadoLab = S.estadoLab;
  S.estadoLab = function (id, estado, resultado) {
    const o = S.s.ordenesLab.find(x => x.id === id);
    _estadoLab.call(S, id, estado, resultado);
    if (o && ['En proceso', 'Validada'].includes(estado)) {
      const sv = S.s.servicios.find(x => x.nombre === o.examen);
      const cta = S.cuentaAbiertaDe(o.pac);
      if (sv && Z.COMISIONES[sv.id] && cta) {
        const it = cta.items.slice().reverse().find(i => i.t === 'S' && i.ref === sv.id && !i.ejecutor);
        const emp = Z.ejecutorDefault(sv.id) ? S.emp(Z.ejecutorDefault(sv.id)) : (Z.ejecutores(sv.id)[0] || null);
        if (it && emp) {
          it.ejecutor = emp.id;
          S.audit('Laboratorio', o.examen + ' atribuido a ' + emp.nombre, o.id);
          S.tx(o.examen + ' atribuido a ' + emp.nombre, ['Laboratorio', 'RRHH y nómina'], o.id);
        }
      }
    }
  };

  const _anular = S.anularFactura;
  S.anularFactura = function (fid, motivo) {
    const f = S.factura(fid), a = f && f.asiento ? S.s.asientos.find(x => x.id === f.asiento) : null;
    const nc = _anular.call(S, fid, motivo);
    if (a) {
      S._asiento('FA', nc, 'Anulación de ' + fid + ': ' + motivo, a.lineas.map(l => ({ cuenta: l.cuenta, debe: l.haber, haber: l.debe })));
      S.s.comisiones.filter(x => x.factura === fid && x.estado === 'Por liquidar').forEach(x => { x.estado = 'Anulada'; });
    }
    return nc;
  };

  /* ---------- Compras: recepción y pago contabilizados ---------- */
  const _recibir = S.recibirOC;
  S.recibirOC = function (id, cant) {
    const cp = _recibir.call(S, id, cant);
    S._asiento('CP', cp.id, 'Recepción ' + cp.oc + ' · ' + S.prov(cp.prov).nombre, [
      { cuenta: '1-4-01', debe: cp.monto, haber: 0 }, { cuenta: '2-1-01-' + String(cp.prov).replace(/\D/g, ''), debe: 0, haber: cp.monto }]);
    return cp;
  };
  const _pagarCP = S.pagarCP;
  S.pagarCP = function (id, medio) {
    const c = S.s.cuentasPagar.find(x => x.id === id);
    _pagarCP.call(S, id, medio);
    if (c) S._asiento('CP', c.id, 'Pago a ' + S.prov(c.prov).nombre + ' (' + medio + ')', [
      { cuenta: '2-1-01-' + String(c.prov).replace(/\D/g, ''), debe: c.monto, haber: 0 },
      { cuenta: /Efectivo/i.test(medio || '') ? '1-1-01' : '1-1-02-00001', debe: 0, haber: c.monto }]);
  };

  /* Adjudicación: soporta cotizaciones parciales (varios ítems repartidos entre proveedores) */
  const _adjudicar = S.adjudicar;
  S.adjudicar = function (reqId, cotId) {
    const r = S.s.requisiciones.find(x => x.id === reqId), c = S.s.cotizaciones.find(x => x.id === cotId);
    if (!r || !c || r.estado !== 'En cotización' || c.estado !== 'Recibida') return _adjudicar.call(S, reqId, cotId);
    const yaCubiertos = new Set((r.ocs || []).flatMap(oid => (S.s.ordenes.find(o => o.id === oid) || { items: [] }).items.map(i => i.prod)));
    const faltantes = c.items.filter(i => !yaCubiertos.has(i.prod));
    if (!faltantes.length) S.err('Todos los ítems de esta cotización ya fueron adjudicados en otra orden');
    const orig = c.items; c.items = faltantes;
    const oc = _adjudicar.call(S, reqId, cotId);
    c.items = orig;
    r.ocs = (r.ocs || []).concat([oc.id]);
    const cubiertosAhora = new Set(r.ocs.flatMap(oid => (S.s.ordenes.find(o => o.id === oid) || { items: [] }).items.map(i => i.prod)));
    if (r.items.some(i => !cubiertosAhora.has(i.prod))) {
      r.estado = 'En cotización';
      S.s.cotizaciones.forEach(x => { if (x.req === reqId && x.id !== cotId && x.estado === 'Descartada') x.estado = 'Recibida'; });
    }
    S.emit(); return oc;
  };

  /* ---------- Cobro de facturas en Caja / Seguros contabilizado ---------- */
  const _cobrar = S.cobrar;
  S.cobrar = function (facturaId, divisaUSD, medioDivisa, medioBs) {
    _cobrar.call(S, facturaId, divisaUSD, medioDivisa, medioBs);
    const f = S.factura(facturaId);
    if (f && f.asiento) {
      const efec = f.pagos.filter(p => /Efectivo/i.test(p.medio)).reduce((a, p) => a + p.usd, 0);
      const bco = r2(f.total - efec);
      const lin = [];
      if (efec > 0) lin.push({ cuenta: '1-1-01', debe: efec, haber: 0 });
      if (bco > 0) lin.push({ cuenta: '1-1-02-00001', debe: bco, haber: 0 });
      lin.push({ cuenta: '1-2-01-' + (f.cuenta || '').replace(/\D/g, ''), debe: 0, haber: f.total });
      S._asiento('FA', f.id, 'Cobro de factura ' + f.id, lin);
    }
  };
  const _cobrarSeg = S.cobrarSeguro;
  S.cobrarSeguro = function (fid, retencion, ref) {
    _cobrarSeg.call(S, fid, retencion, ref);
    const f = S.factura(fid);
    if (f && f.asiento) {
      S._asiento('FA', f.id, 'Cobro a aseguradora ' + f.pagador, [
        { cuenta: '1-1-02-00001', debe: f.total, haber: 0 },
        { cuenta: '1-2-01-' + (f.cuenta || '').replace(/\D/g, ''), debe: 0, haber: f.total }]);
    }
  };

  /* ---------- M20 · Esterilización tercerizada (dentro o fuera de la clínica, varios kits por servicio) ---------- */
  S.enviarEsterilizacion = function (v) {
    const items = (v.items || []).filter(i => i.nombre && +i.qty > 0).map(i => ({ nombre: i.nombre, qty: +i.qty }));
    if (!items.length) S.err('Agregue al menos un kit o material al servicio');
    if (v.modalidad === 'Fuera de la clínica' && !v.guia) S.err('Indique el número de guía de remisión para envío externo');
    if (!(v.costo >= 0)) S.err('Indique el costo del servicio');
    const e = { id: 'EST-' + pad(S.s.esterilizacion.length + 1, 3), fecha: now(), prov: v.prov, modalidad: v.modalidad || 'Fuera de la clínica',
      items, guia: v.guia || '', lote: '', cert: '', costo: r2(v.costo), estado: 'En proceso', indicador: 'Pendiente' };
    S.s.esterilizacion.unshift(e);
    S.audit('Esterilización', 'Servicio con ' + v.prov + ' (' + e.modalidad + ') · ' + items.length + ' kit(s)', e.id);
    S.tx('Servicio ' + e.id + ' registrado (' + e.modalidad + ')', ['Esterilización', 'Bitácora'], e.id); S.emit(); return e;
  };
  S.recibirEsterilizacion = function (id, v) {
    const e = S.s.esterilizacion.find(x => x.id === id);
    if (!e || e.estado !== 'En proceso') S.err('El servicio ya fue completado');
    if (!v.lote || !v.cert) S.err('Lote y certificado son obligatorios');
    e.lote = v.lote; e.cert = v.cert; e.indicador = v.ind; e.costo = r2(v.costo); e.estado = 'Completado';
    const a = S._asiento('ES', e.id, 'Esterilización tercerizada ' + e.id + ' (' + e.modalidad + ') · lote ' + e.lote, [
      { cuenta: '6-1-40-00001', debe: e.costo, haber: 0 }, { cuenta: '2-1-01-' + e.prov.replace(/\D/g, ''), debe: 0, haber: e.costo }]);
    e.asiento = a.id;
    S.tx('Esterilización ' + e.id + ' (' + v.ind + ') · asiento ' + a.id, ['Esterilización', 'Contabilidad', 'Bitácora'], e.id);
    if (v.ind === 'No conforme') S.notificar('Esterilización no conforme', e.id + ' (lote ' + e.lote + ') debe reprocesarse con el proveedor.', 'alert-triangle', 'esterilizacion');
    S.emit();
  };

  /* ---------- M19 · RRHH y nómina ---------- */
  S.guardarEmpleado = function (v, id) {
    if (!v.nombre || !v.cedula) S.err('Nombre y cédula son obligatorios');
    if (id) { Object.assign(S.emp(id), v); S.audit('RRHH', 'Ficha editada: ' + v.nombre, id); S.tx('Ficha de ' + v.nombre + ' actualizada', ['RRHH y nómina', 'Bitácora'], id); }
    else {
      const n = S.s.empleados.length + 1; v.id = 'E-' + pad(n, 3); v.activo = true; v.ausencias = v.ausencias || 0; v.ingreso = hoy();
      S.s.empleados.push(v); S.audit('RRHH', 'Trabajador creado: ' + v.nombre, v.id); S.tx('Trabajador ' + v.nombre + ' creado', ['RRHH y nómina', 'Bitácora'], v.id);
    }
    S.emit();
  };
  S.pendientesDe = (empId) => S.s.comisiones.filter(c => c.emp === empId && c.estado === 'Por liquidar');

  S.procesarNomina = function (desde, hasta) {
    if (!desde || !hasta || hasta < desde) S.err('Indique un período válido');
    const P = S.s.nominaParams, tasaDed = (P.ivss + P.rpe + P.faov) / 100;
    const filas = [];
    S.s.empleados.filter(e => e.activo).forEach(e => {
      const sueldoQ = e.tipo === 'Nómina' ? r2(e.sueldo / 2) : 0;
      const desc = r2((e.ausencias || 0) * e.sueldo / 30);
      const bruto = r2(Math.max(sueldoQ - desc, 0));
      const ded = { ivss: r2(bruto * P.ivss / 100), rpe: r2(bruto * P.rpe / 100), faov: r2(bruto * P.faov / 100) };
      const dedTot = r2(ded.ivss + ded.rpe + ded.faov);
      const pend = S.pendientesDe(e.id), hon = r2(pend.reduce((a, c) => a + c.monto, 0));
      if (!bruto && !hon) return;
      filas.push({ emp: e.id, sueldo: sueldoQ, descAus: desc, bruto, ded, dedTot, hon, nHon: pend.length, neto: r2(bruto - dedTot + hon), ids: pend.map(c => c.id) });
    });
    if (!filas.length) S.err('No hay trabajadores ni honorarios por liquidar');
    const id = 'NOM-' + pad(++S.s.seq.nom, 4);
    const tot = (k) => r2(filas.reduce((a, f) => a + (k === 'ivss' || k === 'rpe' || k === 'faov' ? f.ded[k] : f[k]), 0));
    const lineas = [{ cuenta: '6-1-32-00001', debe: tot('bruto'), haber: 0 }];
    filas.filter(f => f.hon).forEach(f => lineas.push({ cuenta: '2-1-03-' + f.emp.slice(2), debe: f.hon, haber: 0 }));
    lineas.push({ cuenta: '2-1-18-00002', debe: 0, haber: tot('ivss') }, { cuenta: '2-1-18-00004', debe: 0, haber: tot('rpe') }, { cuenta: '2-1-18-00005', debe: 0, haber: tot('faov') },
      { cuenta: '1-1-02-00001', debe: 0, haber: tot('neto') });
    const a = S._asiento('NO', id, 'Nómina ' + desde + ' al ' + hasta, lineas);
    filas.forEach(f => { f.ids.forEach(cid => { const c = S.s.comisiones.find(x => x.id === cid); c.estado = 'Liquidada'; c.nomina = id; }); S.emp(f.emp).ausencias = 0; });
    const n = { id, fecha: now(), desde, hasta, filas, totales: { bruto: tot('bruto'), ded: r2(tot('ivss') + tot('rpe') + tot('faov')), hon: tot('hon'), neto: tot('neto') }, asiento: a.id, estado: 'Pagada por transferencia' };
    S.s.nominas.unshift(n);
    S.tx('Nómina ' + id + ' calculada y contabilizada (asiento ' + a.id + ')', ['RRHH y nómina', 'Contabilidad', 'Bitácora'], id);
    S.emit(); return n;
  };

  S.procesarBono = function (tasa) {
    tasa = +tasa || S.s.params.tasaBCV;
    const filas = [];
    S.s.empleados.filter(e => e.activo && e.bono > 0 && e.tipo === 'Nómina').forEach(e => {
      const usd = r2(Math.max(e.bono / 2 - (e.ausencias || 0) * e.bono / 30, 0));
      filas.push({ emp: e.id, ausencias: e.ausencias || 0, usd, bs: r2(usd * tasa) });
    });
    if (!filas.length) S.err('No hay trabajadores con bono compensatorio');
    const id = 'BON-' + pad(++S.s.seq.bono, 4), total = r2(filas.reduce((a, f) => a + f.usd, 0));
    const a = S._asiento('NO', id, 'Bono compensatorio · tasa ' + tasa, [{ cuenta: '6-1-32-00006', debe: total, haber: 0 }, { cuenta: '1-1-02-00001', debe: 0, haber: total }]);
    const b = { id, fecha: now(), tasa, filas, totalUsd: total, totalBs: r2(total * tasa), asiento: a.id };
    S.s.bonos.unshift(b);
    S.tx('Bono compensatorio ' + id + ' calculado con tasa ' + tasa, ['RRHH y nómina', 'Contabilidad', 'Bitácora'], id);
    S.emit(); return b;
  };

  /* Archivo de transferencia (formato referencial, se ajusta al layout oficial del banco en el levantamiento) */
  S.archivoBanco = function (kind, id) {
    const doc = kind === 'bono' ? S.s.bonos.find(x => x.id === id) : S.s.nominas.find(x => x.id === id);
    const filas = doc.filas.map(f => ({ e: S.emp(f.emp), m: kind === 'bono' ? f.bs : f.neto * S.s.params.tasaBCV })).filter(x => x.m > 0);
    const cent = (n) => String(Math.round(n * 100)).padStart(15, '0');
    const fch = new Date().toISOString().slice(0, 10).split('-').reverse().join('');
    const total = filas.reduce((a, x) => a + x.m, 0);
    const head = '1BAMRVECA    ' + fch + pad(filas.length, 6) + (kind === 'bono' ? 'BONOC' : 'NOMIN') + cent(total) + 'J000000000' + '01050000000000000000';
    const body = filas.map(x => '2V' + x.e.cedula.replace(/\D/g, '').padStart(10, '0') + x.e.cuenta.padEnd(20, '0').slice(0, 20) + cent(x.m) + x.e.nombre.toUpperCase().padEnd(40).slice(0, 40));
    return [head].concat(body).join('\r\n');
  };
})();
