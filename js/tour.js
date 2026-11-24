/* Recorrido guiado: el circuito completo de un paciente en 8 pasos.
   "Hacerlo por mí" llama a las mismas acciones del Store que usa la interfaz. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt;
  const ctx = {};
  const CED = 'V-31000111';

  const pac = () => S.s.pacientes.find(p => p.cedula === CED);
  const need = () => { if (!pac()) S.err('Primero haga el paso 1 (registrar paciente)'); return pac(); };

  const STEPS = [
    { vista: 'pacientes', titulo: 'Registrar al paciente', texto: 'Admisión crea el expediente. Zentra valida que la cédula no exista y deja el registro en la bitácora.',
      auto() { const p = pac() || S.registrarPaciente({ cedula: CED, nombre: 'Laura Cristina Sánchez', nac: '1987-04-22', sexo: 'F', tel: '0414-6000111', seguro: 'Seguros Horizonte', alergias: ['Penicilina'], antecedentes: ['Gastritis crónica'] });
        Z.views.pacientes.select(p.id); } },
    { vista: 'citas', titulo: 'Agendar y recibir en consulta', texto: 'Se agenda con el médico y, al llegar, pasa a consulta: Zentra abre su cuenta y carga la consulta automáticamente.',
      auto() { const p = need(); let c = S.s.citas.find(x => x.pac === p.id);
        if (!c) { const libre = ['11:30', '15:30', '16:30', '10:00'].find(hr => !S.s.citas.some(x => x.med === 'M1' && x.hora === hr)); c = S.agendarCita(p.id, 'M1', libre, 'Dolor abdominal'); }
        if (['Programada', 'En espera'].includes(c.estado)) S.llegadaCita(c.id); } },
    { vista: 'hospitalizacion', titulo: 'Ingresar a una cama', texto: 'El médico decide hospitalizar. La cama cambia a ocupada, la cuenta suma el día de cama, se abre el episodio clínico y cocina recibe la dieta.',
      auto() { const p = need(); if (S.s.camas.some(c => c.pac === p.id)) return; const cama = S.s.camas.find(c => c.estado === 'Libre'); if (!cama) S.err('No hay camas libres');
        S.ingresarCama(p.id, cama.id, 'R10.4 Dolor abdominal', 'Blanda'); } },
    { vista: 'hce', titulo: 'Nota médica y orden de laboratorio', texto: 'En la historia se ve la alerta de alergia. El médico firma su nota y pide una hematología: llega a Laboratorio y se carga a la cuenta.',
      before() { if (pac()) Z.views.hce.select(pac().id); },
      auto() { const p = need(); S.agregarEvolucion(p.id, 'Dolor epigástrico de 2 días, sin fiebre. Abdomen blando. Plan: hidratación, analgesia y control de laboratorio.', { pa: '118/76', fc: 88, temp: 36.9, fr: 16, sat: 98, glic: 96 }, 'Evolución');
        S.ordenLab(p.id, 'Hematología completa'); } },
    { vista: 'pacientes', titulo: 'Cargar medicamentos a la cuenta', texto: 'Enfermería carga lo administrado. Cada insumo sale del lote que vence primero (FEFO) y baja la existencia de Farmacia.',
      before() { if (pac()) Z.views.pacientes.select(pac().id); },
      auto() { const p = need(); const c = S.cuentaAbiertaDe(p.id); if (!c) S.err('El paciente no tiene cuenta abierta');
        S.cargarInsumo(c.id, 'I05', 3, 'FAR'); S.cargarInsumo(c.id, 'I03', 2, 'FAR'); } },
    { vista: 'inventario', titulo: 'Ver la salida en el kardex', texto: 'Inventario ya refleja la salida con lote, cantidad, cuenta de referencia y usuario. Nadie tuvo que transcribir nada.',
      before() { Z.views.inventario.showKardex('I05'); }, auto() { Z.views.inventario.showKardex('I05'); } },
    { vista: 'facturacion', titulo: 'Alta, factura y cobro', texto: 'Con el alta, caja factura la cuenta: número de control, IVA, tasa BCV y medio fiscal. Se cobra una parte en dólares (con IGTF) y el resto en bolívares.',
      auto() { const p = need(); const cama = S.s.camas.find(c => c.pac === p.id); if (cama) S.alta(cama.id);
        const c = S.cuentaAbiertaDe(p.id); if (c) { const f = S.facturar(c.id); S.cobrar(f.id, 40, 'Efectivo USD', 'Pago móvil Bs'); ctx.factura = f.id; setTimeout(() => Z.acc.ticket(f.id), 120); } } },
    { vista: 'panel', titulo: 'El impacto en toda la clínica', texto: 'El panel ya muestra el cobro, la ocupación y el inventario actualizados. Abra "Transacciones" para ver cada módulo que tocó este circuito, y la bitácora para la auditoría.',
      auto() { document.body.classList.add('tx-open'); Z.app.renderTx(); } }
  ];

  const T = {
    i: -1,
    start() {
      if (S.rolKey() !== 'admin') { U.toast('El recorrido usa el usuario admin', 'info'); Z.app.login('admin'); }
      T.i = 0; T.show();
    },
    stop() { T.i = -1; const b = document.getElementById('tour-box'); if (b) b.remove(); },
    show() {
      const st = STEPS[T.i]; if (!st) return T.stop();
      if (st.before) st.before();
      document.body.classList.remove('menu-open');
      Z.app.go(st.vista);
      T.sync();
    },
    sync() {
      if (T.i < 0) return;
      const st = STEPS[T.i];
      let b = document.getElementById('tour-box');
      if (!b) { b = document.createElement('div'); b.id = 'tour-box'; b.className = 'fixed bottom-4 right-4 z-[75] bg-white rounded-2xl shadow-2xl border border-blue-200 overflow-hidden'; document.body.appendChild(b); }
      b.innerHTML = `
        <div class="bg-blue-600 text-white px-4 py-2.5 flex items-center justify-between"><span class="text-[11px] font-black uppercase tracking-widest">Recorrido · paso ${T.i + 1} de ${STEPS.length}</span>
          <button data-t="x" class="opacity-80 hover:opacity-100" aria-label="Cerrar recorrido">${U.icon('x', 'w-4 h-4')}</button></div>
        <div class="h-1 bg-blue-100"><div class="h-1 bg-blue-600 transition-all" style="width:${(T.i + 1) / STEPS.length * 100}%"></div></div>
        <div class="p-4 space-y-2"><p class="font-black text-slate-900">${st.titulo}</p><p class="text-sm text-slate-600">${st.texto}</p></div>
        <div class="px-4 pb-4 flex items-center gap-2">
          <button data-t="prev" class="btn-ghost btn-sm" ${T.i === 0 ? 'disabled' : ''}>${U.icon('chevron-left')}</button>
          <button data-t="auto" class="btn-soft btn-sm flex-1">${U.icon('wand-2')} Hacerlo por mí</button>
          <button data-t="next" class="btn-primary btn-sm">${T.i === STEPS.length - 1 ? 'Terminar' : 'Siguiente'} ${U.icon('chevron-right')}</button>
        </div>`;
      U.icons();
      b.onclick = (e) => {
        const a = e.target.closest('[data-t]'); if (!a) return;
        const t = a.dataset.t;
        if (t === 'x') return T.stop();
        if (t === 'prev') { T.i--; return T.show(); }
        if (t === 'next') { if (T.i === STEPS.length - 1) { T.stop(); return U.toast('Recorrido terminado. Puede seguir explorando o reiniciar la demo.'); } T.i++; return T.show(); }
        if (t === 'auto') {
          const ok = U.run(() => { st.auto(); return 1; });
          if (!ok) return;
          if (T.i === STEPS.length - 1) { Z.app.refresh(); return U.toast('Así se ve la integración entre módulos'); }
          U.toast('Paso ' + (T.i + 1) + ' hecho'); T.i++; T.show();
        }
      };
    }
  };

  Z.tour = T;
})();
