/* Zentra · Demo — acceso, roles (RBAC), menú, router por hash, notificaciones y panel de transacciones. */
(function () {
  const S = Z.store, U = Z.ui, h = Z.h;
  Z.views = Z.views || {};

  const MENU = [
    { group: null, items: [{ id: 'panel', label: 'Panel de control', icon: 'layout-dashboard', mod: 'M14' }] },
    { group: 'Atención', items: [
      { id: 'pacientes', label: 'Pacientes y cuentas', icon: 'contact-round', mod: 'M04' },
      { id: 'citas', label: 'Citas y agenda', icon: 'calendar-days', mod: 'M05' },
      { id: 'hospitalizacion', label: 'Hospitalización', icon: 'bed-double', mod: 'M06' },
      { id: 'hce', label: 'Historia clínica', icon: 'file-heart', mod: 'M07' },
      { id: 'quirofano', label: 'Quirófano', icon: 'activity', mod: 'M08' },
      { id: 'monitor', label: 'Monitor de sala (TV)', icon: 'tv', mod: 'M08' },
      { id: 'laboratorio', label: 'Laboratorio', icon: 'flask-conical', mod: 'M15' }] },
    { group: 'Administración', items: [
      { id: 'facturacion', label: 'Facturación y caja', icon: 'receipt', mod: 'M13' },
      { id: 'inventario', label: 'Inventario', icon: 'boxes', mod: 'M03' },
      { id: 'compras', label: 'Compras y proveedores', icon: 'shopping-cart', mod: 'M12' },
      { id: 'contabilidad', label: 'Contabilidad', icon: 'landmark', mod: 'M18' },
      { id: 'rrhh', label: 'RRHH y nómina', icon: 'users-round', mod: 'M19' }] },
    { group: 'Servicios de apoyo', items: [
      { id: 'cocina', label: 'Cocina y dietas', icon: 'utensils', mod: 'M09' },
      { id: 'lenceria', label: 'Lencería', icon: 'shirt', mod: 'M10' },
      { id: 'esterilizacion', label: 'Esterilización externa', icon: 'flame', mod: 'M20' },
      { id: 'mantenimiento', label: 'Mantenimiento', icon: 'wrench', mod: 'M11' }] },
    { group: 'Gerencia', items: [
      { id: 'reportes', label: 'Reportes', icon: 'bar-chart-3', mod: 'M14' },
      { id: 'configuracion', label: 'Configuración', icon: 'settings', mod: 'M16' }] }
  ];
  const ALL = MENU.flatMap(g => g.items);
  const $ = (id) => document.getElementById(id);
  const TEMAS = { blue: ['#2563eb', '#1d4ed8', '#1e40af'], emerald: ['#059669', '#047857', '#065f46'], violet: ['#7c3aed', '#6d28d9', '#5b21b6'], teal: ['#0d9488', '#0f766e', '#115e59'] };
  const initials = (n) => n.replace(/^(Dra?\.|Lcda?\.)\s*/, '').split(' ').map(x => x[0]).slice(0, 2).join('');

  const App = {
    current: null,
    MENU, ALL,
    can(id) {
      const rol = S.rolKey(); if (!rol) return false;
      const mods = S.s.roles[rol].mods;
      return mods === '*' || mods.includes(id);
    },

    /* ---------- Acceso ---------- */
    applyTheme() { const t = TEMAS[S.s.params.acento] || TEMAS.blue, st = document.documentElement.style; st.setProperty('--brand', t[0]); st.setProperty('--brand-dark', t[1]); st.setProperty('--sb-active', t[2]); },
    renderLogin(msg) {
      App.applyTheme(); U.destroyCharts();
      document.body.classList.remove('menu-open', 'tx-open', 'app-shell');
      const demo = S.s.usuarios.filter(u => u.activo);
      $('app').innerHTML = `
      <div class="fixed inset-0 bg-slate-950 flex items-center justify-center p-4 overflow-y-auto">
        <div class="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/40 via-slate-950 to-slate-950"></div>
        <div class="bg-white/95 backdrop-blur-md p-7 sm:p-8 rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full relative z-10 space-y-6 my-auto">
          <div class="text-center space-y-2">
            <div class="bg-blue-600 p-3 rounded-2xl text-white inline-block shadow-lg shadow-blue-500/30">${U.icon('shield-check', 'w-8 h-8')}</div>
            <h2 class="text-2xl font-black text-slate-950">Zentra · Control de acceso</h2>
            <p class="text-xs text-slate-500 font-bold uppercase tracking-wider">ERP clínico · Policlínica D'Empaire</p>
          </div>
          <form id="login-form" class="space-y-4" autocomplete="off">
            <div><span class="field-label uppercase">Usuario</span>
              <div class="relative"><input id="lg-u" class="input pl-10 py-3" placeholder="Ej: admin" autocomplete="off"><span class="absolute left-3.5 top-3.5 text-slate-400">${U.icon('user')}</span></div></div>
            <div><span class="field-label uppercase">Contraseña</span>
              <div class="relative"><input id="lg-p" type="password" class="input pl-10 pr-10 py-3" placeholder="••••••••" autocomplete="off">
              <span class="absolute left-3.5 top-3.5 text-slate-400">${U.icon('lock')}</span>
              <button type="button" id="lg-eye" class="absolute right-3 top-3 text-slate-400 hover:text-slate-600" aria-label="Mostrar contraseña">${U.icon('eye')}</button></div></div>
            <div class="text-right -mt-2"><button type="button" id="lg-forgot" class="link text-xs">¿Olvidó su contraseña?</button></div>
            <p id="lg-err" class="${msg ? '' : 'hidden'} text-sm font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">${h(msg || '')}</p>
            <button type="submit" class="w-full btn-primary py-3 text-sm">${U.icon('log-in')} Iniciar sesión</button>
          </form>
          <div class="pt-4 border-t border-slate-200 text-center">
            <p class="text-[10px] text-slate-400 font-bold uppercase mb-2">Cuentas de prueba · pulse una para rellenar</p>
            <div class="grid grid-cols-2 gap-1.5">${demo.map(u => `<button type="button" data-u="${h(u.user)}" data-p="${h(u.pass)}" class="text-left rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/60 px-2.5 py-1.5 transition">
              <span class="block font-mono text-[11px] text-slate-700">${h(u.user)} / ${h(u.pass)}</span><span class="block text-[10px] text-slate-400 truncate">${h(S.s.roles[u.rol].label)}</span></button>`).join('')}</div>
            <p class="text-[10px] text-amber-700 font-black uppercase tracking-wider mt-4">Demostración · datos ficticios · nada se guarda</p>
          </div>
        </div>
      </div>`;
      U.icons();
      setTimeout(() => $('lg-u') && $('lg-u').focus(), 50);
      document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { $('lg-u').value = b.dataset.u; $('lg-p').value = b.dataset.p; $('lg-err').classList.add('hidden'); });
      $('lg-eye').onclick = () => { const p = $('lg-p'); p.type = p.type === 'password' ? 'text' : 'password'; };
      $('login-form').addEventListener('submit', (e) => {
        e.preventDefault();
        let u;
        try { u = S.credenciales($('lg-u').value, $('lg-p').value); }
        catch (er) { if (!er.demo) throw er; const m = $('lg-err'); m.textContent = er.message; m.classList.remove('hidden'); return; }
        if (S.necesita2FA(u)) return App.paso2FA(u);
        S.abrirSesion(u); App.enter();
      });
      $('lg-forgot').onclick = () => App.recuperar();
    },
    paso2FA(u) {
      U.modal({ title: 'Verificación en dos pasos', icon: 'shield-check',
        body: `<p class="text-sm text-slate-600 mb-4">Ingrese el código de 6 dígitos enviado a <b>${h(u.correo || 'su correo')}</b>.</p>
          <input id="f2" class="input text-center text-2xl tracking-[.5em] font-black" maxlength="6" inputmode="numeric" placeholder="••••••">
          <p class="text-[11px] text-amber-700 font-bold mt-3">Demo: el código es 123456 <button type="button" id="f2-fill" class="link ml-1">usar</button></p>
          <p data-err class="hidden mt-3 text-sm font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2"></p>`,
        onOpen: (b) => { b.querySelector('#f2-fill').onclick = () => { b.querySelector('#f2').value = '123456'; }; setTimeout(() => b.querySelector('#f2').focus(), 60); },
        actions: [{ label: 'Cancelar' }, { label: 'Verificar', primary: true, icon: 'check', onClick: (b) => {
          if (b.querySelector('#f2').value.trim() !== '123456') { S.s.accesos.unshift({ fecha: new Date().toISOString(), user: u.user, resultado: 'Fallido', motivo: 'Código de doble factor incorrecto' }); const e = b.querySelector('[data-err]'); e.textContent = 'Código incorrecto'; e.classList.remove('hidden'); return false; }
          S.abrirSesion(u, true); App.enter(); } }] });
    },
    recuperar() {
      U.editar({ title: 'Recuperar contraseña', icon: 'key-round', saveLabel: 'Enviar código', saveIcon: 'send', okMsg: false,
        intro: '<p class="text-sm text-slate-600 mb-4">Le enviamos un código al correo registrado para verificar su identidad.</p>',
        fields: [{ k: 'u', label: 'Usuario o correo', req: true, span: true, ph: 'admin o admin@demo.local' }],
        onSave: (v) => { const r = S.recuperarClave(v.u); setTimeout(() => App.restablecer(r), 40); } });
    },
    restablecer(r) {
      U.editar({ title: 'Nueva contraseña', icon: 'lock', saveLabel: 'Cambiar contraseña', okMsg: 'Contraseña actualizada. Ya puede iniciar sesión.',
        intro: `<p class="text-sm text-slate-600 mb-1">Enviamos un código a <b>${h(r.correo || '')}</b> para el usuario <b>${h(r.user)}</b>.</p><p class="text-[11px] text-amber-700 font-bold mb-4">Demo: el código es ${r.codigo}</p>`,
        fields: [{ k: 'c', label: 'Código recibido', req: true, span: true }, { k: 'p', label: 'Nueva contraseña (mínimo 6)', req: true, span: true }],
        onSave: (v) => S.restablecerClave(v.c, v.p) });
    },
    enter() {
      App.renderShell();
      const want = location.hash.replace(/^#\/?/, '');
      const first = want && App.can(want) ? want : (App.can('panel') ? 'panel' : ALL.find(i => App.can(i.id)).id);
      history.replaceState(null, '', '#/' + first);
      App.route();
    },
    login(user) { const u = S.s.usuarios.find(x => x.user === user); S.login(u.user, u.pass); App.enter(); },
    logout() {
      S.s.accesos.unshift({ fecha: new Date().toISOString(), user: S.session && S.session.user, resultado: 'Cierre', motivo: '' });
      S.audit('Seguridad', 'Cierre de sesión', S.session && S.session.user);
      S.session = null; App.current = null;
      if (Z.tour) Z.tour.stop();
      history.replaceState(null, '', location.pathname);
      App.renderLogin();
    },

    /* ---------- Estructura: menú fijo a toda altura, solo #view se desplaza ---------- */
    renderShell() {
      document.body.classList.add('app-shell');
      $('app').innerHTML = `
      <div id="shell" class="flex overflow-hidden">
        <div id="menu-scrim" class="hidden fixed inset-0 z-[55] bg-slate-950/50 lg:hidden" data-menu-close></div>
        <aside id="sidebar" class="flex flex-col shrink-0 h-full">
          <div class="px-5 py-4 border-b border-slate-800 flex items-center gap-3 shrink-0">
            <div class="logo-box p-2.5 rounded-xl text-white">${U.icon('activity', 'w-6 h-6')}</div>
            <div class="min-w-0"><h1 class="font-black text-lg tracking-wider text-white leading-tight">ZENTRA</h1>
            <p class="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest truncate" id="sb-inst">Policlínica D'Empaire</p></div>
            <button class="ml-auto lg:hidden text-slate-400 p-1" data-menu-close aria-label="Cerrar menú">${U.icon('x', 'w-5 h-5')}</button>
          </div>
          <nav id="sb-nav" class="flex-1 min-h-0 overflow-y-auto px-3 pb-3"></nav>
          <div class="sb-foot p-3 space-y-2 shrink-0">
            <div class="grid grid-cols-2 gap-2">
              <button class="sb-btn tour" id="tour-start">${U.icon('route', 'w-3.5 h-3.5')} Recorrido</button>
              <button class="sb-btn tour" id="demo-reset">${U.icon('rotate-ccw', 'w-3.5 h-3.5')} Reiniciar</button>
            </div>
            <button class="sb-btn" id="logout">${U.icon('log-out', 'w-3.5 h-3.5')} Cerrar sesión</button>
          </div>
        </aside>

        <div class="flex-1 min-w-0 flex flex-col h-full">
          <header class="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center gap-2 sm:gap-3 shrink-0 relative z-40">
            <button class="lg:hidden p-2 -ml-2 rounded-lg hover:bg-slate-100" id="menu-btn" aria-label="Abrir menú">${U.icon('menu', 'w-5 h-5')}</button>
            <div class="min-w-0 flex-1">
              <h2 class="hdr-title truncate" id="hdr-title"></h2>
              <p class="text-xs text-slate-500 truncate hidden sm:block" id="hdr-desc"></p>
            </div>
            <span class="demo-pill hidden xl:inline-flex">Demo · nada se guarda</span>
            <div class="relative">
              <button id="notif-btn" class="relative btn-ghost btn-sm !py-2" title="Notificaciones" aria-label="Notificaciones">${U.icon('bell')}<span id="notif-count" class="hidden absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-black rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center"></span></button>
              <div id="notif-panel" class="hidden absolute right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"></div>
            </div>
            <button id="tx-btn" class="relative btn-ghost btn-sm !py-2" title="Transacciones entre módulos">
              ${U.icon('git-branch')}<span class="hidden md:inline">Transacciones</span>
              <span id="tx-count" class="hidden absolute -top-1.5 -right-1.5 bg-blue-600 text-white text-[10px] font-black rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center"></span>
            </button>
            <div class="hidden sm:block text-right"><p class="text-xs font-bold text-slate-700" id="hdr-user"></p><p class="hdr-date" id="hdr-rol"></p></div>
            <div class="avatar" id="hdr-av"></div>
          </header>
          <div class="xl:hidden bg-amber-50 border-b border-amber-200 text-amber-800 text-[10px] font-black uppercase tracking-wider text-center py-1 shrink-0">Demo · datos ficticios · nada se guarda</div>
          <main id="view" class="flex-1 min-h-0 p-4 sm:p-6 space-y-6 min-w-0"></main>
        </div>
      </div>

      <aside id="tx-panel" class="fixed top-0 right-0 h-full z-[70] bg-white border-l border-slate-200 shadow-2xl flex flex-col">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div><h3 class="font-black text-slate-900">Transacciones</h3><p class="text-[11px] text-slate-500">Qué módulos tocó cada operación de esta sesión</p></div>
          <button class="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400" id="tx-close" aria-label="Cerrar">${U.icon('x', 'w-5 h-5')}</button>
        </div>
        <div id="tx-list" class="flex-1 overflow-y-auto p-4 space-y-3"></div>
      </aside>`;
      U.icons();

      $('logout').onclick = App.logout;
      $('demo-reset').onclick = () => U.confirm('Reiniciar demo', 'Todos los datos vuelven a su estado inicial, se vacía el panel de transacciones y se cierra la sesión.', () => {
        if (Z.tour) Z.tour.stop(); S.reset(); S.session = null; App.current = null; history.replaceState(null, '', location.pathname); App.renderLogin(); U.toast('Demo reiniciada');
      }, 'Reiniciar');
      $('tour-start').onclick = () => Z.tour.start();
      $('menu-btn').onclick = () => document.body.classList.add('menu-open');
      document.querySelectorAll('[data-menu-close]').forEach(el => el.onclick = () => document.body.classList.remove('menu-open'));
      $('tx-btn').onclick = () => { document.body.classList.toggle('tx-open'); App.renderTx(); };
      $('tx-close').onclick = () => document.body.classList.remove('tx-open');
      $('notif-btn').onclick = (e) => { e.stopPropagation(); $('notif-panel').classList.toggle('hidden'); App.renderNotifs(); };
      document.addEventListener('click', App._closeNotif);
      $('sidebar').addEventListener('click', (e) => { if (e.target.closest('.nav-link')) document.body.classList.remove('menu-open'); });
      App.renderChrome();
    },
    _closeNotif(e) { const p = $('notif-panel'); if (p && !p.classList.contains('hidden') && !e.target.closest('#notif-panel') && !e.target.closest('#notif-btn')) p.classList.add('hidden'); },

    /* Partes del marco que dependen del estado (usuario, permisos, contadores) */
    renderChrome() {
      const u = S.usuario(); if (!u || !$('sb-nav')) return;
      App.applyTheme(); $('sb-inst').textContent = S.s.params.nombreInst;
      $('sb-nav').innerHTML = App.navHtml();
      $('hdr-user').textContent = u.nombre; $('hdr-rol').textContent = S.rolLabel(); $('hdr-av').textContent = initials(u.nombre);
      const nt = S.s.notifs.filter(n => !n.leida).length, nc = $('notif-count');
      nc.textContent = nt; nc.classList.toggle('hidden', !nt);
      const tc = $('tx-count'); tc.textContent = S.s.transacciones.length; tc.classList.toggle('hidden', !S.s.transacciones.length);
      document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === App.current));
      U.icons();
      if (!$('notif-panel').classList.contains('hidden')) App.renderNotifs();
    },
    navHtml() {
      return MENU.map(g => {
        const items = g.items.filter(i => App.can(i.id));
        if (!items.length) return '';
        return (g.group ? `<p class="nav-group">${g.group}</p>` : '<div class="h-3"></div>') +
          `<div class="space-y-0.5">${items.map(i => `<a href="#/${i.id}" data-nav="${i.id}" class="nav-link">${U.icon(i.icon)}<span class="truncate">${i.label}</span><span class="mod-code">${i.mod}</span></a>`).join('')}</div>`;
      }).join('');
    },
    renderNotifs() {
      const p = $('notif-panel'); const n = S.s.notifs;
      p.innerHTML = `<div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between"><p class="font-black text-sm text-slate-900">Notificaciones</p>
        ${n.some(x => !x.leida) ? '<button class="link text-xs" id="nt-read">Marcar todo como leído</button>' : ''}</div>
        <div class="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">${n.length ? n.slice(0, 30).map((x, i) => `
          <button data-nt="${i}" class="w-full text-left px-4 py-3 flex gap-3 hover:bg-slate-50 ${x.leida ? '' : 'bg-blue-50/50'}">
            <span class="kpi-icon ${x.leida ? 'indigo' : 'blue'} !p-2 h-fit">${U.icon(x.icon, 'w-4 h-4')}</span>
            <span class="min-w-0"><span class="block text-sm font-bold text-slate-800">${h(x.titulo)}</span><span class="block text-xs text-slate-500">${h(x.texto)}</span>
            <span class="block text-[10px] text-slate-400 mt-0.5">${Z.fmt.fechaHora(x.fecha)}</span></span></button>`).join('') : '<p class="p-6 text-center text-sm text-slate-400">Sin notificaciones</p>'}</div>
        <p class="px-4 py-2 text-[10px] text-slate-400 border-t border-slate-100">En Zentra estos avisos también llegan por correo (M02).</p>`;
      U.icons();
      const rd = $('nt-read'); if (rd) rd.onclick = (e) => { e.stopPropagation(); S.leerNotifs(); };
      p.querySelectorAll('[data-nt]').forEach(b => b.onclick = () => {
        const x = n[+b.dataset.nt]; x.leida = true; p.classList.add('hidden');
        if (x.vista && App.can(x.vista)) App.go(x.vista); else S.emit();
      });
    },
    renderTx() {
      const el = $('tx-list'); if (!el) return;
      const t = S.s.transacciones;
      el.innerHTML = t.length ? t.map(x => `
        <div class="border border-slate-200 rounded-xl p-3">
          <div class="flex items-start justify-between gap-2"><p class="text-sm font-bold text-slate-800">${h(x.titulo)}</p><span class="text-[10px] text-slate-400 font-bold whitespace-nowrap">${Z.fmt.hora(x.fecha)}</span></div>
          <div class="mt-1">${x.modulos.map(m => `<span class="chip">${h(m)}</span>`).join('')}</div>
          ${x.ref ? `<p class="mono mt-1">${h(x.ref)}</p>` : ''}
        </div>`).join('') :
        `<div class="text-center text-slate-400 text-sm py-10">${U.icon('git-branch', 'w-8 h-8 mx-auto mb-2 opacity-60')}Aún no hay operaciones.<br>Registre un paciente, cargue un insumo o emita una factura y verá aquí cada módulo que se actualiza.</div>`;
      U.icons();
    },

    /* ---------- Router ---------- */
    route() {
      if (!S.session) return App.renderLogin();
      const id = (location.hash.replace(/^#\/?/, '').split('?')[0]) || 'panel';
      const view = Z.views[id], meta = ALL.find(i => i.id === id);
      const root = $('view');
      const set = (t, d) => { $('hdr-title').textContent = t; $('hdr-desc').textContent = d; };
      const changed = App.current !== id;
      App.current = id;
      U.destroyCharts();
      root.onclick = null; root.onchange = null;
      if (!view || !meta) { set('No encontrado', ''); root.innerHTML = App.empty('compass', 'Esta vista no existe', 'Use el menú de la izquierda.'); }
      else if (!App.can(id)) {
        set(meta.label, meta.mod);
        root.innerHTML = App.empty('shield-alert', 'Sin permiso para este módulo', 'El rol ' + S.rolLabel() + ' no tiene acceso a ' + meta.label + '. Así funciona el control de acceso por rol (M01). Los permisos se cambian en Configuración → Roles y permisos.');
      } else {
        set(view.title, view.desc + ' · ' + meta.mod);
        root.innerHTML = '';
        view.render(root);
      }
      if (changed) root.scrollTop = 0;
      App.renderChrome();
      if (Z.tour) Z.tour.sync();
    },
    refresh() {
      if (!S.session || !$('view')) return;
      if (!S.usuario() || !S.usuario().activo) return App.logout();
      const root = $('view'), y = root.scrollTop; App.route(); root.scrollTop = y;
      if (document.body.classList.contains('tx-open')) App.renderTx();
    },
    empty(icon, title, text) {
      return `<div class="card p-10 text-center max-w-xl mx-auto mt-8">${U.icon(icon, 'w-10 h-10 mx-auto text-slate-300')}
        <p class="font-black text-slate-700 mt-3">${title}</p><p class="text-sm text-slate-500 mt-1">${text}</p></div>`;
    },
    go(id) { if (location.hash === '#/' + id) App.route(); else location.hash = '#/' + id; }
  };

  Z.app = App;
  window.addEventListener('hashchange', App.route);
  S.on(App.refresh);
  document.addEventListener('DOMContentLoaded', () => { S.reset(); S.session = null; App.renderLogin(); });
})();
