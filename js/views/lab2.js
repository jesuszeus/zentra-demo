/* Extensiones de Laboratorio (M15): catálogo de exámenes con valores de referencia, etiquetas de muestra y control de reactivos. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  const examenes = () => S.s.servicios.filter(x => ['Laboratorio', 'Imagenología'].includes(x.area));

  function barras(txt) {
    let x = ''; [...txt].forEach((ch, i) => { const w = (ch.charCodeAt(0) % 3) + 1; x += `<span style="display:inline-block;height:44px;width:${w}px;background:#0f172a;margin-right:${(i % 2) + 1}px"></span>`; });
    return x + x.slice(0, x.length / 3);
  }
  function examen(sv) {
    U.editar({ title: sv ? 'Editar examen' : 'Nuevo examen', icon: 'flask-conical', okMsg: sv ? 'Examen actualizado' : 'Examen creado · ya se puede ordenar',
      fields: [{ k: 'nombre', label: 'Nombre del examen', req: true, span: true }, { k: 'area', label: 'Área', type: 'select', options: ['Laboratorio', 'Imagenología'] }, { k: 'precio', label: 'Precio (USD)', type: 'number', min: 0, step: '0.01', req: true },
               { k: 'muestra', label: 'Tipo de muestra', ph: 'Suero, sangre total, orina…' }, { k: 'ref', label: 'Valores de referencia', type: 'textarea', rows: 2, span: true }],
      data: sv || { area: 'Laboratorio', precio: 10, iva: false },
      onSave: (v) => S.guardar('servicios', Object.assign(sv ? { id: sv.id } : { iva: false }, v), { prefijo: 'S', seq: 'srv', mod: 'Laboratorio', label: (x) => 'Examen ' + x.nombre }) });
  }

  const X = {
    tabList() { const bajo = S.s.reactivos.filter(r => r.qty < r.min).length; return [{ id: 'catalogo', label: 'Catálogo de exámenes', icon: 'book-open' }, { id: 'reactivos', label: 'Reactivos' + (bajo ? ' (' + bajo + ' bajo mínimo)' : ''), icon: 'test-tubes' }]; },
    etiqueta(o) {
      const sv = S.s.servicios.find(x => x.nombre === o.examen) || {}, p = S.pac(o.pac);
      U.modal({ title: 'Etiqueta de muestra · ' + o.id, icon: 'tag',
        body: `<div class="ticket space-y-1 max-w-xs mx-auto"><p class="font-bold">${h(p.nombre)}</p><p>${h(p.cedula)} · ${F.edad(p.nac)} · ${p.sexo}</p><p>ORDEN ${o.id} · ${F.fechaHora(new Date().toISOString())}</p>
          <p class="font-bold">${h(o.examen)}</p><p>Muestra: ${h(sv.muestra || '—')}</p><div class="pt-1 overflow-hidden">${barras(o.id + o.pac)}</div><p class="text-center">${o.id}</p></div>
          <p class="text-xs text-slate-500 mt-3 text-center">Muestra tomada. En Zentra la etiqueta sale por la impresora de códigos de barras.</p>`,
        actions: [{ label: 'Cerrar' }, { label: 'Imprimir etiqueta', primary: true, icon: 'printer', onClick: () => U.soon('la etiqueta se imprime en la impresora de códigos de barras') }] });
    },
    render(tab, body) {
      const s = S.s;
      if (tab === 'catalogo') {
        body.innerHTML = U.card('Catálogo de exámenes', U.table(['Código', 'Examen', 'Área', 'Muestra', 'Valores de referencia', { t: 'Precio', cls: 'num' }, ''],
          examenes().map(x => `<tr><td class="mono">${x.id}</td><td class="font-semibold">${h(x.nombre)}</td><td>${U.badge(x.area, 'slate')}</td><td>${h(x.muestra || '—')}</td><td class="text-xs max-w-[280px]">${h(x.ref || '—')}</td><td class="num">${F.usd(x.precio)}</td>
            <td>${U.rowActions([{ act: 'eex', id: x.id, icon: 'pencil', label: 'Editar' }])}</td></tr>`)), { icon: 'book-open', flush: true, right: `<button class="btn-primary btn-sm" data-act="nex">${U.icon('plus')} Nuevo examen</button>` });
      } else {
        body.innerHTML = U.card('Control de reactivos', `<p class="px-5 py-3 text-xs text-slate-500 border-b border-slate-100">Cada muestra que se pasa a "En proceso" descuenta una unidad del reactivo correspondiente.</p>` +
          U.table(['Reactivo', 'Lote', 'Vence', { t: 'Existencia', cls: 'num' }, { t: 'Mínimo', cls: 'num' }, 'Estado', ''],
          s.reactivos.map(r => `<tr><td class="font-semibold">${h(r.nombre)}</td><td class="mono">${h(r.lote)}</td><td class="whitespace-nowrap">${F.fecha(r.vence)}</td><td class="num font-bold">${r.qty} ${h(r.unidad)}</td><td class="num">${r.min}</td>
            <td>${r.qty < r.min ? U.badge('Bajo mínimo', 'red') : U.badge('Normal', 'green')}</td><td>${U.rowActions([{ act: 'rep', id: r.id, icon: 'plus', label: 'Reponer', cls: 'btn-soft' }])}</td></tr>`)), { icon: 'test-tubes', flush: true });
      }
    },
    act(b, id) {
      const a = {
        nex: () => examen(null), eex: () => examen(S.s.servicios.find(x => x.id === id)),
        rep: () => U.editar({ title: 'Reponer reactivo', icon: 'plus', okMsg: 'Reactivo repuesto',
          fields: [{ k: 'qty', label: 'Cantidad recibida', type: 'number', min: 1, req: true }, { k: 'lote', label: 'Lote nuevo', req: true, ph: 'RE-2512' }, { k: 'vence', label: 'Vencimiento', type: 'date', req: true }],
          data: { qty: 50, vence: new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10) }, onSave: (v) => S.reponerReactivo(id, v.qty, v.lote, v.vence) })
      }[b.dataset.act];
      if (!a) return false; a(); return true;
    }
  };
  Z.labExtra = X;
})();
