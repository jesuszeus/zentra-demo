/* Zentra · Demo — datos iniciales de los módulos nuevos (M18 Contabilidad, M19 RRHH y nómina, M20 Esterilización tercerizada).
   Extiende Z.seedFactory sin tocar data.js. Todo es ficticio. */
(function () {
  const base = Z.seedFactory;
  const hoy = new Date();
  const d = (off) => { const x = new Date(hoy); x.setDate(x.getDate() + off); return x.toISOString().slice(0, 10); };
  const dt = (off, h, m) => { const x = new Date(hoy); x.setDate(x.getDate() + off); x.setHours(h, m || 0, 0, 0); return x.toISOString(); };

  /* Servicios que generan pago al personal que atendió al paciente.
     rol = quién puede ser el ejecutor; pct = porcentaje del valor del servicio que se paga en nómina. */
  Z.COMISIONES = {
    S01: { rol: 'Médico', pct: 60 },
    S04: { rol: 'Médico', pct: 80 },
    S07: { rol: 'Imagenología', pct: 30 },
    S08: { rol: 'Imagenología', pct: 40 },
    S12: { rol: 'Enfermería', pct: 50 },
    S13: { rol: 'Enfermería', pct: 60 }
  };

  /* Plan Único de Cuentas (formato G-S-CC-NNNNN, como en SIMACH). Las cuentas con auxiliar se generan al vuelo. */
  Z.PUC = [
    { cod: '1', nombre: 'ACTIVO', tipo: 'Clase', nat: 'Deudora' },
    { cod: '1-1-01', nombre: 'Caja general', tipo: 'Cuenta', nat: 'Deudora' },
    { cod: '1-1-02', nombre: 'Bancos', tipo: 'Cuenta', nat: 'Deudora' },
    { cod: '1-1-02-00001', nombre: 'Banco Mercantil · cuenta corriente', tipo: 'Auxiliar', nat: 'Deudora' },
    { cod: '1-2-01', nombre: 'Cuentas por cobrar · pacientes (auxiliar por cuenta de ingreso)', tipo: 'Cuenta', nat: 'Deudora' },
    { cod: '1-2-02', nombre: 'Cuentas por cobrar · seguros y convenios', tipo: 'Cuenta', nat: 'Deudora' },
    { cod: '1-4-01', nombre: 'Inventario de medicamentos e insumos', tipo: 'Cuenta', nat: 'Deudora' },
    { cod: '2', nombre: 'PASIVO', tipo: 'Clase', nat: 'Acreedora' },
    { cod: '2-1-01', nombre: 'Proveedores nacionales (auxiliar por proveedor)', tipo: 'Cuenta', nat: 'Acreedora' },
    { cod: '2-1-03', nombre: 'Honorarios y servicios por pagar al personal (auxiliar por ficha)', tipo: 'Cuenta', nat: 'Acreedora' },
    { cod: '2-1-18-00002', nombre: 'Seguro social obligatorio por pagar', tipo: 'Auxiliar', nat: 'Acreedora' },
    { cod: '2-1-18-00004', nombre: 'Régimen prestacional de empleo por pagar', tipo: 'Auxiliar', nat: 'Acreedora' },
    { cod: '2-1-18-00005', nombre: 'Régimen prestacional de vivienda y hábitat por pagar', tipo: 'Auxiliar', nat: 'Acreedora' },
    { cod: '2-2-01', nombre: 'IVA débito fiscal por pagar', tipo: 'Cuenta', nat: 'Acreedora' },
    { cod: '3', nombre: 'PATRIMONIO', tipo: 'Clase', nat: 'Acreedora' },
    { cod: '3-1-01', nombre: 'Capital social y resultados acumulados', tipo: 'Cuenta', nat: 'Acreedora' },
    { cod: '4', nombre: 'INGRESOS', tipo: 'Clase', nat: 'Acreedora' },
    { cod: '4-1-01', nombre: 'Ingresos por servicios de la clínica', tipo: 'Cuenta', nat: 'Acreedora' },
    { cod: '6', nombre: 'COSTOS Y GASTOS', tipo: 'Clase', nat: 'Deudora' },
    { cod: '6-1-32-00001', nombre: 'Sueldos y salarios', tipo: 'Auxiliar', nat: 'Deudora' },
    { cod: '6-1-32-00006', nombre: 'Bono compensatorio', tipo: 'Auxiliar', nat: 'Deudora' },
    { cod: '6-1-40-00001', nombre: 'Servicio de esterilización externa', tipo: 'Auxiliar', nat: 'Deudora' }
  ];

  Z.seedFactory = function () {
    const st = base();

    /* Seguridad: nuevos módulos y roles */
    st.roles.enfermeria.mods.push('esterilizacion');
    st.roles.almacen.mods.push('esterilizacion');
    st.roles.rrhh = { label: 'Recursos humanos', mods: ['panel', 'rrhh'] };
    st.roles.contador = { label: 'Contabilidad', mods: ['panel', 'contabilidad', 'reportes'] };
    st.acciones.rrhh = ['ver', 'crear', 'editar', 'aprobar'];
    st.acciones.contador = ['ver', 'crear', 'editar', 'aprobar'];
    st.usuarios.push(
      { user: 'rrhh', pass: 'rrhh123', nombre: 'Marta Colina', rol: 'rrhh', correo: 'rrhh@demo.local', activo: true },
      { user: 'contador', pass: 'cont123', nombre: 'Víctor Salas', rol: 'contador', correo: 'contador@demo.local', activo: true }
    );

    /* Servicios con ejecutor (enfermería) */
    st.servicios.push(
      { id: 'S12', nombre: 'Consulta de enfermería', precio: 12, iva: false, area: 'Enfermería' },
      { id: 'S13', nombre: 'Procedimiento de enfermería (curas / inyectología)', precio: 8, iva: false, area: 'Enfermería' }
    );

    /* Personal (ficticio). user/med enlazan con las cuentas demo y con la agenda médica. */
    const E = (id, nombre, cedula, cargo, depto, rol, tipo, sueldo, bono, extra) => Object.assign(
      { id, nombre, cedula, cargo, depto, rol, tipo, sueldo, bono, cuenta: '0105' + String(1000000000000000 + (+id.slice(2)) * 7919).slice(1, 17), ingreso: '2025-03-01', ausencias: 0, activo: true }, extra || {});
    st.empleados = [
      E('E-001', 'Luis Paz', 'V-8123456', 'Médico internista', 'Consulta externa', 'Médico', 'Honorarios', 0, 0, { med: 'M1', user: 'medico' }),
      E('E-002', 'Gabriela Montiel', 'V-9234567', 'Cardióloga', 'Consulta externa', 'Médico', 'Honorarios', 0, 0, { med: 'M2' }),
      E('E-003', 'Andrés Chacín', 'V-10345678', 'Traumatólogo', 'Consulta externa', 'Médico', 'Honorarios', 0, 0, { med: 'M3' }),
      E('E-004', 'Rosa Bracho', 'V-11456789', 'Pediatra', 'Consulta externa', 'Médico', 'Honorarios', 0, 0, { med: 'M4' }),
      E('E-005', 'José Atencio', 'V-12567890', 'Cirujano general', 'Quirófano', 'Médico', 'Honorarios', 0, 0, { med: 'M5' }),
      E('E-006', 'Carla Rincón', 'V-17111222', 'Licenciada en enfermería', 'Enfermería', 'Enfermería', 'Nómina', 520, 60, { user: 'enfermera' }),
      E('E-007', 'Yuleidy Parra', 'V-19222333', 'Auxiliar de enfermería', 'Enfermería', 'Enfermería', 'Nómina', 380, 60),
      E('E-008', 'Henry Morillo', 'V-16333444', 'Técnico en radiología', 'Imagenología', 'Imagenología', 'Nómina', 450, 60),
      E('E-009', 'Pedro Urdaneta', 'V-15444555', 'Cajero y admisión', 'Caja', 'Administrativo', 'Nómina', 400, 60, { user: 'caja' }),
      E('E-010', 'María Villalobos', 'V-14555666', 'Auxiliar de farmacia', 'Farmacia', 'Farmacia', 'Nómina', 390, 60, { user: 'almacen' }),
      E('E-011', 'Nilda Ferrer', 'V-13666777', 'Personal de limpieza', 'Servicios generales', 'Limpieza', 'Nómina', 300, 37),
      E('E-012', 'Ana Fuenmayor', 'V-12777888', 'Administradora', 'Administración', 'Administrativo', 'Nómina', 700, 60, { user: 'admin' })
    ];
    st.nominaParams = { ivss: 4, rpe: 0.5, faov: 1 };
    st.comisiones = [
      { id: 'HP-0001', fecha: dt(-10, 10, 0).slice(0, 10), factura: 'F-001246', emp: 'E-001', serv: 'Consulta especializada', base: 40, pct: 60, monto: 24, estado: 'Liquidada', nomina: 'NOM-0001' },
      { id: 'HP-0002', fecha: dt(-9, 14, 0).slice(0, 10), factura: 'F-001247', emp: 'E-006', serv: 'Consulta de enfermería', base: 12, pct: 50, monto: 6, estado: 'Liquidada', nomina: 'NOM-0001' },
      { id: 'HP-0003', fecha: dt(-1, 9, 30).slice(0, 10), factura: 'F-001248', emp: 'E-001', serv: 'Consulta especializada', base: 40, pct: 60, monto: 24, estado: 'Por liquidar' },
      { id: 'HP-0004', fecha: dt(-1, 11, 0).slice(0, 10), factura: 'F-001248', emp: 'E-006', serv: 'Consulta de enfermería', base: 12, pct: 50, monto: 6, estado: 'Por liquidar' },
      { id: 'HP-0005', fecha: dt(0, 8, 45).slice(0, 10), factura: 'F-001249', emp: 'E-008', serv: 'Rayos X de tórax PA', base: 25, pct: 30, monto: 7.5, estado: 'Por liquidar' }
    ];
    st.nominas = [
      { id: 'NOM-0001', fecha: dt(-5, 16, 0), desde: d(-20), hasta: d(-5),
        filas: [
          { emp: 'E-001', sueldo: 0, descAus: 0, bruto: 0, ded: { ivss: 0, rpe: 0, faov: 0 }, dedTot: 0, hon: 24, nHon: 1, neto: 24, ids: ['HP-0001'] },
          { emp: 'E-006', sueldo: 260, descAus: 0, bruto: 260, ded: { ivss: 10.4, rpe: 1.3, faov: 2.6 }, dedTot: 14.3, hon: 6, nHon: 1, neto: 251.7, ids: ['HP-0002'] },
          { emp: 'E-007', sueldo: 190, descAus: 0, bruto: 190, ded: { ivss: 7.6, rpe: 0.95, faov: 1.9 }, dedTot: 10.45, hon: 0, nHon: 0, neto: 179.55, ids: [] },
          { emp: 'E-008', sueldo: 225, descAus: 0, bruto: 225, ded: { ivss: 9, rpe: 1.13, faov: 2.25 }, dedTot: 12.38, hon: 0, nHon: 0, neto: 212.62, ids: [] },
          { emp: 'E-009', sueldo: 200, descAus: 0, bruto: 200, ded: { ivss: 8, rpe: 1, faov: 2 }, dedTot: 11, hon: 0, nHon: 0, neto: 189, ids: [] },
          { emp: 'E-010', sueldo: 195, descAus: 0, bruto: 195, ded: { ivss: 7.8, rpe: 0.98, faov: 1.95 }, dedTot: 10.73, hon: 0, nHon: 0, neto: 184.27, ids: [] },
          { emp: 'E-011', sueldo: 150, descAus: 0, bruto: 150, ded: { ivss: 6, rpe: 0.75, faov: 1.5 }, dedTot: 8.25, hon: 0, nHon: 0, neto: 141.75, ids: [] },
          { emp: 'E-012', sueldo: 350, descAus: 0, bruto: 350, ded: { ivss: 14, rpe: 1.75, faov: 3.5 }, dedTot: 19.25, hon: 0, nHon: 0, neto: 330.75, ids: [] }
        ],
        totales: { bruto: 1570, ded: 86.36, hon: 30, neto: 1513.64 }, asiento: 452424, estado: 'Pagada por transferencia' }
    ];
    st.bonos = [
      { id: 'BON-0001', fecha: dt(-5, 16, 15), tasa: 247.8,
        filas: [
          { emp: 'E-006', ausencias: 0, usd: 30, bs: 7434 },
          { emp: 'E-007', ausencias: 0, usd: 30, bs: 7434 },
          { emp: 'E-008', ausencias: 0, usd: 30, bs: 7434 },
          { emp: 'E-009', ausencias: 0, usd: 30, bs: 7434 },
          { emp: 'E-010', ausencias: 0, usd: 30, bs: 7434 },
          { emp: 'E-011', ausencias: 0, usd: 18.5, bs: 4584.3 },
          { emp: 'E-012', ausencias: 0, usd: 30, bs: 7434 }
        ],
        totalUsd: 198.5, totalBs: 49188.3, asiento: 452425 }
    ];

    /* Esterilización: ahora es un proceso contratado a terceros (sin autoclaves propios en mantenimiento) */
    const eq3 = st.activos.find(a => a.id === 'EQ-003');
    if (eq3) Object.assign(eq3, { nombre: 'Equipo de Rayos X portátil', area: 'Imagenología', marca: 'Siemens (demo)', serial: 'RX-7781' });
    const nt3 = st.notifs.find(n => (n.texto || '').includes('EQ-003'));
    if (nt3) nt3.texto = 'Equipo de Rayos X portátil (EQ-003) tiene el preventivo vencido.';
    st.proveedoresEsterilizacion = [
      { id: 'PE-01', nombre: 'Esterilizaciones del Lago, C.A. (ficticio)', rif: 'J-00000001-1', metodo: 'Vapor / Autoclave industrial', tel: '0261-0000001 · Atención 24 h' },
      { id: 'PE-02', nombre: 'SteriMed Venezuela (ficticio)', rif: 'J-00000002-2', metodo: 'Óxido de etileno (ETO)', tel: '0261-0000002 · Lunes a sábado' }
    ];
    st.esterilizacion = [
      { id: 'EST-001', fecha: dt(-3, 7, 0), prov: 'PE-01', modalidad: 'Fuera de la clínica', items: [{ nombre: 'Kit apendicectomía', qty: 2 }, { nombre: 'Campos quirúrgicos', qty: 4 }], guia: 'GR-0101', lote: 'EXT-2412-01', cert: 'CERT-7731', costo: 55, estado: 'Completado', indicador: 'Conforme' },
      { id: 'EST-002', fecha: dt(-1, 7, 30), prov: 'PE-02', modalidad: 'Fuera de la clínica', items: [{ nombre: 'Set de endoscopia', qty: 1 }], guia: 'GR-0102', lote: 'EXT-2412-02', cert: 'CERT-7740', costo: 60, estado: 'Completado', indicador: 'No conforme' },
      { id: 'EST-003', fecha: dt(0, 8, 0), prov: 'PE-01', modalidad: 'Dentro de la clínica', items: [{ nombre: 'Kit artroscopia', qty: 1 }, { nombre: 'Instrumental quirúrgico general', qty: 2 }], guia: '', lote: '', cert: '', costo: 48, estado: 'En proceso', indicador: 'Pendiente' }
    ];

    /* Contabilidad */
    st.asientos = [
      { id: 452425, fecha: d(-5), origen: 'NO', doc: 'BON-0001', desc: 'Bono compensatorio · tasa 247.8', user: 'Marta Colina', lineas: [
        { cuenta: '6-1-32-00006', debe: 198.5, haber: 0 }, { cuenta: '1-1-02-00001', debe: 0, haber: 198.5 } ] },
      { id: 452424, fecha: d(-5), origen: 'NO', doc: 'NOM-0001', desc: 'Nómina quincenal anterior', user: 'Marta Colina', lineas: [
        { cuenta: '6-1-32-00001', debe: 1570, haber: 0 }, { cuenta: '2-1-03-001', debe: 24, haber: 0 }, { cuenta: '2-1-03-006', debe: 6, haber: 0 },
        { cuenta: '2-1-18-00002', debe: 0, haber: 62.8 }, { cuenta: '2-1-18-00004', debe: 0, haber: 7.86 }, { cuenta: '2-1-18-00005', debe: 0, haber: 15.7 },
        { cuenta: '1-1-02-00001', debe: 0, haber: 1513.64 } ] },
      { id: 452423, fecha: d(-3), origen: 'ES', doc: 'EST-001', desc: 'Esterilización externa EST-001 · lote EXT-2412-01', user: 'María Villalobos', lineas: [
        { cuenta: '6-1-40-00001', debe: 55, haber: 0 }, { cuenta: '2-1-01-01', debe: 0, haber: 55 } ] },
      { id: 452422, fecha: d(-2), origen: 'CP', doc: 'CP-0001', desc: 'Recepción OC-0451 · Droguería Zulia', user: 'María Villalobos', lineas: [
        { cuenta: '1-4-01', debe: 840, haber: 0 }, { cuenta: '2-1-01-01', debe: 0, haber: 840 } ] },
      { id: 452421, fecha: d(-1), origen: 'FA', doc: 'F-001248', desc: 'Cobro de factura F-001248', user: 'Pedro Urdaneta', lineas: [
        { cuenta: '1-1-01', debe: 52, haber: 0 }, { cuenta: '1-2-01-2041', debe: 0, haber: 52 } ] },
      { id: 452420, fecha: d(0), origen: 'FA', doc: 'F-001249', desc: 'Factura F-001249 · Rayos X y Consulta', user: 'Pedro Urdaneta', lineas: [
        { cuenta: '1-2-01-2042', debe: 70, haber: 0 }, { cuenta: '4-1-01', debe: 0, haber: 62.5 }, { cuenta: '2-1-03-008', debe: 0, haber: 7.5 } ] },
      { id: 452419, fecha: d(-1), origen: 'FA', doc: 'F-001248', desc: 'Factura F-001248 · Luisa Fernanda Ortega', user: 'Pedro Urdaneta', lineas: [
        { cuenta: '1-2-01-2041', debe: 52, haber: 0 }, { cuenta: '4-1-01', debe: 0, haber: 22 }, { cuenta: '2-1-03-001', debe: 0, haber: 24 }, { cuenta: '2-1-03-006', debe: 0, haber: 6 } ] },
      { id: 452418, fecha: d(-5), origen: 'MN', doc: 'APERTURA', desc: 'Saldos iniciales de apertura', user: 'Víctor Salas', lineas: [
        { cuenta: '1-1-02-00001', debe: 15000, haber: 0 }, { cuenta: '1-4-01', debe: 5000, haber: 0 }, { cuenta: '3-1-01', debe: 0, haber: 20000 } ] }
    ];

    Object.assign(st.seq, { pe: 2, asi: 452425, nom: 1, bono: 1, com: 5 });
    return st;
  };

  /* Cotizar incluyendo proveedores que ofrecen al menos un ítem (cotización completa o parcial) */
  Z.cotizar = function (st, req) {
    const ids = [...new Set(st.preciosProv.filter(x => req.items.some(it => yMatch(it, x))).map(x => x.prov))];
    function yMatch(it, x) { return x.prod === it.prod; }
    ids.forEach(pid => {
      const pv = st.proveedores.find(x => x.id === pid);
      const items = req.items.map(it => {
        const pp = st.preciosProv.find(x => x.prov === pid && x.prod === it.prod);
        return pp ? { prod: it.prod, qty: it.qty, costo: pp.costo, entrega: pp.entrega } : null;
      }).filter(Boolean);
      if (!items.length) return;
      st.cotizaciones.push({
        id: 'COT-' + String(++st.seq.cot).padStart(4, '0'), req: req.id, prov: pid,
        fecha: new Date().toISOString().slice(0, 10),
        items: items.map(i => ({ prod: i.prod, qty: i.qty, costo: i.costo })),
        entrega: Math.max.apply(null, items.map(i => i.entrega)),
        pago: pv.pago, estado: 'Recibida', parcial: items.length < req.items.length
      });
    });
  };
})();
