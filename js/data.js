/* Zentra · Demo — estado inicial ficticio.
   Ningún dato es real. Todo vive en memoria: al recargar vuelve a este estado. */
window.Z = window.Z || {};

(function () {
  const hoy = new Date();
  const d = (off) => { const x = new Date(hoy); x.setDate(x.getDate() + off); return x.toISOString().slice(0, 10); };
  const dt = (off, h, m) => { const x = new Date(hoy); x.setDate(x.getDate() + off); x.setHours(h, m || 0, 0, 0); return x.toISOString(); };

  Z.seedFactory = function () {
    const st = {
      params: { tasaBCV: 248.35, iva: 0.16, igtf: 0.03, nextFactura: 1251, nextControl: 12451, nextNC: 31, doble: true, acento: 'blue', nombreInst: "Policlínica D'Empaire", nextND: 2, nextTal: 8, fiscal: { contingencia: false, impresora: 'Epson LX-350 (matriz de punto)', ultimaPrueba: null }, cajaAbierta: true,
        razon: "Policlínica D'Empaire (demo)", rif: 'J-00000000-0', direccion: 'Maracaibo, estado Zulia' },
      seq: { mail: 2, sg: 4, rp: 4, cpe: 1, est: 3, esp: 1, aj: 1, of: 1, cot: 0, cp: 2, pac: 1013, cta: 2043, req: 123, oc: 452, cita: 31, lab: 88, kdx: 500, cmd: 40, lote: 900, srv: 11, med: 5, prod: 14, prov: 4, ot: 106, eq: 8, lin: 6 },

      roles: {
        admin:      { label: 'Administrador',     mods: '*' },
        medico:     { label: 'Médico',            mods: ['panel', 'pacientes', 'citas', 'hospitalizacion', 'hce', 'quirofano', 'monitor', 'laboratorio'] },
        enfermeria: { label: 'Enfermería',        mods: ['panel', 'hospitalizacion', 'hce', 'quirofano', 'monitor', 'cocina', 'lenceria'] },
        caja:       { label: 'Caja y admisión',   mods: ['panel', 'pacientes', 'citas', 'facturacion', 'reportes'] },
        almacen:    { label: 'Almacén y compras', mods: ['panel', 'inventario', 'compras', 'cocina', 'lenceria', 'mantenimiento'] }
      },

      // Credenciales ficticias de prueba (como las cuentas pre-configuradas del SADQ)
      usuarios: [
        { user: 'admin',     pass: 'admin123', nombre: 'Ana Fuenmayor',      rol: 'admin',      correo: 'admin@demo.local',   activo: true },
        { user: 'medico',    pass: 'med123',   nombre: 'Dr. Luis Paz',       rol: 'medico',     correo: 'lpaz@demo.local',    activo: true },
        { user: 'enfermera', pass: 'enf123',   nombre: 'Lcda. Carla Rincón', rol: 'enfermeria', correo: 'crincon@demo.local', activo: true },
        { user: 'caja',      pass: 'caja123',  nombre: 'Pedro Urdaneta',     rol: 'caja',       correo: 'caja@demo.local',    activo: true },
        { user: 'almacen',   pass: 'alm123',   nombre: 'María Villalobos',   rol: 'almacen',    correo: 'almacen@demo.local', activo: true }
      ],

      lenceria: [
        { id: 'LN-01', nombre: 'Sábana individual', limpio: 50, uso: 38, lavanderia: 22, min: 30 },
        { id: 'LN-02', nombre: 'Funda de almohada', limpio: 60, uso: 30, lavanderia: 15, min: 30 },
        { id: 'LN-03', nombre: 'Bata de paciente', limpio: 18, uso: 24, lavanderia: 20, min: 25 },
        { id: 'LN-04', nombre: 'Cobija', limpio: 30, uso: 12, lavanderia: 6, min: 15 },
        { id: 'LN-05', nombre: 'Campo quirúrgico', limpio: 40, uso: 10, lavanderia: 12, min: 30 },
        { id: 'LN-06', nombre: 'Toalla de baño', limpio: 35, uso: 20, lavanderia: 10, min: 20 }
      ],
      movLenceria: [
        { fecha: dt(0, 6, 50), tipo: 'Entrega a piso', art: 'LN-03', qty: 8, piso: 'UCI', user: 'Lcda. Carla Rincón' },
        { fecha: dt(0, 6, 40), tipo: 'Entrega a piso', art: 'LN-05', qty: 20, piso: 'Quirófano', user: 'María Villalobos' },
        { fecha: dt(0, 6, 35), tipo: 'Entrega a piso', art: 'LN-02', qty: 15, piso: 'Piso 3', user: 'Lcda. Carla Rincón' },
        { fecha: dt(0, 7, 15), tipo: 'Entrega a piso', art: 'LN-01', qty: 12, piso: 'Piso 2', user: 'Lcda. Carla Rincón' },
        { fecha: dt(0, 6, 30), tipo: 'Recepción de lavandería', art: 'LN-03', qty: 15, piso: '—', user: 'María Villalobos' }
      ],

      activos: [
        { id: 'EQ-001', nombre: 'Monitor multiparámetro', area: 'UCI', marca: 'Mindray (demo)', serial: 'MN-55021', prox: d(12), costo: 0 },
        { id: 'EQ-002', nombre: 'Máquina de anestesia', area: 'Quirófano 02', marca: 'Dräger (demo)', serial: 'DA-10293', prox: d(3), costo: 120 },
        { id: 'EQ-003', nombre: 'Autoclave de vapor', area: 'Esterilización', marca: 'Tuttnauer (demo)', serial: 'AU-7781', prox: d(-2), costo: 60 },
        { id: 'EQ-004', nombre: 'Aire acondicionado 24.000 BTU', area: 'Piso 3', marca: 'Genérico', serial: 'AC-3301', prox: d(25), costo: 45 },
        { id: 'EQ-005', nombre: 'Planta eléctrica 150 kVA', area: 'Servicios generales', marca: 'Genérico', serial: 'PE-0150', prox: d(40), costo: 0 },
        { id: 'EQ-006', nombre: 'Cama eléctrica', area: 'Piso 2', marca: 'Stryker (demo)', serial: 'CE-2044', prox: d(60), costo: 0 },
        { id: 'EQ-007', nombre: 'Electrocardiógrafo', area: 'Emergencia', marca: 'Genérico', serial: 'EC-9902', prox: d(18), costo: 0 },
        { id: 'EQ-008', nombre: 'Refrigerador de vacunas', area: 'Farmacia', marca: 'Genérico', serial: 'RF-4410', prox: d(7), costo: 30 }
      ],
      ordenesTrabajo: [
        { id: 'OT-0106', fecha: dt(0, 8, 30), activo: 'EQ-008', tipo: 'Preventivo', prioridad: 'Media', desc: 'Calibración del refrigerador de vacunas', tecnico: '', estado: 'Aprobada', costo: 0, solucion: '' },
        { id: 'OT-0103', fecha: dt(-1, 10, 0), activo: 'EQ-004', tipo: 'Correctivo', prioridad: 'Alta', desc: 'No enfría en la habitación 303', tecnico: 'Jesús Morales', estado: 'En proceso', costo: 0, solucion: '' },
        { id: 'OT-0104', fecha: dt(0, 7, 50), activo: 'EQ-003', tipo: 'Preventivo', prioridad: 'Media', desc: 'Mantenimiento preventivo vencido', tecnico: '', estado: 'Reportada', costo: 0, solucion: '' },
        { id: 'OT-0105', fecha: dt(-3, 9, 0), activo: 'EQ-002', tipo: 'Preventivo', prioridad: 'Media', desc: 'Calibración de vaporizadores', tecnico: 'Luis Ferrer', estado: 'Cerrada', costo: 120, solucion: 'Calibrado y certificado' }
      ],
      tecnicos: ['Jesús Morales', 'Luis Ferrer', 'Servicio externo'],

      menus: [
        { dieta: 'Normal', desayuno: 'Arepa con queso blanco, café con leche', almuerzo: 'Pollo guisado, arroz, ensalada', cena: 'Sopa de vegetales, pan' },
        { dieta: 'Blanda', desayuno: 'Avena, pan tostado', almuerzo: 'Pollo desmechado, puré de papa', cena: 'Crema de auyama' },
        { dieta: 'Líquida', desayuno: 'Jugo colado, gelatina', almuerzo: 'Consomé, gelatina', cena: 'Caldo colado, té' },
        { dieta: 'Hiposódica', desayuno: 'Frutas, pan sin sal', almuerzo: 'Pescado a la plancha sin sal, vegetales', cena: 'Ensalada, pollo sin sal' },
        { dieta: 'Hipoglucídica', desayuno: 'Huevos revueltos, café sin azúcar', almuerzo: 'Carne a la plancha, vegetales al vapor', cena: 'Tortilla de vegetales' },
        { dieta: 'Renal', desayuno: 'Pan blanco, mermelada', almuerzo: 'Pollo hervido, arroz blanco', cena: 'Pasta con aceite' }
      ],

      notifs: [
        { fecha: dt(0, 7, 0), titulo: 'Preventivo vencido', texto: 'Autoclave de vapor (EQ-003) tiene el preventivo vencido.', icon: 'wrench', vista: 'mantenimiento', leida: false },
        { fecha: dt(0, 6, 0), titulo: 'Bajo mínimo: Enoxaparina 40 mg', texto: 'Existencia 12, mínimo 25. Hay una requisición por aprobar.', icon: 'alert-triangle', vista: 'inventario', leida: false }
      ],
      ajustesPend: [{ id: 'AJ-0001', fecha: dt(0, 8, 40), prod: 'I10', tipo: 'Salida', qty: 20, alm: 'PAB', lote: '', vence: '', motivo: 'Rotura o daño', user: 'Lcda. Carla Rincón', estado: 'Por aprobar' }],
      conteos: [],
      plantillasDoc: [
        { id: 'DOC1', nombre: 'Consentimiento informado', cuerpo: 'Yo, {{paciente}}, cédula {{cedula}}, declaro haber sido informado/a sobre el procedimiento {{procedimiento}}, sus riesgos y alternativas, y autorizo su realización.' },
        { id: 'DOC2', nombre: 'Constancia de alta médica', cuerpo: 'Se hace constar que {{paciente}}, cédula {{cedula}}, estuvo hospitalizado/a desde {{ingreso}} hasta {{egreso}} con diagnóstico {{diagnostico}}, y egresa en condiciones estables.' },
        { id: 'DOC3', nombre: 'Comprobante de anticipo', cuerpo: 'Recibimos de {{paciente}} la cantidad de {{monto}} como anticipo a la cuenta {{cuenta}}.' }
      ],
      acciones: { admin: ['ver', 'crear', 'editar', 'anular', 'aprobar'], medico: ['ver', 'crear', 'editar'], enfermeria: ['ver', 'crear'], caja: ['ver', 'crear', 'editar'], almacen: ['ver', 'crear', 'editar', 'aprobar'] },
      accesos: [
        { fecha: dt(0, 7, 55), user: 'caja', resultado: 'Correcto', motivo: 'Doble factor verificado' },
        { fecha: dt(0, 7, 40), user: 'admin', resultado: 'Fallido', motivo: 'Usuario o contraseña incorrectos' },
        { fecha: dt(0, 7, 41), user: 'admin', resultado: 'Correcto', motivo: 'Doble factor verificado' },
        { fecha: dt(-1, 17, 30), user: 'enfermera', resultado: 'Cierre', motivo: '' }
      ],
      plantillasCorreo: [
        { id: 'factura', nombre: 'Factura emitida', cuando: 'Al cobrar una factura', vars: ['paciente', 'factura', 'total', 'institucion'], asunto: 'Factura {{factura}} · {{institucion}}', cuerpo: 'Estimado/a {{paciente}}:\n\nAdjuntamos su factura {{factura}} por {{total}}.\nGracias por confiar en {{institucion}}.' },
        { id: 'cita', nombre: 'Recordatorio de cita', cuando: 'Al agendar una cita (se envía 24 h antes)', vars: ['paciente', 'medico', 'hora', 'institucion'], asunto: 'Recordatorio: cita con {{medico}} a las {{hora}}', cuerpo: 'Estimado/a {{paciente}}:\n\nLe recordamos su cita con {{medico}} hoy a las {{hora}} en {{institucion}}.\nSi no puede asistir, avísenos con anticipación.' },
        { id: 'oc', nombre: 'Orden de compra', cuando: 'Al adjudicar una cotización', vars: ['proveedor', 'orden', 'total', 'institucion'], asunto: 'Orden de compra {{orden}} · {{institucion}}', cuerpo: 'Estimados {{proveedor}}:\n\nAdjuntamos la orden de compra {{orden}} por {{total}} al precio cotizado.\nQuedamos atentos a la fecha de entrega.' },
        { id: 'resultado', nombre: 'Resultado de laboratorio', cuando: 'Al validar un resultado', vars: ['paciente', 'examen', 'institucion'], asunto: 'Su resultado de {{examen}} está disponible', cuerpo: 'Estimado/a {{paciente}}:\n\nSu resultado de {{examen}} ya está disponible. Puede retirarlo o consultarlo con su médico tratante.\n{{institucion}}' }
      ],
      colaCorreo: [
        { id: 'MAIL-0001', fecha: dt(0, 8, 22), plantilla: 'factura', pac: 'P-1003', dest: 'luisa.ortega@correo.demo', asunto: 'Factura F-001248 · Policlínica D\'Empaire (demo)', cuerpo: 'Estimado/a Luisa Fernanda Ortega:\n\nAdjuntamos su factura F-001248 por $ 85,00.', estado: 'Enviado', intentos: 1, error: '' },
        { id: 'MAIL-0002', fecha: dt(0, 8, 5), plantilla: 'cita', pac: 'P-1004', dest: '', asunto: 'Recordatorio: cita con Dra. Gabriela Montiel a las 10:30', cuerpo: 'Estimado/a Rafael Antonio González:\n\nLe recordamos su cita con la Dra. Gabriela Montiel hoy a las 10:30.', estado: 'Fallido', intentos: 3, error: 'Sin correo registrado' }
      ],
      tasas: [{ fecha: d(-2), tasa: 247.1, user: 'Ana Fuenmayor' }, { fecha: d(-1), tasa: 247.8, user: 'Ana Fuenmayor' }, { fecha: d(0), tasa: 248.35, user: 'Ana Fuenmayor' }],
      seguros: [{ id: 'SG1', nombre: 'Particular' }, { id: 'SG2', nombre: 'Seguros Horizonte' }, { id: 'SG3', nombre: 'Seguros Lago (ficticio)' }, { id: 'SG4', nombre: 'Mapfre Salud (ficticio)' }],
      reportesProg: [
        { id: 'RP-1', nombre: 'Cierre de caja diario', freq: 'Diario 6:00 p. m.', dest: 'Administración', formato: 'PDF', activo: true },
        { id: 'RP-2', nombre: 'Censo hospitalario', freq: 'Diario 7:00 a. m.', dest: 'Dirección médica', formato: 'PDF', activo: true },
        { id: 'RP-3', nombre: 'Inventario bajo mínimo', freq: 'Lunes 8:00 a. m.', dest: 'Compras, Farmacia', formato: 'Excel', activo: true },
        { id: 'RP-4', nombre: 'Indicadores gerenciales', freq: 'Mensual', dest: 'Junta directiva', formato: 'PDF', activo: false }
      ],
      cortes: { Desayuno: '06:30', Almuerzo: '10:30', Merienda: '14:30', Cena: '16:30' },
      comidaPersonal: [{ id: 'PERS-001', fecha: dt(0, 7, 20), depto: 'Enfermería', turno: 'Almuerzo', qty: 18, estado: 'Pendiente' }],
      esterilizacion: [
        { id: 'EST-001', fecha: dt(-1, 6, 0), equipo: 'Autoclave 1', carga: 'Kit apendicectomía', lote: 'EST-2411-01', temp: 134, min: 18, estado: 'Completado', indicador: 'Conforme' },
        { id: 'EST-002', fecha: dt(0, 6, 30), equipo: 'Autoclave 1', carga: 'Kit artroscopia', lote: 'EST-2411-02', temp: 134, min: 18, estado: 'Completado', indicador: 'No conforme' },
        { id: 'EST-003', fecha: dt(0, 9, 0), equipo: 'Autoclave 2', carga: 'Instrumental general', lote: 'EST-2411-03', temp: 121, min: 30, estado: 'En ciclo', indicador: 'Pendiente' }
      ],
      reactivos: [
        { id: 'RE-1', nombre: 'Reactivo hematología (diluyente)', lote: 'RH-2409', vence: d(120), qty: 40, min: 30, unidad: 'pruebas' },
        { id: 'RE-2', nombre: 'Reactivo química (kit 6 parámetros)', lote: 'RQ-2410', vence: d(90), qty: 24, min: 25, unidad: 'pruebas' },
        { id: 'RE-3', nombre: 'Tiras de orina', lote: 'TO-2408', vence: d(200), qty: 100, min: 40, unidad: 'tiras' }
      ],
      listaEspera: [{ id: 'LE-0001', pac: 'P-1004', med: 'M2', motivo: 'Dolor torácico', fecha: dt(0, 8, 5), estado: 'En espera' }],
      kits: [
        { id: 'K1', nombre: 'Kit apendicectomía', items: [{ prod: 'I11', qty: 2 }, { prod: 'I10', qty: 4 }, { prod: 'I12', qty: 10 }, { prod: 'I09', qty: 2 }, { prod: 'I03', qty: 2 }] },
        { id: 'K2', nombre: 'Kit artroscopia', items: [{ prod: 'I10', qty: 4 }, { prod: 'I12', qty: 8 }, { prod: 'I04', qty: 3 }, { prod: 'I09', qty: 2 }] }
      ],
      ordenesFarmacia: [{ id: 'FM-0001', fecha: dt(0, 8, 10), pac: 'P-1006', prod: 'I05', qty: 3, user: 'Dr. José Atencio', estado: 'Pendiente' }],
      notasCredito: [],
      notasDebito: [{ id: 'ND-0001', factura: 'F-001248', fecha: dt(0, 10, 5), concepto: 'Diferencial cambiario', monto: 2.5 }],

      medicos: [
        { id: 'M1', nombre: 'Dr. Luis Paz', esp: 'Medicina interna', cons: 'C-101' },
        { id: 'M2', nombre: 'Dra. Gabriela Montiel', esp: 'Cardiología', cons: 'C-102' },
        { id: 'M3', nombre: 'Dr. Andrés Chacín', esp: 'Traumatología', cons: 'C-103' },
        { id: 'M4', nombre: 'Dra. Rosa Bracho', esp: 'Pediatría', cons: 'C-104' },
        { id: 'M5', nombre: 'Dr. José Atencio', esp: 'Cirugía general', cons: 'C-105' }
      ],

      pacientes: [
        { id: 'P-1001', cedula: 'V-14523876', nombre: 'María José Romero', nac: '1981-03-12', sexo: 'F', tel: '0414-6123456', rif: 'V-14523876-0', dirFiscal: 'Av. 5 de Julio, Maracaibo', seguro: 'Seguros Horizonte', sangre: 'O+', alergias: ['Penicilina'], antecedentes: ['Hipertensión arterial'] },
        { id: 'P-1002', cedula: 'V-9876123', nombre: 'Carlos Alberto Ferrer', nac: '1962-07-30', sexo: 'M', tel: '0424-6334455', seguro: 'Particular', sangre: 'A+', alergias: [], antecedentes: ['Diabetes tipo 2', 'Dislipidemia'] },
        { id: 'P-1003', cedula: 'V-20456789', nombre: 'Luisa Fernanda Ortega', nac: '1992-11-02', sexo: 'F', tel: '0416-6609988', seguro: 'Mapfre Salud (ficticio)', sangre: 'B+', alergias: ['Mariscos'], antecedentes: [] },
        { id: 'P-1004', cedula: 'V-7123456', nombre: 'Rafael Antonio González', nac: '1955-01-19', sexo: 'M', tel: '0261-7512233', seguro: 'Seguros Horizonte', sangre: 'O-', alergias: [], antecedentes: ['EPOC', 'Fumador 30 años'] },
        { id: 'P-1005', cedula: 'V-26789012', nombre: 'Andrea Valentina Petit', nac: '1998-05-25', sexo: 'F', tel: '0412-6781122', seguro: 'Particular', sangre: 'A-', alergias: ['AINES'], antecedentes: [] },
        { id: 'P-1006', cedula: 'V-12345678', nombre: 'José Gregorio Bracho', nac: '1974-09-08', sexo: 'M', tel: '0414-6990011', seguro: 'Seguros Lago (ficticio)', sangre: 'O+', alergias: [], antecedentes: ['Apendicectomía 2010'] },
        { id: 'P-1007', cedula: 'V-30111222', nombre: 'Sofía Isabel Medina', nac: '2017-02-14', sexo: 'F', tel: '0424-6112233', seguro: 'Seguros Horizonte', sangre: 'O+', alergias: ['Huevo'], antecedentes: ['Asma leve'] },
        { id: 'P-1008', cedula: 'V-11222333', nombre: 'Héctor Luis Villasmil', nac: '1968-12-01', sexo: 'M', tel: '0261-7987766', seguro: 'Particular', sangre: 'B-', alergias: [], antecedentes: ['Cardiopatía isquémica'] },
        { id: 'P-1009', cedula: 'V-18765432', nombre: 'Daniela Carolina Prieto', nac: '1988-08-17', sexo: 'F', tel: '0414-6543210', seguro: 'Seguros Lago (ficticio)', sangre: 'AB+', alergias: [], antecedentes: ['Embarazo 32 semanas'] },
        { id: 'P-1010', cedula: 'V-5678901', nombre: 'Ramón Enrique Fuenmayor', nac: '1950-04-03', sexo: 'M', tel: '0416-6223344', seguro: 'Particular', sangre: 'A+', alergias: ['Sulfas'], antecedentes: ['Insuficiencia renal crónica'] },
        { id: 'P-1011', cedula: 'V-27345678', nombre: 'Gabriel Eduardo Soto', nac: '1999-10-21', sexo: 'M', tel: '0412-6001122', seguro: 'Seguros Horizonte', sangre: 'O+', alergias: [], antecedentes: [] },
        { id: 'P-1012', cedula: 'V-15999888', nombre: 'Patricia Elena Urdaneta', nac: '1979-06-11', sexo: 'F', tel: '0424-6778899', seguro: 'Particular', sangre: 'A+', alergias: [], antecedentes: ['Hipotiroidismo'] }
      ],

      servicios: [
        { id: 'S01', nombre: 'Consulta especializada', precio: 40, iva: false, area: 'Consulta' },
        { id: 'S02', nombre: 'Día de hospitalización · habitación individual', precio: 120, iva: false, area: 'Hospitalización' },
        { id: 'S03', nombre: 'Día de UCI', precio: 450, iva: false, area: 'Hospitalización' },
        { id: 'S04', nombre: 'Honorarios médicos · visita', precio: 35, iva: false, area: 'Hospitalización' },
        { id: 'S05', nombre: 'Hematología completa', precio: 12, iva: false, area: 'Laboratorio', muestra: 'Sangre total (EDTA)', ref: 'Hb 12–16 g/dl · Leucocitos 4.500–11.000/mm³ · Plaquetas 150.000–450.000' },
        { id: 'S06', nombre: 'Química sanguínea (6 parámetros)', precio: 18, iva: false, area: 'Laboratorio', muestra: 'Suero', ref: 'Glicemia 70–100 mg/dl · Urea 15–45 · Creatinina 0,6–1,3 · Colesterol < 200' },
        { id: 'S07', nombre: 'Rayos X de tórax PA', precio: 25, iva: false, area: 'Imagenología', muestra: 'No aplica (imagen)', ref: 'Campos pulmonares libres, silueta cardíaca normal' },
        { id: 'S08', nombre: 'Ecografía abdominal', precio: 45, iva: false, area: 'Imagenología', muestra: 'No aplica (imagen)', ref: 'Órganos de aspecto ecográfico normal' },
        { id: 'S09', nombre: 'Derecho de quirófano · 1 hora', precio: 280, iva: false, area: 'Quirófano' },
        { id: 'S10', nombre: 'Alimentación de acompañante', precio: 9, iva: true, area: 'Cocina' },
        { id: 'S11', nombre: 'Kit de admisión y aseo personal', precio: 6, iva: true, area: 'Admisión' }
      ],

      almacenes: [
        { id: 'FAR', nombre: 'Farmacia', tipo: 'Ambiente', temp: '15–25 °C', ubic: 'Planta baja · estantes A–D' },
        { id: 'CEN', nombre: 'Almacén central', tipo: 'Ambiente', temp: '15–25 °C', ubic: 'Sótano · racks 1–12' },
        { id: 'PAB', nombre: 'Pabellón', tipo: 'Ambiente', temp: '18–24 °C', ubic: 'Piso 3 · carro de insumos y gabinete estéril' },
        { id: 'COC', nombre: 'Cocina · cadena de frío', tipo: 'Frío', temp: '2–8 °C', ubic: 'Cocina · cámara 1 y 2' }
      ],

      productos: [
        { id: 'I01', codigo: '7591234500011', nombre: 'Cefazolina 1 g · vial', cat: 'Antibióticos', unidad: 'vial', precio: 3.80, min: 40, prov: 'PR1',
          lotes: [{ lote: 'CF-2311', vence: d(48), alm: 'FAR', qty: 26 }, { lote: 'CF-2402', vence: d(300), alm: 'CEN', qty: 120 }] },
        { id: 'I02', codigo: '7591234500028', nombre: 'Ceftriaxona 1 g · vial', cat: 'Antibióticos', unidad: 'vial', precio: 4.50, min: 30, prov: 'PR1',
          lotes: [{ lote: 'CT-2408', vence: d(210), alm: 'FAR', qty: 44 }, { lote: 'CT-2410', vence: d(390), alm: 'CEN', qty: 80 }] },
        { id: 'I03', codigo: '7591234500035', nombre: 'Solución fisiológica 0,9 % · 1000 ml', cat: 'Soluciones', unidad: 'bolsa', precio: 2.10, min: 80, prov: 'PR2',
          lotes: [{ lote: 'SF-2405', vence: d(420), alm: 'FAR', qty: 95 }, { lote: 'SF-2406', vence: d(450), alm: 'CEN', qty: 300 }, { lote: 'SF-2401', vence: d(150), alm: 'PAB', qty: 40 }] },
        { id: 'I04', codigo: '7591234500042', nombre: 'Ringer lactato · 500 ml', cat: 'Soluciones', unidad: 'bolsa', precio: 1.90, min: 50, prov: 'PR2',
          lotes: [{ lote: 'RL-2403', vence: d(380), alm: 'FAR', qty: 38 }, { lote: 'RL-2403', vence: d(380), alm: 'PAB', qty: 30 }] },
        { id: 'I05', codigo: '7591234500059', nombre: 'Paracetamol 1 g IV · frasco', cat: 'Analgésicos', unidad: 'frasco', precio: 2.75, min: 40, prov: 'PR1',
          lotes: [{ lote: 'PA-2409', vence: d(260), alm: 'FAR', qty: 60 }] },
        { id: 'I06', codigo: '7591234500066', nombre: 'Omeprazol 40 mg IV · vial', cat: 'Gastrointestinal', unidad: 'vial', precio: 3.20, min: 30, prov: 'PR1',
          lotes: [{ lote: 'OM-2312', vence: d(35), alm: 'FAR', qty: 18 }, { lote: 'OM-2406', vence: d(330), alm: 'FAR', qty: 22 }] },
        { id: 'I07', codigo: '7591234500073', nombre: 'Enoxaparina 40 mg · jeringa', cat: 'Anticoagulantes', unidad: 'jeringa', precio: 6.40, min: 25, prov: 'PR1',
          lotes: [{ lote: 'EN-2405', vence: d(240), alm: 'FAR', qty: 12 }] },
        { id: 'I08', codigo: '7591234500080', nombre: 'Jeringa desechable 5 ml', cat: 'Material médico', unidad: 'unidad', precio: 0.18, min: 300, prov: 'PR2',
          lotes: [{ lote: 'JE-2402', vence: d(900), alm: 'FAR', qty: 420 }, { lote: 'JE-2402', vence: d(900), alm: 'CEN', qty: 1500 }] },
        { id: 'I09', codigo: '7591234500097', nombre: 'Catéter IV 20G', cat: 'Material médico', unidad: 'unidad', precio: 0.95, min: 100, prov: 'PR2',
          lotes: [{ lote: 'CA-2404', vence: d(700), alm: 'FAR', qty: 85 }, { lote: 'CA-2404', vence: d(700), alm: 'PAB', qty: 40 }] },
        { id: 'I10', codigo: '7591234500103', nombre: 'Guantes estériles 7,5 · par', cat: 'Material médico', unidad: 'par', precio: 0.60, min: 200, prov: 'PR3',
          lotes: [{ lote: 'GU-2407', vence: d(800), alm: 'PAB', qty: 160 }, { lote: 'GU-2407', vence: d(800), alm: 'CEN', qty: 600 }] },
        { id: 'I11', codigo: '7591234500110', nombre: 'Sutura Vicryl 3-0', cat: 'Quirúrgico', unidad: 'sobre', precio: 4.10, min: 40, prov: 'PR3',
          lotes: [{ lote: 'VI-2403', vence: d(520), alm: 'PAB', qty: 34 }] },
        { id: 'I12', codigo: '7591234500127', nombre: 'Gasa estéril 10×10 · paquete', cat: 'Material médico', unidad: 'paquete', precio: 0.35, min: 150, prov: 'PR3',
          lotes: [{ lote: 'GA-2408', vence: d(640), alm: 'PAB', qty: 120 }, { lote: 'GA-2408', vence: d(640), alm: 'FAR', qty: 90 }] },
        { id: 'I13', codigo: '7591234500134', nombre: 'Pechuga de pollo · kg', cat: 'Alimentos', unidad: 'kg', precio: 5.20, min: 20, prov: 'PR4',
          lotes: [{ lote: 'PO-1120', vence: d(4), alm: 'COC', qty: 14 }] },
        { id: 'I14', codigo: '7591234500141', nombre: 'Arroz blanco · kg', cat: 'Alimentos', unidad: 'kg', precio: 1.30, min: 30, prov: 'PR4',
          lotes: [{ lote: 'AR-2409', vence: d(240), alm: 'COC', qty: 55 }] }
      ],

      proveedores: [
        { id: 'PR1', nombre: 'Droguería del Lago C.A.', rif: 'J-30123456-7', contacto: 'Mariela Paz', tel: '0261-7001122', pago: 'Crédito 30 días', entrega: '2 días', calif: 4.6 },
        { id: 'PR2', nombre: 'Distribuidora Médica Occidente', rif: 'J-40234567-8', contacto: 'Jorge Silva', tel: '0261-7334455', pago: 'Crédito 15 días', entrega: '3 días', calif: 4.2 },
        { id: 'PR3', nombre: 'Suministros Quirúrgicos Andinos', rif: 'J-29345678-9', contacto: 'Lisbeth Mora', tel: '0274-2445566', pago: 'Contado', entrega: '5 días', calif: 3.9 },
        { id: 'PR4', nombre: 'Alimentos La Vereda', rif: 'J-31456789-0', contacto: 'Ernesto Rojas', tel: '0261-7556677', pago: 'Contado', entrega: '1 día', calif: 4.8 }
      ],

      requisiciones: [
        { id: 'REQ-0121', fecha: d(-2), depto: 'Pabellón', items: [{ prod: 'I11', qty: 60 }, { prod: 'I10', qty: 200 }], estado: 'Convertida', oc: 'OC-0450' },
        { id: 'REQ-0122', fecha: d(-1), depto: 'Farmacia', items: [{ prod: 'I07', qty: 50 }], estado: 'Por aprobar', oc: null },
        { id: 'REQ-0123', fecha: d(0), depto: 'Farmacia', items: [{ prod: 'I02', qty: 100 }, { prod: 'I06', qty: 60 }], estado: 'En cotización', oc: null }
      ],
      ordenes: [
        { id: 'OC-0450', fecha: d(-2), prov: 'PR3', req: 'REQ-0121', alm: 'PAB', entrega: 5, pago: 'Contado', items: [{ prod: 'I11', qty: 60, costo: 3.10, recibido: 40 }, { prod: 'I10', qty: 200, costo: 0.42, recibido: 200 }], estado: 'Recibida parcial', recibidaFecha: d(0) },
        { id: 'OC-0451', fecha: d(-6), prov: 'PR1', req: null, alm: 'FAR', entrega: 2, pago: 'Crédito 30 días', items: [{ prod: 'I05', qty: 80, costo: 1.90, recibido: 80 }], estado: 'Recibida', recibidaFecha: d(-4) }
      ],
      cotizaciones: [],
      cuentasPagar: [
        { id: 'CP-0001', oc: 'OC-0451', prov: 'PR1', monto: 152, emision: d(-4), vence: d(26), estado: 'Pendiente' },
        { id: 'CP-0002', oc: 'OC-0450', prov: 'PR3', monto: 208, emision: d(0), vence: d(0), estado: 'Pendiente' }
      ],
      evaluaciones: [{ oc: 'OC-0451', prov: 'PR1', puntualidad: 5, calidad: 4, fecha: d(-3) }],

      kardex: [
        { id: 'K-0497', fecha: dt(-1, 9, 15), tipo: 'Entrada', prod: 'I05', lote: 'PA-2409', qty: 80, alm: 'FAR', ref: 'OC-0451', user: 'María Villalobos' },
        { id: 'K-0498', fecha: dt(-1, 14, 2), tipo: 'Salida', prod: 'I03', lote: 'SF-2405', qty: 4, alm: 'FAR', ref: 'C-2038', user: 'Lcda. Carla Rincón' },
        { id: 'K-0499', fecha: dt(0, 7, 40), tipo: 'Salida', prod: 'I01', lote: 'CF-2311', qty: 2, alm: 'FAR', ref: 'C-2039', user: 'Lcda. Carla Rincón' }
      ],

      camas: [
        { id: '201', piso: 'Piso 2 · Medicina interna', estado: 'Ocupada', pac: 'P-1002', desde: d(-3), dx: 'E11.9 Diabetes descompensada', dieta: 'Hipoglucídica', cuenta: 'C-2038' },
        { id: '202', piso: 'Piso 2 · Medicina interna', estado: 'Libre' },
        { id: '203', piso: 'Piso 2 · Medicina interna', estado: 'Ocupada', pac: 'P-1004', desde: d(-5), dx: 'J44.1 EPOC exacerbado', dieta: 'Normal', cuenta: 'C-2036' },
        { id: '204', piso: 'Piso 2 · Medicina interna', estado: 'Limpieza' },
        { id: '205', piso: 'Piso 2 · Medicina interna', estado: 'Libre' },
        { id: '206', piso: 'Piso 2 · Medicina interna', estado: 'Ocupada', pac: 'P-1010', desde: d(-1), dx: 'N18.4 Enfermedad renal crónica', dieta: 'Hiposódica', cuenta: 'C-2040' },
        { id: '301', piso: 'Piso 3 · Cirugía', estado: 'Ocupada', pac: 'P-1006', desde: d(-1), dx: 'K35.8 Apendicitis aguda', dieta: 'Líquida', cuenta: 'C-2039' },
        { id: '302', piso: 'Piso 3 · Cirugía', estado: 'Libre' },
        { id: '303', piso: 'Piso 3 · Cirugía', estado: 'Aislamiento', pac: 'P-1008', desde: d(-2), dx: 'I21.9 Infarto agudo de miocardio', dieta: 'Hiposódica', cuenta: 'C-2037' },
        { id: '304', piso: 'Piso 3 · Cirugía', estado: 'Libre' },
        { id: 'U1', piso: 'UCI', estado: 'Libre' },
        { id: 'U2', piso: 'UCI', estado: 'Libre' },
        { id: 'U3', piso: 'UCI', estado: 'Bloqueada', nota: 'Monitor en reparación' }
      ],

      cuentas: [
        { id: 'C-2041', pac: 'P-1005', tipo: 'Cirugía', abierta: d(0), estado: 'Abierta', items: [{ t: 'S', ref: 'S09', desc: 'Derecho de quirófano · 1 hora', qty: 1, precio: 280, iva: false }] },
        { id: 'C-2042', pac: 'P-1012', tipo: 'Cirugía', abierta: d(0), estado: 'Abierta', items: [{ t: 'S', ref: 'S09', desc: 'Derecho de quirófano · 1 hora', qty: 1, precio: 280, iva: false }] },
        { id: 'C-2043', pac: 'P-1009', tipo: 'Cirugía', abierta: d(0), estado: 'Abierta', items: [{ t: 'S', ref: 'S09', desc: 'Derecho de quirófano · 1 hora', qty: 1, precio: 280, iva: false }] },
        { id: 'C-2036', pac: 'P-1004', tipo: 'Hospitalización', abierta: d(-5), estado: 'Abierta', items: [
          { t: 'S', ref: 'S02', desc: 'Día de hospitalización · habitación individual', qty: 5, precio: 120, iva: false },
          { t: 'I', ref: 'I02', desc: 'Ceftriaxona 1 g · vial', qty: 8, precio: 4.5, iva: false },
          { t: 'S', ref: 'S07', desc: 'Rayos X de tórax PA', qty: 1, precio: 25, iva: false }] },
        { id: 'C-2037', pac: 'P-1008', tipo: 'Hospitalización', abierta: d(-2), estado: 'Abierta', items: [
          { t: 'S', ref: 'S02', desc: 'Día de hospitalización · habitación individual', qty: 2, precio: 120, iva: false },
          { t: 'I', ref: 'I07', desc: 'Enoxaparina 40 mg · jeringa', qty: 4, precio: 6.4, iva: false }] },
        { id: 'C-2038', pac: 'P-1002', tipo: 'Hospitalización', abierta: d(-3), estado: 'Abierta', anticipos: [{ monto: 100, medio: 'Zelle', fecha: d(-3) }], items: [
          { t: 'S', ref: 'S02', desc: 'Día de hospitalización · habitación individual', qty: 3, precio: 120, iva: false },
          { t: 'I', ref: 'I03', desc: 'Solución fisiológica 0,9 % · 1000 ml', qty: 4, precio: 2.1, iva: false },
          { t: 'S', ref: 'S06', desc: 'Química sanguínea (6 parámetros)', qty: 1, precio: 18, iva: false }] },
        { id: 'C-2039', pac: 'P-1006', tipo: 'Hospitalización', abierta: d(-1), estado: 'Abierta', items: [
          { t: 'S', ref: 'S09', desc: 'Derecho de quirófano · 1 hora', qty: 2, precio: 280, iva: false },
          { t: 'I', ref: 'I01', desc: 'Cefazolina 1 g · vial', qty: 2, precio: 3.8, iva: false },
          { t: 'S', ref: 'S11', desc: 'Kit de admisión y aseo personal', qty: 1, precio: 6, iva: true }] },
        { id: 'C-2040', pac: 'P-1010', tipo: 'Hospitalización', abierta: d(-1), estado: 'Abierta', items: [
          { t: 'S', ref: 'S02', desc: 'Día de hospitalización · habitación individual', qty: 1, precio: 120, iva: false }] }
      ],

      facturas: [
        { id: 'F-001247', control: '00-012447', fiscal: 'Confirmada', fecha: dt(-3, 11, 15), pac: 'P-1001', cuenta: 'C-2030', items: [{ desc: 'Consulta especializada', qty: 1, precio: 40, iva: false }, { desc: 'Hematología completa', qty: 1, precio: 12, iva: false }], subtotal: 52, descPct: 0, descMonto: 0, ivaMonto: 0, total: 52, tasa: 248.35, igtf: 0, estado: 'Por cobrar', pagos: [], pagador: 'Seguros Horizonte' },
        { id: 'F-001246', control: 'TAL-00007', fiscal: 'Contingencia', fecha: dt(0, 7, 50), pac: 'P-1005', cuenta: 'C-2029', items: [{ desc: 'Consulta especializada', qty: 1, precio: 40, iva: false }], subtotal: 40, descPct: 0, descMonto: 0, ivaMonto: 0, total: 40, tasa: 248.35, igtf: 1.2, estado: 'Pagada', pagos: [{ medio: 'Efectivo USD', usd: 40 }], pagador: 'Paciente' },
        { id: 'F-001248', control: '00-012448', fecha: dt(0, 8, 20), pac: 'P-1003', cuenta: 'C-2033', items: [{ desc: 'Consulta especializada', qty: 1, precio: 40, iva: false }, { desc: 'Ecografía abdominal', qty: 1, precio: 45, iva: false }], subtotal: 85, ivaMonto: 0, total: 85, tasa: 248.35, igtf: 2.55, estado: 'Pagada', pagos: [{ medio: 'Efectivo USD', usd: 85 }] },
        { id: 'F-001249', control: '00-012449', fecha: dt(0, 9, 5), pac: 'P-1011', cuenta: 'C-2034', items: [{ desc: 'Consulta especializada', qty: 1, precio: 40, iva: false }, { desc: 'Rayos X de tórax PA', qty: 1, precio: 25, iva: false }], subtotal: 65, ivaMonto: 0, total: 65, tasa: 248.35, igtf: 0, estado: 'Pagada', pagos: [{ medio: 'Pago móvil Bs', usd: 65 }] },
        { id: 'F-001250', control: '00-012450', fecha: dt(0, 9, 48), pac: 'P-1012', cuenta: 'C-2035', items: [{ desc: 'Consulta especializada', qty: 1, precio: 40, iva: false }, { desc: 'Hematología completa', qty: 1, precio: 12, iva: false }], subtotal: 52, ivaMonto: 0, total: 52, tasa: 248.35, igtf: 0, estado: 'Pagada', pagos: [{ medio: 'Punto de venta Bs', usd: 52 }] }
      ],

      // Histórico de ingresos (USD) para gráficos, del día -6 al día -1
      historico: [1840, 2210, 1975, 2630, 2405, 1520],

      citas: [
        { id: 'CT-0021', hora: '08:00', med: 'M1', pac: 'P-1003', estado: 'Atendida', motivo: 'Control' },
        { id: 'CT-0022', hora: '08:30', med: 'M2', pac: 'P-1008', estado: 'Inasistencia', motivo: 'Ecocardiograma' },
        { id: 'CT-0023', hora: '09:00', med: 'M1', pac: 'P-1011', estado: 'Atendida', motivo: 'Dolor torácico' },
        { id: 'CT-0024', hora: '09:30', med: 'M4', pac: 'P-1007', estado: 'En espera', motivo: 'Crisis asmática leve' },
        { id: 'CT-0025', hora: '10:00', med: 'M3', pac: 'P-1012', estado: 'Atendida', motivo: 'Dolor de rodilla' },
        { id: 'CT-0026', hora: '10:30', med: 'M2', pac: 'P-1002', estado: 'Programada', motivo: 'Control cardiológico' },
        { id: 'CT-0027', hora: '11:00', med: 'M5', pac: 'P-1009', estado: 'Programada', motivo: 'Valoración prequirúrgica' },
        { id: 'CT-0028', hora: '14:00', med: 'M1', pac: 'P-1005', estado: 'Programada', motivo: 'Cefalea recurrente' },
        { id: 'CT-0029', hora: '15:00', med: 'M3', pac: 'P-1001', estado: 'Programada', motivo: 'Lumbalgia' },
        { id: 'CT-0030', hora: '16:00', med: 'M4', pac: 'P-1007', estado: 'Programada', motivo: 'Control pediátrico' }
      ],

      hce: {
        'P-1002': {
          vitales: { pa: '150/95', fc: 92, fr: 18, temp: 36.8, sat: 96, glic: 285 },
          dx: [{ cie: 'E11.9', desc: 'Diabetes mellitus tipo 2 descompensada' }, { cie: 'I10', desc: 'Hipertensión esencial' }],
          evol: [
            { fecha: dt(-3, 11, 0), autor: 'Dr. Luis Paz', tipo: 'Ingreso', nota: 'Paciente con poliuria, polidipsia y glicemia de 410 mg/dl. Se inicia esquema de insulina y se hidrata.' },
            { fecha: dt(-1, 8, 30), autor: 'Dr. Luis Paz', tipo: 'Evolución', nota: 'Mejoría clínica. Glicemias entre 180 y 250. Se ajusta insulina basal.' },
            { fecha: dt(0, 7, 10), autor: 'Lcda. Carla Rincón', tipo: 'Enfermería', nota: 'Paciente tranquilo, tolera dieta. Vía periférica permeable.' }
          ],
          meds: ['Insulina glargina 20 UI noche', 'Insulina lispro según esquema', 'Losartán 50 mg c/12h']
        },
        'P-1006': {
          vitales: { pa: '120/80', fc: 84, fr: 16, temp: 37.4, sat: 98, glic: 102 },
          dx: [{ cie: 'K35.8', desc: 'Apendicitis aguda' }],
          evol: [
            { fecha: dt(-1, 18, 20), autor: 'Dr. José Atencio', tipo: 'Ingreso', nota: 'Dolor en fosa ilíaca derecha de 18 h de evolución. Blumberg positivo. Se programa apendicectomía laparoscópica.' },
            { fecha: dt(0, 7, 0), autor: 'Dr. José Atencio', tipo: 'Posoperatorio', nota: 'Posoperatorio inmediato sin complicaciones. Inicia dieta líquida.' }
          ],
          meds: ['Cefazolina 1 g IV c/8h', 'Paracetamol 1 g IV c/8h', 'Omeprazol 40 mg IV OD']
        },
        'P-1001': {
          vitales: { pa: '135/85', fc: 76, fr: 16, temp: 36.5, sat: 99, glic: 98 },
          dx: [{ cie: 'I10', desc: 'Hipertensión esencial' }],
          evol: [{ fecha: dt(-40, 10, 0), autor: 'Dr. Luis Paz', tipo: 'Consulta', nota: 'Control de hipertensión. Buena adherencia. Continúa tratamiento.' }],
          meds: ['Amlodipino 5 mg OD']
        }
      },

      ordenesLab: [
        { id: 'LB-0085', fecha: dt(0, 6, 30), pac: 'P-1002', examen: 'Química sanguínea (6 parámetros)', origen: 'Cama 201', estado: 'Validada', resultado: 'Glicemia 212 mg/dl · Urea 38 · Creatinina 1,1' },
        { id: 'LB-0086', fecha: dt(0, 6, 45), pac: 'P-1006', examen: 'Hematología completa', origen: 'Cama 301', estado: 'En proceso', resultado: '' },
        { id: 'LB-0087', fecha: dt(0, 7, 5), pac: 'P-1010', examen: 'Química sanguínea (6 parámetros)', origen: 'Cama 206', estado: 'Pendiente', resultado: '' }
      ],

      cirugias: [
        { qf: 1, pac: 'P-1009', proc: 'Cesárea segmentaria', cirujano: 'Dra. Rosa Bracho', hora: '07:30', fase: 'Recuperación' },
        { qf: 2, pac: 'P-1012', proc: 'Artroscopia de rodilla', cirujano: 'Dr. Andrés Chacín', hora: '09:00', fase: 'En cirugía' },
        { qf: 3, pac: null },
        { qf: 4, pac: 'P-1005', proc: 'Colecistectomía laparoscópica', cirujano: 'Dr. José Atencio', hora: '11:30', fase: 'Preoperatorio' },
        { qf: 5, pac: null }
      ],

      comandas: [],
      cierres: [],
      bitacora: [
        { fecha: dt(0, 7, 2), user: 'Lcda. Carla Rincón', rol: 'Enfermería', mod: 'Hospitalización', accion: 'Nota de enfermería', ref: 'P-1002' },
        { fecha: dt(0, 7, 40), user: 'Lcda. Carla Rincón', rol: 'Enfermería', mod: 'Inventario', accion: 'Salida a cuenta', ref: 'C-2039' },
        { fecha: dt(0, 8, 20), user: 'Pedro Urdaneta', rol: 'Caja y admisión', mod: 'Facturación', accion: 'Factura emitida y cobrada', ref: 'F-001248' },
        { fecha: dt(0, 9, 5), user: 'Pedro Urdaneta', rol: 'Caja y admisión', mod: 'Facturación', accion: 'Factura emitida y cobrada', ref: 'F-001249' },
        { fecha: dt(0, 9, 48), user: 'Pedro Urdaneta', rol: 'Caja y admisión', mod: 'Facturación', accion: 'Factura emitida y cobrada', ref: 'F-001250' }
      ].reverse(),
      transacciones: []
    };
    const PRES = { I01: [['Caja x10', 10]], I02: [['Caja x10', 10]], I03: [['Caja x12', 12]], I08: [['Caja x100', 100], ['Bolsa x50', 50]], I10: [['Caja x50', 50]], I12: [['Caja x20', 20]], I14: [['Saco 25 kg', 25]] };
    st.productos.forEach(p => { p.pres = (PRES[p.id] || []).map(x => ({ n: x[0], f: x[1] })); });
    const CORR = { 'P-1001': 'maria.romero@correo.demo', 'P-1002': 'carlos.ferrer@correo.demo', 'P-1003': 'luisa.ortega@correo.demo', 'P-1005': 'andrea.petit@correo.demo', 'P-1006': 'jose.bracho@correo.demo' };
    st.pacientes.forEach(p => { if (CORR[p.id]) p.correo = CORR[p.id]; });
    Z.precios(st);
    Z.cotizar(st, st.requisiciones.find(r => r.id === 'REQ-0123'));
    return st;
  };

  /* Lista de precios por proveedor (2 a 3 por producto) */
  Z.precios = function (st) {
    const dias = (p) => parseInt(p.entrega, 10) || 3;
    st.preciosProv = [];
    st.productos.forEach((pr, i) => {
      const base = pr.precio * (pr.cat === 'Alimentos' ? 0.75 : 0.66);
      const provs = pr.cat === 'Alimentos' ? [['PR4', 1], ['PR2', 1.12]] :
        (i % 2 ? [['PR1', 1], ['PR2', 0.94], ['PR3', 1.08]] : [['PR1', 1], ['PR2', 1.07], ['PR3', 0.93]]);
      provs.forEach(([id, f]) => { const pv = st.proveedores.find(x => x.id === id); st.preciosProv.push({ prod: pr.id, prov: id, costo: +(base * f).toFixed(2), entrega: dias(pv) + (i % 3 === 0 ? 1 : 0) }); });
    });
  };
  /* Genera una cotización por proveedor que ofrece todos los productos de la requisición */
  Z.cotizar = function (st, req) {
    const ids = [...new Set(st.preciosProv.filter(x => req.items.every(it => st.preciosProv.some(y => y.prov === x.prov && y.prod === it.prod))).map(x => x.prov))];
    ids.forEach(pid => {
      const pv = st.proveedores.find(x => x.id === pid);
      const items = req.items.map(it => ({ prod: it.prod, qty: it.qty, costo: st.preciosProv.find(x => x.prov === pid && x.prod === it.prod).costo }));
      st.cotizaciones.push({ id: 'COT-' + String(++st.seq.cot).padStart(4, '0'), req: req.id, prov: pid, fecha: new Date().toISOString().slice(0, 10), items,
        entrega: Math.max.apply(null, req.items.map(it => st.preciosProv.find(x => x.prov === pid && x.prod === it.prod).entrega)), pago: pv.pago, estado: 'Recibida' });
    });
  };
})();
