/* Zentra · Demo — estado en memoria y acciones transaccionales.
   Cada acción toca todos los módulos involucrados, escribe en la bitácora y publica una transacción.
   No se usa localStorage, sessionStorage ni cookies: nada se guarda. */
(function () {
  const listeners = [];
  const pad = (n, w) => String(n).padStart(w, '0');
  const now = () => new Date().toISOString();
  const hoy = () => now().slice(0, 10);

  const S = {
    s: null,
    session: null,

    reset() {
      S.s = Z.seedFactory();
      S.s.camas.filter(c => c.pac).forEach(c => S._comanda(c, 'Almuerzo', true));
      S._acc = {}; S._alertasVenc();
      S.emit();
    },
    on(fn) { listeners.push(fn); },
    emit() { listeners.forEach(fn => fn()); },

    _alertasVenc() {
      const n = S.s.productos.flatMap(p => p.lotes.filter(l => Z.fmt.dias(l.vence) <= 60).map(l => p.nombre.split(' · ')[0] + ' (lote ' + l.lote + ', ' + S.alm(l.alm).nombre + ', ' + Z.fmt.dias(l.vence) + ' d)'));
      if (n.length) S.notificar('Lotes por vencer (' + n.length + ')', n.slice(0, 3).join('; ') + (n.length > 3 ? '…' : ''), 'calendar-clock', 'inventario');
    },
    auditarAcceso(pacId) {
      const k = (S.session && S.session.user) + ':' + pacId; S._acc = S._acc || {};
      if (S._acc[k]) return; S._acc[k] = 1;
      S.audit('Historia clínica', 'Acceso a la historia clínica de ' + S.pac(pacId).nombre, pacId);
    },

    /* ---------- sesión ---------- */
    credenciales(user, pass) {
      const nombre = String(user || '').trim();
      const u = S.s.usuarios.find(x => x.user.toLowerCase() === nombre.toLowerCase());
      const fallo = (m) => { S.s.accesos.unshift({ fecha: now(), user: nombre || '(vacío)', resultado: 'Fallido', motivo: m }); S.err(m === 'Usuario inactivo' ? 'Usuario inactivo. Un administrador debe activarlo.' : m); };
      if (!u || u.pass !== pass) fallo('Usuario o contraseña incorrectos');
      if (!u.activo) fallo('Usuario inactivo');
      return u;
    },
    necesita2FA(u) { return !!S.s.params.doble && ['admin', 'caja'].includes(u.rol); },
    abrirSesion(u, doble) {
      S.session = { user: u.user };
      S.s.accesos.unshift({ fecha: now(), user: u.user, resultado: 'Correcto', motivo: doble ? 'Doble factor verificado' : '' });
      S.audit('Seguridad', 'Inicio de sesión', u.user);
    },
    login(user, pass) { const u = S.credenciales(user, pass); S.abrirSesion(u); return u; },
    puede(a) { const u = S.usuario(); if (!u) return true; const r = S.s.roles[u.rol]; return r.mods === '*' || (S.s.acciones[u.rol] || []).includes(a); },
    exigir(a) { if (!S.puede(a)) S.err('Su rol (' + S.rolLabel() + ') no tiene permiso para ' + ({ anular: 'anular o eliminar', aprobar: 'aprobar' }[a] || a) + '. Pida a un administrador que lo habilite en Configuración → Permisos por acción.'); },
    toggleAccion(rol, a) {
      const l = S.s.acciones[rol], i = l.indexOf(a);
      if (i >= 0) l.splice(i, 1); else l.push(a);
      S.audit('Usuarios', (i >= 0 ? 'Acción retirada: ' : 'Acción otorgada: ') + a + ' a ' + S.s.roles[rol].label, rol); S.emit();
    },
    recuperarClave(dato) {
      dato = String(dato || '').trim().toLowerCase(); if (!dato) S.err('Escriba su usuario o correo');
      const u = S.s.usuarios.find(x => x.user.toLowerCase() === dato || (x.correo || '').toLowerCase() === dato);
      if (!u) S.err('No encontramos ese usuario o correo');
      S.s.recup = { user: u.user, codigo: '482915' };
      S.s.accesos.unshift({ fecha: now(), user: u.user, resultado: 'Recuperación', motivo: 'Código enviado a ' + u.correo });
      return { user: u.user, correo: u.correo, codigo: '482915' };
    },
    restablecerClave(codigo, nueva) {
      if (!S.s.recup || S.s.recup.codigo !== String(codigo).trim()) S.err('Código incorrecto o vencido');
      if (!nueva || nueva.length < 6) S.err('La contraseña debe tener al menos 6 caracteres');
      const u = S.s.usuarios.find(x => x.user === S.s.recup.user); u.pass = nueva; S.s.recup = null;
      S.s.accesos.unshift({ fecha: now(), user: u.user, resultado: 'Recuperación', motivo: 'Contraseña restablecida' });
      S.audit('Seguridad', 'Contraseña restablecida por recuperación', u.user);
    },
    usuario() { return S.session ? S.s.usuarios.find(u => u.user === S.session.user) : null; },
    rolKey() { const u = S.usuario(); return u ? u.rol : null; },
    user() { const u = S.usuario(); return u ? u.nombre : 'Sistema'; },
    rolLabel() { const u = S.usuario(); return u ? S.s.roles[u.rol].label : ''; },

    /* ---------- utilidades ---------- */
    pac(id) { return S.s.pacientes.find(p => p.id === id); },
    prod(id) { return S.s.productos.find(p => p.id === id); },
    med(id) { return S.s.medicos.find(m => m.id === id) || { nombre: '(médico eliminado)', esp: '', cons: '' }; },
    prov(id) { return S.s.proveedores.find(p => p.id === id) || { nombre: '—', pago: '' }; },
    cuenta(id) { return S.s.cuentas.find(c => c.id === id); },
    factura(id) { return S.s.facturas.find(f => f.id === id); },
    alm(id) { return S.s.almacenes.find(a => a.id === id); },
    stock(prodId, alm) {
      const p = S.prod(prodId); if (!p) return 0;
      return p.lotes.filter(l => !alm || l.alm === alm).reduce((a, l) => a + l.qty, 0);
    },
    cuentaAbiertaDe(pacId) { return S.s.cuentas.find(c => c.pac === pacId && c.estado === 'Abierta'); },
    totales(items, descPct) {
      const d = Math.min(Math.max(+descPct || 0, 0), 100) / 100;
      const subtotal = items.reduce((a, i) => a + i.qty * i.precio, 0);
      const base = items.filter(i => i.iva).reduce((a, i) => a + i.qty * i.precio, 0) * (1 - d);
      const descMonto = subtotal * d;
      const ivaMonto = base * S.s.params.iva;
      return { subtotal, descMonto, base, ivaMonto, total: subtotal - descMonto + ivaMonto };
    },
    err(msg) { const e = new Error(msg); e.demo = true; throw e; },

    audit(mod, accion, ref) {
      S.s.bitacora.unshift({ fecha: now(), user: S.user(), rol: S.rolLabel(), mod, accion, ref: ref || '' });
    },
    tx(titulo, modulos, ref) {
      S.s.transacciones.unshift({ fecha: now(), titulo, modulos, ref });
      if (Z.ui) Z.ui.pulseTx();
    },
    notificar(titulo, texto, icon, vista) {
      S.s.notifs.unshift({ fecha: now(), titulo, texto, icon: icon || 'bell', vista: vista || '', leida: false });
    },
    leerNotifs() { S.s.notifs.forEach(n => { n.leida = true; }); S.emit(); },
    _checkStock(prodId) {
      const p = S.prod(prodId);
      if (p && S.stock(prodId) < p.min && !S.s.notifs.some(n => !n.leida && n.titulo === 'Bajo mínimo: ' + p.nombre))
        S.notificar('Bajo mínimo: ' + p.nombre, 'Existencia ' + S.stock(prodId) + ', mínimo ' + p.min + '. Genere una requisición.', 'alert-triangle', 'inventario');
    },
    _kardex(tipo, prod, lote, qty, alm, ref) {
      S.s.kardex.unshift({ id: 'K-' + pad(++S.s.seq.kdx, 4), fecha: now(), tipo, prod, lote, qty, alm, ref, user: S.user() });
    },
    _comanda(cama, turno, seed) {
      const p = S.pac(cama.pac);
      S.s.comandas.unshift({ id: 'CM-' + pad(++S.s.seq.cmd, 4), cama: cama.id, pac: cama.pac, dieta: cama.dieta || 'Normal', turno,
        alergias: p ? p.alergias.slice() : [], estado: seed && cama.id === '203' ? 'Despachada' : 'Pendiente' });
    },

    /* ---------- CRUD genérico (catálogos) ---------- */
    guardar(col, item, o) {
      const list = S.s[col];
      if (item.id && list.some(x => x.id === item.id)) {
        Object.assign(list.find(x => x.id === item.id), item);
        S.audit(o.mod, 'Editado: ' + o.label(item), item.id);
        S.tx(o.label(item) + ' editado', [o.mod, 'Bitácora'], item.id);
      } else {
        item.id = o.prefijo + pad(++S.s.seq[o.seq], o.w || 2);
        list.push(item);
        S.audit(o.mod, 'Creado: ' + o.label(item), item.id);
        S.tx(o.label(item) + ' creado', [o.mod, 'Bitácora'], item.id);
      }
      S.emit(); return item;
    },
    eliminar(col, id, o) {
      const list = S.s[col], it = list.find(x => x.id === id);
      if (o.enUso && o.enUso(it)) S.err(o.motivo || 'No se puede eliminar: tiene movimientos registrados');
      S.s[col] = list.filter(x => x.id !== id);
      S.audit(o.mod, 'Eliminado: ' + o.label(it), id);
      S.tx(o.label(it) + ' eliminado', [o.mod, 'Bitácora'], id);
      S.emit();
    },

    /* ---------- M01 · Usuarios y permisos ---------- */
    guardarUsuario(d, original) {
      d.user = (d.user || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,}$/.test(d.user)) S.err('El usuario debe tener al menos 3 caracteres (letras, números, punto o guion)');
      if (!original && S.s.usuarios.some(u => u.user === d.user)) S.err('Ese usuario ya existe');
      if (original && original !== d.user && S.s.usuarios.some(u => u.user === d.user)) S.err('Ese usuario ya existe');
      if (!original && !d.pass) S.err('Asigne una contraseña');
      if (original === (S.session && S.session.user) && !d.activo) S.err('No puede desactivar su propio usuario');
      if (original) {
        const u = S.s.usuarios.find(x => x.user === original);
        Object.assign(u, d, { pass: d.pass || u.pass });
        if (S.session && S.session.user === original) S.session.user = d.user;
        S.audit('Usuarios', 'Usuario editado', d.user);
      } else { S.s.usuarios.push(d); S.audit('Usuarios', 'Usuario creado con rol ' + S.s.roles[d.rol].label, d.user); }
      S.tx('Usuario ' + d.user + (original ? ' editado' : ' creado'), ['Usuarios y roles', 'Bitácora'], d.user);
      S.emit();
    },
    togglePermiso(rol, mod) {
      const r = S.s.roles[rol]; if (r.mods === '*') return;
      const i = r.mods.indexOf(mod);
      if (i >= 0) r.mods.splice(i, 1); else r.mods.push(mod);
      if (mod === 'quirofano' && i < 0 && !r.mods.includes('monitor')) r.mods.push('monitor');
      S.audit('Usuarios', (i >= 0 ? 'Permiso retirado: ' : 'Permiso otorgado: ') + mod + ' a ' + r.label, rol);
      S.emit();
    },

    /* ---------- M04 · Pacientes y cuentas ---------- */
    registrarPaciente(d) {
      const ced = (d.cedula || '').trim().toUpperCase();
      if (!ced || !d.nombre) S.err('Cédula y nombre son obligatorios');
      if (S.s.pacientes.some(p => p.cedula.replace(/\W/g, '') === ced.replace(/\W/g, ''))) S.err('Ya existe un paciente con esa cédula');
      const p = { id: 'P-' + (++S.s.seq.pac), cedula: ced, nombre: d.nombre.trim(), nac: d.nac || '', sexo: d.sexo || 'F', tel: d.tel || '', correo: d.correo || '', rif: d.rif || '', dirFiscal: d.dirFiscal || '',
        seguro: d.seguro || 'Particular', sangre: d.sangre || '', alergias: d.alergias || [], antecedentes: d.antecedentes || [] };
      S.s.pacientes.unshift(p);
      S.audit('Pacientes', 'Paciente creado', p.id);
      S.tx('Paciente ' + p.nombre + ' registrado', ['Pacientes', 'Bitácora'], p.id);
      S.emit(); return p;
    },
    editarPaciente(id, d) {
      const p = S.pac(id), ced = (d.cedula || '').trim().toUpperCase();
      if (!ced || !d.nombre) S.err('Cédula y nombre son obligatorios');
      if (S.s.pacientes.some(x => x.id !== id && x.cedula.replace(/\W/g, '') === ced.replace(/\W/g, ''))) S.err('Ya existe otro paciente con esa cédula');
      Object.assign(p, d, { cedula: ced });
      S.audit('Pacientes', 'Ficha editada', id);
      S.tx('Ficha de ' + p.nombre + ' actualizada', ['Pacientes', 'Bitácora'], id);
      S.emit();
    },
    eliminarPaciente(id) {
      const s = S.s;
      if (s.cuentas.some(c => c.pac === id) || s.citas.some(c => c.pac === id) || s.camas.some(c => c.pac === id) || s.facturas.some(f => f.pac === id))
        S.err('No se puede eliminar: tiene cuentas, citas o facturas registradas');
      const p = S.pac(id); s.pacientes = s.pacientes.filter(x => x.id !== id);
      S.audit('Pacientes', 'Paciente eliminado: ' + p.nombre, id);
      S.tx('Paciente ' + p.nombre + ' eliminado', ['Pacientes', 'Bitácora'], id);
      S.emit();
    },
    abrirCuenta(pacId, tipo) {
      const existente = S.cuentaAbiertaDe(pacId);
      if (existente) return existente;
      const c = { id: 'C-' + (++S.s.seq.cta), pac: pacId, tipo: tipo || 'Ambulatoria', abierta: hoy(), estado: 'Abierta', items: [] };
      S.s.cuentas.unshift(c);
      S.audit('Pacientes', 'Cuenta de ingreso abierta (' + c.tipo + ')', c.id);
      return c;
    },
    cargarServicio(cuentaId, servId, qty, silent) {
      const c = S.cuenta(cuentaId), sv = S.s.servicios.find(x => x.id === servId);
      if (!c || c.estado !== 'Abierta') S.err('La cuenta no está abierta');
      if (!sv) S.err('Servicio no encontrado');
      qty = Math.max(1, +qty || 1);
      c.items.push({ t: 'S', ref: sv.id, desc: sv.nombre, qty, precio: sv.precio, iva: sv.iva });
      S.audit('Pacientes', 'Cargo de servicio: ' + sv.nombre + ' × ' + qty, c.id);
      if (!silent) { S.tx('Cargo ' + sv.nombre + ' a ' + c.id, ['Cuentas', 'Bitácora'], c.id); S.emit(); }
    },
    cargarInsumo(cuentaId, prodId, qty, alm) {
      const c = S.cuenta(cuentaId), p = S.prod(prodId);
      alm = alm || 'FAR'; qty = Math.max(1, +qty || 1);
      if (!c || c.estado !== 'Abierta') S.err('La cuenta no está abierta');
      if (S.stock(prodId, alm) < qty) S.err('Existencia insuficiente en ' + S.alm(alm).nombre + ' (' + S.stock(prodId, alm) + ' disponibles)');
      let falta = qty; const usados = [];
      p.lotes.filter(l => l.alm === alm && l.qty > 0).sort((a, b) => a.vence.localeCompare(b.vence)).forEach(l => {
        if (!falta) return; const t = Math.min(l.qty, falta); l.qty -= t; falta -= t; usados.push({ lote: l.lote, alm, vence: l.vence, qty: t });
      });
      p.lotes = p.lotes.filter(l => l.qty > 0);
      usados.forEach(u => S._kardex('Salida', prodId, u.lote, u.qty, alm, c.id));
      c.items.push({ t: 'I', ref: p.id, desc: p.nombre, qty, precio: p.precio, iva: false, lotes: usados });
      S.audit('Inventario', 'Salida a cuenta: ' + p.nombre + ' × ' + qty + ' (lote ' + usados.map(u => u.lote).join(', ') + ')', c.id);
      S.tx(qty + ' × ' + p.nombre + ' cargado a ' + c.id, ['Cuentas', 'Inventario', 'Kardex', 'Bitácora'], c.id);
      S._checkStock(prodId);
      S.emit();
    },
    quitarCargo(cuentaId, idx) {
      const c = S.cuenta(cuentaId);
      if (!c || c.estado !== 'Abierta') S.err('Solo se corrigen cuentas abiertas');
      const it = c.items[idx];
      const mods = ['Cuentas', 'Bitácora'];
      if (it.t === 'I') {
        const p = S.prod(it.ref);
        (it.lotes || [{ lote: 'DEV-' + c.id, alm: 'FAR', vence: hoy(), qty: it.qty }]).forEach(u => {
          const l = p.lotes.find(x => x.lote === u.lote && x.alm === u.alm);
          if (l) l.qty += u.qty; else p.lotes.push({ lote: u.lote, vence: u.vence, alm: u.alm, qty: u.qty });
          S._kardex('Entrada', it.ref, u.lote, u.qty, u.alm, 'Devolución ' + c.id);
        });
        mods.splice(1, 0, 'Inventario', 'Kardex');
      }
      c.items.splice(idx, 1);
      S.audit('Pacientes', 'Cargo anulado: ' + it.desc + ' × ' + it.qty, c.id);
      S.tx('Cargo ' + it.desc + ' quitado de ' + c.id + (it.t === 'I' ? ' · devuelto a su lote' : ''), mods, c.id);
      S.emit();
    },

    registrarAnticipo(cuentaId, monto, medio) {
      const c = S.cuenta(cuentaId); monto = +monto;
      if (!c || c.estado !== 'Abierta') S.err('La cuenta no está abierta');
      if (!(monto > 0)) S.err('Monto inválido');
      (c.anticipos = c.anticipos || []).push({ monto, medio, fecha: hoy() });
      S.audit('Pacientes', 'Anticipo recibido $' + monto.toFixed(2) + ' (' + medio + ')', c.id);
      S.tx('Anticipo de ' + '$' + monto.toFixed(2) + ' a la cuenta ' + c.id, ['Cuentas', 'Caja', 'Bitácora'], c.id);
      S.emit();
    },
    cerrarCuenta(cuentaId) {
      const c = S.cuenta(cuentaId);
      if (!c || c.estado !== 'Abierta') S.err('La cuenta no está abierta');
      if (c.items.length) S.err('La cuenta tiene cargos: facture o quite los cargos antes de cerrarla');
      if (S.s.camas.some(x => x.cuenta === c.id)) S.err('El paciente sigue hospitalizado con esta cuenta');
      const dev = (c.anticipos || []).reduce((a, x) => a + x.monto, 0);
      c.estado = 'Cerrada'; c.devuelto = dev;
      S.audit('Pacientes', 'Cuenta cerrada sin cargos' + (dev ? ' · anticipos devueltos $' + dev.toFixed(2) : ''), c.id);
      S.tx('Cuenta ' + c.id + ' cerrada', ['Cuentas', 'Bitácora'], c.id); S.emit(); return dev;
    },
    devolverCargo(cuentaId, idx, qty) {
      const c = S.cuenta(cuentaId), it = c.items[idx]; qty = +qty;
      if (!(qty > 0) || qty > it.qty) S.err('Cantidad inválida (máximo ' + it.qty + ')');
      if (qty === it.qty) return S.quitarCargo(cuentaId, idx);
      let falta = qty; const p = S.prod(it.ref);
      (it.lotes || []).slice().reverse().forEach(u => {
        if (!falta) return; const t = Math.min(u.qty, falta); falta -= t; u.qty -= t;
        const l = p.lotes.find(x => x.lote === u.lote && x.alm === u.alm); if (l) l.qty += t; else p.lotes.push({ lote: u.lote, vence: u.vence, alm: u.alm, qty: t });
        S._kardex('Entrada', it.ref, u.lote, t, u.alm, 'Devolución ' + c.id);
      });
      it.qty -= qty; if (it.lotes) it.lotes = it.lotes.filter(u => u.qty > 0);
      S.audit('Pacientes', 'Devolución parcial: ' + it.desc + ' × ' + qty, c.id);
      S.tx(qty + ' × ' + it.desc + ' devuelto a su lote', ['Cuentas', 'Inventario', 'Kardex', 'Bitácora'], c.id); S.emit();
    },
    cargarKit(qf, kitId) {
      const cir = S.s.cirugias.find(x => x.qf === qf), kit = S.s.kits.find(x => x.id === kitId);
      if (!cir || !cir.pac) S.err('El quirófano no tiene cirugía programada');
      const c = S.cuentaAbiertaDe(cir.pac); if (!c) S.err('El paciente no tiene cuenta abierta');
      kit.items.forEach(i => { if (S.stock(i.prod, 'PAB') < i.qty) S.err('Pabellón no tiene suficiente ' + S.prod(i.prod).nombre + ' (' + S.stock(i.prod, 'PAB') + ' disponibles)'); });
      kit.items.forEach(i => S.cargarInsumo(c.id, i.prod, i.qty, 'PAB'));
      cir.kit = kit.nombre;
      S.audit('Quirófano', 'Kit cargado: ' + kit.nombre, 'QF-0' + qf);
      S.tx(kit.nombre + ' cargado a ' + c.id, ['Quirófano', 'Cuentas', 'Inventario', 'Kardex', 'Bitácora'], c.id); S.emit();
    },
    guardarHoja(qf, d) {
      if (!d.anestesia || !d.hallazgos) S.err('Anestesia y hallazgos son obligatorios');
      S.s.cirugias.find(x => x.qf === qf).hoja = d;
      S.audit('Quirófano', 'Hoja quirúrgica guardada', 'QF-0' + qf); S.tx('Hoja quirúrgica de QF-0' + qf, ['Quirófano', 'Historia clínica', 'Bitácora'], 'QF-0' + qf);
      const cir = S.s.cirugias.find(x => x.qf === qf);
      S._hce(cir.pac).evol.unshift({ fecha: now(), autor: S.user(), tipo: 'Posoperatorio', nota: 'Hoja quirúrgica: ' + cir.proc + '. Anestesia ' + d.anestesia + '. Hallazgos: ' + d.hallazgos + (d.complicaciones ? '. Complicaciones: ' + d.complicaciones : '. Sin complicaciones.') });
      S.emit();
    },
    agregarEspera(pacId, medId, motivo) {
      if (!pacId || !medId) S.err('Seleccione paciente y médico');
      const e = { id: 'LE-' + pad(++S.s.seq.esp, 4), pac: pacId, med: medId, motivo: motivo || 'Consulta', fecha: now(), estado: 'En espera' };
      S.s.listaEspera.push(e);
      S.audit('Citas', 'Agregado a lista de espera: ' + S.med(medId).nombre, e.id);
      S.tx('Lista de espera: ' + S.pac(pacId).nombre, ['Citas', 'Bitácora'], e.id); S.emit(); return e;
    },
    quitarEspera(id) { S.s.listaEspera = S.s.listaEspera.filter(x => x.id !== id); S.audit('Citas', 'Retirado de lista de espera', id); S.emit(); },
    asignarEspera(id, hora) {
      const e = S.s.listaEspera.find(x => x.id === id);
      S.agendarCita(e.pac, e.med, hora, e.motivo);
      S.s.listaEspera = S.s.listaEspera.filter(x => x.id !== id);
      S.audit('Citas', 'Lista de espera asignada a las ' + hora, id); S.emit();
    },

    /* ---------- M13 + M17 · Facturación, cobro y caja ---------- */
    _emitir(pacId, cuentaId, items, opts) {
      opts = opts || {};
      const t = S.totales(items, opts.descuento), P = S.s.params;
      const cont = P.fiscal && P.fiscal.contingencia;
      const f = { id: 'F-' + pad(P.nextFactura++, 6), control: cont ? 'TAL-' + pad(P.nextTal++, 5) : '00-' + pad(P.nextControl++, 6), fiscal: cont ? 'Contingencia' : 'Confirmada', fecha: now(), pac: pacId, cuenta: cuentaId,
        items: items.map(i => ({ desc: i.desc, qty: i.qty, precio: i.precio, iva: i.iva })), subtotal: t.subtotal, descPct: +opts.descuento || 0, descMonto: t.descMonto,
        ivaMonto: t.ivaMonto, ivaPct: P.iva, total: +t.total.toFixed(2), tasa: P.tasaBCV, igtf: 0, estado: 'Por cobrar', pagos: [], pagador: opts.pagador || 'Paciente' };
      S.s.facturas.unshift(f);
      return f;
    },
    facturar(cuentaId, opts) {
      const c = S.cuenta(cuentaId);
      if (!c || c.estado !== 'Abierta') S.err('La cuenta no está abierta');
      if (!c.items.length) S.err('La cuenta no tiene cargos');
      const f = S._emitir(c.pac, c.id, c.items, opts);
      f.anticipo = (c.anticipos || []).reduce((a, x) => a + x.monto, 0);
      c.estado = 'Facturada'; c.factura = f.id;
      const cama = S.s.camas.find(x => x.cuenta === c.id); if (cama) cama.cuenta = null;
      S.audit('Facturación', 'Factura emitida por medio fiscal · control ' + f.control + (f.descPct ? ' · descuento ' + f.descPct + ' %' : ''), f.id);
      S.tx('Factura ' + f.id + ' emitida', ['Facturación', 'Fiscal SENIAT', 'Cuentas', 'Bitácora'], f.id);
      S.emit(); return f;
    },
    facturaDirecta(pacId, lineas, opts) {
      if (!pacId) S.err('Seleccione el paciente');
      lineas = lineas.filter(l => l.serv && +l.qty > 0);
      if (!lineas.length) S.err('Agregue al menos una línea');
      const items = lineas.map(l => { const sv = S.s.servicios.find(x => x.id === l.serv); return { t: 'S', ref: sv.id, desc: sv.nombre, qty: +l.qty, precio: sv.precio, iva: sv.iva }; });
      const c = { id: 'C-' + (++S.s.seq.cta), pac: pacId, tipo: 'Venta directa', abierta: hoy(), estado: 'Abierta', items };
      S.s.cuentas.unshift(c);
      return S.facturar(c.id, opts);
    },
    anularFactura(fid, motivo) {
      S.exigir('anular');
      const f = S.factura(fid);
      if (!f || f.estado === 'Anulada') S.err('La factura ya está anulada');
      if (!motivo) S.err('Indique el motivo de la anulación');
      const nc = 'NC-' + pad(S.s.params.nextNC++, 5);
      f.estado = 'Anulada'; f.anulacion = { nc, motivo, fecha: now(), user: S.user() };
      S.s.notasCredito.unshift({ id: nc, factura: f.id, fecha: now(), monto: f.total, motivo });
      S.audit('Facturación', 'Factura anulada con ' + nc + ': ' + motivo, f.id);
      S.tx('Factura ' + f.id + ' anulada · ' + nc, ['Facturación', 'Fiscal SENIAT', 'Caja', 'Bitácora'], f.id);
      S.emit(); return nc;
    },
    setContingencia(on) {
      S.s.params.fiscal.contingencia = !!on;
      S.audit('Fiscal', on ? 'Modo contingencia activado (talonario)' : 'Modo contingencia desactivado', 'FISCAL');
      S.tx(on ? 'Contingencia fiscal activada' : 'Contingencia fiscal desactivada', ['Fiscal SENIAT', 'Facturación', 'Bitácora'], 'FISCAL');
      S.emit();
    },
    pruebaFiscal() {
      S.s.params.fiscal.ultimaPrueba = now();
      S.audit('Fiscal', 'Prueba de impresión en la impresora fiscal', 'FISCAL'); S.emit();
    },
    conciliarFiscal(fid) {
      const f = S.factura(fid), P = S.s.params;
      if (f.fiscal !== 'Contingencia') S.err('La factura ya está conciliada');
      f.talonario = f.control; f.control = '00-' + pad(P.nextControl++, 6); f.fiscal = 'Confirmada';
      S.audit('Fiscal', 'Talonario ' + f.talonario + ' conciliado → control ' + f.control, fid);
      S.tx('Factura ' + fid + ' conciliada con el SENIAT', ['Fiscal SENIAT', 'Facturación', 'Bitácora'], fid);
      S.emit();
    },
    notaDebito(fid, concepto, monto) {
      const f = S.factura(fid); monto = +monto;
      if (!f || f.estado === 'Anulada') S.err('Seleccione una factura vigente');
      if (!concepto) S.err('Indique el concepto');
      if (!(monto > 0)) S.err('Monto inválido');
      const nd = { id: 'ND-' + pad(S.s.params.nextND++, 4), factura: fid, fecha: now(), concepto, monto };
      S.s.notasDebito.unshift(nd);
      S.audit('Facturación', 'Nota de débito ' + nd.id + ' sobre ' + fid + ': ' + concepto, nd.id);
      S.tx('Nota de débito ' + nd.id + ' · ' + '$' + monto.toFixed(2), ['Facturación', 'Fiscal SENIAT', 'Bitácora'], nd.id);
      S.emit(); return nd;
    },
    cobrarSeguro(fid, retencion, ref) {
      const f = S.factura(fid); retencion = +retencion || 0;
      if (!f || f.estado !== 'Por cobrar') S.err('La factura no está por cobrar');
      if (retencion < 0 || retencion > f.total) S.err('La retención no puede superar el total');
      f.retencion = retencion;
      f.pagos = [{ medio: 'Pago de aseguradora', usd: +(f.total - retencion).toFixed(2), ref }];
      if (retencion) f.pagos.push({ medio: 'Retención ' + f.pagador, usd: retencion, ref });
      f.estado = 'Pagada';
      S.audit('Facturación', 'Cobro a ' + f.pagador + ' · neto $' + (f.total - retencion).toFixed(2) + (retencion ? ' · retención $' + retencion.toFixed(2) : ''), fid);
      S.tx('Factura ' + fid + ' cobrada a ' + f.pagador, ['Facturación', 'Aseguradoras', 'Caja', 'Bitácora'], fid);
      S.emit();
    },
    cobrar(facturaId, divisaUSD, medioDivisa, medioBs) {
      const f = S.factura(facturaId);
      if (!f || f.estado !== 'Por cobrar') S.err('La factura no está por cobrar');
      const due = Math.max(0, +(f.total - (f.anticipo || 0)).toFixed(2));
      const divisa = Math.min(Math.max(0, +divisaUSD || 0), due);
      const resto = +(due - divisa).toFixed(2);
      f.igtf = +(divisa * S.s.params.igtf).toFixed(2);
      f.pagos = [];
      if (f.anticipo) f.pagos.push({ medio: 'Anticipo aplicado', usd: Math.min(f.anticipo, f.total) });
      if (divisa > 0) f.pagos.push({ medio: medioDivisa || 'Efectivo USD', usd: divisa });
      if (resto > 0) f.pagos.push({ medio: medioBs || 'Transferencia Bs', usd: resto, bs: resto * f.tasa });
      f.estado = 'Pagada';
      S.audit('Facturación', 'Cobro registrado · ' + f.pagos.map(p => p.medio).join(' + ') + (f.igtf ? ' · IGTF $' + f.igtf.toFixed(2) : ''), f.id);
      S.tx('Factura ' + f.id + ' cobrada', ['Facturación', 'Caja', 'Fiscal SENIAT', 'Notificaciones', 'Bitácora'], f.id);
      S.correo('factura', S.pac(f.pac).correo, { paciente: S.pac(f.pac).nombre, factura: f.id, total: '$ ' + f.total.toFixed(2) }, f.pac);
      S.notificar('Factura ' + f.id + ' enviada', 'La factura en PDF se envió por correo a ' + S.pac(f.pac).nombre + '.', 'mail', 'facturacion');
      S.emit();
    },
    cerrarCaja(contado) {
      const pagadas = S.s.facturas.filter(f => f.estado === 'Pagada' && f.fecha.slice(0, 10) === hoy());
      const porMedio = {};
      pagadas.forEach(f => f.pagos.filter(p => !/^(Pago de aseguradora|Retención|Anticipo)/.test(p.medio)).forEach(p => { porMedio[p.medio] = (porMedio[p.medio] || 0) + p.usd; }));
      const igtf = pagadas.reduce((a, f) => a + (f.igtf || 0), 0);
      const esperado = porMedio['Efectivo USD'] || 0, cont = contado == null ? esperado : +contado;
      if (!(cont >= 0)) S.err('Efectivo contado inválido');
      const cierre = { esperado, contado: cont, dif: +(cont - esperado).toFixed(2), fecha: now(), facturas: pagadas.length, porMedio, igtf, total: pagadas.reduce((a, f) => a + f.total, 0), user: S.user() };
      S.s.cierres.unshift(cierre); S.s.params.cajaAbierta = false;
      S.audit('Facturación', 'Cierre de caja · ' + pagadas.length + ' facturas', 'CAJA-01');
      S.tx('Cierre de caja (' + pagadas.length + ' facturas)', ['Caja', 'Reportes', 'Bitácora'], 'CAJA-01');
      S.emit(); return cierre;
    },
    abrirCaja() { S.s.params.cajaAbierta = true; S.audit('Facturación', 'Apertura de caja', 'CAJA-01'); S.emit(); },

    /* ---------- M03 · Inventario ---------- */
    transferir(prodId, from, to, qty) {
      const p = S.prod(prodId); qty = +qty;
      if (!qty || qty < 1) S.err('Cantidad inválida');
      if (from === to) S.err('Origen y destino deben ser distintos');
      if (S.stock(prodId, from) < qty) S.err('Existencia insuficiente en ' + S.alm(from).nombre);
      let falta = qty;
      p.lotes.filter(l => l.alm === from).sort((a, b) => a.vence.localeCompare(b.vence)).forEach(l => {
        if (!falta) return; const t = Math.min(l.qty, falta); l.qty -= t; falta -= t;
        const dest = p.lotes.find(x => x.alm === to && x.lote === l.lote);
        if (dest) dest.qty += t; else p.lotes.push({ lote: l.lote, vence: l.vence, alm: to, qty: t });
        const ref = 'TR ' + from + '→' + to;
        S._kardex('Salida', prodId, l.lote, t, from, ref); S._kardex('Entrada', prodId, l.lote, t, to, ref);
      });
      p.lotes = p.lotes.filter(l => l.qty > 0);
      S.audit('Inventario', 'Transferencia ' + p.nombre + ' × ' + qty + ' ' + from + '→' + to, prodId);
      S.tx('Transferencia ' + qty + ' × ' + p.nombre, ['Inventario', 'Kardex', 'Bitácora'], prodId);
      S.emit();
    },
    ajuste(prodId, tipo, qty, alm, lote, vence, motivo) {
      const p = S.prod(prodId); qty = +qty;
      if (!(qty > 0)) S.err('Cantidad inválida');
      if (!motivo) S.err('Indique el motivo del ajuste');
      if (tipo === 'Entrada') {
        lote = (lote || '').trim() || 'AJ-' + (++S.s.seq.lote);
        const l = p.lotes.find(x => x.lote === lote && x.alm === alm);
        if (l) l.qty += qty; else p.lotes.push({ lote, vence: vence || hoy(), alm, qty });
        S._kardex('Entrada', prodId, lote, qty, alm, 'Ajuste: ' + motivo);
      } else {
        if (S.stock(prodId, alm) < qty) S.err('Existencia insuficiente en ' + S.alm(alm).nombre);
        let falta = qty;
        p.lotes.filter(l => l.alm === alm).sort((a, b) => a.vence.localeCompare(b.vence)).forEach(l => {
          if (!falta) return; const t = Math.min(l.qty, falta); l.qty -= t; falta -= t; S._kardex('Salida', prodId, l.lote, t, alm, 'Ajuste: ' + motivo);
        });
        p.lotes = p.lotes.filter(l => l.qty > 0);
        S._checkStock(prodId);
      }
      S.audit('Inventario', 'Ajuste de ' + tipo.toLowerCase() + ' ' + p.nombre + ' × ' + qty + ' (' + motivo + ')', prodId);
      S.tx('Ajuste de ' + tipo.toLowerCase() + ': ' + qty + ' × ' + p.nombre, ['Inventario', 'Kardex', 'Bitácora'], prodId);
      S.emit();
    },

    solicitarAjuste(prodId, tipo, qty, alm, lote, vence, motivo) {
      qty = +qty; if (!(qty > 0)) S.err('Cantidad inválida');
      if (!motivo) S.err('Indique el motivo del ajuste');
      if (tipo === 'Salida' && S.stock(prodId, alm) < qty) S.err('Existencia insuficiente en ' + S.alm(alm).nombre);
      if (!(tipo === 'Salida' || qty >= 100)) { S.ajuste(prodId, tipo, qty, alm, lote, vence, motivo); return 'aplicado'; }
      const a = { id: 'AJ-' + pad(++S.s.seq.aj, 4), fecha: now(), prod: prodId, tipo, qty, alm, lote, vence, motivo, user: S.user(), estado: 'Por aprobar' };
      S.s.ajustesPend.unshift(a);
      S.audit('Inventario', 'Ajuste de ' + tipo.toLowerCase() + ' solicitado: ' + S.prod(prodId).nombre + ' × ' + qty, a.id);
      S.tx('Ajuste ' + a.id + ' enviado a aprobación', ['Inventario', 'Notificaciones', 'Bitácora'], a.id);
      S.notificar('Ajuste por aprobar', a.id + ': ' + tipo.toLowerCase() + ' de ' + qty + ' × ' + S.prod(prodId).nombre + ' (' + motivo + ').', 'badge-check', 'inventario');
      S.emit(); return 'pendiente';
    },
    resolverAjuste(id, ok, motivo) {
      S.exigir('aprobar');
      const a = S.s.ajustesPend.find(x => x.id === id);
      if (a.estado !== 'Por aprobar') S.err('El ajuste ya fue resuelto');
      if (ok) { S.ajuste(a.prod, a.tipo, a.qty, a.alm, a.lote, a.vence, a.motivo + ' · aprobó ' + S.user()); a.estado = 'Aprobado'; }
      else { if (!motivo) S.err('Indique el motivo'); a.estado = 'Rechazado'; a.nota = motivo; S.audit('Inventario', 'Ajuste rechazado: ' + motivo, id); S.tx('Ajuste ' + id + ' rechazado', ['Inventario', 'Bitácora'], id); }
      a.resuelto = S.user(); S.emit();
    },
    conteoFisico(alm, cont) {
      Object.keys(cont).forEach(k => { if (!(+cont[k] >= 0)) S.err('Conteo inválido'); });
      let n = 0;
      Object.keys(cont).forEach(prod => {
        const d = +cont[prod] - S.stock(prod, alm); if (!d) return; n++;
        const l = S.prod(prod).lotes.find(x => x.alm === alm);
        S.ajuste(prod, d > 0 ? 'Entrada' : 'Salida', Math.abs(d), alm, l ? l.lote : '', l ? l.vence : '', 'Conteo físico');
      });
      S.s.conteos.unshift({ fecha: now(), alm, user: S.user(), difs: n });
      S.audit('Inventario', 'Conteo físico en ' + S.alm(alm).nombre + ': ' + n + ' diferencias conciliadas', alm);
      S.tx('Conteo físico conciliado · ' + n + ' diferencias', ['Inventario', 'Kardex', 'Bitácora'], alm);
      S.emit(); return n;
    },
    guardarAlmacen(d, original) {
      d.id = (d.id || '').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(d.id)) S.err('El código debe tener 3 letras');
      if (!original && S.alm(d.id)) S.err('Ya existe ese código');
      if (original) Object.assign(S.alm(original), d); else S.s.almacenes.push(d);
      S.audit('Inventario', (original ? 'Almacén editado: ' : 'Almacén creado: ') + d.nombre, d.id);
      S.tx('Almacén ' + d.nombre + (original ? ' editado' : ' creado'), ['Inventario', 'Bitácora'], d.id);
      S.emit();
    },
    eliminarAlmacen(id) {
      if (S.s.productos.some(p => S.stock(p.id, id) > 0)) S.err('No se puede eliminar: tiene existencias');
      if (S.s.ordenes.some(o => o.alm === id && ['Enviada', 'Recibida parcial'].includes(o.estado))) S.err('No se puede eliminar: tiene órdenes por recibir');
      const a = S.alm(id); S.s.almacenes = S.s.almacenes.filter(x => x.id !== id);
      S.audit('Inventario', 'Almacén eliminado: ' + a.nombre, id); S.emit();
    },
    ordenFarmacia(pacId, prodId, qty) {
      qty = +qty; if (!pacId || !prodId || !(qty > 0)) S.err('Complete producto y cantidad');
      const o = { id: 'FM-' + pad(++S.s.seq.of, 4), fecha: now(), pac: pacId, prod: prodId, qty, user: S.user(), estado: 'Pendiente' };
      S.s.ordenesFarmacia.unshift(o);
      S.audit('Historia clínica', 'Orden de farmacia: ' + S.prod(prodId).nombre + ' × ' + qty, o.id);
      S.tx('Orden de farmacia ' + o.id + ' para ' + S.pac(pacId).nombre, ['Historia clínica', 'Inventario (Farmacia)', 'Notificaciones', 'Bitácora'], o.id);
      S.notificar('Orden de farmacia', o.id + ': ' + qty + ' × ' + S.prod(prodId).nombre + ' para ' + S.pac(pacId).nombre + '.', 'pill', 'inventario');
      S.emit(); return o;
    },
    despacharFarmacia(id) {
      const o = S.s.ordenesFarmacia.find(x => x.id === id);
      const c = S.cuentaAbiertaDe(o.pac); if (!c) S.err('El paciente no tiene cuenta abierta');
      S.cargarInsumo(c.id, o.prod, o.qty, 'FAR');
      o.estado = 'Despachada'; o.despachada = now();
      S.audit('Inventario', 'Orden de farmacia despachada ' + id + ' → ' + c.id, id); S.emit();
    },

    /* ---------- M12 · Compras ---------- */
    crearRequisicion(depto, items) {
      if (!items.length || items.some(i => !(+i.qty > 0))) S.err('Indique producto y cantidad');
      const r = { id: 'REQ-' + pad(++S.s.seq.req, 4), fecha: hoy(), depto, items: items.map(i => ({ prod: i.prod, qty: +i.qty })), estado: 'Por aprobar', oc: null };
      S.s.requisiciones.unshift(r);
      S.audit('Compras', 'Requisición creada por ' + depto, r.id);
      S.tx('Requisición ' + r.id + ' creada', ['Compras', 'Notificaciones', 'Bitácora'], r.id);
      S.notificar('Requisición por aprobar', r.id + ' de ' + depto + ' espera aprobación de Compras.', 'clipboard-list', 'compras');
      S.emit(); return r;
    },
    aprobarRequisicion(id) {
      S.exigir('aprobar');
      const r = S.s.requisiciones.find(x => x.id === id);
      if (!r || r.estado !== 'Por aprobar') S.err('La requisición no está por aprobar');
      const antes = S.s.cotizaciones.length;
      Z.cotizar(S.s, r);
      const n = S.s.cotizaciones.length - antes;
      if (!n) S.err('Ningún proveedor ofrece todos los productos de la requisición');
      r.estado = 'En cotización';
      S.audit('Compras', 'Requisición aprobada · ' + n + ' cotizaciones solicitadas', id);
      S.tx('Requisición ' + id + ' aprobada · cotizaciones a ' + n + ' proveedores', ['Compras', 'Proveedores', 'Notificaciones', 'Bitácora'], id);
      S.notificar('Cotizaciones solicitadas', 'Se pidió cotización a ' + n + ' proveedores para ' + id + '.', 'send', 'compras');
      S.emit(); return n;
    },
    rechazarRequisicion(id, motivo) {
      const r = S.s.requisiciones.find(x => x.id === id);
      if (r.estado !== 'Por aprobar') S.err('Solo se rechazan requisiciones por aprobar');
      if (!motivo) S.err('Indique el motivo');
      r.estado = 'Rechazada'; r.motivo = motivo;
      S.audit('Compras', 'Requisición rechazada: ' + motivo, id);
      S.tx('Requisición ' + id + ' rechazada', ['Compras', 'Notificaciones', 'Bitácora'], id);
      S.emit();
    },
    totalCot(c) { return c.items.reduce((a, i) => a + i.qty * i.costo, 0); },
    editarCotizacion(cotId, prodId, costo) {
      costo = +costo; if (!(costo > 0)) S.err('Precio inválido');
      const c = S.s.cotizaciones.find(x => x.id === cotId);
      if (c.estado !== 'Recibida') S.err('La cotización ya fue cerrada');
      c.items.find(i => i.prod === prodId).costo = costo;
      S.audit('Compras', 'Precio cotizado editado: ' + S.prod(prodId).nombre + ' $' + costo.toFixed(2), cotId);
      S.emit();
    },
    adjudicar(reqId, cotId) {
      const r = S.s.requisiciones.find(x => x.id === reqId), c = S.s.cotizaciones.find(x => x.id === cotId);
      if (!r || r.estado !== 'En cotización') S.err('La requisición no está en cotización');
      const almDest = { Pabellón: 'PAB', Farmacia: 'FAR', Cocina: 'COC' }[r.depto] || 'CEN';
      const oc = { id: 'OC-' + pad(++S.s.seq.oc, 4), fecha: hoy(), prov: c.prov, req: r.id, alm: almDest, entrega: c.entrega, pago: c.pago,
        items: c.items.map(i => ({ prod: i.prod, qty: i.qty, costo: i.costo, recibido: 0 })), estado: 'Enviada' };
      S.s.ordenes.unshift(oc);
      S.s.cotizaciones.forEach(x => { if (x.req === reqId) x.estado = x.id === cotId ? 'Adjudicada' : 'Descartada'; });
      r.estado = 'Convertida'; r.oc = oc.id;
      const mas = Math.min.apply(null, S.s.cotizaciones.filter(x => x.req === reqId).map(S.totalCot));
      S.audit('Compras', 'Cotización ' + cotId + ' adjudicada a ' + S.prov(c.prov).nombre + ' por $' + S.totalCot(c).toFixed(2) + (S.totalCot(c) > mas + 0.005 ? ' (no es la más económica)' : ''), oc.id);
      S.tx('Orden ' + oc.id + ' adjudicada a ' + S.prov(c.prov).nombre, ['Compras', 'Proveedores', 'Notificaciones', 'Bitácora'], oc.id);
      S.correo('oc', 'compras@' + S.prov(c.prov).nombre.toLowerCase().replace(/[^a-z]+/g, '') + '.demo', { proveedor: S.prov(c.prov).nombre, orden: oc.id, total: '$ ' + S.totalCot(c).toFixed(2) });
      S.notificar('Orden ' + oc.id + ' enviada', 'Se envió por correo a ' + S.prov(c.prov).nombre + ' al precio cotizado.', 'send', 'compras');
      S.emit(); return oc;
    },
    cancelarOC(id) {
      const oc = S.s.ordenes.find(x => x.id === id);
      if (oc.estado !== 'Enviada') S.err('Solo se cancelan órdenes sin recepciones');
      oc.estado = 'Cancelada';
      S.audit('Compras', 'Orden cancelada', id);
      S.tx('Orden ' + id + ' cancelada', ['Compras', 'Proveedores', 'Bitácora'], id);
      S.emit();
    },
    recibirOC(id, cant) {
      const oc = S.s.ordenes.find(x => x.id === id);
      if (!oc || !['Enviada', 'Recibida parcial'].includes(oc.estado)) S.err('La orden no está pendiente de recepción');
      const vence = new Date(); vence.setDate(vence.getDate() + 365);
      let monto = 0, tot = 0;
      oc.items.forEach(i => {
        const pend = i.qty - (i.recibido || 0);
        const q = cant && cant[i.prod] != null ? +cant[i.prod] : pend;
        if (q < 0 || q > pend) S.err('Cantidad inválida para ' + S.prod(i.prod).nombre + ' (pendiente ' + pend + ')');
      });
      oc.items.forEach(i => {
        const pend = i.qty - (i.recibido || 0);
        const q = cant && cant[i.prod] != null ? +cant[i.prod] : pend;
        if (!q) return;
        const p = S.prod(i.prod); const lote = 'RC-' + (++S.s.seq.lote);
        p.lotes.push({ lote, vence: vence.toISOString().slice(0, 10), alm: oc.alm, qty: q });
        S._kardex('Entrada', i.prod, lote, q, oc.alm, oc.id);
        i.recibido = (i.recibido || 0) + q; monto += q * i.costo; tot += q;
      });
      if (!tot) S.err('Indique al menos una cantidad recibida');
      oc.estado = oc.items.every(i => i.recibido >= i.qty) ? 'Recibida' : 'Recibida parcial'; oc.recibidaFecha = hoy();
      const dias = { 'Contado': 0, 'Crédito 15 días': 15, 'Crédito 30 días': 30, 'Crédito 45 días': 45 }[oc.pago] || 0;
      const v = new Date(); v.setDate(v.getDate() + dias);
      const cp = { id: 'CP-' + pad(++S.s.seq.cp, 4), oc: oc.id, prov: oc.prov, monto: +monto.toFixed(2), emision: hoy(), vence: v.toISOString().slice(0, 10), estado: 'Pendiente' };
      S.s.cuentasPagar.unshift(cp);
      S.audit('Compras', 'Recepción ' + (oc.estado === 'Recibida' ? 'total' : 'parcial') + ' de ' + oc.id + ' en ' + S.alm(oc.alm).nombre + ' · ' + cp.id + ' $' + cp.monto.toFixed(2), oc.id);
      S.tx('Orden ' + oc.id + ' recibida (' + (oc.estado === 'Recibida' ? 'total' : 'parcial') + ')', ['Compras', 'Inventario', 'Kardex', 'Cuentas por pagar', 'Bitácora'], oc.id);
      S.emit(); return cp;
    },
    pagarCP(id, medio) {
      const c = S.s.cuentasPagar.find(x => x.id === id);
      if (c.estado === 'Pagada') S.err('La cuenta ya está pagada');
      c.estado = 'Pagada'; c.pagada = hoy(); c.medio = medio;
      S.audit('Compras', 'Pago a ' + S.prov(c.prov).nombre + ' $' + c.monto.toFixed(2) + ' (' + medio + ')', id);
      S.tx('Pago de ' + id + ' a ' + S.prov(c.prov).nombre, ['Cuentas por pagar', 'Proveedores', 'Bitácora'], id);
      S.emit();
    },
    cumplimiento(provId) {
      const ocs = S.s.ordenes.filter(o => o.prov === provId && o.recibidaFecha);
      if (!ocs.length) return null;
      const ok = ocs.filter(o => (new Date(o.recibidaFecha) - new Date(o.fecha)) / 864e5 <= (o.entrega || 3)).length;
      return Math.round(ok / ocs.length * 100);
    },
    evaluarProveedor(ocId, punt, cal) {
      const oc = S.s.ordenes.find(x => x.id === ocId);
      if (!(punt >= 1 && punt <= 5 && cal >= 1 && cal <= 5)) S.err('Las notas van de 1 a 5');
      if (S.s.evaluaciones.some(e => e.oc === ocId)) S.err('Esa orden ya fue evaluada');
      S.s.evaluaciones.push({ oc: ocId, prov: oc.prov, puntualidad: +punt, calidad: +cal, fecha: hoy() });
      const pv = S.prov(oc.prov), ev = S.s.evaluaciones.filter(e => e.prov === oc.prov);
      const notas = ev.map(e => (e.puntualidad + e.calidad) / 2).concat([pv.calif]);
      pv.calif = +(notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1);
      S.audit('Compras', 'Proveedor evaluado: ' + pv.nombre + ' (' + punt + '/' + cal + ') → ' + pv.calif, ocId);
      S.tx('Evaluación de ' + pv.nombre + ': ' + pv.calif + ' ★', ['Compras', 'Proveedores', 'Bitácora'], ocId);
      S.emit();
    },

    /* ---------- M05 · Citas ---------- */
    _libre(medId, hora, exceptId) {
      if (S.s.citas.some(c => c.id !== exceptId && c.med === medId && c.hora === hora && !['Cancelada', 'Inasistencia'].includes(c.estado))) S.err('Ese horario ya está ocupado');
    },
    agendarCita(pacId, medId, hora, motivo) {
      if (!pacId || !medId || !hora) S.err('Seleccione paciente, médico y hora');
      S._libre(medId, hora);
      const cupo = S.med(medId).cupo || 16, usadas = S.s.citas.filter(x => x.med === medId && !['Cancelada', 'Inasistencia'].includes(x.estado)).length;
      if (usadas >= cupo) S.err('El médico completó su cupo diario (' + cupo + ' citas). Use la lista de espera.');
      const c = { id: 'CT-' + pad(++S.s.seq.cita, 4), hora, med: medId, pac: pacId, estado: 'Programada', motivo: motivo || 'Consulta' };
      S.s.citas.push(c); S.s.citas.sort((a, b) => a.hora.localeCompare(b.hora));
      S.audit('Citas', 'Cita agendada con ' + S.med(medId).nombre + ' a las ' + hora, c.id);
      S.tx('Cita ' + c.hora + ' con ' + S.med(medId).nombre, ['Citas', 'Notificaciones (recordatorio)', 'Bitácora'], c.id);
      S.correo('cita', S.pac(pacId).correo, { paciente: S.pac(pacId).nombre, medico: S.med(medId).nombre, hora }, pacId);
      S.notificar('Recordatorio programado', 'Se enviará por correo a ' + S.pac(pacId).nombre + ' 24 h antes de su cita de las ' + hora + '.', 'mail', 'citas');
      S.emit(); return c;
    },
    editarCita(id, medId, hora, motivo) {
      const c = S.s.citas.find(x => x.id === id);
      if (!['Programada', 'En espera'].includes(c.estado)) S.err('Solo se reprograman citas no atendidas');
      S._libre(medId, hora, id);
      const antes = c.hora + ' ' + S.med(c.med).nombre;
      Object.assign(c, { med: medId, hora, motivo }); S.s.citas.sort((a, b) => a.hora.localeCompare(b.hora));
      S.audit('Citas', 'Cita reprogramada de ' + antes + ' a ' + hora + ' ' + S.med(medId).nombre, id);
      S.tx('Cita ' + id + ' reprogramada a las ' + hora, ['Citas', 'Notificaciones', 'Bitácora'], id);
      S.emit();
    },
    llegadaCita(id) {
      const c = S.s.citas.find(x => x.id === id);
      c.estado = 'En consulta';
      const cta = S.abrirCuenta(c.pac, 'Consulta');
      S.cargarServicio(cta.id, 'S01', 1, true);
      S.audit('Citas', 'Paciente recibido en consulta', c.id);
      S.tx('Llegada a consulta · cuenta ' + cta.id, ['Citas', 'Cuentas', 'Bitácora'], c.id);
      S.emit(); return cta;
    },
    estadoCita(id, estado) {
      const c = S.s.citas.find(x => x.id === id); c.estado = estado;
      S.audit('Citas', 'Cita marcada como ' + estado, c.id);
      S.tx('Cita ' + c.id + ': ' + estado, ['Citas', 'Bitácora'], c.id); S.emit();
    },

    /* ---------- M06 · Hospitalización ---------- */
    ingresarCama(pacId, camaId, dx, dieta) {
      const cama = S.s.camas.find(c => c.id === camaId);
      if (!cama || cama.estado !== 'Libre') S.err('La cama no está libre');
      if (S.s.camas.some(c => c.pac === pacId)) S.err('El paciente ya ocupa una cama');
      const cta = S.abrirCuenta(pacId, 'Hospitalización');
      cta.tipo = 'Hospitalización';
      Object.assign(cama, { estado: 'Ocupada', pac: pacId, desde: hoy(), dx: dx || 'Por definir', dieta: dieta || 'Normal', cuenta: cta.id });
      S.cargarServicio(cta.id, 'S02', 1, true);
      S.cargarServicio(cta.id, 'S11', 1, true);
      if (!S.s.hce[pacId]) S.s.hce[pacId] = { vitales: null, dx: [], evol: [], meds: [] };
      S.s.hce[pacId].evol.unshift({ fecha: now(), autor: S.user(), tipo: 'Ingreso', nota: 'Ingreso a cama ' + cama.id + '. Diagnóstico de ingreso: ' + cama.dx + '.' });
      S._comanda(cama, 'Próxima comida');
      S.audit('Hospitalización', 'Ingreso a cama ' + cama.id, pacId);
      S.tx('Ingreso de ' + S.pac(pacId).nombre + ' a cama ' + cama.id, ['Hospitalización', 'Cuentas', 'Historia clínica', 'Cocina', 'Bitácora'], cta.id);
      S.emit(); return cta;
    },
    editarEpisodio(camaId, dx, dieta) {
      const cama = S.s.camas.find(c => c.id === camaId);
      const cambioDieta = cama.dieta !== dieta;
      cama.dx = dx; cama.dieta = dieta;
      if (cambioDieta) S.s.comandas.forEach(cm => { if (cm.cama === camaId && cm.estado === 'Pendiente') cm.dieta = dieta; });
      S.audit('Hospitalización', 'Episodio editado (cama ' + camaId + ')', cama.pac);
      S.tx('Cama ' + camaId + ': diagnóstico/dieta actualizados', cambioDieta ? ['Hospitalización', 'Cocina', 'Bitácora'] : ['Hospitalización', 'Bitácora'], cama.pac);
      S.emit();
    },
    guardarCama(d, original) {
      d.id = (d.id || '').trim().toUpperCase();
      if (!d.id || !d.piso) S.err('Número y piso son obligatorios');
      if (S.s.camas.some(c => c.id === d.id && c.id !== original)) S.err('Ya existe la cama ' + d.id);
      if (original) {
        const c = S.s.camas.find(x => x.id === original);
        if (c.pac && d.estado !== c.estado) S.err('La cama está ocupada: dé de alta o traslade primero');
        Object.assign(c, { id: d.id, piso: d.piso, estado: c.pac ? c.estado : d.estado, nota: d.nota });
      } else S.s.camas.push({ id: d.id, piso: d.piso, estado: d.estado || 'Libre', nota: d.nota });
      S.audit('Hospitalización', (original ? 'Cama editada ' : 'Cama creada ') + d.id, d.id);
      S.tx('Cama ' + d.id + (original ? ' editada' : ' creada'), ['Hospitalización', 'Bitácora'], d.id);
      S.emit();
    },
    trasladar(fromId, toId) {
      const a = S.s.camas.find(c => c.id === fromId), b = S.s.camas.find(c => c.id === toId);
      if (!b || b.estado !== 'Libre') S.err('La cama destino no está libre');
      Object.assign(b, { estado: 'Ocupada', pac: a.pac, desde: a.desde, dx: a.dx, dieta: a.dieta, cuenta: a.cuenta });
      ['pac', 'desde', 'dx', 'dieta', 'cuenta'].forEach(k => delete a[k]); a.estado = 'Limpieza';
      S.s.comandas.forEach(cm => { if (cm.cama === fromId && cm.estado === 'Pendiente') cm.cama = toId; });
      S.audit('Hospitalización', 'Traslado ' + fromId + ' → ' + toId, b.pac);
      S.tx('Traslado cama ' + fromId + ' → ' + toId, ['Hospitalización', 'Cocina', 'Bitácora'], b.pac);
      S.emit();
    },
    alta(camaId) {
      const cama = S.s.camas.find(c => c.id === camaId);
      const pac = cama.pac, cta = cama.cuenta;
      ['pac', 'desde', 'dx', 'dieta'].forEach(k => delete cama[k]); cama.cuenta = null; cama.estado = 'Limpieza';
      if (S.s.hce[pac]) S.s.hce[pac].evol.unshift({ fecha: now(), autor: S.user(), tipo: 'Egreso', nota: 'Alta médica desde cama ' + camaId + '. Cuenta ' + (cta || '') + ' lista para facturar.' });
      S.s.comandas = S.s.comandas.filter(cm => !(cm.cama === camaId && cm.estado === 'Pendiente'));
      S.audit('Hospitalización', 'Alta médica cama ' + camaId, pac);
      S.tx('Alta de ' + S.pac(pac).nombre + ' · cuenta ' + (cta || '') + ' lista para facturar', ['Hospitalización', 'Cuentas', 'Cocina', 'Bitácora'], cta);
      S.emit();
    },
    aislamiento(camaId) {
      const c = S.s.camas.find(x => x.id === camaId); if (!c.pac) S.err('La cama no tiene paciente');
      c.estado = c.estado === 'Aislamiento' ? 'Ocupada' : 'Aislamiento';
      S.audit('Hospitalización', (c.estado === 'Aislamiento' ? 'Aislamiento indicado' : 'Aislamiento retirado') + ' · cama ' + camaId, c.pac);
      S.tx('Cama ' + camaId + ': ' + c.estado, ['Hospitalización', 'Lencería', 'Bitácora'], c.pac); S.emit();
    },
    consumoFase(pacId, fase, prodId, qty) {
      const c = S.cuentaAbiertaDe(pacId); if (!c) S.err('El paciente no tiene cuenta abierta');
      S.cargarInsumo(c.id, prodId, qty, 'PAB'); c.items[c.items.length - 1].fase = fase;
      S.audit('Quirófano', 'Insumo en fase ' + fase + ': ' + S.prod(prodId).nombre + ' × ' + qty, c.id); S.emit();
    },
    estadoCama(camaId, estado) {
      const cama = S.s.camas.find(c => c.id === camaId); cama.estado = estado;
      S.audit('Hospitalización', 'Cama ' + camaId + ' → ' + estado, camaId); S.emit();
    },

    /* ---------- M07 · Historia clínica ---------- */
    _hce(pacId) { return S.s.hce[pacId] || (S.s.hce[pacId] = { vitales: null, dx: [], evol: [], meds: [] }); },
    agregarEvolucion(pacId, nota, vitales, tipo) {
      if (!nota) S.err('Escriba la nota');
      const h = S._hce(pacId);
      h.evol.unshift({ fecha: now(), autor: S.user(), tipo: tipo || 'Evolución', nota });
      if (vitales) h.vitales = Object.assign({}, h.vitales, vitales);
      S.audit('Historia clínica', 'Nota de ' + (tipo || 'evolución').toLowerCase(), pacId);
      S.tx('Nota en historia de ' + S.pac(pacId).nombre, ['Historia clínica', 'Bitácora'], pacId);
      S.emit();
    },
    hceLista(pacId, campo, accion, valor) {
      const h = S._hce(pacId), p = S.pac(pacId);
      const label = { dx: 'Diagnóstico', meds: 'Medicación', alergias: 'Alergia' }[campo];
      if (accion === 'add') {
        if (!valor || (typeof valor === 'string' && !valor.trim())) S.err('Escriba el valor');
        if (campo === 'alergias') { if (p.alergias.includes(valor)) S.err('Ya está registrada'); p.alergias.push(valor);
          S.s.comandas.forEach(cm => { if (cm.pac === pacId && cm.estado === 'Pendiente') cm.alergias = p.alergias.slice(); }); }
        else h[campo].push(valor);
      } else {
        if (campo === 'alergias') { p.alergias.splice(valor, 1); S.s.comandas.forEach(cm => { if (cm.pac === pacId && cm.estado === 'Pendiente') cm.alergias = p.alergias.slice(); }); }
        else h[campo].splice(valor, 1);
      }
      S.audit('Historia clínica', label + (accion === 'add' ? ' agregado' : ' retirado'), pacId);
      S.tx(label + (accion === 'add' ? ' agregado' : ' retirado') + ' · ' + p.nombre, campo === 'alergias' ? ['Historia clínica', 'Pacientes', 'Cocina', 'Bitácora'] : ['Historia clínica', 'Bitácora'], pacId);
      S.emit();
    },
    ordenLab(pacId, examen) {
      if (!pacId || !examen) S.err('Seleccione paciente y examen');
      const cama = S.s.camas.find(c => c.pac === pacId);
      const o = { id: 'LB-' + pad(++S.s.seq.lab, 4), fecha: now(), pac: pacId, examen, origen: cama ? 'Cama ' + cama.id : 'Consulta', estado: 'Pendiente', resultado: '' };
      S.s.ordenesLab.unshift(o);
      const sv = S.s.servicios.find(x => x.nombre === examen);
      const cta = S.cuentaAbiertaDe(pacId);
      const mods = ['Historia clínica', 'Laboratorio'];
      if (sv && cta) { S.cargarServicio(cta.id, sv.id, 1, true); mods.push('Cuentas'); }
      S.audit('Historia clínica', 'Orden de laboratorio: ' + examen, o.id);
      S.tx('Orden de laboratorio ' + o.id, mods.concat('Bitácora'), o.id);
      S.emit(); return o;
    },
    ordenDieta(pacId, dieta) {
      const cama = S.s.camas.find(c => c.pac === pacId);
      if (!cama) S.err('El paciente no está hospitalizado');
      S.editarEpisodio(cama.id, cama.dx, dieta);
    },

    /* ---------- M15 · Laboratorio ---------- */
    estadoLab(id, estado, resultado) {
      const o = S.s.ordenesLab.find(x => x.id === id);
      const correccion = o.estado === 'Validada' && estado === 'Validada';
      if (estado === 'En proceso') S._reactivoLab(o);
      o.estado = estado; if (resultado != null) o.resultado = resultado;
      if (estado === 'Validada') {
        S._hce(o.pac).evol.unshift({ fecha: now(), autor: 'Laboratorio', tipo: 'Resultado', nota: (correccion ? '[Corregido] ' : '') + o.examen + ': ' + o.resultado });
        S.correo('resultado', S.pac(o.pac).correo, { paciente: S.pac(o.pac).nombre, examen: o.examen }, o.pac);
        S.notificar('Resultado ' + (correccion ? 'corregido' : 'disponible'), o.examen + ' de ' + S.pac(o.pac).nombre + ' ya está en la historia clínica.', 'flask-conical', 'hce');
      }
      S.audit('Laboratorio', correccion ? 'Resultado corregido' : 'Orden ' + estado.toLowerCase(), id);
      S.tx('Laboratorio ' + id + ': ' + (correccion ? 'resultado corregido' : estado), estado === 'Validada' ? ['Laboratorio', 'Historia clínica', 'Notificaciones', 'Bitácora'] : ['Laboratorio', 'Bitácora'], id);
      S.emit();
    },

    /* ---------- M09 · Cocina ---------- */
    _consumirCocina(ref, raciones) {
      const falta = [];
      [['I13', 0.25 * raciones], ['I14', 0.2 * raciones]].forEach(([prod, q]) => {
        q = +q.toFixed(2);
        if (S.stock(prod, 'COC') < q) { falta.push(S.prod(prod).nombre.split(' · ')[0]); return; }
        let r = q; const p = S.prod(prod);
        p.lotes.filter(l => l.alm === 'COC').sort((a, b) => a.vence.localeCompare(b.vence)).forEach(l => { if (r <= 0) return; const t = Math.min(l.qty, r); l.qty = +(l.qty - t).toFixed(2); r = +(r - t).toFixed(2); S._kardex('Salida', prod, l.lote, +t.toFixed(2), 'COC', ref); });
        p.lotes = p.lotes.filter(l => l.qty > 0); S._checkStock(prod);
      });
      if (falta.length) S.notificar('Cocina sin insumos', 'No hay existencia suficiente de ' + falta.join(', ') + ' para descargar ' + ref + '.', 'utensils', 'inventario');
    },
    comidaPersonal(depto, turno, qty) {
      qty = +qty; if (!(qty > 0)) S.err('Indique las raciones');
      const c = { id: 'PERS-' + pad(++S.s.seq.cpe, 3), fecha: now(), depto, turno, qty, estado: 'Pendiente' };
      S.s.comidaPersonal.unshift(c);
      S.audit('Cocina', 'Comida del personal solicitada: ' + qty + ' raciones ' + depto, c.id);
      S.tx('Requisición de comida del personal · ' + depto, ['Cocina', 'Bitácora'], c.id); S.emit(); return c;
    },
    despacharPersonal(id) {
      const c = S.s.comidaPersonal.find(x => x.id === id); c.estado = 'Despachada';
      S._consumirCocina(id, c.qty);
      S.audit('Cocina', 'Comida del personal despachada (' + c.qty + ')', id);
      S.tx(c.qty + ' raciones para ' + c.depto, ['Cocina', 'Inventario', 'Kardex', 'Bitácora'], id); S.emit();
    },
    guardarCortes(d) {
      Object.assign(S.s.cortes, d); S.audit('Cocina', 'Horarios de corte actualizados', 'CORTES'); S.tx('Horarios de corte de cocina actualizados', ['Cocina', 'Bitácora'], 'CORTES'); S.emit();
    },

    /* ---------- M10 · Esterilización ---------- */
    iniciarCiclo(d) {
      if (!d.lote) S.err('Indique el lote de la carga');
      const c = { id: 'EST-' + pad(++S.s.seq.est, 3), fecha: now(), equipo: d.equipo, carga: d.carga, lote: d.lote, temp: d.temp, min: d.min, estado: 'En ciclo', indicador: 'Pendiente' };
      S.s.esterilizacion.unshift(c);
      S.audit('Lencería', 'Ciclo de esterilización iniciado: ' + c.carga + ' (' + c.lote + ')', c.id);
      S.tx('Ciclo ' + c.id + ' en ' + c.equipo, ['Lencería', 'Esterilización', 'Bitácora'], c.id); S.emit(); return c;
    },
    cerrarCiclo(id, ind) {
      const c = S.s.esterilizacion.find(x => x.id === id); c.estado = 'Completado'; c.indicador = ind;
      S.audit('Lencería', 'Ciclo ' + id + ' cerrado: indicador ' + ind.toLowerCase(), id);
      S.tx('Ciclo ' + id + ': ' + ind, ['Esterilización', 'Bitácora'], id);
      if (ind === 'No conforme') S.notificar('Ciclo no conforme', id + ' (' + c.carga + ', lote ' + c.lote + ') debe reprocesarse.', 'alert-triangle', 'lenceria');
      S.emit();
    },
    _reactivoLab(o) {
      const r = S.s.reactivos.find(x => (/Hemat/.test(o.examen) && x.id === 'RE-1') || (/Qu[íi]mica/.test(o.examen) && x.id === 'RE-2'));
      if (!r) return; r.qty = Math.max(0, r.qty - 1);
      if (r.qty < r.min) S.notificar('Reactivo bajo mínimo', r.nombre + ': quedan ' + r.qty + ' (mínimo ' + r.min + ').', 'test-tubes', 'laboratorio');
    },
    reponerReactivo(id, qty, lote, vence) {
      const r = S.s.reactivos.find(x => x.id === id); qty = +qty;
      if (!(qty > 0) || !lote) S.err('Indique cantidad y lote');
      r.qty += qty; r.lote = lote; r.vence = vence;
      S.audit('Laboratorio', 'Reactivo repuesto: ' + r.nombre + ' +' + qty, id); S.tx('Reactivo ' + r.nombre + ' repuesto', ['Laboratorio', 'Bitácora'], id); S.emit();
    },

    despachar(id) {
      const c = S.s.comandas.find(x => x.id === id); c.estado = 'Despachada';
      S._consumirCocina(id, 1);
      S.audit('Cocina', 'Comanda despachada a cama ' + c.cama, id);
      S.tx('Comanda ' + id + ' despachada a cama ' + c.cama, ['Cocina', 'Hospitalización', 'Bitácora'], id);
      S.emit();
    },
    generarComandas(turno) {
      S.s.camas.filter(c => c.pac).forEach(c => S._comanda(c, turno));
      S.audit('Cocina', 'Comandas generadas · ' + turno, '');
      S.tx('Comandas de ' + turno + ' generadas desde el censo', ['Cocina', 'Hospitalización', 'Bitácora'], '');
      S.emit();
    },
    comandaManual(camaId, turno, nota) {
      const cama = S.s.camas.find(c => c.id === camaId);
      if (!cama || !cama.pac) S.err('Seleccione una cama ocupada');
      S._comanda(cama, turno); if (nota) S.s.comandas[0].nota = nota;
      S.audit('Cocina', 'Comanda manual · cama ' + camaId, S.s.comandas[0].id);
      S.tx('Comanda manual para cama ' + camaId, ['Cocina', 'Bitácora'], S.s.comandas[0].id);
      S.emit();
    },
    guardarMenu(dieta, d) {
      Object.assign(S.s.menus.find(m => m.dieta === dieta), d);
      S.audit('Cocina', 'Menú del día editado: ' + dieta, dieta);
      S.tx('Menú ' + dieta + ' actualizado', ['Cocina', 'Bitácora'], dieta);
      S.emit();
    },

    /* ---------- M08 · Quirófano ---------- */
    faseCirugia(qf, fase) {
      const c = S.s.cirugias.find(x => x.qf === qf); c.fase = fase;
      if (fase === 'Finalizada') Object.assign(c, { pac: null, proc: null, cirujano: null, hora: null, fase: null });
      S.audit('Quirófano', 'Quirófano ' + qf + ' → ' + fase, 'QF-0' + qf);
      S.tx('Quirófano 0' + qf + ': ' + fase, ['Quirófano', 'Monitor de sala', 'Bitácora'], 'QF-0' + qf);
      S.emit();
    },
    programarCirugia(qf, pacId, proc, cirujano, hora) {
      const c = S.s.cirugias.find(x => x.qf === qf);
      if (c.pac) S.err('El quirófano está ocupado');
      if (!pacId || !proc) S.err('Paciente y procedimiento son obligatorios');
      Object.assign(c, { pac: pacId, proc, cirujano, hora, fase: 'Preoperatorio' });
      const cta = S.abrirCuenta(pacId, 'Cirugía');
      S.cargarServicio(cta.id, 'S09', 1, true);
      S.audit('Quirófano', 'Cirugía programada: ' + proc, 'QF-0' + qf);
      S.tx('Cirugía programada en QF-0' + qf, ['Quirófano', 'Cuentas', 'Monitor de sala', 'Bitácora'], 'QF-0' + qf);
      S.emit();
    },
    editarCirugia(qf, proc, cirujano, hora) {
      if (!proc) S.err('Indique el procedimiento');
      Object.assign(S.s.cirugias.find(x => x.qf === qf), { proc, cirujano, hora });
      S.audit('Quirófano', 'Cirugía editada', 'QF-0' + qf);
      S.tx('Cirugía QF-0' + qf + ' editada', ['Quirófano', 'Monitor de sala', 'Bitácora'], 'QF-0' + qf);
      S.emit();
    },
    cancelarCirugia(qf, motivo) {
      if (!motivo) S.err('Indique el motivo');
      const c = S.s.cirugias.find(x => x.qf === qf);
      S.audit('Quirófano', 'Cirugía cancelada (' + c.proc + '): ' + motivo, 'QF-0' + qf);
      Object.assign(c, { pac: null, proc: null, cirujano: null, hora: null, fase: null });
      S.tx('Cirugía QF-0' + qf + ' cancelada', ['Quirófano', 'Monitor de sala', 'Bitácora'], 'QF-0' + qf);
      S.emit();
    },

    /* ---------- M10 · Lencería ---------- */
    moverLenceria(tipo, artId, qty, piso) {
      const a = S.s.lenceria.find(x => x.id === artId); qty = +qty;
      if (!(qty > 0)) S.err('Cantidad inválida');
      const flujo = { 'Entrega a piso': ['limpio', 'uso', 'limpias'], 'Envío a lavandería': ['uso', 'lavanderia', 'en uso'],
        'Recepción de lavandería': ['lavanderia', 'limpio', 'en lavandería'], 'Merma': ['lavanderia', null, 'en lavandería'] }[tipo];
      if (a[flujo[0]] < qty) S.err('No hay suficientes piezas ' + flujo[2] + ' (' + a[flujo[0]] + ')');
      a[flujo[0]] -= qty; if (flujo[1]) a[flujo[1]] += qty;
      S.s.movLenceria.unshift({ fecha: now(), tipo, art: artId, qty, piso: tipo === 'Entrega a piso' ? piso : '—', user: S.user() });
      S.audit('Lencería', tipo + ': ' + a.nombre + ' × ' + qty, artId);
      S.tx(tipo + ' · ' + qty + ' × ' + a.nombre, ['Lencería', 'Bitácora'], artId);
      if (a.limpio < a.min) S.notificar('Lencería bajo mínimo: ' + a.nombre, 'Quedan ' + a.limpio + ' limpias (mínimo ' + a.min + ').', 'shirt', 'lenceria');
      S.emit();
    },

    /* ---------- M11 · Mantenimiento ---------- */
    crearOT(d) {
      if (!d.activo || !d.desc) S.err('Activo y descripción son obligatorios');
      const ot = { id: 'OT-' + pad(++S.s.seq.ot, 4), fecha: now(), activo: d.activo, tipo: d.tipo, prioridad: d.prioridad, desc: d.desc, tecnico: '', estado: 'Reportada', costo: 0, solucion: '' };
      S.s.ordenesTrabajo.unshift(ot);
      const eq = S.s.activos.find(a => a.id === d.activo);
      S.audit('Mantenimiento', 'Falla reportada: ' + eq.nombre, ot.id);
      S.tx('Orden de trabajo ' + ot.id + ' · ' + eq.nombre, ['Mantenimiento', 'Notificaciones', 'Bitácora'], ot.id);
      S.notificar('Nueva orden de trabajo', ot.id + ' · ' + eq.nombre + ' (' + eq.area + '): ' + d.desc, 'wrench', 'mantenimiento');
      S.emit(); return ot;
    },
    avanzarOT(id, tecnico) {
      const ot = S.s.ordenesTrabajo.find(x => x.id === id);
      if (ot.estado === 'Reportada') ot.estado = 'Aprobada';
      else if (ot.estado === 'Aprobada') { if (!tecnico) S.err('Asigne un técnico'); ot.tecnico = tecnico; ot.estado = 'Asignada'; }
      else if (ot.estado === 'Asignada') ot.estado = 'En proceso';
      S.audit('Mantenimiento', 'OT → ' + ot.estado + (tecnico ? ' (' + tecnico + ')' : ''), id);
      S.tx(id + ': ' + ot.estado, ['Mantenimiento', 'Bitácora'], id);
      S.emit();
    },
    cerrarOT(id, costo, solucion, repuestos, costoRep) {
      const ot = S.s.ordenesTrabajo.find(x => x.id === id);
      if (!solucion) S.err('Describa la solución');
      ot.estado = 'Cerrada'; ot.costo = +costo || 0; ot.solucion = solucion; ot.repuestos = repuestos || ''; ot.costoRep = +costoRep || 0;
      const eq = S.s.activos.find(a => a.id === ot.activo); eq.costo = (eq.costo || 0) + ot.costo + ot.costoRep;
      if (ot.tipo === 'Preventivo') { const n = new Date(); n.setDate(n.getDate() + 90); eq.prox = n.toISOString().slice(0, 10); }
      S.audit('Mantenimiento', 'OT cerrada · mano de obra $' + ot.costo + (ot.costoRep ? ' · repuestos $' + ot.costoRep : ''), id);
      S.tx(id + ' cerrada · ' + eq.nombre, ['Mantenimiento', 'Reportes', 'Bitácora'], id);
      S.emit();
    },
    generarPreventivas() {
      const lim = new Date(); lim.setDate(lim.getDate() + 7); const l = lim.toISOString().slice(0, 10); let n = 0;
      S.s.activos.filter(a => a.prox <= l && !S.s.ordenesTrabajo.some(o => o.activo === a.id && o.tipo === 'Preventivo' && o.estado !== 'Cerrada')).forEach(a => {
        S.crearOT({ activo: a.id, tipo: 'Preventivo', prioridad: 'Media', desc: 'Mantenimiento preventivo programado' }); n++; });
      if (!n) S.err('No hay equipos con preventivo vencido o por vencer en 7 días sin orden abierta');
      return n;
    },

    /* ---------- M02 · Correo ---------- */
    correo(plId, dest, vars, pacId) {
      const pl = S.s.plantillasCorreo.find(p => p.id === plId); vars = Object.assign({ institucion: S.s.params.nombreInst }, vars);
      const fill = (t) => t.replace(/\{\{(\w+)\}\}/g, (m, k) => vars[k] != null ? vars[k] : m);
      const m = { id: 'MAIL-' + pad(++S.s.seq.mail, 4), fecha: now(), plantilla: plId, pac: pacId || null, dest: dest || '', asunto: fill(pl.asunto), cuerpo: fill(pl.cuerpo), estado: dest ? 'Enviado' : 'Fallido', intentos: 1, error: dest ? '' : 'Sin correo registrado' };
      S.s.colaCorreo.unshift(m);
      if (!dest) S.notificar('Correo no enviado', m.asunto + ': el paciente no tiene correo. Edite su ficha y reintente en Configuración → Correo.', 'mail-x', 'configuracion');
      return m;
    },
    reintentarCorreo(id) {
      const m = S.s.colaCorreo.find(x => x.id === id);
      const dest = m.pac ? (S.pac(m.pac) || {}).correo : m.dest;
      if (!dest) S.err('El paciente sigue sin correo: edite su ficha en Pacientes y vuelva a intentar');
      m.dest = dest; m.estado = 'Enviado'; m.error = ''; m.intentos++;
      S.audit('Correo', 'Reintento exitoso ' + id + ' → ' + dest, id); S.tx('Correo ' + id + ' reenviado', ['Notificaciones', 'Bitácora'], id); S.emit();
    },
    guardarPlantilla(id, d) { Object.assign(S.s.plantillasCorreo.find(p => p.id === id), { asunto: d.asunto, cuerpo: d.cuerpo }); S.audit('Correo', 'Plantilla editada: ' + id, id); S.emit(); },

    /* ---------- M16 · Configuración ---------- */
    setParams(d) {
      const P = S.s.params;
      ['tasaBCV', 'iva', 'igtf'].forEach(k => { if (d[k] != null && !(+d[k] >= 0)) S.err('Valor inválido en ' + k); });
      if (+d.nextFactura < P.nextFactura && d.nextFactura != null) S.err('El correlativo de factura no puede retroceder');
      const cambios = Object.keys(d).filter(k => P[k] !== d[k]);
      if (d.tasaBCV != null && +d.tasaBCV !== P.tasaBCV) S.s.tasas.push({ fecha: hoy(), tasa: +d.tasaBCV, user: S.user() });
      Object.assign(P, d);
      S.audit('Configuración', 'Parámetros actualizados: ' + (cambios.join(', ') || 'sin cambios'), 'PARAM');
      S.tx('Parámetros del sistema actualizados', ['Configuración', 'Facturación', 'Bitácora'], 'PARAM');
      S.emit();
    },
    setTasa(v) { v = +v; if (!(v > 0)) S.err('Tasa inválida'); S.setParams({ tasaBCV: v }); }
  };

  Z.store = S;
})();
