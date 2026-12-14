/* Esterilización Tercerizada (M20): servicio contratado a terceros (dentro o fuera de la clínica), varios kits por servicio, costo y contabilización. */
(function () {
  const S = Z.store, U = Z.ui, F = Z.fmt, h = Z.h;
  let tab = 'ordenes';

  function nuevoServicio() {
    const catalogo = () => S.s.kits.map(k => k.nombre).concat(['Instrumental quirúrgico general', 'Campos quirúrgicos', 'Set de endoscopia']);
    const fila = () => `<div class="grid grid-cols-12 gap-2 items-center est-row">
      <select class="input col-span-9 est-k">${U.options(catalogo())}</select>
      <input type="number" min="1" value="1" class="input col-span-3 est-q" title="Cantidad">
    </div>`;
    U.modal({
      title: 'Nuevo servicio de esterilización tercerizada', icon: 'flame', wide: true,
      body: `<div class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${U.field('Empresa que realiza el servicio', `<select id="est-prov" class="input">${S.s.proveedoresEsterilizacion.map(p => `<option value="${h(p.id)}">${h(p.nombre)} (${h(p.rif)})</option>`).join('')}</select>`)}
          ${U.field('Dónde se realiza', `<select id="est-mod" class="input"><option value="Fuera de la clínica">Fuera de la clínica (retiro y entrega)</option><option value="Dentro de la clínica">Dentro de la clínica (en sitio)</option></select>`)}
          ${U.field('Guía de remisión (si sale de la clínica)', '<input id="est-guia" class="input" placeholder="GR-2026-014">')}
          ${U.field('Costo del servicio (USD)', '<input id="est-costo" type="number" min="0" step="0.01" value="45" class="input">')}
        </div>
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <span class="field-label !mb-0">Kits y materiales incluidos en este servicio</span>
            <button type="button" id="est-add" class="btn-ghost btn-sm">${U.icon('plus')} Agregar otro kit</button>
          </div>
          <div id="est-items" class="space-y-2">${fila()}</div>
        </div>
        <p class="text-[11px] text-slate-500">Un mismo servicio puede incluir varios kits. Al completarse se registra el lote, certificado y el asiento contable de gasto vs. CxP a la empresa.</p>
        <p data-err class="hidden text-sm font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2"></p>
      </div>`,
      onOpen(b) {
        U.icons();
        b.querySelector('#est-add').onclick = () => { b.querySelector('#est-items').insertAdjacentHTML('beforeend', fila()); };
      },
      actions: [{ label: 'Cancelar' }, {
        label: 'Registrar servicio', primary: true, icon: 'check',
        onClick: (b) => {
          const items = [...b.querySelectorAll('.est-row')].map(r => ({ nombre: r.querySelector('.est-k').value, qty: +r.querySelector('.est-q').value }));
          try {
            S.enviarEsterilizacion({
              prov: b.querySelector('#est-prov').value,
              modalidad: b.querySelector('#est-mod').value,
              guia: b.querySelector('#est-guia').value.trim(),
              costo: +b.querySelector('#est-costo').value,
              items
            });
            U.toast('Servicio de esterilización registrado');
          } catch (e) {
            if (!e.demo) throw e;
            const err = b.querySelector('[data-err]'); err.textContent = e.message; err.classList.remove('hidden');
            return false;
          }
        }
      }]
    });
  }

  function completar(id) {
    const e = S.s.esterilizacion.find(x => x.id === id);
    U.editar({
      title: 'Completar servicio · ' + id, icon: 'package-check', saveLabel: 'Confirmar y contabilizar', okMsg: 'Servicio completado y contabilizado',
      fields: [
        { k: 'lote', label: 'Lote asignado', req: true, ph: 'EXT-2612-08', def: e.lote || '' },
        { k: 'cert', label: 'Nro. certificado / informe', req: true, ph: 'CERT-8842' },
        { k: 'ind', label: 'Indicador biológico / químico', type: 'select', options: ['Conforme', 'No conforme'] },
        { k: 'costo', label: 'Costo final facturado (USD)', type: 'number', min: 0, step: '0.01', def: e.costo, req: true }
      ],
      foot: '<p class="text-[11px] text-slate-500 mt-3">Genera automáticamente el asiento contable de gasto de esterilización externa vs. Cuentas por Pagar a la empresa.</p>',
      onSave: (v) => S.recibirEsterilizacion(id, v)
    });
  }

  function nuevoProveedor() {
    U.editar({
      title: 'Nueva empresa de esterilización', icon: 'building-2', saveLabel: 'Guardar', okMsg: 'Empresa guardada',
      fields: [
        { k: 'nombre', label: 'Razón social', req: true, span: true },
        { k: 'rif', label: 'RIF', req: true, ph: 'J-40123456-7' },
        { k: 'metodo', label: 'Método autorizado', type: 'select', options: ['Vapor / Autoclave industrial', 'Óxido de etileno (ETO)', 'Plasma de peróxido'] },
        { k: 'tel', label: 'Teléfono / Contacto', req: true }
      ],
      onSave: (v) => S.guardar('proveedoresEsterilizacion', v, { prefijo: 'PE-', seq: 'pe', mod: 'Esterilización', label: (x) => x.nombre })
    });
  }

  Z.views.esterilizacion = {
    title: 'Esterilización tercerizada',
    desc: 'Servicio contratado a terceros (dentro o fuera de la clínica), multi-kit, lotes y costos',
    render(root) {
      const E = S.s.esterilizacion;
      const enProceso = E.filter(e => e.estado === 'En proceso');
      const conformes = E.filter(e => e.indicador === 'Conforme');
      const noConformes = E.filter(e => e.indicador === 'No conforme');
      const costoMes = E.filter(e => e.estado === 'Completado').reduce((a, e) => a + (+e.costo || 0), 0);

      root.innerHTML = `
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${U.kpi('Servicios conformes', conformes.length, 'shield-check', 'emerald', 'Con certificado conforme')}
          ${U.kpi('En proceso', enProceso.length, 'truck', 'amber', 'Dentro o fuera de la clínica')}
          ${U.kpi('No conformes', noConformes.length, 'alert-triangle', 'red', 'Requieren reproceso')}
          ${U.kpi('Costo acumulado', F.usd(costoMes), 'receipt', 'indigo', 'Contabilizado en CxP')}
        </div>
        ${U.tabs('est', [
          { id: 'ordenes', label: 'Servicios y kits', icon: 'clipboard-check' },
          { id: 'proveedores', label: 'Empresas proveedoras', icon: 'building-2' }
        ], tab)}
        <div id="est-body"></div>`;

      const body = root.querySelector('#est-body');
      if (tab === 'ordenes') {
        body.innerHTML = U.card('Servicios de esterilización contratados', U.table(
          ['Orden', 'Fecha', 'Empresa', 'Modalidad', 'Kits incluidos', 'Guía / Lote', { t: 'Costo', cls: 'num' }, 'Estado', 'Indicador', ''],
          E.map(e => {
            const p = S.s.proveedoresEsterilizacion.find(x => x.id === e.prov) || { nombre: e.prov || 'Externo' };
            const kitsTxt = (e.items || []).map(i => `${h(i.nombre)} × ${i.qty}`).join('<br>') || h(e.carga || '—');
            return `<tr>
              <td class="mono">${h(e.id)}</td>
              <td class="whitespace-nowrap">${F.fechaHora(e.fecha)}</td>
              <td class="font-semibold">${h(p.nombre)}</td>
              <td>${U.badge(e.modalidad || 'Fuera de la clínica', e.modalidad === 'Dentro de la clínica' ? 'indigo' : 'blue')}</td>
              <td class="text-xs">${kitsTxt}</td>
              <td class="text-xs"><span class="mono">${h(e.guia || 'En sitio')}</span>${e.lote ? '<br><span class="mono text-slate-500">' + h(e.lote) + '</span>' : ''}</td>
              <td class="num font-semibold">${F.usd(e.costo || 0)}</td>
              <td>${U.badge(e.estado, e.estado === 'En proceso' ? 'amber' : 'green')}</td>
              <td>${e.indicador === 'Pendiente' ? U.badge('Pendiente', 'slate') : U.badge(e.indicador, e.indicador === 'Conforme' ? 'green' : 'red')}</td>
              <td>${e.estado === 'En proceso' ? U.rowActions([{ act: 'completar', id: e.id, label: 'Completar', icon: 'package-check', cls: 'btn-primary' }]) : `<span class="text-xs text-slate-400 mono">${h(e.cert || '')}</span>`}</td>
            </tr>`;
          }), 'Sin servicios de esterilización'),
          { icon: 'shield-check', flush: true, right: `<button class="btn-primary btn-sm" data-act="nuevo">${U.icon('plus')} Nuevo servicio</button>` });
      } else {
        body.innerHTML = U.card('Empresas de esterilización', U.table(
          ['Código', 'Razón social', 'RIF', 'Método autorizado', 'Contacto'],
          S.s.proveedoresEsterilizacion.map(p => `<tr>
            <td class="mono">${h(p.id)}</td>
            <td class="font-semibold">${h(p.nombre)}</td>
            <td class="mono">${h(p.rif)}</td>
            <td>${U.badge(p.metodo, 'blue')}</td>
            <td class="text-xs">${h(p.tel)}</td>
          </tr>`), 'Sin empresas'),
          { icon: 'building-2', flush: true, right: `<button class="btn-primary btn-sm" data-act="nuevoProv">${U.icon('plus')} Nueva empresa</button>` });
      }

      root.onclick = (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab.split(':')[1]; return Z.app.refresh(); }
        const b = e.target.closest('[data-act]'); if (!b) return;
        const id = b.dataset.id;
        if (b.dataset.act === 'nuevo') nuevoServicio();
        else if (b.dataset.act === 'completar') completar(id);
        else if (b.dataset.act === 'nuevoProv') nuevoProveedor();
      };
    }
  };
})();
