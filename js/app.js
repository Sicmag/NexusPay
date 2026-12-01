// ============================================================
// NexusPay - App Principal (SPA) - v31 (Crédito bancario + Trámites + Responsive)
// Alineado al Proyecto SENA
// ============================================================

let usuarioActual = null;
let datosPersonales = null;
let streamCamara = null;
let chatHistorial = [];
let tipoUsuario = 'natural';
let saldosOcultos = false;

// ============ UTILIDADES ============

function formatearDinero(valor) {
  if (saldosOcultos) return '$ ••••••';
  const numero = Math.round(Number(valor) || 0);
  return '$' + numero.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatearFecha(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-CO') + ' ' + d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

function formatearFechaCorta(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-CO');
}

function mostrarAlerta(msg, tipo) {
  return '<div class="alert alert-' + tipo + '">' + msg + '</div>';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
  });
}

function togglePrivacidad() {
  saldosOcultos = !saldosOcultos;
  const currentPage = document.querySelector('.sidebar-link.active')?.getAttribute('data-page') || 'dashboard';
  navegarA(currentPage);
}

function reproducirSonido() {
  try {
    const audio = document.getElementById('sonidoApp');
    if (audio) { audio.currentTime = 0; audio.play(); }
  } catch (e) { console.log('Audio bloqueado por el navegador'); }
}

function seleccionarServicio(elemento, nombreServicio) {
  document.querySelectorAll('.servicio-item').forEach(el => el.classList.remove('selected'));
  elemento.classList.add('selected');
  document.getElementById('servicioNombre').value = nombreServicio;
}

async function crearNotificacion(userId, titulo, mensaje, tipo) {
  try {
    const { error } = await supabaseClient.from('notificaciones').insert({
      user_id: userId, titulo, mensaje, tipo: tipo || 'info',
    });
    if (error) console.error('Error creando notificación:', error.message);
  } catch (e) {
    console.error('Error creando notificación:', e);
  }
}

// ============ INICIALIZACION ============

document.addEventListener('DOMContentLoaded', async function () {
  iniciarMenuMovil();
  aplicarPreferenciasFinEasy();

  const session = await verificarSesion();
  if (!session) return;

  usuarioActual = session.user;
  datosPersonales = await obtenerDatosUsuario();

  const { data: perfilData } = await supabaseClient
    .from('profiles')
    .select('tipo_usuario, nombre_negocio, nit, categoria_negocio')
    .eq('id', session.user.id)
    .single();

  tipoUsuario = perfilData?.tipo_usuario || 'natural';

  await cargarMenuPerfil();
  actualizarIconoTema();
  ocultarProductosSegunTipo();

  // Navegamos al dashboard (carga gráficas y datos)
  navegarA('dashboard');

  // Ocultamos la pantalla de carga con una transición suave
  setTimeout(() => {
    const loader = document.getElementById('pantallaCarga');
    if (loader) loader.classList.add('oculto');
  }, 1500);
});

// ============ MENU Y NAVEGACION ============

// ---- Menú lateral responsive (sidebar + overlay + bloqueo de scroll) ----

function obtenerSidebar() {
  return document.getElementById('appSidebar') || document.querySelector('.app-sidebar');
}

// Si el HTML no tiene la capa oscura, se crea sola
function obtenerOverlay() {
  let overlay = document.getElementById('sidebarOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'sidebarOverlay';
    overlay.className = 'sidebar-overlay';
    document.body.appendChild(overlay);
  }
  return overlay;
}

function toggleMenu(open) {
  const sidebar = obtenerSidebar();
  if (!sidebar) return;
  sidebar.classList.toggle('open', open);
  obtenerOverlay().classList.toggle('show', open);
  document.body.classList.toggle('no-scroll', open);
}

function toggleSidebar() {
  const sidebar = obtenerSidebar();
  if (sidebar) toggleMenu(!sidebar.classList.contains('open'));
}

function cerrarMenu() { toggleMenu(false); }

function iniciarMenuMovil() {
  obtenerOverlay().addEventListener('click', cerrarMenu);

  // Si el botón ya tiene onclick="toggleSidebar()" en el HTML, no se duplica el evento
  const menuBtn = document.querySelector('.mobile-menu-btn');
  if (menuBtn && !menuBtn.hasAttribute('onclick')) menuBtn.addEventListener('click', toggleSidebar);

  document.querySelectorAll('.sidebar-link').forEach(l => l.addEventListener('click', cerrarMenu));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarMenu(); });
  window.addEventListener('resize', () => { if (window.innerWidth > 1024) cerrarMenu(); });
}

function ocultarProductosSegunTipo() {
  const menuNatural = document.getElementById('menuNaturalSidebar');
  const menuEmprendedor = document.getElementById('menuEmprendedorSidebar');

  if (!menuNatural || !menuEmprendedor) return;

  if (tipoUsuario === 'emprendedor') {
    menuNatural.style.display = 'none';
    menuEmprendedor.style.display = 'block';
  } else {
    menuNatural.style.display = 'block';
    menuEmprendedor.style.display = 'none';
  }
}

async function cargarMenuPerfil() {
  const email = localStorage.getItem('user_email') || '';
  let nombre = email.split('@')[0];
  if (datosPersonales && datosPersonales.nombres) {
    nombre = (datosPersonales.nombres + ' ' + (datosPersonales.apellidos || '')).trim();
  }

  const topAvatar = document.getElementById('topAvatar');

  if (topAvatar) {
    const userId = localStorage.getItem('user_id');
    try {
      const { data: profile } = await supabaseClient
        .from('profiles').select('foto_perfil_url').eq('id', userId).single();

      if (profile && profile.foto_perfil_url) {
        topAvatar.innerHTML = '<img src="' + profile.foto_perfil_url + '" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
      } else {
        const inicial = nombre.charAt(0).toUpperCase() || '👤';
        topAvatar.textContent = inicial;
      }
    } catch (e) {
      const inicial = nombre.charAt(0).toUpperCase() || '👤';
      topAvatar.textContent = inicial;
    }
  }
}

function actualizarIconoTema() {
  const esOscuro = document.body.classList.contains('dark-mode');
  const btns = document.querySelectorAll('.theme-toggle-btn');
  btns.forEach(btn => btn.textContent = esOscuro ? '☀️' : '🌙');
}

async function navegarA(page) {
  cerrarMenu();

  // Cierra cualquier modal abierto (por ejemplo, "Nueva cajita") al cambiar de sección
  document.querySelectorAll('.modal-overlay').forEach(m => m.remove());

  document.querySelectorAll('.sidebar-link').forEach(b => b.classList.remove('active'));
  const linkActivo = document.querySelector('.sidebar-link[data-page="' + page + '"]');
  if (linkActivo) linkActivo.classList.add('active');

  const titulos = {
    dashboard: ['Inicio', 'Resumen de tu cuenta'],
    flowpay: ['Mis cuentas', 'Saldo, recargas y movimientos'],
    transferencias: ['Transferencias', 'Envía dinero a otros usuarios'],
    pagos: ['Pagos y servicios', 'Paga tus servicios'],
    flowcard: ['Credit Cards', 'Tu tarjeta digital'],
    flowsave: ['Savings', 'Ahorro programado'],
    flowinvest: tipoUsuario === 'natural' ? ['Investments', 'CDT'] : ['Investments', 'NexusInvest'],
    flowshield: ['Services', 'Seguros digitales'],
    flowbusiness: ['Services', 'Cuenta empresarial'],
    flowanalytics: ['Analytics', 'Análisis financiero'],
    nexusbox: ['Accounts', 'Cajitas con rendimiento'],
    activos: ['Activos Circulares', 'Economía circular para tu negocio'],
    creditos: tipoUsuario === 'natural' ? ['Crédito Personal', 'Libre inversión'] : ['FAMILIA NEXAR', 'Microcrédito, Leasing y Factoring'],
    simulador: ['Simulator', 'Calcula tu cuota'],
    tramites: ['Trámites', 'Gestiona tus solicitudes'],
    perfil: ['Setting', 'Configuración de cuenta'],
    verificacion: ['Verification', 'Verifica tu identidad'],
    notificaciones: ['Notifications', 'Alertas de tu cuenta'],
    finsafe: ['FIN-SAFE', 'Seguridad y alertas de tu cuenta'],
    fineasy: ['FIN-EASY', 'Accesibilidad y facilidad de uso'],
    ayuda: ['Help Center', 'Preguntas frecuentes']
  };

  const titulo = titulos[page] || ['NexusPay', ''];
  document.getElementById('pageTitle').textContent = titulo[0];

  const content = document.getElementById('pageContent');
  content.innerHTML = '<div class="loading-spinner"></div>';

  try {
    switch (page) {
      case 'dashboard': await renderDashboard(); break;
      case 'flowpay': await renderFlowPay('cuentas'); break;
      case 'transferencias': await renderFlowPay('enviar'); break;
      case 'pagos': await renderFlowPay('servicios'); break;
      case 'flowcard': await renderFlowCard(); break;
      case 'flowsave': await renderFlowSave(); break;
      case 'flowinvest':
        if (tipoUsuario === 'natural') await renderCDT();
        else await renderFlowInvest();
        break;
      case 'flowshield': await renderFlowShield(); break;
      case 'flowbusiness': await renderFlowBusiness(); break;
      case 'flowanalytics': await renderFlowAnalytics(); break;
      case 'nexusbox': await renderNexusBox(); break;
      case 'activos': await renderActivosCirculares(); break;
      case 'creditos': await renderCreditos(); break;
      case 'simulador': await renderSimulador(); break;
      case 'tramites': await renderTramites(); break;
      case 'perfil': await renderPerfil(); break;
      case 'verificacion': await renderVerificacion(); break;
      case 'notificaciones': await renderNotificaciones(); break;
      case 'finsafe': await renderFinSafe(); break;
      case 'fineasy': await renderFinEasy(); break;
      case 'ayuda': await renderAyuda(); break;
      default: content.innerHTML = '<p>Pagina no encontrada</p>';
    }
  } catch (error) {
    console.error(error);
    content.innerHTML = mostrarAlerta('Error: ' + escapeHtml(error.message || 'No fue posible cargar esta sección.'), 'error');
  }
  mejorarAccesibilidadContenido();
  const tituloAccesible = document.getElementById('pageTitle');
  if (tituloAccesible) { tituloAccesible.setAttribute('tabindex', '-1'); tituloAccesible.focus({ preventScroll: true }); }
}

// Abre una página y activa una de sus pestañas (ej: irAPestana('flowpay', 'servicios'))
async function irAPestana(page, tab, aviso) {
  await navegarA(page);
  if (tab) {
    const btn = document.querySelector('.app-tab[data-tab="' + tab + '"]');
    if (btn) btn.click();
  }
  if (aviso && window.toast) toast.info(aviso[0], aviso[1]);
}

// ============ DATOS ============

async function obtenerSaldo() {
  const userId = localStorage.getItem('user_id');
  try {
    const { data } = await supabaseClient.from('cuentas').select('saldo').eq('user_id', userId).single();
    if (data) return Number(data.saldo) || 0;

    const numero = 'NP-' + userId.slice(0, 8);
    const { data: nueva } = await supabaseClient.from('cuentas').insert({
      user_id: userId, numero_cuenta: numero, saldo: 1000000
    }).select().single();
    return nueva ? Number(nueva.saldo) : 0;
  } catch (e) {
    return 0;
  }
}

async function obtenerCuenta() {
  const userId = localStorage.getItem('user_id');
  const { data } = await supabaseClient.from('cuentas').select('*').eq('user_id', userId).single();
  return data;
}

async function actualizarSaldoSidebar() {
  const currentPage = document.querySelector('.sidebar-link.active')?.getAttribute('data-page');
  if (currentPage === 'dashboard') renderDashboard();
}

// ============ DASHBOARD ============

async function renderDashboard() {
  const userId = localStorage.getItem('user_id');
  const saldo = await obtenerSaldo();

  const { data: movimientos } = await supabaseClient
    .from('movimientos').select('*').eq('user_id', userId)
    .order('created_at', { ascending: false }).limit(5);

  const { data: tarjeta } = await supabaseClient
    .from('tarjetas').select('*').eq('user_id', userId).maybeSingle();

  const nombreTitular = datosPersonales && datosPersonales.nombres
    ? (datosPersonales.nombres + ' ' + (datosPersonales.apellidos || '')).toUpperCase()
    : 'USUARIO NEXUSPAY';
  const iconoOjo = saldosOcultos ? '🙈' : '👁️';

  let totalIngresos = 0;
  let totalEgresos = 0;

  if (movimientos && movimientos.length > 0) {
    movimientos.forEach(m => {
      if (m.tipo === 'ingreso') {
        totalIngresos += Number(m.monto);
      } else {
        totalEgresos += Number(m.monto);
      }
    });
  }


  const html = `
    <div class="dash-grid-2col">
      <div>
        <div class="section-heading">Mis Tarjetas <a href="#" onclick="navegarA('flowcard'); return false;">Ver todas</a></div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">

          <div class="credit-card-horizontal blue">
            <div class="cc-top">
              <div>
                <div class="cc-balance-label">Balance <button class="eye-btn" onclick="togglePrivacidad()" style="color:white; font-size:16px; background:none; border:none;">${iconoOjo}</button></div>
                <div class="cc-balance">${formatearDinero(saldo)}</div>
              </div>
              <div class="cc-chip">💳</div>
            </div>
            <div class="cc-middle">
              <div><div class="cc-label">Card Holder</div><div class="cc-value">${nombreTitular}</div></div>
              <div><div class="cc-label">Valid Thru</div><div class="cc-value">${tarjeta ? tarjeta.fecha_expiracion : '12/28'}</div></div>
            </div>
            <div class="cc-bottom">
              <div class="cc-number">${tarjeta ? String(tarjeta.numero).replace(/(\d{4}) (\d{4}) (\d{4}) (\d{4})/, '$1 **** **** $4') : '3778 **** **** 1234'}</div>
              <div class="cc-logo">VISA</div>
            </div>
          </div>

          <div class="credit-card-horizontal white">
            <div class="cc-top">
              <div>
                <div class="cc-balance-label">Cupo Disponible</div>
                <div class="cc-balance">${tarjeta ? formatearDinero(tarjeta.cupo_disponible) : '$0'}</div>
              </div>
              <div class="cc-chip" style="color:#64748B;">💳</div>
            </div>
            <div class="cc-middle">
              <div><div class="cc-label">Card Holder</div><div class="cc-value">${nombreTitular}</div></div>
              <div><div class="cc-label">Valid Thru</div><div class="cc-value">${tarjeta ? tarjeta.fecha_expiracion : '12/28'}</div></div>
            </div>
            <div class="cc-bottom">
              <div class="cc-number" style="color:#0F172A;">•••• •••• •••• ${tarjeta ? String(tarjeta.numero).slice(-4) : '5678'}</div>
              <div class="cc-logo" style="color:#0F172A;">VISA</div>
            </div>
          </div>

        </div>
      </div>

      <div>
        <div class="section-heading">Transacciones Recientes</div>
        <div class="transaction-list">
          ${movimientos && movimientos.length > 0 ? movimientos.map(m => {
            const isIngreso = m.tipo === 'ingreso';
            return `
              <div class="transaction-item">
                <div style="display:flex; align-items:center;">
                  <div class="t-icon ${isIngreso ? 'in' : 'out'}">${isIngreso ? '↓' : '↑'}</div>
                  <div class="t-info">
                    <div class="t-title">${m.descripcion}</div>
                    <div class="t-date">${formatearFechaCorta(m.created_at)}</div>
                  </div>
                </div>
                <div class="t-amount ${isIngreso ? 'in' : 'out'}">${isIngreso ? '+' : '-'}${formatearDinero(m.monto)}</div>
              </div>
            `;
          }).join('') : '<p style="padding:16px; color:#64748B;">No hay transacciones.</p>'}
        </div>
      </div>
    </div>

    <div class="dash-grid-2col" style="margin-bottom: 24px;">
      <div class="widget-metric">
        <div class="widget-icon blue">💵</div>
        <div class="widget-info">
          <div class="label">Ingresos Totales</div>
          <div class="value">${formatearDinero(totalIngresos)}</div>
        </div>
      </div>
      <div class="widget-metric">
        <div class="widget-icon red">📉</div>
        <div class="widget-info">
          <div class="label">Egresos Totales</div>
          <div class="value">${formatearDinero(totalEgresos)}</div>
        </div>
      </div>
    </div>

    <!-- ACCIONES RÁPIDAS -->
    <section class="app-section quick-actions" id="accionesRapidas">
      <div class="qa-title">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 4 13.5h6.5L9.5 22 20 9.5h-6.5z"/></svg>
        Acciones rápidas
      </div>
      <div class="quick-grid">
        <button type="button" class="quick-tile" onclick="navegarA('transferencias')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 2.5 2.5 10l7 3 3 7z"/><path d="m21.5 2.5-12 10.5"/></svg>
          <span>Transferir<br>dinero</span>
        </button>
        <button type="button" class="quick-tile" onclick="navegarA('pagos')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h3"/></svg>
          <span>Pagar<br>servicios</span>
        </button>
        <button type="button" class="quick-tile" onclick="irAPestana('pagos', null, ['Recarga tu celular', 'Elige tu operador: Claro, Movistar o Tigo'])">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18.5h2"/><path d="M12 7v6"/><path d="M9 10h6"/></svg>
          <span>Recargar<br>celular</span>
        </button>
        <button type="button" class="quick-tile" onclick="navegarA(&quot;flowcard&quot;)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20"/><path d="M6 15h4"/></svg>
          <span>Pagar con<br>tarjeta</span>
        </button>
      </div>
    </section>

  `;

  document.getElementById('pageContent').innerHTML = html;

}

// ============ FIN-360 (PRESUPUESTO) ============

function editarPresupuesto() {
  const actual = localStorage.getItem('nexus_presupuesto') || '2000000';
  const nuevo = prompt('Ingresa tu límite de gastos mensual (COP):', actual);
  if (nuevo && !isNaN(nuevo) && Number(nuevo) > 0) {
    localStorage.setItem('nexus_presupuesto', Number(nuevo));
    if (window.toast) toast.success('Presupuesto actualizado', 'Tu límite FIN-360 ha cambiado');
    renderDashboard();
  }
}

// ============ SIMULADOR ============

async function renderSimulador() {
  if (tipoUsuario === 'natural') return renderSimuladorNatural();
  return renderSimuladorEmprendedor();
}

function calcularSimulacion() {
  if (tipoUsuario === 'natural') return calcularSimulacionNatural();
  return calcularSimulacionEmprendedor();
}

// ============ CDT (Para Persona Natural) ============

async function renderCDT() {
  const userId = localStorage.getItem('user_id');
  const { data: inversiones } = await supabaseClient.from('inversiones').select('*').eq('user_id', userId).order('created_at', { ascending: false });
  const saldo = await obtenerSaldo();

  const productos = [
    { nombre: 'NEXO - CDT 90 dias', rendimiento: 10.5, desc: 'Plazo 90 dias · Tasa fija' },
    { nombre: 'NEXO - CDT 180 dias', rendimiento: 12.0, desc: 'Plazo 180 dias · Tasa fija' },
    { nombre: 'NEXO - CDT 360 dias', rendimiento: 15.5, desc: 'Plazo 360 dias · Tasa fija' },
  ];

  let totalInv = 0, totalAct = 0;
  if (inversiones) inversiones.forEach(i => { totalInv += Number(i.monto_invertido); totalAct += Number(i.valor_actual); });

  let html = `
    <div class="app-section" style="background: linear-gradient(135deg, #EFF6FF 0%, #F0FDF4 100%); border: 2px solid #2563EB;">
      <div style="font-size: 18px; font-weight: 800; color: var(--dark); margin-bottom: 8px;">NEXO - Certificado de Deposito a Termino</div>
      <div style="font-size: 14px; color: var(--text-light); margin-bottom: 16px;">Invierte tu dinero con tasas garantizadas. Sin riesgo, con rentabilidad fija.</div>
    </div>

    <div class="dash-grid-2col">
      <div class="widget-metric"><div class="widget-info"><div class="label">Total invertido</div><div class="value">${formatearDinero(totalInv)}</div></div></div>
      <div class="widget-metric"><div class="widget-info"><div class="label">Valor actual</div><div class="value">${formatearDinero(totalAct)}</div></div></div>
    </div>

    <div class="app-section">
      <div class="app-section-title">Productos disponibles</div>
  `;

  productos.forEach(p => {
    html += `
      <div class="product-item" style="display:flex; justify-content:space-between; padding:16px; border-bottom:1px solid var(--border);">
        <div class="product-item-info">
          <h4 style="font-size:15px; font-weight:600; color:var(--dark);">${p.nombre}</h4>
          <p style="font-size:13px; color:var(--text-light);">${p.desc}</p>
        </div>
        <div style="font-weight:800; color:var(--primary); font-size:16px;">${p.rendimiento}%</div>
      </div>
    `;
  });

  html += `
    </div>

    <div class="app-section">
      <div class="app-section-title">Abrir un CDT</div>
      <div class="app-form-group">
        <label class="app-form-label">Monto a invertir (minimo $100.000)</label>
        <input class="app-form-input" type="number" id="cdtMonto" value="100000" min="100000">
      </div>
      <div class="app-form-group">
        <label class="app-form-label">Plazo</label>
        <select class="app-form-select" id="cdtPlazo">
          <option value="90|10.5">90 dias - 10.5% anual</option>
          <option value="180|12.0">180 dias - 12.0% anual</option>
          <option value="360|15.5">360 dias - 15.5% anual</option>
        </select>
      </div>
      <button class="btn-primary btn-large" onclick="abrirCDT()">Abrir CDT</button>
    </div>
  `;

  document.getElementById('pageContent').innerHTML = html;
}

async function abrirCDT() {
  const monto = parseFloat(document.getElementById('cdtMonto').value);
  const seleccion = document.getElementById('cdtPlazo').value.split('|');
  const plazo = seleccion[0];
  const rendimiento = parseFloat(seleccion[1]);
  const nombreProducto = 'NEXO - CDT ' + plazo + ' dias';

  if (!monto || monto < 100000) { if (window.toast) toast.error('Monto minimo', 'Minimo $100.000'); return; }
  const saldo = await obtenerSaldo();
  if (saldo < monto) { if (window.toast) toast.error('Saldo insuficiente', 'No tienes suficiente saldo'); return; }

  if (window.toast) toast.info('Abriendo CDT...', 'Procesando tu inversion');

  const userId = localStorage.getItem('user_id');
  await supabaseClient.from('inversiones').insert({
    user_id: userId, producto: nombreProducto, monto_invertido: monto, rendimiento_anual: rendimiento, valor_actual: monto
  });
  await supabaseClient.rpc('retirar_saldo', { p_monto: monto });
  await actualizarSaldoSidebar();
  reproducirSonido();
  if (window.toast) toast.success('CDT abierto', 'Invertiste ' + formatearDinero(monto));
  renderCDT();
}

// ============ NEXUSPAGOS ============

async function renderFlowPay(vista = 'cuentas') {
  const cuenta = await obtenerCuenta();
  const saldo = cuenta ? Number(cuenta.saldo) : 0;
  const userIdActual = localStorage.getItem('user_id');

  const { data: perfil } = await supabaseClient.from('profiles').select('es_admin').eq('id', userIdActual).single();
  const esAdmin = perfil && perfil.es_admin === true;

  const contactos = obtenerContactos();

  const { data: transferencias } = await supabaseClient
    .from('transferencias').select('*')
    .or('emisor_id.eq.' + userIdActual + ',receptor_id.eq.' + userIdActual)
    .order('created_at', { ascending: false }).limit(20);

  let html = `
    <div class="dash-grid-2col">
      <div class="widget-metric">
        <div class="widget-icon blue">🏦</div>
        <div class="widget-info">
          <div class="label">Cuenta NEXA</div>
          <div class="value" style="font-size:18px;">${cuenta ? cuenta.numero_cuenta : 'N/A'}</div>
        </div>
      </div>
      <div class="widget-metric">
        <div class="widget-icon green">💰</div>
        <div class="widget-info">
          <div class="label">Saldo disponible</div>
          <div class="value">${formatearDinero(saldo)}</div>
        </div>
      </div>
    </div>

    ${vista === 'cuentas' ? `<div class="app-tabs">
      <button class="app-tab active" data-tab="recargar">Recargar</button>
      <button class="app-tab" data-tab="retirar">Retirar con codigo</button>
      <button class="app-tab" data-tab="contactos">Contactos</button>
      <button class="app-tab" data-tab="historial">Historial</button>
    </div>` : ''}

    <div class="app-tab-content${vista === 'enviar' ? ' active' : ''}" id="tab-enviar">
      <div class="app-section">
        <div class="app-section-title">Nueva transferencia</div>
        ${contactos.length > 0 ? `
          <label class="app-form-label">Mis contactos</label>
          <div class="contactos-grid">
            ${contactos.map(c => `
              <div class="contacto-item" data-email="${escapeHtml(c.email)}" onclick="usarContacto(this)">
                <div class="contacto-avatar">${escapeHtml(c.nombre.charAt(0).toUpperCase())}</div>
                <div class="contacto-nombre">${escapeHtml(c.nombre)}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        <div class="app-form-group">
          <label class="app-form-label">Destinatario (correo de la cuenta)</label>
          <input class="app-form-input" type="email" id="payReceptor" placeholder="correo@ejemplo.com" autocomplete="off">
        </div>
        <div class="app-form-group">
          <label class="app-form-label">Monto (COP)</label>
          <input class="app-form-input" type="number" id="payMonto" min="1000" placeholder="100000">
        </div>
        <div class="app-form-group">
          <label class="app-form-label">Concepto (opcional)</label>
          <input class="app-form-input" type="text" id="payConcepto" placeholder="Sin concepto">
        </div>
        <button class="btn-primary btn-large" onclick="enviarDinero()">Enviar dinero</button>
      </div>
    </div>

    <div class="app-tab-content${vista === 'cuentas' ? ' active' : ''}" id="tab-recargar">
      <div class="app-section">
        <div class="app-section-title">Recargar saldo</div>
        <div class="app-form-group">
          <label class="app-form-label">Monto a recargar (COP)</label>
          <input class="app-form-input" type="number" id="recargarMonto" min="10000" value="100000">
        </div>
        <button class="btn-primary btn-large" onclick="recargarSaldo()">Recargar</button>
      </div>
    </div>

    <div class="app-tab-content" id="tab-contactos">
      <div class="app-section">
        <div class="app-section-title">Guardar contacto</div>
        <div class="app-form-group">
          <label class="app-form-label">Nombre</label>
          <input class="app-form-input" type="text" id="contactoNombre" maxlength="40" placeholder="Mamá, Juan, Mi socio...">
        </div>
        <div class="app-form-group">
          <label class="app-form-label">Correo de su cuenta FINNEX</label>
          <input class="app-form-input" type="email" id="contactoEmail" placeholder="correo@ejemplo.com" autocomplete="off">
        </div>
        <button class="btn-primary btn-large" onclick="guardarContacto()">Guardar contacto</button>
      </div>
      <div class="app-section">
        <div class="app-section-title">Mis contactos</div>
        ${contactos.length > 0 ? contactos.map(c => `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:12px 0; border-bottom:1px solid var(--border);">
            <div style="display:flex; align-items:center; gap:12px;">
              <div class="contacto-avatar">${escapeHtml(c.nombre.charAt(0).toUpperCase())}</div>
              <div><div style="font-weight:700; color:var(--dark);">${escapeHtml(c.nombre)}</div><div style="font-size:13px; color:var(--text-light);">${escapeHtml(c.email)}</div></div>
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn-primary" data-email="${escapeHtml(c.email)}" onclick="enviarAContacto(this)">Enviar dinero</button>
              <button class="btn-secondary-sm" data-email="${escapeHtml(c.email)}" onclick="eliminarContacto(this)" aria-label="Eliminar contacto">🗑️</button>
            </div>
          </div>
        `).join('') : '<p style="color:var(--text-light);">Aún no tienes contactos guardados.</p>'}
      </div>
    </div>

    <div class="app-tab-content" id="tab-retirar">
      <div class="app-section">
        <div class="app-section-title">Retirar con codigo</div>
        <div class="app-form-group">
          <label class="app-form-label">Monto a retirar (COP)</label>
          <input class="app-form-input" type="number" id="retiroMonto" min="10000" value="50000">
        </div>
        <button class="btn-primary btn-large" onclick="generarCodigoRetiro()">Generar codigo de retiro</button>
      </div>
    </div>

    <div class="app-tab-content${vista === 'servicios' ? ' active' : ''}" id="tab-servicios">
      <div class="app-section">
        <div class="app-section-title">Pagar servicios</div>

        <label class="app-form-label">Selecciona el servicio</label>
        <div class="servicios-grid" id="serviciosGrid">
          <div class="servicio-item" onclick="seleccionarServicio(this, 'Claro')">
            <img src="img/servicios/claro.png" class="servicio-logo" alt="Claro" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="servicio-logo-fallback" style="display:none; background:#DA291C; color:white;">📱</div>
            <span>Claro</span>
          </div>

          <div class="servicio-item" onclick="seleccionarServicio(this, 'Movistar')">
            <img src="img/servicios/movistar.png" class="servicio-logo" alt="Movistar" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="servicio-logo-fallback" style="display:none; background:#019DF4; color:white;">📶</div>
            <span>Movistar</span>
          </div>

          <div class="servicio-item" onclick="seleccionarServicio(this, 'Tigo')">
            <img src="img/servicios/tigo.png" class="servicio-logo" alt="Tigo" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="servicio-logo-fallback" style="display:none; background:#00377E; color:white;">📞</div>
            <span>Tigo</span>
          </div>

          <div class="servicio-item" onclick="seleccionarServicio(this, 'EPM')">
            <img src="img/servicios/epm.png" class="servicio-logo" alt="EPM" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="servicio-logo-fallback" style="display:none; background:#007A33; color:white;">💡</div>
            <span>EPM</span>
          </div>

          <div class="servicio-item" onclick="seleccionarServicio(this, 'Netflix')">
            <img src="img/servicios/netflix.png" class="servicio-logo" alt="Netflix" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="servicio-logo-fallback" style="display:none; background:#E50914; color:white;">🎬</div>
            <span>Netflix</span>
          </div>

          <div class="servicio-item" onclick="seleccionarServicio(this, 'Spotify')">
            <img src="img/servicios/spotify.png" class="servicio-logo" alt="Spotify" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="servicio-logo-fallback" style="display:none; background:#1DB954; color:white;">🎵</div>
            <span>Spotify</span>
          </div>
        </div>

        <!-- Input oculto para guardar el servicio seleccionado -->
        <input type="hidden" id="servicioNombre" value="">

        <div class="app-form-group" style="margin-top: 16px;">
          <label class="app-form-label">Monto (COP)</label>
          <input class="app-form-input" type="number" id="servicioMonto" min="1000" value="45000">
        </div>
        <button class="btn-primary btn-large" onclick="pagarServicio()">Pagar servicio</button>
      </div>
    </div>

    <div class="app-tab-content" id="tab-historial">
      <div class="app-section">
        <div class="app-section-title">Historial de transferencias</div>
        ${transferencias && transferencias.length > 0 ? `
          <div class="table-wrap"><table class="app-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Contraparte</th><th style="text-align:right;">Monto</th><th></th></tr></thead>
            <tbody>
              ${transferencias.map(t => {
                const esEmisor = t.emisor_id === userIdActual;
                const signo = esEmisor ? '-' : '+';
                const clase = esEmisor ? 'text-red' : 'text-green';
                const contraparte = esEmisor ? t.receptor_email : t.emisor_email;
                return '<tr><td>' + formatearFecha(t.created_at) + '</td><td>' + (esEmisor ? '📤' : '📥') + '</td><td>' + contraparte + '</td><td class="' + clase + '" style="text-align:right;">' + signo + formatearDinero(t.monto) + '</td><td><button class="btn-secondary-sm" onclick="generarReciboPDF(' + t.id + ')" style="font-size:11px;padding:4px 8px;">📄</button></td></tr>';
              }).join('')}
            </tbody>
          </table></div>
        ` : '<p style="color:#64748B;">Aun no has realizado transferencias.</p>'}
      </div>
    </div>
  `;

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();
}

function activarTabs() {
  document.querySelectorAll('.app-tab').forEach(tab => {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.app-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.app-tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-' + tab.getAttribute('data-tab')).classList.add('active');
    });
  });
}

// ---- Contactos guardados (por usuario, en este navegador) ----

function claveContactos() {
  return 'finnex_contactos_' + (localStorage.getItem('user_id') || '');
}

function obtenerContactos() {
  try {
    const lista = JSON.parse(localStorage.getItem(claveContactos()) || '[]');
    return Array.isArray(lista) ? lista.filter(c => c && c.nombre && c.email) : [];
  } catch (e) {
    return [];
  }
}

function guardarListaContactos(lista) {
  localStorage.setItem(claveContactos(), JSON.stringify(lista));
}

// Busca a una persona registrada por su correo. Devuelve { persona, error }
async function buscarPersonaPorCorreo(email) {
  const { data, error } = await supabaseClient
    .from('usuarios_registrados').select('user_id, email').eq('email', email).maybeSingle();
  return { persona: data || null, error: error || null };
}

async function guardarContacto() {
  const nombre = document.getElementById('contactoNombre').value.trim();
  const email = document.getElementById('contactoEmail').value.trim().toLowerCase();

  if (!nombre || !email) { if (window.toast) toast.error('Campos incompletos', 'Escribe el nombre y el correo'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { if (window.toast) toast.error('Correo inválido', 'Revisa que el correo esté bien escrito'); return; }
  if (email === (localStorage.getItem('user_email') || '').toLowerCase()) { if (window.toast) toast.error('Contacto inválido', 'Ese es tu propio correo'); return; }

  const lista = obtenerContactos();
  if (lista.some(c => c.email === email)) { if (window.toast) toast.warning('Ya existe', 'Ese contacto ya está guardado'); return; }

  const { persona, error } = await buscarPersonaPorCorreo(email);
  if (error) { if (window.toast) toast.error('Error', error.message); return; }
  if (!persona) { if (window.toast) toast.error('Persona no encontrada', 'No hay ninguna cuenta registrada con ese correo'); return; }

  lista.push({ nombre, email });
  guardarListaContactos(lista);
  if (window.toast) toast.success('Contacto guardado', nombre);
  await renderFlowPay('cuentas');
  const tab = document.querySelector('.app-tab[data-tab="contactos"]');
  if (tab) tab.click();
}

function eliminarContacto(btn) {
  const email = btn.getAttribute('data-email');
  if (!confirm('¿Eliminar este contacto?')) return;
  guardarListaContactos(obtenerContactos().filter(c => c.email !== email));
  if (window.toast) toast.success('Contacto eliminado', 'Se quitó de tu lista');
  renderFlowPay('cuentas').then(() => {
    const tab = document.querySelector('.app-tab[data-tab="contactos"]');
    if (tab) tab.click();
  });
}

// Click en un contacto dentro de Transferencias: llena el correo
function usarContacto(el) {
  const input = document.getElementById('payReceptor');
  if (input) { input.value = el.getAttribute('data-email'); document.getElementById('payMonto').focus(); }
}

// Botón "Enviar dinero" dentro de la lista de contactos
async function enviarAContacto(btn) {
  const email = btn.getAttribute('data-email');
  await navegarA('transferencias');
  const input = document.getElementById('payReceptor');
  if (input) { input.value = email; document.getElementById('payMonto').focus(); }
}

async function enviarDinero() {
  const receptor = document.getElementById('payReceptor').value.trim().toLowerCase();
  const monto = parseFloat(document.getElementById('payMonto').value);
  const concepto = document.getElementById('payConcepto').value || 'Sin concepto';

  if (!receptor || !monto || monto <= 0) { if (window.toast) toast.error('Campos incompletos', 'Completa todos los campos'); return; }

  if (receptor === (localStorage.getItem('user_email') || '').toLowerCase()) {
    if (window.toast) toast.error('Destinatario inválido', 'No puedes enviarte dinero a ti mismo');
    return;
  }

  // La cuenta del destinatario debe existir antes de mover el dinero
  const { persona: receptorInfo, error: errBusqueda } = await buscarPersonaPorCorreo(receptor);
  if (errBusqueda) { if (window.toast) toast.error('Error', errBusqueda.message); return; }
  if (!receptorInfo) { if (window.toast) toast.error('Persona no encontrada', 'No hay ninguna cuenta registrada con ese correo'); return; }

  if (window.toast) toast.info('Procesando...', 'Enviando transferencia');

  const { data, error } = await supabaseClient.rpc('transferir_dinero', {
    p_receptor_email: receptor, p_monto: monto, p_concepto: concepto,
  });

  if (error) { if (window.toast) toast.error('Error', error.message); return; }

  if (data && data.success) {
    if (receptorInfo) await crearNotificacion(receptorInfo.user_id, '💸 Dinero recibido', 'Recibiste ' + formatearDinero(monto) + ' de ' + localStorage.getItem('user_email'), 'success');
    await crearNotificacion(localStorage.getItem('user_id'), '✅ Transferencia enviada', 'Enviaste ' + formatearDinero(monto) + ' a ' + receptor, 'success');
    if (window.toast) toast.success('Transferencia exitosa', 'Enviaste ' + formatearDinero(monto) + ' a ' + receptor);
    reproducirSonido();
    await actualizarSaldoSidebar();
    setTimeout(() => navegarA('transferencias'), 1500);
  } else {
    if (window.toast) toast.error('Error', (data ? data.message : 'No se pudo transferir'));
  }
}

async function recargarSaldo() {
  const monto = parseFloat(document.getElementById('recargarMonto').value);
  if (!monto || monto <= 0) { if (window.toast) toast.error('Monto invalido', 'Ingresa un monto mayor a 0'); return; }
  const { data } = await supabaseClient.rpc('recargar_saldo', { p_monto: monto });
  if (data && data.success) {
    await crearNotificacion(localStorage.getItem('user_id'), '💰 Recarga exitosa', 'Recargaste ' + formatearDinero(monto), 'success');
    if (window.toast) toast.success('Recarga exitosa', 'Recargaste ' + formatearDinero(monto));
    reproducirSonido();
    await actualizarSaldoSidebar();
    setTimeout(() => navegarA('flowpay'), 1500);
  } else {
    if (window.toast) toast.error('Error', (data ? data.message : 'No se pudo recargar'));
  }
}

async function pagarServicio() {
  const servicio = document.getElementById('servicioNombre').value;
  const monto = parseFloat(document.getElementById('servicioMonto').value);
  if (!servicio) { if (window.toast) toast.error('Falta servicio', 'Selecciona un servicio del grid'); return; }
  if (!monto || monto <= 0) { if (window.toast) toast.error('Monto invalido', 'Ingresa un monto mayor a 0'); return; }
  const { data } = await supabaseClient.rpc('pagar_servicio', { p_servicio: servicio, p_monto: monto });
  if (data && data.success) {
    await crearNotificacion(localStorage.getItem('user_id'), '💡 Pago exitoso', 'Pagaste ' + servicio + ' por ' + formatearDinero(monto), 'success');
    if (window.toast) toast.success('Pago exitoso', 'Pagaste ' + servicio + ' por ' + formatearDinero(monto));
    reproducirSonido();
    await actualizarSaldoSidebar();
    setTimeout(() => navegarA('pagos'), 1500);
  } else {
    if (window.toast) toast.error('Error', (data ? data.message : 'No se pudo pagar'));
  }
}

async function generarCodigoRetiro() {
  const monto = parseFloat(document.getElementById('retiroMonto').value);
  if (!monto || monto < 10000) {
    if (window.toast) toast.error('Monto minimo', 'Minimo $10.000 COP');
    return;
  }

  const userId = localStorage.getItem('user_id');
  const saldo = await obtenerSaldo();

  if (saldo < monto) {
    if (window.toast) toast.error('Saldo insuficiente', 'No tienes fondos para este retiro');
    return;
  }

  if (window.toast) toast.info('Generando...', 'Creando tu codigo de retiro');

  try {
    // 1. Descontamos el saldo de la cuenta inmediatamente
    const { error: errSaldo } = await supabaseClient.rpc('retirar_saldo', { p_monto: monto });
    if (errSaldo) throw new Error('No se pudo descontar el saldo: ' + errSaldo.message);

    // 2. Generamos un código de 6 dígitos
    const codigo = String(Math.floor(100000 + Math.random() * 900000));

    // 3. Guardamos el código en la tabla 'codigos_retiro'
    const { error: errCodigo } = await supabaseClient.from('codigos_retiro').insert({
      user_id: userId,
      codigo: codigo,
      monto: monto,
      estado: 'pendiente'
    });

    if (errCodigo) throw new Error('Error guardando el código: ' + errCodigo.message);

    // 4. Registramos el movimiento en el historial
    await supabaseClient.from('movimientos').insert({
      user_id: userId,
      tipo: 'egreso',
      monto: monto,
      descripcion: 'Retiro generado con código ' + codigo
    });

    // 5. Notificamos
    await crearNotificacion(userId, '🎫 Código de retiro generado', 'Se generó un código de retiro. Consulta el código únicamente en la pantalla segura de la operación; no se incluye en las notificaciones.', 'info');

    if (window.toast) toast.success('Código generado', 'Código: ' + codigo + ' — guárdalo para retirar');

    // Actualizamos los saldos y recargamos la vista
    await actualizarSaldoSidebar();
    setTimeout(() => navegarA('flowpay'), 3000);

  } catch (error) {
    console.error(error);
    if (window.toast) toast.error('Error', error.message);
  }
}

async function generarReciboPDF(transferenciaId) {
  const { data: t } = await supabaseClient.from('transferencias').select('*').eq('id', transferenciaId).single();
  if (!t) { if (window.toast) toast.error('No encontrada', 'Transferencia no encontrada'); return; }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(37, 99, 235);
  doc.text('NEXUSPAY', 105, 30, { align: 'center' });
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.text('Comprobante de Transferencia', 105, 38, { align: 'center' });
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.8);
  doc.line(20, 44, 190, 44);
  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  doc.text('Numero: #' + t.id, 20, 60);
  doc.text('Fecha: ' + formatearFecha(t.created_at), 20, 70);
  doc.text('Emisor: ' + t.emisor_email, 20, 80);
  doc.text('Receptor: ' + t.receptor_email, 20, 90);
  doc.text('Monto: ' + formatearDinero(t.monto) + ' COP', 20, 100);
  doc.save('recibo_nexuspay_' + t.id + '.pdf');
}

// ============ NEXUSCARD (Credit Cards Design) ============

async function renderFlowCard() {
  const userId = localStorage.getItem('user_id');
  let { data: tarjeta } = await supabaseClient.from('tarjetas').select('*').eq('user_id', userId).single();

  if (!tarjeta) {
    const numero = '4000 ' + Array.from({length: 3}, () => Math.floor(1000 + Math.random() * 9000)).join(' ');
    const cvv = String(Math.floor(100 + Math.random() * 900));
    const mes = String(Math.floor(1 + Math.random() * 12)).padStart(2, '0');
    const anio = String(new Date().getFullYear() + 4).slice(-2);
    const { data } = await supabaseClient.from('tarjetas').insert({
      user_id: userId, numero, cvv, fecha_expiracion: mes + '/' + anio, cupo_total: 3000000, cupo_disponible: 3000000
    }).select().single();
    tarjeta = data;
  }

  const nombreTitular = datosPersonales && datosPersonales.nombres
    ? (datosPersonales.nombres + ' ' + (datosPersonales.apellidos || '')).toUpperCase()
    : (localStorage.getItem('user_email').split('@')[0]).toUpperCase();

  const deuda = Number(tarjeta.cupo_total) - Number(tarjeta.cupo_disponible);

  const html = `
    <div class="section-heading">My Cards</div>
    <div class="dash-grid-2col" style="grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); margin-bottom: 32px;">

      <!-- Tarjeta Azul -->
      <div class="credit-card-horizontal blue">
        <div class="cc-top">
          <div>
            <div class="cc-balance-label">Balance</div>
            <div class="cc-balance">${formatearDinero(tarjeta.cupo_disponible)}</div>
          </div>
          <div class="cc-chip">💳</div>
        </div>
        <div class="cc-middle">
          <div><div class="cc-label">Card Holder</div><div class="cc-value">${nombreTitular}</div></div>
          <div><div class="cc-label">Valid Thru</div><div class="cc-value">${tarjeta.fecha_expiracion}</div></div>
        </div>
        <div class="cc-bottom">
          <div class="cc-number">${tarjeta.numero.replace(/(\d{4}) (\d{4}) (\d{4}) (\d{4})/, '$1 **** **** $4')}</div>
          <div class="cc-logo">VISA</div>
        </div>
      </div>

      <!-- Tarjeta Blanca -->
      <div class="credit-card-horizontal white">
        <div class="cc-top">
          <div>
            <div class="cc-balance-label">Deuda actual</div>
            <div class="cc-balance">${formatearDinero(deuda)}</div>
          </div>
          <div class="cc-chip" style="color:#64748B;">💳</div>
        </div>
        <div class="cc-middle">
          <div><div class="cc-label">Card Holder</div><div class="cc-value">${nombreTitular}</div></div>
          <div><div class="cc-label">Valid Thru</div><div class="cc-value">${tarjeta.fecha_expiracion}</div></div>
        </div>
        <div class="cc-bottom">
          <div class="cc-number" style="color:#0F172A;">•••• •••• •••• ${String(tarjeta.numero).slice(-4)}</div>
          <div class="cc-logo" style="color:#0F172A;">VISA</div>
        </div>
      </div>
    </div>

    <div class="dash-grid-2col">
      <div class="app-section">
        <div class="app-section-title">Estado: ${tarjeta.estado === 'activa' ? '🟢 Activa' : '🔒 Congelada'}</div>
        <button class="btn-primary btn-large" onclick="toggleTarjeta(${tarjeta.id}, '${tarjeta.estado}')">
          ${tarjeta.estado === 'activa' ? '🔒 Congelar Tarjeta' : '🔓 Descongelar Tarjeta'}
        </button>
      </div>

      <div class="app-section">
        <div class="app-tabs" style="margin-bottom:16px;">
          <button class="app-tab active" data-tab="sacar-cupo">💸 Sacar cupo</button>
          <button class="app-tab" data-tab="pagar-tarjeta">💳 Pagar tarjeta</button>
        </div>

        <div class="app-tab-content active" id="tab-sacar-cupo">
          <div class="app-form-group">
            <label class="app-form-label">Monto a retirar (COP)</label>
            <input class="app-form-input" type="number" id="montoSacarCupo" min="10000" value="100000">
          </div>
          <button class="btn-primary btn-large" onclick="sacarCupo()">💸 Retirar a mi cuenta</button>
        </div>

        <div class="app-tab-content" id="tab-pagar-tarjeta">
          <div class="app-form-group">
            <label class="app-form-label">Monto a pagar (COP)</label>
            <input class="app-form-input" type="number" id="montoPagarTarjeta" min="1000" value="${deuda > 0 ? Math.min(deuda, 100000) : 0}">
          </div>
          <button class="btn-primary btn-large" onclick="pagarTarjeta()">💳 Pagar tarjeta</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();
}

async function toggleTarjeta(id, estadoActual) {
  const nuevoEstado = estadoActual === 'activa' ? 'congelada' : 'activa';
  await supabaseClient.from('tarjetas').update({ estado: nuevoEstado }).eq('id', id);
  if (window.toast) {
    if (nuevoEstado === 'congelada') toast.warning('Tarjeta congelada', 'No se podra usar');
    else toast.success('Tarjeta activada', 'Ya puedes usarla');
  }
  navegarA('flowcard');
}

async function sacarCupo() {
  const monto = parseFloat(document.getElementById('montoSacarCupo').value);
  if (!monto || monto < 10000) { if (window.toast) toast.error('Monto minimo', 'Minimo $10.000'); return; }
  if (window.toast) toast.info('Procesando...', 'Sacando cupo');
  const { data } = await supabaseClient.rpc('usar_cupo_tarjeta', { p_monto: monto });
  if (data && data.success) {
    await crearNotificacion(localStorage.getItem('user_id'), '💸 Avance de cupo', 'Retiraste ' + formatearDinero(monto), 'success');
    if (window.toast) toast.success('Cupo retirado', 'Retiraste ' + formatearDinero(monto));
    await actualizarSaldoSidebar();
    setTimeout(() => navegarA('flowcard'), 1500);
  } else {
    if (window.toast) toast.error('Error', (data ? data.message : 'No se pudo sacar'));
  }
}

async function pagarTarjeta() {
  const monto = parseFloat(document.getElementById('montoPagarTarjeta').value);
  if (!monto || monto <= 0) { if (window.toast) toast.error('Monto invalido', 'Ingresa un monto mayor a 0'); return; }
  if (window.toast) toast.info('Procesando...', 'Pagando tarjeta');
  const { data } = await supabaseClient.rpc('pagar_tarjeta', { p_monto: monto });
  if (data && data.success) {
    const pagoReal = data.pago_real || monto;
    await crearNotificacion(localStorage.getItem('user_id'), '💳 Pago de tarjeta', 'Pagaste ' + formatearDinero(pagoReal), 'success');
    if (window.toast) toast.success('Pago realizado', 'Pagaste ' + formatearDinero(pagoReal));
    await actualizarSaldoSidebar();
    setTimeout(() => navegarA('flowcard'), 1500);
  } else {
    if (window.toast) toast.error('Error', (data ? data.message : 'No se pudo pagar'));
  }
}

// ============ NEXUSSAVE ============

async function renderFlowSave() {
  const userId = localStorage.getItem('user_id');
  const { data: metas } = await supabaseClient.from('metas_ahorro').select('*').eq('user_id', userId).order('created_at', { ascending: false });

  let html = '<div class="app-tabs"><button class="app-tab active" data-tab="mis-metas">Mis metas (VELA)</button><button class="app-tab" data-tab="nueva-meta">Nueva meta</button></div><div class="app-tab-content active" id="tab-mis-metas">';

  if (metas && metas.length > 0) {
    metas.forEach(meta => {
      const progreso = meta.monto_objetivo > 0 ? (meta.monto_actual / meta.monto_objetivo) * 100 : 0;
      html += '<div class="meta-card" style="background:var(--bg-card); border:1px solid var(--border); padding:20px; border-radius:16px; margin-bottom:16px;">' +
        '<div style="display:flex; justify-content:space-between; margin-bottom:12px;"><div style="font-weight:700; color:var(--dark);">' + (meta.icono || '🎯') + ' ' + meta.nombre + '</div><div class="badge badge-purple">' + progreso.toFixed(1) + '%</div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:14px;color:var(--text-light); margin-bottom:8px;"><span>Ahorrado: <strong>' + formatearDinero(meta.monto_actual) + '</strong></span><span>Meta: <strong>' + formatearDinero(meta.monto_objetivo) + '</strong></span></div>' +
        '<div style="width:100%; height:10px; background:var(--bg-soft); border-radius:100px; overflow:hidden;"><div style="height:100%; width:' + Math.min(progreso, 100) + '%; background:linear-gradient(90deg, #2563EB, #10B981);"></div></div>' +
        '<div style="display:flex;gap:8px;margin-top:12px;"><input class="app-form-input" type="number" id="aporte-' + meta.id + '" placeholder="Aportar" style="flex:1;"><button class="btn-primary" onclick="aportarMeta(' + meta.id + ')">Aportar</button></div></div>';
    });
  } else {
    html += '<div class="app-section"><p style="color:var(--text-light);">Aun no tienes metas.</p></div>';
  }

  html += '</div><div class="app-tab-content" id="tab-nueva-meta"><div class="app-section"><div class="app-section-title">Crear meta</div>' +
    '<div class="app-form-group"><label class="app-form-label">Nombre</label><input class="app-form-input" type="text" id="metaNombre"></div>' +
    '<div class="app-form-group"><label class="app-form-label">Monto objetivo (COP)</label><input class="app-form-input" type="number" id="metaObjetivo" value="500000"></div>' +
    '<div class="app-form-group"><label class="app-form-label">Fecha limite</label><input class="app-form-input" type="date" id="metaFecha"></div>' +
    '<div class="app-form-group"><label class="app-form-label">Icono</label><select class="app-form-select" id="metaIcono"><option value="🎯">🎯 Meta</option><option value="✈️">✈️ Viaje</option><option value="🏠">🏠 Casa</option><option value="🚗">🚗 Auto</option><option value="💻">💻 Tecnologia</option><option value="🎓">🎓 Educacion</option></select></div>' +
    '<button class="btn-primary btn-large" onclick="crearMeta()">Crear meta</button></div></div>';

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();
}

async function crearMeta() {
  const userId = localStorage.getItem('user_id');
  const nombre = document.getElementById('metaNombre').value;
  const objetivo = parseFloat(document.getElementById('metaObjetivo').value);
  const fecha = document.getElementById('metaFecha').value || null;
  const icono = document.getElementById('metaIcono').value;
  if (!nombre || !objetivo) { if (window.toast) toast.error('Campos incompletos', 'Nombre y monto son obligatorios'); return; }
  await supabaseClient.from('metas_ahorro').insert({ user_id: userId, nombre, monto_objetivo: objetivo, fecha_limite: fecha, icono });
  if (window.toast) toast.success('Meta creada', nombre + ' por ' + formatearDinero(objetivo));
  navegarA('flowsave');
}

async function aportarMeta(metaId) {
  const input = document.getElementById('aporte-' + metaId);
  const monto = parseFloat(input.value);
  if (!monto || monto <= 0) { if (window.toast) toast.error('Monto invalido', 'Ingresa un monto mayor a 0'); return; }
  const { data } = await supabaseClient.from('metas_ahorro').select('monto_actual').eq('id', metaId).single();
  const actual = data ? Number(data.monto_actual) : 0;
  await supabaseClient.from('metas_ahorro').update({ monto_actual: actual + monto }).eq('id', metaId);
  reproducirSonido();
  if (window.toast) toast.success('Aporte registrado', formatearDinero(monto) + ' guardados');
  navegarA('flowsave');
}

// ============ NEXUSINVEST (EMPRENDEDOR) ============

async function renderFlowInvest() {
  const userId = localStorage.getItem('user_id');
  const { data: inversiones } = await supabaseClient.from('inversiones').select('*').eq('user_id', userId).order('created_at', { ascending: false });
  const saldo = await obtenerSaldo();

  const productos = [
    { nombre: 'NEXO - CDT Digital', rendimiento: 10.5, desc: 'Bajo riesgo' },
    { nombre: 'Fondo Conservador', rendimiento: 12.0, desc: 'Riesgo medio' },
    { nombre: 'Fondo Crecimiento', rendimiento: 15.5, desc: 'Riesgo alto' },
    { nombre: 'Portafolio Emprendedor', rendimiento: 18.0, desc: 'Diversificado' },
  ];

  let totalInv = 0, totalAct = 0;
  if (inversiones) inversiones.forEach(i => { totalInv += Number(i.monto_invertido); totalAct += Number(i.valor_actual); });

  let html = '<div class="dash-grid-2col">' +
    '<div class="widget-metric"><div class="widget-icon blue">📈</div><div class="widget-info"><div class="label">Total invertido</div><div class="value">' + formatearDinero(totalInv) + '</div></div></div>' +
    '<div class="widget-metric"><div class="widget-icon green">💵</div><div class="widget-info"><div class="label">Valor actual</div><div class="value text-green">' + formatearDinero(totalAct) + '</div></div></div></div>';

  html += '<div class="app-tabs"><button class="app-tab active" data-tab="mis-inv">Mis inversiones</button><button class="app-tab" data-tab="nueva-inv">Invertir</button></div><div class="app-tab-content active" id="tab-mis-inv">';

  if (inversiones && inversiones.length > 0) {
    inversiones.forEach(inv => {
      html += '<div class="app-section" style="display:flex; justify-content:space-between; align-items:center;"><div><h4 style="font-weight:700; color:var(--dark);">' + inv.producto + '</h4><p style="font-size:13px; color:var(--text-light);">Rendimiento anual: ' + inv.rendimiento_anual + '%</p></div><div style="font-weight:800; color:var(--primary); font-size:18px;">' + formatearDinero(inv.monto_invertido) + '</div></div>';
    });
  } else {
    html += '<div class="app-section"><p style="color:var(--text-light);">Aun no tienes inversiones.</p></div>';
  }

  html += '</div><div class="app-tab-content" id="tab-nueva-inv"><div class="app-section"><div class="app-section-title">Productos disponibles</div>';

  productos.forEach(p => {
    html += '<div style="display:flex; justify-content:space-between; padding:12px 0; border-bottom:1px solid var(--border);"><div><h4 style="font-weight:600; color:var(--dark);">' + p.nombre + '</h4><p style="font-size:13px; color:var(--text-light);">' + p.desc + '</p></div><div style="font-weight:800; color:var(--primary);">' + p.rendimiento + '%</div></div>';
  });

  html += '</div><div class="app-section"><div class="app-section-title">Nueva inversion</div><div class="app-form-group"><label class="app-form-label">Producto</label><select class="app-form-select" id="invProducto">';

  productos.forEach(p => {
    html += '<option value="' + p.nombre + '" data-rend="' + p.rendimiento + '">' + p.nombre + ' - ' + p.rendimiento + '%</option>';
  });

  html += '</select></div><div class="app-form-group"><label class="app-form-label">Monto (COP)</label><input class="app-form-input" type="number" id="invMonto" value="100000"></div><button class="btn-primary btn-large" onclick="crearInversion()">Invertir</button></div></div>';

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();
}

async function crearInversion() {
  const userId = localStorage.getItem('user_id');
  const sel = document.getElementById('invProducto');
  const producto = sel.value;
  const rend = parseFloat(sel.options[sel.selectedIndex].getAttribute('data-rend'));
  const monto = parseFloat(document.getElementById('invMonto').value);
  if (!monto || monto < 100000) { if (window.toast) toast.error('Monto minimo', 'Minimo $100.000'); return; }
  const saldo = await obtenerSaldo();
  if (saldo < monto) { if (window.toast) toast.error('Saldo insuficiente', 'No tienes suficiente dinero'); return; }
  await supabaseClient.from('inversiones').insert({ user_id: userId, producto, monto_invertido: monto, rendimiento_anual: rend, valor_actual: monto });
  await supabaseClient.rpc('retirar_saldo', { p_monto: monto });
  await actualizarSaldoSidebar();
  reproducirSonido();
  if (window.toast) toast.success('Inversion creada', producto + ' por ' + formatearDinero(monto));
  navegarA('flowinvest');
}

// ============ NEXUSSHIELD ============

async function renderFlowShield() {
  const userId = localStorage.getItem('user_id');
  const { data: seguros } = await supabaseClient.from('seguros').select('*').eq('user_id', userId).order('created_at', { ascending: false });

  const tipos = [
    { tipo: 'Vida', cobertura: 50000000, prima: 45000 },
    { tipo: 'Negocio', cobertura: 20000000, prima: 28000 },
    { tipo: 'Fraude digital', cobertura: 5000000, prima: 12000 },
    { tipo: 'Incendio/Hurto', cobertura: 15000000, prima: 22000 },
    { tipo: 'Salud', cobertura: 10000000, prima: 35000 },
  ];

  let html = '<div class="app-tabs"><button class="app-tab active" data-tab="mis-seguros">Mis polizas</button><button class="app-tab" data-tab="nuevo-seguro">Contratar</button></div><div class="app-tab-content active" id="tab-mis-seguros">';

  if (seguros && seguros.length > 0) {
    seguros.forEach(s => {
      html += '<div style="display:flex; justify-content:space-between; padding:16px; border-bottom:1px solid var(--border);"><div><h4 style="font-weight:700; color:var(--dark);">Seguro de ' + s.tipo + '</h4><p style="font-size:13px; color:var(--text-light);">Cobertura: ' + formatearDinero(s.cobertura) + '</p></div><div style="font-weight:800; color:var(--primary);">' + formatearDinero(s.prima_mensual) + '/mes</div></div>';
    });
  } else {
    html += '<div class="app-section"><p style="color:var(--text-light);">No tienes polizas.</p></div>';
  }

  html += '</div><div class="app-tab-content" id="tab-nuevo-seguro"><div class="app-section"><div class="app-section-title">Disponibles</div>';

  tipos.forEach(t => {
    html += '<div style="display:flex; justify-content:space-between; padding:12px 0; border-bottom:1px solid var(--border);"><div><h4 style="font-weight:600; color:var(--dark);">Seguro de ' + t.tipo + '</h4><p style="font-size:13px; color:var(--text-light);">Cobertura: ' + formatearDinero(t.cobertura) + '</p></div><div style="font-weight:800; color:var(--primary);">' + formatearDinero(t.prima) + '/mes</div></div>';
  });

  html += '</div><div class="app-section"><div class="app-section-title">Contratar</div><div class="app-form-group"><label class="app-form-label">Tipo</label><select class="app-form-select" id="seguroTipo">';

  tipos.forEach(t => {
    html += '<option value="' + t.tipo + '" data-cob="' + t.cobertura + '" data-prima="' + t.prima + '">' + t.tipo + '</option>';
  });

  html += '</select></div><button class="btn-primary btn-large" onclick="contratarSeguro()">Contratar</button></div></div>';

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();
}

async function contratarSeguro() {
  const userId = localStorage.getItem('user_id');
  const sel = document.getElementById('seguroTipo');
  const tipo = sel.value;
  const cobertura = parseFloat(sel.options[sel.selectedIndex].getAttribute('data-cob'));
  const prima = parseFloat(sel.options[sel.selectedIndex].getAttribute('data-prima'));
  await supabaseClient.from('seguros').insert({ user_id: userId, tipo, cobertura, prima_mensual: prima });
  reproducirSonido();
  if (window.toast) toast.success('Poliza contratada', 'Seguro de ' + tipo + ' activo');
  navegarA('flowshield');
}

// ============ NEXUSBUSINESS / FIN-BIZ ============
// Gestión para pequeños negocios: ingresos y gastos por categoría,
// obligaciones por pagar y resumen mensual. Las cuentas empresariales se conservan.

const BIZ_CATEGORIAS = {
  ingreso: ['Ventas', 'Servicios prestados', 'Cobro de facturas', 'Otros ingresos'],
  gasto: ['Inventario', 'Nómina', 'Arriendo', 'Servicios públicos', 'Marketing', 'Transporte', 'Impuestos', 'Mantenimiento', 'Obligaciones', 'Otros gastos']
};

let bizTab = 'resumen';
let bizMes = null; // formato YYYY-MM

function opcionesCategoriaBiz(tipo) {
  return BIZ_CATEGORIAS[tipo].map(c => '<option value="' + c + '">' + c + '</option>').join('');
}

function cambiarTipoBiz() {
  const tipo = document.getElementById('bizTipo').value;
  document.getElementById('bizCategoria').innerHTML = opcionesCategoriaBiz(tipo);
}

function cambiarMesBiz(valor) {
  if (!valor) return;
  bizMes = valor;
  renderFlowBusiness();
}

function barrasCategoriaBiz(mapa, total, color) {
  const filas = Object.entries(mapa).sort((a, b) => b[1] - a[1]);
  if (filas.length === 0) return '<p style="color:var(--text-light); font-size:14px;">Sin registros este mes.</p>';
  return filas.map(([cat, valor]) => {
    const pct = total > 0 ? (valor / total) * 100 : 0;
    return '<div style="margin-bottom:14px;">' +
      '<div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:4px; color:var(--text);"><span>' + escapeHtml(cat) + '</span><span><strong>' + formatearDinero(valor) + '</strong> · ' + pct.toFixed(0) + '%</span></div>' +
      '<div style="width:100%; height:8px; background:var(--bg-soft); border-radius:100px; overflow:hidden;"><div style="height:100%; width:' + pct + '%; background:' + color + '; border-radius:100px;"></div></div></div>';
  }).join('');
}


async function generarRecordatoriosObligacionesBiz(obligaciones, hoy, userId) {
  const hoyDate = new Date(hoy + 'T00:00:00');
  for (const o of obligaciones || []) {
    if (o.estado !== 'pendiente' || !o.fecha_vencimiento) continue;
    const vence = new Date(String(o.fecha_vencimiento).slice(0,10) + 'T00:00:00');
    const dias = Math.round((vence - hoyDate) / 86400000);
    if (dias > 3) continue;
    const clave = dias < 0 ? 'finbiz-reminder-' + o.id + '-overdue' : 'finbiz-reminder-' + o.id + '-' + hoy;
    if (localStorage.getItem(clave)) continue;
    const texto = dias === 0 ? 'vence hoy' : dias === 1 ? 'vence mañana' : dias < 0 ? 'está vencida' : 'vence en ' + dias + ' días';
    await crearNotificacion(userId, dias < 0 ? '⚠️ Obligación vencida' : '📅 Próximo vencimiento', (o.nombre || 'Obligación') + ' ' + texto + '. Valor: ' + formatearDinero(o.monto), dias < 0 ? 'warning' : 'info');
    localStorage.setItem(clave, '1');
  }
}

async function renderFlowBusiness(tab) {
  if (tab) bizTab = tab;
  const userId = localStorage.getItem('user_id');
  const hoy = formatoFechaISO(new Date());
  if (!bizMes) bizMes = hoy.slice(0, 7);

  const [rCuentas, rMovs, rObls] = await Promise.all([
    supabaseClient.from('cuentas_empresariales').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabaseClient.from('negocio_movimientos').select('*').eq('user_id', userId).order('fecha', { ascending: false }).order('id', { ascending: false }).limit(1000),
    supabaseClient.from('negocio_obligaciones').select('*').eq('user_id', userId).order('fecha_vencimiento', { ascending: true })
  ]);

  const cuentas = rCuentas.data || [];
  const tablasFaltan = !!(rMovs.error || rObls.error);
  const todosMovs = rMovs.data || [];
  const obls = rObls.data || [];

  // ---- Cálculos del mes seleccionado ----
  const movsMes = todosMovs.filter(m => String(m.fecha).slice(0, 7) === bizMes);
  let ingresos = 0, gastos = 0;
  const porCatIng = {}, porCatGas = {};
  movsMes.forEach(m => {
    const v = Number(m.monto);
    if (m.tipo === 'ingreso') { ingresos += v; porCatIng[m.categoria] = (porCatIng[m.categoria] || 0) + v; }
    else { gastos += v; porCatGas[m.categoria] = (porCatGas[m.categoria] || 0) + v; }
  });
  const utilidad = ingresos - gastos;
  const margen = ingresos > 0 ? Math.round((utilidad / ingresos) * 100) : 0;

  const pendientes = obls.filter(o => o.estado === 'pendiente');
  const vencidas = pendientes.filter(o => o.fecha_vencimiento < hoy);
  const totalPendiente = pendientes.reduce((a, o) => a + Number(o.monto), 0);

  // Recordatorios locales: una notificación por obligación y día, sin duplicar cada render.
  await generarRecordatoriosObligacionesBiz(obls, hoy, userId);
  const tendenciaBiz = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Number(bizMes.slice(0,4)), Number(bizMes.slice(5,7)) - 1 - i, 1);
    const clave = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const grupo = todosMovs.filter(m => String(m.fecha).slice(0, 7) === clave);
    tendenciaBiz.push({ mes: clave, ingresos: grupo.filter(m => m.tipo === 'ingreso').reduce((s,m) => s + Number(m.monto || 0), 0), gastos: grupo.filter(m => m.tipo !== 'ingreso').reduce((s,m) => s + Number(m.monto || 0), 0) });
  }

  const alertaTablas = tablasFaltan
    ? mostrarAlerta('FIN-BIZ aún no tiene sus tablas en la base de datos. Ejecuta el SQL de negocio_movimientos y negocio_obligaciones en Supabase.', 'warning')
    : '';

  // ---- Encabezado + selector de mes ----
  let html = alertaTablas +
    '<div class="app-section" style="background: linear-gradient(135deg, #EFF6FF 0%, #F0FDF4 100%); border: 2px solid #2563EB; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">' +
      '<div><div style="font-size:18px; font-weight:800; color:var(--dark); margin-bottom:4px;">FIN-BIZ · Gestión de tu negocio</div>' +
      '<div style="font-size:14px; color:var(--text-light);">Registra ingresos y gastos, controla tus obligaciones y mira cómo va tu negocio.</div></div>' +
      '<div><label class="app-form-label" style="margin-bottom:4px;">Mes</label><input class="app-form-input" type="month" value="' + bizMes + '" onchange="cambiarMesBiz(this.value)"></div>' +
    '</div>';

  // ---- Pestañas ----
  const act = t => bizTab === t ? ' active' : '';
  html += '<div class="app-tabs">' +
    '<button class="app-tab' + act('resumen') + '" data-tab="biz-resumen">Resumen</button>' +
    '<button class="app-tab' + act('movimientos') + '" data-tab="biz-movimientos">Movimientos</button>' +
    '<button class="app-tab' + act('obligaciones') + '" data-tab="biz-obligaciones">Obligaciones' + (vencidas.length > 0 ? ' 🔴' : '') + '</button>' +
    '<button class="app-tab' + act('cuentas') + '" data-tab="biz-cuentas">Mis cuentas</button>' +
  '</div>';

  // ---- TAB RESUMEN ----
  html += '<div class="app-tab-content' + act('resumen') + '" id="tab-biz-resumen">' +
    '<div class="dash-grid-2col">' +
      '<div class="widget-metric"><div class="widget-icon green">📈</div><div class="widget-info"><div class="label">Ingresos del mes</div><div class="value text-green">' + formatearDinero(ingresos) + '</div></div></div>' +
      '<div class="widget-metric"><div class="widget-icon red">📉</div><div class="widget-info"><div class="label">Gastos del mes</div><div class="value text-red">' + formatearDinero(gastos) + '</div></div></div>' +
      '<div class="widget-metric"><div class="widget-icon blue">💵</div><div class="widget-info"><div class="label">Utilidad del mes</div><div class="value ' + (utilidad >= 0 ? 'text-green' : 'text-red') + '">' + formatearDinero(utilidad) + '</div></div></div>' +
      '<div class="widget-metric"><div class="widget-icon yellow">📊</div><div class="widget-info"><div class="label">Margen</div><div class="value">' + (ingresos > 0 ? margen + '%' : '-') + '</div></div></div>' +
    '</div>' +
    '<div class="dash-grid-2col">' +
      '<div class="app-section"><div class="app-section-title">Ingresos por categoría</div>' + barrasCategoriaBiz(porCatIng, ingresos, '#10B981') + '</div>' +
      '<div class="app-section"><div class="app-section-title">Gastos por categoría</div>' + barrasCategoriaBiz(porCatGas, gastos, '#EF4444') + '</div>' +
    '</div>' +
    '<div class="app-section"><div class="app-section-title">Evolución de los últimos seis meses</div><p class="fin-muted">Comparación descriptiva de ingresos y gastos registrados. No representa una predicción.</p>' +
      '<div class="fin-trend-list">' + tendenciaBiz.map(t => { const max = Math.max(1, ...tendenciaBiz.flatMap(x => [x.ingresos, x.gastos])); const nombre = new Date(Number(t.mes.slice(0,4)), Number(t.mes.slice(5,7))-1, 1).toLocaleDateString('es-CO', {month:'short', year:'2-digit'}); return '<div class="fin-trend-row"><strong>' + escapeHtml(nombre) + '</strong><div class="fin-trend-bars"><span class="fin-bar-income" style="width:' + Math.max(1, t.ingresos / max * 100) + '%" title="Ingresos: ' + formatearDinero(t.ingresos) + '"></span><span class="fin-bar-expense" style="width:' + Math.max(1, t.gastos / max * 100) + '%" title="Gastos: ' + formatearDinero(t.gastos) + '"></span></div><small>+' + formatearDinero(t.ingresos) + ' / −' + formatearDinero(t.gastos) + '</small></div>'; }).join('') + '</div><div class="fin-legend"><span>Ingresos</span><span>Gastos</span></div></div>' +
    '<div class="app-section"><div class="app-section-title">Obligaciones pendientes</div>' +
      (pendientes.length === 0
        ? '<p style="color:var(--text-light);">No tienes obligaciones pendientes. 🎉</p>'
        : '<div style="margin-bottom:12px; font-size:14px; color:var(--text);">Total por pagar: <strong>' + formatearDinero(totalPendiente) + '</strong>' + (vencidas.length > 0 ? ' · <span style="color:var(--red); font-weight:700;">' + vencidas.length + ' vencida(s)</span>' : '') + '</div>' +
          pendientes.slice(0, 4).map(o => {
            const venc = o.fecha_vencimiento < hoy;
            return '<div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px solid var(--border); font-size:14px;"><span>' + escapeHtml(o.nombre) + ' <span style="color:' + (venc ? 'var(--red)' : 'var(--text-light)') + '; font-size:12px;">· vence ' + o.fecha_vencimiento + '</span></span><strong>' + formatearDinero(o.monto) + '</strong></div>';
          }).join('')) +
    '</div>' +
    '<div style="font-size:12px; color:var(--text-light); margin-top:8px;">FIN-BIZ es una herramienta de organización. No es un sistema contable ni reemplaza tus obligaciones contables o tributarias.</div>' +
  '</div>';

  // ---- TAB MOVIMIENTOS ----
  html += '<div class="app-tab-content' + act('movimientos') + '" id="tab-biz-movimientos">' +
    '<div class="app-section"><div class="app-section-title">Registrar movimiento</div>' +
      '<div class="app-form-group"><label class="app-form-label">Tipo</label><select class="app-form-select" id="bizTipo" onchange="cambiarTipoBiz()"><option value="ingreso">🟢 Ingreso</option><option value="gasto">🔴 Gasto</option></select></div>' +
      '<div class="app-form-group"><label class="app-form-label">Categoría</label><select class="app-form-select" id="bizCategoria">' + opcionesCategoriaBiz('ingreso') + '</select></div>' +
      '<div class="app-form-group"><label class="app-form-label">Monto (COP)</label><input class="app-form-input" type="number" id="bizMonto" min="1" placeholder="150000"></div>' +
      '<div class="app-form-group"><label class="app-form-label">Fecha</label><input class="app-form-input" type="date" id="bizFecha" value="' + hoy + '"></div>' +
      '<div class="app-form-group"><label class="app-form-label">Descripción (opcional)</label><input class="app-form-input" type="text" id="bizDescripcion" maxlength="80" placeholder="Venta de pedido #12"></div>' +
      '<button class="btn-primary btn-large" onclick="guardarMovimientoBiz()">Guardar movimiento</button>' +
    '</div>' +
    '<div class="app-section"><div class="app-section-title">Movimientos de ' + bizMes + '</div>' +
      (movsMes.length === 0
        ? '<p style="color:var(--text-light);">No hay movimientos este mes.</p>'
        : '<div class="table-wrap"><table class="app-table"><thead><tr><th>Fecha</th><th>Categoría</th><th>Descripción</th><th style="text-align:right;">Monto</th><th></th></tr></thead><tbody>' +
          movsMes.map(m => {
            const esIng = m.tipo === 'ingreso';
            return '<tr><td>' + m.fecha + '</td><td>' + (esIng ? '🟢 ' : '🔴 ') + escapeHtml(m.categoria) + '</td><td>' + escapeHtml(m.descripcion || '-') + '</td><td class="' + (esIng ? 'text-green' : 'text-red') + '" style="text-align:right;">' + (esIng ? '+' : '-') + formatearDinero(m.monto) + '</td><td><button class="btn-secondary-sm" onclick="eliminarMovimientoBiz(' + m.id + ')" style="font-size:11px;padding:4px 8px;" aria-label="Eliminar">🗑️</button></td></tr>';
          }).join('') + '</tbody></table></div>') +
    '</div>' +
  '</div>';

  // ---- TAB OBLIGACIONES ----
  html += '<div class="app-tab-content' + act('obligaciones') + '" id="tab-biz-obligaciones">' +
    '<div class="app-section"><div class="app-section-title">Nueva obligación</div>' +
      '<div class="app-form-group"><label class="app-form-label">Nombre (ej: Arriendo del local, cuota proveedor)</label><input class="app-form-input" type="text" id="oblNombre" maxlength="60"></div>' +
      '<div class="app-form-group"><label class="app-form-label">Monto (COP)</label><input class="app-form-input" type="number" id="oblMonto" min="1" placeholder="800000"></div>' +
      '<div class="app-form-group"><label class="app-form-label">Fecha de vencimiento</label><input class="app-form-input" type="date" id="oblFecha" value="' + hoy + '"></div>' +
      '<button class="btn-primary btn-large" onclick="guardarObligacionBiz()">Guardar obligación</button>' +
    '</div>' +
    '<div class="app-section"><div class="app-section-title">Mis obligaciones</div>' +
      (obls.length === 0
        ? '<p style="color:var(--text-light);">Aún no registras obligaciones.</p>'
        : obls.map(o => {
            const pagada = o.estado === 'pagada';
            const venc = !pagada && o.fecha_vencimiento < hoy;
            const badge = pagada ? '<span class="badge badge-green">Pagada</span>' : venc ? '<span class="badge badge-red">Vencida</span>' : '<span class="badge badge-yellow">Pendiente</span>';
            return '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding:14px 0; border-bottom:1px solid var(--border);">' +
              '<div><div style="font-weight:700; color:var(--dark);">' + escapeHtml(o.nombre) + ' ' + badge + '</div><div style="font-size:13px; color:var(--text-light);">Vence: ' + o.fecha_vencimiento + '</div></div>' +
              '<div style="display:flex; align-items:center; gap:8px;"><strong style="color:var(--text);">' + formatearDinero(o.monto) + '</strong>' +
              (pagada ? '' : '<button class="btn-primary" onclick="pagarObligacionBiz(' + o.id + ')">Marcar pagada</button>') +
              '<button class="btn-secondary-sm" onclick="eliminarObligacionBiz(' + o.id + ')" aria-label="Eliminar">🗑️</button></div></div>';
          }).join('')) +
    '</div>' +
  '</div>';

  // ---- TAB CUENTAS EMPRESARIALES (lógica original) ----
  html += '<div class="app-tab-content' + act('cuentas') + '" id="tab-biz-cuentas">' +
    '<div class="app-section"><div class="app-section-title">Cuentas empresariales</div>' +
    (cuentas.length > 0
      ? cuentas.map(c => '<div style="display:flex; justify-content:space-between; padding:16px 0; border-bottom:1px solid var(--border);"><div><h4 style="font-weight:700; color:var(--dark);">🏢 ' + escapeHtml(c.nombre_negocio) + '</h4><p style="font-size:13px; color:var(--text-light);">NIT: ' + escapeHtml(c.nit || 'N/A') + ' | ' + escapeHtml(c.categoria || 'General') + '</p></div><div style="font-weight:800; color:var(--primary);">' + formatearDinero(c.saldo) + '</div></div>').join('')
      : '<p style="color:var(--text-light);">No tienes cuentas empresariales.</p>') +
    '</div>' +
    '<div class="app-section"><div class="app-section-title">Crear cuenta</div>' +
      '<div class="app-form-group"><label class="app-form-label">Nombre del negocio</label><input class="app-form-input" type="text" id="empNombre"></div>' +
      '<div class="app-form-group"><label class="app-form-label">NIT (obligatorio)</label><input class="app-form-input" type="text" id="empNit"></div>' +
      '<div class="app-form-group"><label class="app-form-label">Categoria</label><select class="app-form-select" id="empCategoria"><option>E-commerce</option><option>Servicios</option><option>Tecnologia</option><option>Alimentos</option><option>Moda</option><option>Educacion</option><option>Otro</option></select></div>' +
      '<button class="btn-primary btn-large" onclick="crearEmpresa()">Crear cuenta</button>' +
    '</div>' +
  '</div>';

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();

  // Recuerda la pestaña activa al volver a dibujar
  document.querySelectorAll('.app-tab').forEach(btn => {
    btn.addEventListener('click', () => { bizTab = btn.getAttribute('data-tab').replace('biz-', ''); });
  });
}

async function guardarMovimientoBiz() {
  const userId = localStorage.getItem('user_id');
  const tipo = document.getElementById('bizTipo').value;
  const categoria = document.getElementById('bizCategoria').value;
  const monto = parseFloat(document.getElementById('bizMonto').value);
  const fecha = document.getElementById('bizFecha').value;
  const descripcion = document.getElementById('bizDescripcion').value.trim();

  if (!monto || monto <= 0) { if (window.toast) toast.error('Monto inválido', 'Ingresa un monto mayor a 0'); return; }
  if (!fecha) { if (window.toast) toast.error('Falta la fecha', 'Selecciona la fecha del movimiento'); return; }

  const { error } = await supabaseClient.from('negocio_movimientos').insert({
    user_id: userId, tipo, monto, categoria, descripcion: descripcion || null, fecha
  });
  if (error) { if (window.toast) toast.error('Error', error.message); return; }

  reproducirSonido();
  if (window.toast) toast.success(tipo === 'ingreso' ? 'Ingreso registrado' : 'Gasto registrado', categoria + ' por ' + formatearDinero(monto));
  bizMes = fecha.slice(0, 7);
  renderFlowBusiness('movimientos');
}

async function eliminarMovimientoBiz(id) {
  if (!confirm('¿Eliminar este movimiento?')) return;
  const userId = localStorage.getItem('user_id');
  const { error } = await supabaseClient.from('negocio_movimientos').delete().eq('id', id).eq('user_id', userId);
  if (error) { if (window.toast) toast.error('Error', error.message); return; }
  if (window.toast) toast.success('Movimiento eliminado', 'Se quitó del registro');
  renderFlowBusiness('movimientos');
}

async function guardarObligacionBiz() {
  const userId = localStorage.getItem('user_id');
  const nombre = document.getElementById('oblNombre').value.trim();
  const monto = parseFloat(document.getElementById('oblMonto').value);
  const fecha = document.getElementById('oblFecha').value;

  if (!nombre) { if (window.toast) toast.error('Falta el nombre', 'Describe la obligación'); return; }
  if (!monto || monto <= 0) { if (window.toast) toast.error('Monto inválido', 'Ingresa un monto mayor a 0'); return; }
  if (!fecha) { if (window.toast) toast.error('Falta la fecha', 'Selecciona la fecha de vencimiento'); return; }

  const { error } = await supabaseClient.from('negocio_obligaciones').insert({
    user_id: userId, nombre, monto, fecha_vencimiento: fecha, estado: 'pendiente'
  });
  if (error) { if (window.toast) toast.error('Error', error.message); return; }

  await crearNotificacion(userId, '📌 Obligación registrada', nombre + ' por ' + formatearDinero(monto) + ', vence el ' + fecha + '.', 'info');
  if (window.toast) toast.success('Obligación guardada', nombre);
  renderFlowBusiness('obligaciones');
}

async function pagarObligacionBiz(id) {
  const userId = localStorage.getItem('user_id');
  const { data: obl } = await supabaseClient.from('negocio_obligaciones').select('*').eq('id', id).eq('user_id', userId).single();
  if (!obl) { if (window.toast) toast.error('No encontrada', 'La obligación no existe'); return; }

  const { error } = await supabaseClient.from('negocio_obligaciones').update({ estado: 'pagada' }).eq('id', id).eq('user_id', userId);
  if (error) { if (window.toast) toast.error('Error', error.message); return; }

  // Opcional: registrarla también como gasto del negocio
  if (confirm('¿Quieres registrar este pago también como gasto del negocio?')) {
    const { error: errorMovimiento } = await supabaseClient.from('negocio_movimientos').insert({
      user_id: userId, tipo: 'gasto', monto: Number(obl.monto), categoria: 'Obligaciones',
      descripcion: obl.nombre, fecha: formatoFechaISO(new Date())
    });
    if (errorMovimiento && window.toast) toast.warning('Obligación pagada, gasto no registrado', errorMovimiento.message);
  }

  reproducirSonido();
  if (window.toast) toast.success('Obligación pagada', obl.nombre);
  renderFlowBusiness('obligaciones');
}

async function eliminarObligacionBiz(id) {
  if (!confirm('¿Eliminar esta obligación?')) return;
  const userId = localStorage.getItem('user_id');
  const { error } = await supabaseClient.from('negocio_obligaciones').delete().eq('id', id).eq('user_id', userId);
  if (error) { if (window.toast) toast.error('Error', error.message); return; }
  if (window.toast) toast.success('Obligación eliminada', 'Se quitó de la lista');
  renderFlowBusiness('obligaciones');
}

async function crearEmpresa() {
  const userId = localStorage.getItem('user_id');
  const nombre = document.getElementById('empNombre').value.trim();
  const nit = document.getElementById('empNit').value.trim();
  const categoria = document.getElementById('empCategoria').value;
  if (!nombre) { if (window.toast) toast.error('Falta nombre', 'Escribe el nombre del negocio'); return; }
  if (!nit) { if (window.toast) toast.error('Falta NIT', 'El NIT es obligatorio'); return; }
  const { error } = await supabaseClient.from('cuentas_empresariales').insert({ user_id: userId, nombre_negocio: nombre, nit, categoria, saldo: 0 });
  if (error) { if (window.toast) toast.error('No se pudo crear la cuenta', error.message); return; }
  reproducirSonido();
  if (window.toast) toast.success('Cuenta empresarial creada', nombre);
  renderFlowBusiness('cuentas');
}
// ============ NEXUSANALYTICS ============

async function renderFlowAnalytics() {
  const userId = localStorage.getItem('user_id');
  const { data: movs } = await supabaseClient.from('movimientos').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(200);

  let ingresos = 0, egresos = 0;
  if (movs) movs.forEach(m => { if (m.tipo === 'ingreso') ingresos += Number(m.monto); else egresos += Number(m.monto); });
  const balance = ingresos - egresos;

  let html = '<div class="dash-grid-2col">' +
    '<div class="widget-metric"><div class="widget-icon green">📈</div><div class="widget-info"><div class="label">Ingresos</div><div class="value text-green">' + formatearDinero(ingresos) + '</div></div></div>' +
    '<div class="widget-metric"><div class="widget-icon red">📉</div><div class="widget-info"><div class="label">Egresos</div><div class="value text-red">' + formatearDinero(egresos) + '</div></div></div>' +
    '<div class="widget-metric"><div class="widget-icon blue">💵</div><div class="widget-info"><div class="label">Balance</div><div class="value">' + formatearDinero(balance) + '</div></div></div>' +
    '<div class="widget-metric"><div class="widget-icon yellow">📊</div><div class="widget-info"><div class="label">Movimientos</div><div class="value">' + (movs ? movs.length : 0) + '</div></div></div></div>';

  html += '<div class="app-section"><div class="app-section-title">Historial completo</div>';

  if (movs && movs.length > 0) {
    html += '<div class="table-wrap"><table class="app-table"><thead><tr><th>Fecha</th><th>Tipo</th><th>Descripcion</th><th style="text-align:right;">Monto</th></tr></thead><tbody>';
    movs.slice(0, 30).forEach(m => {
      const signo = m.tipo === 'ingreso' ? '+' : '-';
      const clase = m.tipo === 'ingreso' ? 'text-green' : 'text-red';
      html += '<tr><td>' + formatearFechaCorta(m.created_at) + '</td><td>' + (m.tipo === 'ingreso' ? '🟢' : '🔴') + '</td><td>' + m.descripcion + '</td><td class="' + clase + '" style="text-align:right;">' + signo + formatearDinero(m.monto) + '</td></tr>';
    });
    html += '</tbody></table></div>';
  } else {
    html += '<p style="color:var(--text-light);">No hay movimientos.</p>';
  }

  html += '</div>';
  document.getElementById('pageContent').innerHTML = html;
}

// ============ FINNEX ACTIVOS CIRCULARES (ECONOMÍA CIRCULAR) ============

async function renderActivosCirculares() {
  const equipos = [
    { id: 1, nombre: 'Computador de Escritorio Core i5', estado: 'Reacondicionado', precio: 1200000, tipo: 'Venta', icono: '💻' },
    { id: 2, nombre: 'Impresora Multifuncional Láser', estado: 'Usado - Excelente', precio: 450000, tipo: 'Venta', icono: '🖨️' },
    { id: 3, nombre: 'Máquina de Coser Industrial', estado: 'Reacondicionada', precio: 150000, tipo: 'Alquiler (mes)', icono: '🧵' },
    { id: 4, nombre: 'Taladro Percutor Profesional', estado: 'Usado - Bueno', precio: 80000, tipo: 'Alquiler (semana)', icono: '🛠️' }
  ];

  let html = `
    <div class="app-section" style="background: linear-gradient(135deg, #ECFDF5 0%, #EFF6FF 100%); border: 2px solid #10B981;">
      <div style="display: flex; align-items: flex-start; gap: 16px;">
        <div style="width: 48px; height: 48px; border-radius: 50%; background: linear-gradient(135deg, #10B981, #2563EB); display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0;">♻️</div>
        <div>
          <div style="font-size: 18px; font-weight: 800; color: var(--dark); margin-bottom: 4px;">FINNEX Activos Circulares</div>
          <div style="font-size: 14px; color: var(--text-light);">Accede a equipos productivos mediante reutilización, reacondicionamiento o alquiler. Una alternativa sostenible para tu negocio.</div>
        </div>
      </div>
    </div>

    <div class="app-tabs">
      <button class="app-tab active" data-tab="catalogo">Catálogo</button>
      <button class="app-tab" data-tab="mis-solicitudes">Mis Solicitudes</button>
    </div>

    <div class="app-tab-content active" id="tab-catalogo">
      <div class="cajitas-grid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: 16px;">
  `;

  equipos.forEach(eq => {
    html += `
      <div class="cajita-card" style="background:var(--bg-card); border:1px solid var(--border); border-radius:16px; padding:20px;">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:16px;">
          <div style="font-size:32px;">${eq.icono}</div>
          <div>
            <div style="font-size:16px; font-weight:700; color:var(--dark);">${eq.nombre}</div>
            <div style="font-size:12px; color:#10B981; font-weight:600;">${eq.estado}</div>
          </div>
        </div>
        <div style="font-size:24px; font-weight:800; color:var(--dark); margin-bottom:4px;">${formatearDinero(eq.precio)}</div>
        <div style="font-size:13px; color:var(--text-light); margin-bottom:16px;">Modalidad: ${eq.tipo}</div>
        <button class="btn-primary" style="width:100%; justify-content:center;" onclick="solicitarActivo(${eq.id}, '${eq.nombre}', ${eq.precio}, '${eq.tipo}')">Solicitar</button>
      </div>
    `;
  });

  html += `
      </div>
    </div>
    <div class="app-tab-content" id="tab-mis-solicitudes">
      <div class="app-section"><p style="color:var(--text-light);">Aún no has solicitado activos circulares.</p></div>
    </div>
  `;

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();
}

async function solicitarActivo(id, nombre, precio, tipo) {
  if (!confirm(`¿Deseas solicitar el activo: ${nombre} por ${formatearDinero(precio)} (${tipo})?`)) return;

  if (window.toast) toast.info('Procesando...', 'Registrando tu solicitud de activo circular');

  const userId = localStorage.getItem('user_id');

  await supabaseClient.from('movimientos').insert({
    user_id: userId,
    tipo: 'egreso',
    monto: tipo.includes('Alquiler') ? precio : 0,
    descripcion: `Solicitud Activo Circular: ${nombre} (${tipo})`
  });

  await crearNotificacion(userId, '♻️ Solicitud Recibida', 'Tu solicitud para ' + nombre + ' está en revisión.', 'success');

  reproducirSonido();
  if (window.toast) toast.success('¡Solicitud Exitosa!', 'Pronto un asesor te contactará para coordinar la entrega.');

  navegarA('dashboard');
}

// ============ POLÍTICA DE CRÉDITO - PERSONAS NATURALES ============
// Lógica tipo banco para crédito de consumo / libre inversión (Colombia):
//  1. Reglas de exclusión: identidad verificada (KYC), ingreso mínimo, antigüedad, mora vigente.
//  2. Score de riesgo del cliente (0-1000) -> categoría A/B/C -> tasa E.A. (siempre por debajo de la usura).
//  3. Capacidad de pago: cuotas totales (nueva + obligaciones) <= 40% de los ingresos.
//  4. Cuota fija con sistema francés (amortización) + seguro de vida deudores.
//  5. Si pide más de lo que puede pagar -> contraoferta por el monto máximo aprobable.
// Los emprendedores NO usan este motor: conservan su lógica propia (Familia NEXAR).
const POLITICA_NATURAL = {
  SMMLV: 1750905,              // Salario mínimo 2026 (Decreto 1469 de 2025)
  TASA_USURA_EA: 28.59,        // Usura consumo y ordinario, octubre 2026 (Superfinanciera). CAMBIA CADA MES: actualizar
  MARGEN_USURA: 0.5,           // Puntos porcentuales por debajo de la usura (nunca se cobra el tope)
  INGRESO_MINIMO_SMMLV: 1,     // Ingreso mínimo para aplicar
  MONTO_MIN: 500000,
  MONTO_MAX: 30000000,
  LIMITE_ENDEUDAMIENTO: 0.40,  // (cuotas actuales + cuota nueva) / ingresos
  SEGURO_VIDA_MENSUAL: 0.0005, // 0,05% mensual sobre el monto desembolsado (seguro de vida deudores)
  SCORE_MINIMO: 500,
  CATEGORIAS: [                // Tasa E.A. por categoría de riesgo
    { nombre: 'A', scoreMin: 800, tasaEA: 21.5 },
    { nombre: 'B', scoreMin: 650, tasaEA: 24.5 },
    { nombre: 'C', scoreMin: 500, tasaEA: 27.5 }
  ]
};

// Contexto interno del cliente (se carga en renderCreditos)
let creditoCtx = { verificado: false, obligacionesInternas: 0, creditosPagados: 0 };

function formatearPesos(valor) {
  return '$' + Math.round(Number(valor) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function tasaMensualDesdeEA(tasaEA) {
  return Math.pow(1 + tasaEA / 100, 1 / 12) - 1;
}

// Cuota fija mensual del sistema francés (sin seguro)
function cuotaFrancesa(monto, tasaMensual, n) {
  if (!n) return 0;
  if (tasaMensual === 0) return monto / n;
  return monto * tasaMensual / (1 - Math.pow(1 + tasaMensual, -n));
}

function tasaAplicablePorCategoria(cat) {
  const P = POLITICA_NATURAL;
  return Math.min(cat.tasaEA, P.TASA_USURA_EA - P.MARGEN_USURA);
}

function formatoFechaISO(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// Tabla de amortización (sistema francés + seguro fijo mensual)
function generarPlanAmortizacion(monto, tasaMensual, n, seguroMensual) {
  const plan = [];
  let saldo = monto;
  const cuotaBase = Math.round(cuotaFrancesa(monto, tasaMensual, n));
  const hoy = new Date();
  const dia = Math.min(hoy.getDate(), 28);
  for (let k = 1; k <= n; k++) {
    const intereses = Math.round(saldo * tasaMensual);
    let capital = cuotaBase - intereses;
    if (k === n) capital = saldo; // la última cuota cierra el saldo exacto
    saldo -= capital;
    plan.push({
      numero: k,
      fecha_vencimiento: formatoFechaISO(new Date(hoy.getFullYear(), hoy.getMonth() + k, dia)),
      capital: capital,
      intereses: intereses,
      seguro: seguroMensual,
      valor: capital + intereses + seguroMensual
    });
  }
  return plan;
}

// Score de riesgo del cliente (0-1000). No depende del monto pedido: el monto se evalúa en la capacidad de pago.
function calcularScoreNatural(p) {
  const P = POLITICA_NATURAL;

  // 1. Historial crediticio (máx. 400)
  let historial = { 'Al dia': 400, 'Sin historial': 250, 'Mora ocasional resuelta': 120, 'Mora vigente': 0 }[p.historial];
  if (historial === undefined) historial = 250;
  if (p.historial === 'Sin historial') historial = Math.min(400, historial + Math.min(3, p.creditosPagados || 0) * 50);

  // 2. Estabilidad laboral (máx. 250), ajustada por antigüedad
  const baseEstab = { 'Indefinido': 250, 'Pensionado': 240, 'Fijo': 170, 'Independiente': 150 }[p.vinculacion];
  let factor = 1;
  if (p.vinculacion !== 'Pensionado') factor = p.antiguedadMeses >= 24 ? 1 : (p.antiguedadMeses >= 12 ? 0.8 : 0.6);
  const estabilidad = Math.round((baseEstab === undefined ? 150 : baseEstab) * factor);

  // 3. Nivel de ingresos en SMMLV (máx. 150)
  const smmlvs = p.ingresos / P.SMMLV;
  const ingresos = smmlvs >= 6 ? 150 : smmlvs >= 4 ? 120 : smmlvs >= 2 ? 80 : smmlvs >= 1 ? 40 : 0;

  // 4. Endeudamiento actual, antes del nuevo crédito (máx. 200)
  const endeudamientoActual = p.ingresos > 0 ? p.obligaciones / p.ingresos : 1;
  const endeudamiento = endeudamientoActual <= 0.10 ? 200 : endeudamientoActual <= 0.20 ? 160 : endeudamientoActual <= 0.30 ? 100 : endeudamientoActual <= 0.40 ? 40 : 0;

  return {
    score: historial + estabilidad + ingresos + endeudamiento,
    detalle: { historial, estabilidad, ingresos, endeudamiento },
    endeudamientoActual
  };
}

// Evaluación completa de la solicitud (función pura: no toca la base de datos ni el DOM)
function evaluarCreditoNatural(p) {
  const P = POLITICA_NATURAL;
  const motivos = [];
  const obligaciones = (p.obligacionesDeclaradas || 0) + (p.obligacionesInternas || 0);
  const n = p.plazoMeses;

  const r = {
    decision: 'RECHAZADO', contraoferta: false, motivos: motivos,
    score: 0, categoria: null, tasaEA: null, tasaMensual: null, plazoMeses: n,
    monto_aprobado: 0, montoMaximo: 0, cuotaMaxima: 0,
    cuotaPedida: 0, cuotaBase: 0, seguro: 0, cuotaTotal: 0, totalPagar: 0, totalIntereses: 0,
    endeudamientoPost: null, obligaciones: obligaciones
  };

  // --- Reglas de exclusión ---
  if (!p.verificado) motivos.push('Debes verificar tu identidad (KYC) en el menú Verificación antes de solicitar un crédito.');
  if (p.ingresos < P.INGRESO_MINIMO_SMMLV * P.SMMLV) {
    motivos.push('Tus ingresos mensuales deben ser de al menos ' + P.INGRESO_MINIMO_SMMLV + ' SMMLV (' + formatearPesos(P.INGRESO_MINIMO_SMMLV * P.SMMLV) + ').');
  }
  const antiguedadMinima = p.vinculacion === 'Independiente' ? 12 : (p.vinculacion === 'Pensionado' ? 0 : 6);
  if (p.antiguedadMeses < antiguedadMinima) {
    motivos.push('Necesitas al menos ' + antiguedadMinima + ' meses de antigüedad en tu actividad actual.');
  }
  if (p.historial === 'Mora vigente') motivos.push('Tienes obligaciones en mora. Ponte al día para poder aplicar.');
  if (p.monto < P.MONTO_MIN) motivos.push('El monto mínimo es ' + formatearPesos(P.MONTO_MIN) + '.');
  if (p.monto > P.MONTO_MAX) motivos.push('El monto máximo por solicitud es ' + formatearPesos(P.MONTO_MAX) + '.');

  // --- Score y categoría ---
  const sc = calcularScoreNatural({ ingresos: p.ingresos, obligaciones: obligaciones, historial: p.historial, vinculacion: p.vinculacion, antiguedadMeses: p.antiguedadMeses, creditosPagados: p.creditosPagados });
  r.score = sc.score;
  const cat = P.CATEGORIAS.find(c => sc.score >= c.scoreMin) || null;
  if (!cat) motivos.push('Tu perfil de riesgo (score ' + sc.score + ') no alcanza el mínimo de ' + P.SCORE_MINIMO + ' puntos.');
  const catRef = cat || P.CATEGORIAS[P.CATEGORIAS.length - 1];
  r.categoria = cat ? cat.nombre : null;
  r.tasaEA = tasaAplicablePorCategoria(catRef);
  r.tasaMensual = tasaMensualDesdeEA(r.tasaEA);

  // --- Capacidad de pago ---
  const factorCuota = cuotaFrancesa(1, r.tasaMensual, n) + P.SEGURO_VIDA_MENSUAL; // cuota total por cada peso prestado
  r.cuotaPedida = Math.round(p.monto * factorCuota);
  const cuotaMaxima = Math.max(0, p.ingresos * P.LIMITE_ENDEUDAMIENTO - obligaciones);
  r.cuotaMaxima = Math.round(cuotaMaxima);
  r.montoMaximo = Math.max(0, Math.min(P.MONTO_MAX, Math.floor(cuotaMaxima / factorCuota / 10000) * 10000));
  r.endeudamientoPost = p.ingresos > 0 ? (obligaciones + r.cuotaPedida) / p.ingresos : null;

  if (motivos.length === 0) {
    if (p.monto <= r.montoMaximo) {
      r.monto_aprobado = p.monto;
    } else if (r.montoMaximo >= P.MONTO_MIN) {
      r.monto_aprobado = r.montoMaximo;
      r.contraoferta = true;
    } else {
      motivos.push('Tus ingresos no alcanzan para asumir una nueva cuota: tus obligaciones ya usan ' + Math.round((obligaciones / p.ingresos) * 100) + '% de tus ingresos y el límite de endeudamiento es ' + Math.round(P.LIMITE_ENDEUDAMIENTO * 100) + '%.');
    }
  }
  if (motivos.length > 0) return r;

  // --- Condiciones finales del crédito aprobado ---
  const monto = r.monto_aprobado;
  r.cuotaBase = Math.round(monto * cuotaFrancesa(1, r.tasaMensual, n));
  r.seguro = Math.round(monto * P.SEGURO_VIDA_MENSUAL);
  r.cuotaTotal = r.cuotaBase + r.seguro;
  r.totalPagar = r.cuotaTotal * n;
  r.totalIntereses = Math.max(0, r.cuotaBase * n - monto);
  r.endeudamientoPost = (obligaciones + r.cuotaTotal) / p.ingresos;
  r.decision = 'APROBADO';
  return r;
}

function leerFormularioNatural() {
  const el = id => document.getElementById(id);
  if (!el('credMonto') || !el('credVinculacion')) return null;
  const num = id => parseFloat(el(id).value) || 0;
  return {
    ingresos: num('credIngresos'),
    obligacionesDeclaradas: num('credObligaciones'),
    obligacionesInternas: creditoCtx.obligacionesInternas,
    creditosPagados: creditoCtx.creditosPagados,
    verificado: creditoCtx.verificado,
    vinculacion: el('credVinculacion').value,
    antiguedadMeses: num('credAntiguedad'),
    historial: el('credHistorialNat').value,
    monto: num('credMonto'),
    plazoMeses: parseInt(el('credPlazo').value) || 12
  };
}

// Panel de preaprobación en vivo (transparencia de costos antes de solicitar)
function previsualizarCreditoNatural() {
  const box = document.getElementById('preapNatural');
  const p = leerFormularioNatural();
  if (!box || !p) return;
  const ev = evaluarCreditoNatural(p);
  const P = POLITICA_NATURAL;

  let clase, titulo;
  if (ev.decision === 'APROBADO' && !ev.contraoferta) {
    clase = 'alert-success'; titulo = '🟢 Preaprobado: la cuota cabe en tu presupuesto';
  } else if (ev.decision === 'APROBADO') {
    clase = 'alert-warning'; titulo = '🟡 Podemos aprobarte hasta ' + formatearPesos(ev.montoMaximo) + ' con tu capacidad de pago';
  } else {
    clase = 'alert-error'; titulo = '🔴 Con estos datos no podríamos aprobar el crédito';
  }

  const cuotaMostrada = ev.decision === 'APROBADO' ? ev.cuotaTotal : ev.cuotaPedida;
  const celda = (label, valor) => '<div><div style="font-size:12px;color:var(--text-light);">' + label + '</div><div style="font-weight:700;color:var(--text);">' + valor + '</div></div>';

  let html = '<div class="alert ' + clase + '" style="display:block;"><div style="font-weight:700;margin-bottom:8px;">' + titulo + '</div>';
  if (ev.motivos.length > 0) {
    html += '<ul style="margin:0 0 8px 18px;font-size:13px;">' + ev.motivos.map(m => '<li>' + m + '</li>').join('') + '</ul>';
  }
  html += lineaObligaciones(ev) + '<div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));gap:10px;margin-top:8px;">' +
    celda('Cuota mensual (incluye seguro)', formatearPesos(cuotaMostrada)) +
    celda('Tasa', ev.tasaEA.toFixed(2).replace('.', ',') + '% E.A. (' + (ev.tasaMensual * 100).toFixed(2).replace('.', ',') + '% mensual)') +
    celda('Plazo', ev.plazoMeses + ' cuotas mensuales') +
    celda('Total a pagar', ev.decision === 'APROBADO' ? formatearPesos(ev.totalPagar) : formatearPesos(ev.cuotaPedida * ev.plazoMeses)) +
    celda('Endeudamiento con este crédito', ev.endeudamientoPost === null ? '-' : Math.round(ev.endeudamientoPost * 100) + '% (límite ' + Math.round(P.LIMITE_ENDEUDAMIENTO * 100) + '%)') +
    celda('Categoría de riesgo / Score', (ev.categoria || 'No aplica') + ' / ' + ev.score) +
    '</div>' +
    '<div style="font-size:11px;color:var(--text-light);margin-top:10px;">Tasa máxima legal (usura) vigente: ' + P.TASA_USURA_EA.toFixed(2).replace('.', ',') + '% E.A. (Superfinanciera, octubre 2026). La tasa que te ofrecemos siempre está por debajo. El seguro de vida deudores (' + (P.SEGURO_VIDA_MENSUAL * 100).toFixed(2).replace('.', ',') + '% mensual) está incluido en la cuota.</div></div>';
  box.innerHTML = html;
}

async function solicitarCreditoNatural() {
  const p = leerFormularioNatural();
  if (!p) return;
  const userId = localStorage.getItem('user_id');
  const tipo = document.getElementById('credTipo').value;

  if (!document.getElementById('credAutorizacion').checked) {
    if (window.toast) toast.error('Falta autorización', 'Debes autorizar la consulta en centrales de riesgo y el tratamiento de datos');
    return;
  }

  if (window.toast) toast.info('Analizando...', 'Evaluando tu perfil y tu capacidad de pago');
  await new Promise(r => setTimeout(r, 1200));

  const ev = evaluarCreditoNatural(p);
  return procesarResultadoCredito(p, ev, tipo, previsualizarCreditoNatural, 'preapNatural');
}

// Rechazo, contraoferta o aprobación con desembolso. Lo usan personas naturales y emprendedores.
async function procesarResultadoCredito(p, ev, tipo, repintar, idPanel) {
  const userId = localStorage.getItem('user_id');
  const plazoDias = p.plazoMeses * 30;

  // --- Rechazo: se registra la solicitud y se explica el motivo ---
  if (ev.decision === 'RECHAZADO') {
    const { error: errRech } = await supabaseClient.from('solicitudes').insert({
      user_id: userId, monto_solicitado: p.monto, plazo_dias: plazoDias, tipo_negocio: tipo,
      ingresos_mensuales: p.ingresos, score: ev.score, decision: 'RECHAZADO',
      monto_aprobado: 0, tasa_sugerida: ev.tasaEA
    });
    if (errRech) console.error('No se pudo registrar la solicitud rechazada:', errRech.message);
    await crearNotificacion(userId, '❌ Solicitud de crédito no aprobada', ev.motivos[0] || 'No cumples la política de crédito.', 'warning');
    repintar();
    const box = document.getElementById(idPanel);
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (window.toast) toast.error('Solicitud no aprobada', ev.motivos[0] || 'No cumples la política de crédito');
    return;
  }

  // --- Contraoferta: el cliente debe aceptar el monto ajustado ---
  if (ev.contraoferta) {
    const acepta = confirm(
      'Con tus ingresos y obligaciones, el monto máximo que podemos aprobarte es ' + formatearPesos(ev.monto_aprobado) + ' (pediste ' + formatearPesos(p.monto) + ').\n\n' +
      'Cuota mensual: ' + formatearPesos(ev.cuotaTotal) + ' x ' + ev.plazoMeses + ' meses\n' +
      'Tasa: ' + ev.tasaEA.toFixed(2).replace('.', ',') + '% E.A.\n\n¿Deseas continuar con este monto?'
    );
    if (!acepta) {
      if (window.toast) toast.info('Solicitud cancelada', 'Puedes ajustar el monto o el plazo y volver a intentarlo');
      return;
    }
  }

  // --- Aprobado: plan de pagos real (sistema francés) ---
  const plan = generarPlanAmortizacion(ev.monto_aprobado, ev.tasaMensual, ev.plazoMeses, ev.seguro);
  const totalPagar = plan.reduce((a, c) => a + c.valor, 0);
  const totalIntereses = plan.reduce((a, c) => a + c.intereses, 0);
  const valorCuota = plan[0].valor;

  // 1. Solicitud
  const { data: solicitud, error: errSol } = await supabaseClient.from('solicitudes').insert({
    user_id: userId, monto_solicitado: p.monto, plazo_dias: plazoDias, tipo_negocio: tipo,
    ingresos_mensuales: p.ingresos, score: ev.score, decision: 'APROBADO',
    monto_aprobado: ev.monto_aprobado, tasa_sugerida: ev.tasaEA
  }).select().single();
  if (errSol) { if (window.toast) toast.error('Error en solicitud', errSol.message); return; }

  // 2. Crédito
  const { data: credito, error: errCred } = await supabaseClient.from('creditos').insert({
    user_id: userId, solicitud_id: solicitud.id, monto_aprobado: ev.monto_aprobado,
    tasa_anual: ev.tasaEA, plazo_dias: plazoDias, num_cuotas: ev.plazoMeses,
    valor_cuota: valorCuota, total_intereses: totalIntereses, total_pagar: totalPagar,
    saldo_pendiente: totalPagar, estado: 'activo', cuotas_pagadas: 0
  }).select().single();
  if (errCred) { if (window.toast) toast.error('Error en crédito', errCred.message); return; }

  // 3. Plan de pagos (tabla 'cuotas'; si la tabla no existe el contrato calcula el plan al generarse)
  const filasCuotas = plan.map(c => ({
    credito_id: credito.id, numero: c.numero, fecha_vencimiento: c.fecha_vencimiento,
    valor: c.valor, capital: c.capital, intereses: c.intereses
  }));
  const { error: errPlan } = await supabaseClient.from('cuotas').insert(filasCuotas);
  if (errPlan) console.warn('No se pudo guardar el plan de pagos en la tabla cuotas:', errPlan.message);

  // 4. Desembolso (si falla se revierte el crédito)
  const { data: desembolso, error: errDes } = await supabaseClient.rpc('recargar_saldo', { p_monto: ev.monto_aprobado });
  if (errDes || (desembolso && desembolso.success === false)) {
    await supabaseClient.from('creditos').delete().eq('id', credito.id);
    if (window.toast) toast.error('Error en el desembolso', (errDes && errDes.message) || (desembolso && desembolso.message) || 'No se pudo desembolsar el crédito');
    return;
  }

  // 5. Movimiento y notificación
  await supabaseClient.from('movimientos').insert({
    user_id: userId, tipo: 'ingreso', monto: ev.monto_aprobado, descripcion: 'Desembolso: ' + tipo
  });
  await crearNotificacion(userId, '💸 Crédito Desembolsado',
    'Se consignaron ' + formatearPesos(ev.monto_aprobado) + '. Pagarás ' + ev.plazoMeses + ' cuotas de ' + formatearPesos(valorCuota) + ' a ' + ev.tasaEA.toFixed(2).replace('.', ',') + '% E.A.', 'success');

  reproducirSonido();
  if (window.toast) toast.success('¡Crédito Aprobado!', 'El dinero ya está en tu cuenta');
  navegarA('dashboard');
}

// Muestra cuánto pesan las deudas actuales en la evaluación (así se entiende por qué se aprueba o se rechaza)
function lineaObligaciones(ev) {
  if (!ev.obligaciones) return '';
  const internas = creditoCtx.obligacionesInternas || 0;
  return '<div style="font-size:13px;margin:6px 0;">Cuotas mensuales que ya tienes: <b>' + formatearPesos(ev.obligaciones) + '</b>' +
    (internas > 0 ? ' (incluye ' + formatearPesos(internas) + ' de tus créditos activos en FINNEX)' : '') + '.</div>';
}

// ============ POLÍTICA DE CRÉDITO - EMPRENDEDORES (FAMILIA NEXAR) ============
// Misma lógica de evaluación que personas naturales, adaptada a cada producto:
//  1. Reglas de exclusión: identidad verificada (KYC), ingreso mínimo, antigüedad del negocio, mora vigente,
//     monto y plazo permitidos para el producto elegido.
//  2. Score de riesgo (0-1000) -> categoría A/B/C -> tasa E.A. del producto.
//  3. Capacidad de pago: (cuotas actuales + cuota nueva) <= límite del producto sobre los ingresos del negocio.
//  4. Cuota fija (sistema francés) + seguro. Si pide más de lo que puede pagar -> contraoferta.
// Los montos, plazos, tasas y límites son parámetros de referencia del portafolio FINNEX: ajústalos aquí.
const POLITICA_EMPRENDEDOR = {
  INGRESO_MINIMO_SMMLV: 1,
  SEGURO_VIDA_MENSUAL: 0.0005,
  SCORE_MINIMO: 500,
  CATEGORIAS: [
    { nombre: 'A', scoreMin: 800 },
    { nombre: 'B', scoreMin: 650 },
    { nombre: 'C', scoreMin: 500 }
  ],
  PRODUCTOS: {
    'Microcrédito Productivo': {
      desc: 'Para insumos, herramientas, adecuación del local o inventario.',
      montoMin: 300000, montoMax: 10000000, plazos: [3, 6, 12, 18, 24],
      antiguedadMin: 6, limite: 0.35, tasas: { A: 28, B: 36, C: 44 }
    },
    'Crédito Pequeños Negocios': {
      desc: 'Capital de trabajo para hacer crecer tu negocio.',
      montoMin: 2000000, montoMax: 50000000, plazos: [6, 12, 24, 36, 48],
      antiguedadMin: 12, limite: 0.35, tasas: { A: 24, B: 27, C: 30 }
    },
    'Leasing Productivo': {
      desc: 'Usa equipos, herramientas o maquinaria sin comprarlos de inmediato.',
      montoMin: 3000000, montoMax: 60000000, plazos: [12, 24, 36, 48, 60],
      antiguedadMin: 12, limite: 0.40, tasas: { A: 18.57, B: 23, C: 28 }
    },
    'Factoring Digital': {
      desc: 'Liquidez inmediata por tus facturas por cobrar (30, 60 o 90 días).',
      montoMin: 3000000, montoMax: 30000000, plazos: [1, 2, 3],
      antiguedadMin: 6, limite: 0.80, tasas: { A: 22, B: 23, C: 24 }
    }
  }
};

function productoEmprendedor(nombre) {
  return POLITICA_EMPRENDEDOR.PRODUCTOS[nombre] || null;
}

// Score de riesgo del negocio (0-1000). El monto pedido se evalúa aparte, en la capacidad de pago.
function calcularScoreEmprendedor(p) {
  const P = POLITICA_NATURAL; // el SMMLV vive en la política de naturales

  // 1. Historial crediticio (máx. 400). Se toma lo mejor entre lo declarado y lo que FINNEX ya conoce.
  const declarados = { 'Sin historial': 0, '1 credito pagado': 1, '2-3 creditos pagados': 2, 'Mas de 3 creditos': 4 }[p.historial] || 0;
  const pagados = Math.max(declarados, p.creditosPagados || 0);
  let historial;
  if (p.historial === 'Mora vigente') historial = 0;
  else if (p.historial === 'Mora ocasional resuelta') historial = 120;
  else historial = pagados >= 4 ? 400 : pagados >= 2 ? 360 : pagados >= 1 ? 300 : 220;

  // 2. Antigüedad del negocio (máx. 250)
  const m = p.mesesNegocio;
  const antiguedad = m >= 36 ? 250 : m >= 24 ? 210 : m >= 12 ? 160 : m >= 6 ? 100 : 40;

  // 3. Nivel de ingresos del negocio en SMMLV (máx. 150)
  const smmlvs = p.ingresos / P.SMMLV;
  const ingresos = smmlvs >= 6 ? 150 : smmlvs >= 4 ? 120 : smmlvs >= 2 ? 80 : smmlvs >= 1 ? 40 : 0;

  // 4. Endeudamiento actual, antes del nuevo crédito (máx. 200)
  const ratio = p.ingresos > 0 ? p.obligaciones / p.ingresos : 1;
  const endeudamiento = ratio <= 0.10 ? 200 : ratio <= 0.20 ? 160 : ratio <= 0.30 ? 100 : ratio <= 0.40 ? 40 : 0;

  return { score: historial + antiguedad + ingresos + endeudamiento };
}

// Evaluación completa (función pura: no toca la base de datos ni el DOM). Devuelve la misma forma que evaluarCreditoNatural.
function evaluarCreditoEmprendedor(p) {
  const P = POLITICA_EMPRENDEDOR;
  const SMMLV = POLITICA_NATURAL.SMMLV;
  const prod = productoEmprendedor(p.producto);
  const motivos = [];
  const obligaciones = (p.obligacionesDeclaradas || 0) + (p.obligacionesInternas || 0);
  const n = p.plazoMeses;

  const r = {
    decision: 'RECHAZADO', contraoferta: false, motivos: motivos,
    score: 0, categoria: null, tasaEA: 0, tasaMensual: 0, plazoMeses: n,
    monto_aprobado: 0, montoMaximo: 0, cuotaMaxima: 0,
    cuotaPedida: 0, cuotaBase: 0, seguro: 0, cuotaTotal: 0, totalPagar: 0, totalIntereses: 0,
    endeudamientoPost: null, obligaciones: obligaciones, limite: prod ? prod.limite : 0
  };
  if (!prod) { motivos.push('Selecciona un producto válido.'); return r; }

  // --- Reglas de exclusión ---
  if (!p.verificado) motivos.push('Debes verificar tu identidad (KYC) en el menú Verificación antes de solicitar un crédito.');
  if (p.ingresos < P.INGRESO_MINIMO_SMMLV * SMMLV) {
    motivos.push('Los ingresos mensuales de tu negocio deben ser de al menos ' + P.INGRESO_MINIMO_SMMLV + ' SMMLV (' + formatearPesos(P.INGRESO_MINIMO_SMMLV * SMMLV) + ').');
  }
  if (p.mesesNegocio < prod.antiguedadMin) {
    motivos.push('Para ' + p.producto + ' tu negocio debe tener al menos ' + prod.antiguedadMin + ' meses de funcionamiento.');
  }
  if (p.historial === 'Mora vigente') motivos.push('Tienes obligaciones en mora. Ponte al día para poder aplicar.');
  if (p.monto < prod.montoMin) motivos.push('El monto mínimo para ' + p.producto + ' es ' + formatearPesos(prod.montoMin) + '.');
  if (p.monto > prod.montoMax) motivos.push('El monto máximo para ' + p.producto + ' es ' + formatearPesos(prod.montoMax) + '.');
  if (prod.plazos.indexOf(n) === -1) motivos.push('El plazo para ' + p.producto + ' debe ser de ' + prod.plazos.join(', ') + ' meses.');

  // --- Score y categoría ---
  const sc = calcularScoreEmprendedor({ ingresos: p.ingresos, obligaciones: obligaciones, historial: p.historial, mesesNegocio: p.mesesNegocio, creditosPagados: p.creditosPagados });
  r.score = sc.score;
  const cat = P.CATEGORIAS.find(c => sc.score >= c.scoreMin) || null;
  if (!cat) motivos.push('Tu perfil de riesgo (score ' + sc.score + ') no alcanza el mínimo de ' + P.SCORE_MINIMO + ' puntos.');
  const catRef = cat || P.CATEGORIAS[P.CATEGORIAS.length - 1];
  r.categoria = cat ? cat.nombre : null;
  r.tasaEA = prod.tasas[catRef.nombre];
  r.tasaMensual = tasaMensualDesdeEA(r.tasaEA);

  // --- Capacidad de pago ---
  const factorCuota = cuotaFrancesa(1, r.tasaMensual, n) + P.SEGURO_VIDA_MENSUAL; // cuota total por cada peso prestado
  r.cuotaPedida = Math.round(p.monto * factorCuota);
  const cuotaMaxima = Math.max(0, p.ingresos * prod.limite - obligaciones);
  r.cuotaMaxima = Math.round(cuotaMaxima);
  r.montoMaximo = factorCuota > 0 ? Math.max(0, Math.min(prod.montoMax, Math.floor(cuotaMaxima / factorCuota / 10000) * 10000)) : 0;
  r.endeudamientoPost = p.ingresos > 0 ? (obligaciones + r.cuotaPedida) / p.ingresos : null;

  if (motivos.length === 0) {
    if (p.monto <= r.montoMaximo) {
      r.monto_aprobado = p.monto;
    } else if (r.montoMaximo >= prod.montoMin) {
      r.monto_aprobado = r.montoMaximo;
      r.contraoferta = true;
    } else {
      motivos.push('Los ingresos de tu negocio no alcanzan para asumir una nueva cuota: tus obligaciones ya usan ' + Math.round((obligaciones / p.ingresos) * 100) + '% de tus ingresos y el límite para este producto es ' + Math.round(prod.limite * 100) + '%.');
    }
  }
  if (motivos.length > 0) return r;

  // --- Condiciones finales del crédito aprobado ---
  const monto = r.monto_aprobado;
  r.cuotaBase = Math.round(monto * cuotaFrancesa(1, r.tasaMensual, n));
  r.seguro = Math.round(monto * P.SEGURO_VIDA_MENSUAL);
  r.cuotaTotal = r.cuotaBase + r.seguro;
  r.totalPagar = r.cuotaTotal * n;
  r.totalIntereses = Math.max(0, r.cuotaBase * n - monto);
  r.endeudamientoPost = (obligaciones + r.cuotaTotal) / p.ingresos;
  r.decision = 'APROBADO';
  return r;
}

function leerFormularioEmprendedor() {
  const el = id => document.getElementById(id);
  if (!el('credMonto') || !el('credMeses')) return null;
  const num = id => parseFloat(el(id).value) || 0;
  return {
    producto: el('credTipo').value,
    ingresos: num('credIngresos'),
    obligacionesDeclaradas: num('credObligaciones'),
    obligacionesInternas: creditoCtx.obligacionesInternas,
    creditosPagados: creditoCtx.creditosPagados,
    verificado: creditoCtx.verificado,
    mesesNegocio: num('credMeses'),
    historial: el('credHistorial').value,
    monto: num('credMonto'),
    plazoMeses: parseInt(el('credPlazo').value) || 0
  };
}

// Al cambiar de producto: actualiza los plazos permitidos, el texto de ayuda y la preaprobación
function actualizarPlazosEmprendedor() {
  const selProd = document.getElementById('credTipo');
  const selPlazo = document.getElementById('credPlazo');
  if (!selProd || !selPlazo) return;
  const prod = productoEmprendedor(selProd.value);
  if (!prod) return;
  const actual = parseInt(selPlazo.value);
  const elegido = prod.plazos.indexOf(actual) !== -1 ? actual : prod.plazos[Math.floor(prod.plazos.length / 2)];
  selPlazo.innerHTML = prod.plazos.map(m => '<option value="' + m + '"' + (m === elegido ? ' selected' : '') + '>' + m + (m === 1 ? ' mes' : ' meses') + '</option>').join('');
  const info = document.getElementById('credProdInfo');
  if (info) info.textContent = prod.desc + ' Monto de ' + formatearPesos(prod.montoMin) + ' a ' + formatearPesos(prod.montoMax) + '. Negocio con al menos ' + prod.antiguedadMin + ' meses.';
  previsualizarCreditoEmprendedor();
}

function previsualizarCreditoEmprendedor() {
  const box = document.getElementById('preapEmprendedor');
  const p = leerFormularioEmprendedor();
  if (!box || !p) return;
  const ev = evaluarCreditoEmprendedor(p);

  let clase, titulo;
  if (ev.decision === 'APROBADO' && !ev.contraoferta) {
    clase = 'alert-success'; titulo = '🟢 Preaprobado: la cuota cabe en las finanzas de tu negocio';
  } else if (ev.decision === 'APROBADO') {
    clase = 'alert-warning'; titulo = '🟡 Podemos aprobarte hasta ' + formatearPesos(ev.montoMaximo) + ' con la capacidad de pago de tu negocio';
  } else {
    clase = 'alert-error'; titulo = '🔴 Con estos datos no podríamos aprobar el crédito';
  }

  const cuotaMostrada = ev.decision === 'APROBADO' ? ev.cuotaTotal : ev.cuotaPedida;
  const celda = (label, valor) => '<div><div style="font-size:12px;color:var(--text-light);">' + label + '</div><div style="font-weight:700;color:var(--text);">' + valor + '</div></div>';

  let html = '<div class="alert ' + clase + '" style="display:block;"><div style="font-weight:700;margin-bottom:8px;">' + titulo + '</div>';
  if (ev.motivos.length > 0) {
    html += '<ul style="margin:0 0 8px 18px;font-size:13px;">' + ev.motivos.map(m => '<li>' + m + '</li>').join('') + '</ul>';
  }
  if (ev.tasaEA) {
    html += lineaObligaciones(ev) + '<div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));gap:10px;margin-top:8px;">' +
      celda('Cuota mensual (incluye seguro)', formatearPesos(cuotaMostrada)) +
      celda('Tasa', ev.tasaEA.toFixed(2).replace('.', ',') + '% E.A. (' + (ev.tasaMensual * 100).toFixed(2).replace('.', ',') + '% mensual)') +
      celda('Plazo', ev.plazoMeses + (ev.plazoMeses === 1 ? ' cuota mensual' : ' cuotas mensuales')) +
      celda('Total a pagar', ev.decision === 'APROBADO' ? formatearPesos(ev.totalPagar) : formatearPesos(ev.cuotaPedida * ev.plazoMeses)) +
      celda('Endeudamiento con este crédito', ev.endeudamientoPost === null ? '-' : Math.round(ev.endeudamientoPost * 100) + '% (límite ' + Math.round(ev.limite * 100) + '%)') +
      celda('Categoría de riesgo / Score', (ev.categoria || 'No aplica') + ' / ' + ev.score) +
      '</div>';
  }
  html += '<div style="font-size:11px;color:var(--text-light);margin-top:10px;">Tasas y montos de referencia: la tasa depende de tu categoría de riesgo y las condiciones definitivas se informan antes de aceptar. El seguro de vida deudores (' + (POLITICA_EMPRENDEDOR.SEGURO_VIDA_MENSUAL * 100).toFixed(2).replace('.', ',') + '% mensual) está incluido en la cuota.</div></div>';
  box.innerHTML = html;
}

async function solicitarCreditoEmprendedor() {
  const p = leerFormularioEmprendedor();
  if (!p) return;

  if (!document.getElementById('credAutorizacion').checked) {
    if (window.toast) toast.error('Falta autorización', 'Debes autorizar la consulta en centrales de riesgo y el tratamiento de datos');
    return;
  }

  if (window.toast) toast.info('Analizando...', 'Evaluando tu negocio y su capacidad de pago');
  await new Promise(r => setTimeout(r, 1200));

  const ev = evaluarCreditoEmprendedor(p);
  return procesarResultadoCredito(p, ev, p.producto, previsualizarCreditoEmprendedor, 'preapEmprendedor');
}

// ---- Simulador para emprendedores (mismo motor: cuota y tasa coherentes con el crédito real) ----
function renderSimuladorEmprendedor() {
  const nombres = Object.keys(POLITICA_EMPRENDEDOR.PRODUCTOS);
  const html = `
    <div class="app-section">
      <div class="app-section-title">Simulador de Crédito Familia NEXAR</div>
      <div class="app-form-group">
        <label class="app-form-label">Producto</label>
        <select class="app-form-select" id="simProducto" onchange="ajustarSimuladorEmprendedor()">
          ${nombres.map(n => '<option value="' + n + '">' + n + '</option>').join('')}
        </select>
      </div>
      <div class="slider-container">
        <label class="app-form-label">Monto a solicitar: <span id="lblMonto" style="color:var(--primary); font-size:18px;"></span></label>
        <input type="range" class="slider" id="simMonto" oninput="calcularSimulacion()">
      </div>
      <div class="app-form-group">
        <label class="app-form-label">Plazo (meses)</label>
        <select class="app-form-select" id="simPlazo" onchange="calcularSimulacion()"></select>
      </div>
      <div class="app-form-group">
        <label class="app-form-label">Ingresos mensuales de tu negocio (COP)</label>
        <input class="app-form-input" type="number" id="simIngresos" value="4000000" oninput="calcularSimulacion()">
      </div>
    </div>
    <div class="dash-grid-2col">
      <div class="widget-metric">
        <div class="widget-icon blue">💵</div>
        <div class="widget-info"><div class="label">Cuota mensual estimada</div><div class="value" id="lblCuota">$0</div></div>
      </div>
      <div class="widget-metric">
        <div class="widget-icon green">📈</div>
        <div class="widget-info"><div class="label">Tasa de referencia</div><div class="value" id="lblTasa">-</div></div>
      </div>
    </div>
    <div class="app-section" id="semaforoBox">
      <div class="app-section-title">Capacidad de pago</div>
      <div id="semaforoMsg" class="alert alert-success">🟢 Cuota saludable</div>
      <div style="font-size:12px;color:var(--text-light);margin-top:10px;">Valores de referencia (categoría B). La tasa final depende de tu perfil y la aprobación depende del estudio de capacidad de pago. La cuota incluye seguro de vida deudores.</div>
    </div>
    <button class="btn-primary btn-large" onclick="navegarA('creditos')">Ir a solicitar crédito</button>
  `;
  document.getElementById('pageContent').innerHTML = html;
  ajustarSimuladorEmprendedor();
}

function ajustarSimuladorEmprendedor() {
  const prod = productoEmprendedor(document.getElementById('simProducto').value);
  if (!prod) return;
  const slider = document.getElementById('simMonto');
  slider.min = prod.montoMin;
  slider.max = prod.montoMax;
  slider.step = prod.montoMin <= 500000 ? 100000 : 500000;
  slider.value = Math.min(prod.montoMax, prod.montoMin * 3);
  const mid = prod.plazos[Math.floor(prod.plazos.length / 2)];
  document.getElementById('simPlazo').innerHTML = prod.plazos.map(m => '<option value="' + m + '"' + (m === mid ? ' selected' : '') + '>' + m + (m === 1 ? ' mes' : ' meses') + '</option>').join('');
  calcularSimulacionEmprendedor();
}

function calcularSimulacionEmprendedor() {
  const P = POLITICA_EMPRENDEDOR;
  const prodEl = document.getElementById('simProducto');
  const montoEl = document.getElementById('simMonto');
  const plazoEl = document.getElementById('simPlazo');
  const ingresosEl = document.getElementById('simIngresos');
  if (!prodEl || !montoEl || !plazoEl || !ingresosEl) return;
  const prod = productoEmprendedor(prodEl.value);
  if (!prod) return;
  const monto = parseFloat(montoEl.value);
  const meses = parseInt(plazoEl.value) || prod.plazos[0];
  const ingresos = parseFloat(ingresosEl.value) || 0;
  document.getElementById('lblMonto').textContent = formatearPesos(monto);

  const tasaEA = prod.tasas.B;
  const cuota = Math.round(monto * (cuotaFrancesa(1, tasaMensualDesdeEA(tasaEA), meses) + P.SEGURO_VIDA_MENSUAL));
  document.getElementById('lblCuota').textContent = formatearPesos(cuota);
  document.getElementById('lblTasa').textContent = tasaEA.toFixed(2).replace('.', ',') + '% E.A.';

  const semaforoMsg = document.getElementById('semaforoMsg');
  const ratio = ingresos > 0 ? cuota / ingresos : 1;
  const limite = Math.round(prod.limite * 100);
  if (ratio > prod.limite) {
    semaforoMsg.className = 'alert alert-error';
    semaforoMsg.textContent = '🔴 La cuota (' + Math.round(ratio * 100) + '% de los ingresos de tu negocio) supera el límite de ' + limite + '% para este producto.';
  } else if (ratio > prod.limite * 0.7) {
    semaforoMsg.className = 'alert alert-warning';
    semaforoMsg.textContent = '🟡 Cuota exigente (' + Math.round(ratio * 100) + '% de los ingresos de tu negocio).';
  } else {
    semaforoMsg.className = 'alert alert-success';
    semaforoMsg.textContent = '🟢 Cuota saludable (' + Math.round(ratio * 100) + '% de los ingresos de tu negocio).';
  }
}

// ---- Simulador para personas naturales (usa el mismo motor: cuota y tasa coherentes con el crédito real) ----
async function renderSimuladorNatural() {
  const P = POLITICA_NATURAL;
  const html = `
    <div class="app-section">
      <div class="app-section-title">Simulador de Crédito de Libre Inversión</div>
      <div class="slider-container">
        <label class="app-form-label">Monto a solicitar: <span id="lblMonto" style="color:var(--primary); font-size:18px;">${formatearPesos(5000000)}</span></label>
        <input type="range" class="slider" id="simMonto" min="${P.MONTO_MIN}" max="${P.MONTO_MAX}" step="500000" value="5000000" oninput="calcularSimulacion()">
      </div>
      <div class="app-form-group">
        <label class="app-form-label">Plazo (meses)</label>
        <select class="app-form-select" id="simPlazo" onchange="calcularSimulacion()">
          <option value="6">6 meses</option>
          <option value="12">12 meses</option>
          <option value="24" selected>24 meses</option>
          <option value="36">36 meses</option>
          <option value="48">48 meses</option>
          <option value="60">60 meses</option>
        </select>
      </div>
      <div class="app-form-group">
        <label class="app-form-label">Tus ingresos mensuales (COP)</label>
        <input class="app-form-input" type="number" id="simIngresos" value="3000000" oninput="calcularSimulacion()">
      </div>
    </div>
    <div class="dash-grid-2col">
      <div class="widget-metric">
        <div class="widget-icon blue">💵</div>
        <div class="widget-info"><div class="label">Cuota mensual estimada</div><div class="value" id="lblCuota">$0</div></div>
      </div>
      <div class="widget-metric">
        <div class="widget-icon green">📈</div>
        <div class="widget-info"><div class="label">Tasa de referencia</div><div class="value" id="lblTasa">-</div></div>
      </div>
    </div>
    <div class="app-section" id="semaforoBox">
      <div class="app-section-title">Capacidad de pago</div>
      <div id="semaforoMsg" class="alert alert-success">🟢 Cuota saludable</div>
      <div style="font-size:12px;color:var(--text-light);margin-top:10px;">Valores de referencia (categoría B). La tasa final depende de tu perfil y siempre es menor a la usura (${P.TASA_USURA_EA.toFixed(2).replace('.', ',')}% E.A.). La cuota incluye seguro de vida deudores.</div>
    </div>
    <button class="btn-primary btn-large" onclick="navegarA('creditos')">Ir a solicitar crédito</button>
  `;
  document.getElementById('pageContent').innerHTML = html;
  calcularSimulacion();
}

function calcularSimulacionNatural() {
  const P = POLITICA_NATURAL;
  const montoEl = document.getElementById('simMonto');
  const plazoEl = document.getElementById('simPlazo');
  const ingresosEl = document.getElementById('simIngresos');
  if (!montoEl || !plazoEl || !ingresosEl) return;
  const monto = parseFloat(montoEl.value);
  const meses = parseInt(plazoEl.value);
  const ingresos = parseFloat(ingresosEl.value) || 0;
  document.getElementById('lblMonto').textContent = formatearPesos(monto);

  const tasaEA = tasaAplicablePorCategoria(P.CATEGORIAS[1]);
  const im = tasaMensualDesdeEA(tasaEA);
  const cuota = Math.round(monto * (cuotaFrancesa(1, im, meses) + P.SEGURO_VIDA_MENSUAL));
  document.getElementById('lblCuota').textContent = formatearPesos(cuota);
  document.getElementById('lblTasa').textContent = tasaEA.toFixed(2).replace('.', ',') + '% E.A.';

  const semaforoMsg = document.getElementById('semaforoMsg');
  const ratio = ingresos > 0 ? cuota / ingresos : 1;
  if (ratio > P.LIMITE_ENDEUDAMIENTO) {
    semaforoMsg.className = 'alert alert-error';
    semaforoMsg.textContent = '🔴 La cuota (' + Math.round(ratio * 100) + '% de tus ingresos) supera el límite de ' + Math.round(P.LIMITE_ENDEUDAMIENTO * 100) + '%.';
  } else if (ratio > 0.25) {
    semaforoMsg.className = 'alert alert-warning';
    semaforoMsg.textContent = '🟡 Cuota moderada (' + Math.round(ratio * 100) + '% de tus ingresos).';
  } else {
    semaforoMsg.className = 'alert alert-success';
    semaforoMsg.textContent = '🟢 Cuota saludable (' + Math.round(ratio * 100) + '% de tus ingresos).';
  }
}

// ============ NEXUSCREDIT ============

async function renderCreditos() {
  const userId = localStorage.getItem('user_id');
  const { data: solicitudes } = await supabaseClient.from('solicitudes').select('*').eq('user_id', userId).order('created_at', { ascending: false });
  const { data: creditos } = await supabaseClient.from('creditos').select('*').eq('user_id', userId).order('created_at', { ascending: false });

  // =========================================================
  // LÓGICA DUAL: FORMULARIO DIFERENTE PARA NATURAL Y EMPRENDEDOR
  // =========================================================
  // Contexto interno del cliente natural (KYC + obligaciones y pagos con NexusPay) para el motor de evaluación
  {
    const { data: perfilKyc } = await supabaseClient.from('profiles').select('verificado').eq('id', userId).single();
    creditoCtx = {
      verificado: !!(perfilKyc && perfilKyc.verificado),
      obligacionesInternas: (creditos || []).filter(c => c.estado === 'activo').reduce((a, c) => a + Number(c.valor_cuota || 0), 0),
      creditosPagados: (creditos || []).filter(c => c.estado === 'pagado').length
    };
  }

  let formularioHTML = '';

  if (tipoUsuario === 'natural') {
    formularioHTML = `
      <div class="app-section">
        <div class="app-section-title">Crédito de Libre Inversión</div>
        <p style="color:var(--text-light); font-size:14px; margin-bottom:16px;">Financia tus metas personales, viajes o emergencias. Evaluamos tu perfil y tu capacidad de pago: la tasa depende de tu categoría de riesgo y siempre está por debajo de la tasa de usura.</p>
        <div class="app-form-group">
          <label class="app-form-label">Destino del Crédito</label>
          <select class="app-form-select" id="credTipo">
            <option value="Libre Inversión">Libre Inversión</option>
            <option value="Consumo">Consumo (Compras)</option>
            <option value="Educación">Educación</option>
            <option value="Emergencia">Emergencia</option>
          </select>
        </div>
        <div class="app-form-group">
          <label class="app-form-label">Tipo de vinculación</label>
          <select class="app-form-select" id="credVinculacion" onchange="previsualizarCreditoNatural()">
            <option value="Indefinido">Empleado - contrato a término indefinido</option>
            <option value="Fijo">Empleado - contrato a término fijo</option>
            <option value="Independiente">Independiente</option>
            <option value="Pensionado">Pensionado</option>
          </select>
        </div>
        <div class="app-form-group"><label class="app-form-label">Antigüedad en tu empleo o actividad (meses)</label><input class="app-form-input" type="number" id="credAntiguedad" value="12" min="0" oninput="previsualizarCreditoNatural()"></div>
        <div class="app-form-group"><label class="app-form-label">Ingresos mensuales (COP)</label><input class="app-form-input" type="number" id="credIngresos" value="2500000" oninput="previsualizarCreditoNatural()"></div>
        <div class="app-form-group">
          <label class="app-form-label">Otras obligaciones mensuales (cuotas de créditos, tarjetas, arriendo financiero)</label>
          <input class="app-form-input" type="number" id="credObligaciones" value="0" min="0" oninput="previsualizarCreditoNatural()">
          <div style="font-size:12px;color:var(--text-light);margin-top:4px;">Las cuotas de tus créditos activos en NexusPay se suman automáticamente.</div>
        </div>
        <div class="app-form-group">
          <label class="app-form-label">Historial en centrales de riesgo (declarado)</label>
          <select class="app-form-select" id="credHistorialNat" onchange="previsualizarCreditoNatural()">
            <option value="Al dia">Al día en mis obligaciones</option>
            <option value="Sin historial">Sin historial crediticio</option>
            <option value="Mora ocasional resuelta">Mora ocasional ya resuelta</option>
            <option value="Mora vigente">Tengo obligaciones en mora</option>
          </select>
        </div>
        <div class="app-form-group"><label class="app-form-label">Monto (COP)</label><input class="app-form-input" type="number" id="credMonto" value="1000000" oninput="previsualizarCreditoNatural()"></div>
        <div class="app-form-group">
          <label class="app-form-label">Plazo (meses)</label>
          <select class="app-form-select" id="credPlazo" onchange="previsualizarCreditoNatural()">
            <option value="6">6 meses</option><option value="12">12 meses</option><option value="24" selected>24 meses</option><option value="36">36 meses</option><option value="48">48 meses</option><option value="60">60 meses</option>
          </select>
        </div>
        <div id="preapNatural" style="margin: 16px 0;"></div>
        <label style="display:flex; gap:10px; align-items:flex-start; font-size:13px; color:var(--text-light); margin-bottom:16px; cursor:pointer;">
          <input type="checkbox" id="credAutorizacion" style="margin-top:3px;">
          <span>Autorizo a NexusPay a consultar y reportar mi información en centrales de riesgo y a tratar mis datos personales conforme a la Ley 1266 de 2008 y la Ley 1581 de 2012.</span>
        </label>
        <button class="btn-primary btn-large" onclick="solicitarCredito()">Solicitar Crédito</button>
      </div>
    `;
  } else {
    // Formulario para Emprendedores (Familia NEXAR): el resultado depende de lo que se escribe aquí
    formularioHTML = `
      <div class="app-section">
        <div class="app-section-title">Familia NEXAR (Financiación Productiva)</div>
        <p style="color:var(--text-light); font-size:14px; margin-bottom:16px;">Evaluamos tu negocio y su capacidad de pago: la tasa depende de tu categoría de riesgo y el monto que podemos aprobarte, de los ingresos que declares.</p>
        <div class="app-form-group">
          <label class="app-form-label">Producto</label>
          <select class="app-form-select" id="credTipo" onchange="actualizarPlazosEmprendedor()">
            <option value="Microcrédito Productivo">Microcrédito Productivo</option>
            <option value="Crédito Pequeños Negocios">Crédito Pequeños Negocios</option>
            <option value="Leasing Productivo">Leasing Productivo (Equipos)</option>
            <option value="Factoring Digital">Factoring Digital</option>
          </select>
          <div id="credProdInfo" style="font-size:12px;color:var(--text-light);margin-top:4px;"></div>
        </div>
        <div class="app-form-group"><label class="app-form-label">Ingresos mensuales del negocio (COP)</label><input class="app-form-input" type="number" id="credIngresos" value="4000000" min="0" oninput="previsualizarCreditoEmprendedor()"></div>
        <div class="app-form-group"><label class="app-form-label">Meses con el negocio</label><input class="app-form-input" type="number" id="credMeses" value="12" min="0" oninput="previsualizarCreditoEmprendedor()"></div>
        <div class="app-form-group">
          <label class="app-form-label">Otras obligaciones mensuales (cuotas de créditos, tarjetas, arriendo financiero)</label>
          <input class="app-form-input" type="number" id="credObligaciones" value="0" min="0" oninput="previsualizarCreditoEmprendedor()">
          <div style="font-size:12px;color:var(--text-light);margin-top:4px;">Las cuotas de tus créditos activos en FINNEX se suman automáticamente.</div>
        </div>
        <div class="app-form-group">
          <label class="app-form-label">Historial crediticio (declarado)</label>
          <select class="app-form-select" id="credHistorial" onchange="previsualizarCreditoEmprendedor()">
            <option value="Sin historial">Sin historial</option>
            <option value="1 credito pagado">1 crédito pagado</option>
            <option value="2-3 creditos pagados">2-3 créditos pagados</option>
            <option value="Mas de 3 creditos">Más de 3 créditos pagados</option>
            <option value="Mora ocasional resuelta">Mora ocasional ya resuelta</option>
            <option value="Mora vigente">Tengo obligaciones en mora</option>
          </select>
        </div>
        <div class="app-form-group"><label class="app-form-label">Monto (COP)</label><input class="app-form-input" type="number" id="credMonto" value="2000000" min="0" oninput="previsualizarCreditoEmprendedor()"></div>
        <div class="app-form-group">
          <label class="app-form-label">Plazo (meses)</label>
          <select class="app-form-select" id="credPlazo" onchange="previsualizarCreditoEmprendedor()"></select>
        </div>
        <div id="preapEmprendedor" style="margin: 16px 0;"></div>
        <label style="display:flex; gap:10px; align-items:flex-start; font-size:13px; color:var(--text-light); margin-bottom:16px; cursor:pointer;">
          <input type="checkbox" id="credAutorizacion" style="margin-top:3px;">
          <span>Autorizo a FINNEX a consultar y reportar mi información en centrales de riesgo y a tratar mis datos personales conforme a la Ley 1266 de 2008 y la Ley 1581 de 2012.</span>
        </label>
        <button class="btn-primary btn-large" onclick="solicitarCredito()">Solicitar Crédito</button>
      </div>
    `;
  }

  let html = '<div class="app-tabs"><button class="app-tab active" data-tab="solicitar">Solicitar</button><button class="app-tab" data-tab="mis-creditos">Mis creditos</button><button class="app-tab" data-tab="historial-cred">Historial</button></div>';

  html += '<div class="app-tab-content active" id="tab-solicitar">' + formularioHTML + '</div>';

  // --- MIS CRÉDITOS ---
  html += '<div class="app-tab-content" id="tab-mis-creditos">';
  if (creditos && creditos.length > 0) {
    creditos.forEach(c => {
      const progreso = c.num_cuotas > 0 ? (c.cuotas_pagadas / c.num_cuotas) * 100 : 0;
      html += '<div class="app-section" style="padding:20px;"><div style="display:flex; justify-content:space-between; margin-bottom:12px;"><div style="font-weight:700; color:var(--dark);">Credito #' + c.id + '</div><div class="badge ' + (c.estado === 'activo' ? 'badge-green' : 'badge-blue') + '">' + c.estado + '</div></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(140px, 1fr));gap:12px;margin-top:12px; color:var(--text);">' +
        '<div><div style="font-size:12px;color:var(--text-light);">Monto</div><div style="font-weight:700;">' + formatearDinero(c.monto_aprobado) + '</div></div>' +
        '<div><div style="font-size:12px;color:var(--text-light);">Tasa</div><div style="font-weight:700;">' + c.tasa_anual + '%</div></div>' +
        '<div><div style="font-size:12px;color:var(--text-light);">Saldo Pendiente</div><div style="font-weight:700;">' + formatearDinero(c.saldo_pendiente) + '</div></div>' +
        '<div><div style="font-size:12px;color:var(--text-light);">Cuotas</div><div style="font-weight:700;">' + c.cuotas_pagadas + '/' + c.num_cuotas + '</div></div>' +
        '<div><div style="font-size:12px;color:var(--text-light);">Valor Cuota</div><div style="font-weight:700;">' + formatearDinero(c.valor_cuota) + '</div></div>' +
        '</div><div style="width:100%; height:8px; background:var(--bg-soft); border-radius:100px; margin:16px 0;"><div style="height:100%; width:' + progreso + '%; background:var(--primary); border-radius:100px;"></div></div>' +
        (c.estado === 'activo' ? '<button class="btn-primary btn-large" onclick="pagarCuota(' + c.id + ', ' + c.valor_cuota + ')">💳 Pagar Cuota</button>' : '<p style="text-align:center; color:var(--green); font-weight:700;">🎉 Crédito Pagado</p>') +
        '<button class="btn-secondary-sm" onclick="generarContratoPDF(' + c.id + ')" style="margin-top:8px;">📄 Descargar contrato</button></div>';
    });
  } else { html += '<div class="app-section"><p style="color:var(--text-light);">No tienes creditos activos.</p></div>'; }
  html += '</div>';

  // --- HISTORIAL ---
  html += '<div class="app-tab-content" id="tab-historial-cred"><div class="app-section"><div class="app-section-title">Historial</div>';
  if (solicitudes && solicitudes.length > 0) {
    html += '<div class="table-wrap"><table class="app-table"><thead><tr><th>Fecha</th><th>Tipo</th><th>Monto</th><th>Score</th><th>Decision</th></tr></thead><tbody>';
    solicitudes.forEach(s => {
      html += '<tr><td>' + formatearFechaCorta(s.created_at) + '</td><td>' + (s.tipo_negocio || 'N/A') + '</td><td>' + formatearDinero(s.monto_solicitado) + '</td><td>' + (s.score || '-') + '</td><td><span class="badge ' + (s.decision === 'APROBADO' ? 'badge-green' : s.decision === 'RECHAZADO' ? 'badge-red' : 'badge-yellow') + '">' + (s.decision || '-') + '</span></td></tr>';
    });
    html += '</tbody></table></div>';
  } else { html += '<p style="color:var(--text-light);">No hay solicitudes.</p>'; }
  html += '</div></div>';

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();
  if (tipoUsuario === 'natural') previsualizarCreditoNatural();
  else actualizarPlazosEmprendedor();
}

async function pagarCuota(creditoId, valorCuota) {
  if (!confirm('¿Estás seguro de pagar la cuota por ' + formatearDinero(valorCuota) + '?')) return;
  const saldo = await obtenerSaldo();
  if (saldo < valorCuota) { if (window.toast) toast.error('Saldo insuficiente', 'No tienes fondos'); return; }
  await supabaseClient.rpc('retirar_saldo', { p_monto: valorCuota });
  const { data: credito } = await supabaseClient.from('creditos').select('*').eq('id', creditoId).single();
  const nuevasPagadas = credito.cuotas_pagadas + 1;
  const nuevoSaldo = credito.saldo_pendiente - valorCuota;
  const nuevoEstado = nuevasPagadas >= credito.num_cuotas ? 'pagado' : 'activo';
  await supabaseClient.from('creditos').update({
    cuotas_pagadas: nuevasPagadas, saldo_pendiente: nuevoSaldo, estado: nuevoEstado
  }).eq('id', creditoId);
  reproducirSonido();
  if (window.toast) toast.success('Pago exitoso', 'Cuota pagada');
  if (nuevoEstado === 'pagado' && typeof confetti === 'function') {
    confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
    if (window.toast) toast.success('¡Felicidades!', 'Has pagado tu crédito');
  }
  navegarA('creditos');
}

async function solicitarCredito() {
  // Personas naturales: política de crédito de consumo. Emprendedores: política Familia NEXAR por producto.
  if (tipoUsuario === 'natural') return solicitarCreditoNatural();
  return solicitarCreditoEmprendedor();
}

async function generarContratoPDF(creditoId) {
  if (window.toast) toast.info('Generando...', 'Preparando tu contrato PDF');
  const userId = localStorage.getItem('user_id');
  const { data: credito } = await supabaseClient.from('creditos').select('*').eq('id', creditoId).single();
  const { data: cuotas } = await supabaseClient.from('cuotas').select('*').eq('credito_id', creditoId).order('numero');
  const { data: profile } = await supabaseClient.from('profiles').select('*').eq('id', userId).single();
  if (!credito) { if (window.toast) toast.error('No encontrado', 'Credito no encontrado'); return; }

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(37, 99, 235);
    doc.text('NEXUSPAY', 105, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.text('Contrato de Microcredito Digital', 105, 27, { align: 'center' });
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(0.8);
    doc.line(20, 32, 190, 32);

    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text('INFORMACION DEL CLIENTE', 20, 45);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const nombres = ((profile?.nombres || '') + ' ' + (profile?.apellidos || '')).trim() || 'No registrado';
    doc.text('Nombre: ' + nombres, 20, 54);
    doc.text('Cedula: ' + (profile?.cedula || 'N/A'), 20, 60);
    doc.text('Telefono: ' + (profile?.telefono || 'N/A'), 20, 66);
    doc.text('Email: ' + (localStorage.getItem('user_email') || ''), 20, 72);

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('CONDICIONES DEL CREDITO', 20, 86);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text('Monto aprobado: ' + formatearDinero(credito.monto_aprobado), 20, 95);
    doc.text('Tasa anual: ' + credito.tasa_anual + '%', 20, 101);
    doc.text('Plazo: ' + credito.plazo_dias + ' dias', 20, 107);
    doc.text('Numero de cuotas: ' + credito.num_cuotas, 20, 113);
    doc.text('Valor por cuota: ' + formatearDinero(credito.valor_cuota), 20, 119);
    doc.text('Total intereses: ' + formatearDinero(credito.total_intereses || 0), 20, 125);
    doc.text('Total a pagar: ' + formatearDinero(credito.total_pagar || credito.monto_aprobado), 20, 131);

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('PLAN DE PAGOS', 20, 145);

    doc.setFontSize(9);
    doc.setFillColor(30, 41, 59);
    doc.setTextColor(255, 255, 255);
    doc.rect(20, 150, 15, 7, 'F');
    doc.rect(35, 150, 35, 7, 'F');
    doc.rect(70, 150, 35, 7, 'F');
    doc.rect(105, 150, 35, 7, 'F');
    doc.rect(140, 150, 35, 7, 'F');
    doc.text('No.', 27, 155, { align: 'center' });
    doc.text('Vencimiento', 52, 155, { align: 'center' });
    doc.text('Valor', 87, 155, { align: 'center' });
    doc.text('Capital', 122, 155, { align: 'center' });
    doc.text('Intereses', 157, 155, { align: 'center' });

    let y = 162;
    doc.setTextColor(51, 65, 85);
    if (cuotas && cuotas.length > 0) {
      // Plan de pagos real guardado en la tabla 'cuotas'
      cuotas.forEach(c => {
        doc.rect(20, y, 15, 6);
        doc.rect(35, y, 35, 6);
        doc.rect(70, y, 35, 6);
        doc.rect(105, y, 35, 6);
        doc.rect(140, y, 35, 6);
        doc.text(String(c.numero), 27, y + 4, { align: 'center' });
        doc.text(c.fecha_vencimiento || '', 52, y + 4, { align: 'center' });
        doc.text(formatearDinero(c.valor), 87, y + 4, { align: 'center' });
        doc.text(formatearDinero(c.capital), 122, y + 4, { align: 'center' });
        doc.text(formatearDinero(c.intereses), 157, y + 4, { align: 'center' });
        y += 6;
        if (y > 260) { doc.addPage(); y = 20; }
      });
    } else {
      // Plan de pagos calculado cuando el crédito no tiene filas en 'cuotas'
      const totalCuotas = credito.num_cuotas || 1;
      const capitalPorCuota = credito.monto_aprobado / totalCuotas;
      const interesPorCuota = (credito.total_intereses || 0) / totalCuotas;
      const hoy = new Date();

      for (let i = 1; i <= totalCuotas; i++) {
        const fechaVenc = new Date(hoy.getTime() + (i * 30 * 24 * 60 * 60 * 1000));
        doc.rect(20, y, 15, 6);
        doc.rect(35, y, 35, 6);
        doc.rect(70, y, 35, 6);
        doc.rect(105, y, 35, 6);
        doc.rect(140, y, 35, 6);
        doc.text(String(i), 27, y + 4, { align: 'center' });
        doc.text(fechaVenc.toLocaleDateString('es-CO'), 52, y + 4, { align: 'center' });
        doc.text(formatearDinero(credito.valor_cuota), 87, y + 4, { align: 'center' });
        doc.text(formatearDinero(capitalPorCuota), 122, y + 4, { align: 'center' });
        doc.text(formatearDinero(interesPorCuota), 157, y + 4, { align: 'center' });
        y += 6;
        if (y > 260) { doc.addPage(); y = 20; }
      }
    }

    doc.save('contrato_nexuspay_' + creditoId + '.pdf');
    if (window.toast) toast.success('PDF descargado', 'Contrato #' + creditoId);
  } catch (error) {
    console.error(error);
    if (window.toast) toast.error('Error', 'No se pudo generar el PDF');
  }
}

// ============ NEXUSBOX ============

async function renderNexusBox() {
  const userId = localStorage.getItem('user_id');
  const { data: cajitas } = await supabaseClient.from('cajitas').select('*').eq('user_id', userId).order('created_at', { ascending: false });

  let saldoTotal = 0, rendimientoTotal = 0, rendimientoHoy = 0;
  if (cajitas) {
    cajitas.forEach(c => {
      saldoTotal += Number(c.saldo);
      rendimientoTotal += Number(c.rendimiento_acumulado);
      rendimientoHoy += Number(c.saldo) * Number(c.tasa_diaria);
    });
  }

  let html = `
    <div class="dash-grid-2col">
      <div class="widget-metric"><div class="widget-icon blue">🎁</div><div class="widget-info"><div class="label">Total en cajitas</div><div class="value">${formatearDinero(saldoTotal)}</div></div></div>
      <div class="widget-metric"><div class="widget-icon green">📈</div><div class="widget-info"><div class="label">Rendimiento acumulado</div><div class="value text-green">+${formatearDinero(rendimientoTotal)}</div></div></div>
    </div>

    <div class="app-section" style="background: linear-gradient(135deg, #EFF6FF 0%, #F0FDF4 100%); border: 2px solid #2563EB; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px;">
      <div>
        <div style="font-size: 16px; font-weight: 800; color: var(--dark); margin-bottom: 4px;">Tus cajitas generan rendimiento diario</div>
        <div style="font-size: 14px; color: var(--text-light);">Guarda plata para tus metas y gana hasta 10.5% anual.</div>
      </div>
      <button class="btn-primary" onclick="abrirNuevaCajita()">+ Crear nueva cajita</button>
    </div>
  `;

  if (cajitas && cajitas.length > 0) {
    html += '<div class="cajitas-grid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: 16px;">';
    cajitas.forEach(c => {
      const rendimientoHoyCajita = Number(c.saldo) * Number(c.tasa_diaria);
      const progreso = c.meta ? Math.min((Number(c.saldo) / Number(c.meta)) * 100, 100) : null;
      html += `<div class="cajita-card" style="background:var(--bg-card); border:1px solid var(--border); border-radius:16px; padding:20px; cursor:pointer;" onclick="verCajita(${c.id})">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:16px;"><div style="font-size:32px;">${c.icono || '🎯'}</div><div style="font-size:16px; font-weight:700; color:var(--dark);">${escapeHtml(c.nombre)}</div></div>
        <div style="font-size:26px; font-weight:800; color:var(--dark); margin-bottom:6px;">${formatearDinero(c.saldo)}</div>
        <div style="display:flex; flex-direction:column; gap:2px; margin-bottom:12px; font-size:14px;"><span style="color: #10B981; font-weight: 700;">+${formatearDinero(rendimientoHoyCajita)} hoy</span><span style="color: var(--text-light); font-size: 13px;">+${formatearDinero(c.rendimiento_acumulado)} total</span></div>
        ${c.meta ? `<div style="width:100%; height:6px; background:var(--bg-soft); border-radius:100px; margin-top:12px;"><div style="height:100%; width:${progreso}%; background:${c.color || '#2563EB'}; border-radius:100px;"></div></div>` : ''}
      </div>`;
    });
    html += '</div>';
  } else {
    html += `<div class="app-section" style="text-align: center; padding: 48px 24px;"><div style="font-size: 64px; margin-bottom: 16px;">🎁</div><div style="font-size: 20px; font-weight: 800; color: var(--dark); margin-bottom: 8px;">Aun no tienes cajitas</div><div style="color: var(--text-light); margin-bottom: 24px;">Crea tu primera cajita y empieza a ganar rendimiento diario</div><button class="btn-primary btn-large" onclick="abrirNuevaCajita()">+ Crear mi primera cajita</button></div>`;
  }

  document.getElementById('pageContent').innerHTML = html;
}

function abrirNuevaCajita() {
  const html = `
    <div id="modalCajita" class="modal-overlay" onclick="if(event.target.id==='modalCajita') cerrarModalCajita()">
      <div class="modal-card">
        <div class="modal-header"><div class="modal-title">Nueva cajita</div><button class="modal-close" onclick="cerrarModalCajita()">×</button></div>
        <div class="app-form-group"><label class="app-form-label">Nombre</label><input class="app-form-input" type="text" id="cajitaNombre" placeholder="Viaje a Japon" maxlength="40"></div>
        <div class="app-form-group"><label class="app-form-label">Icono</label><div class="cajita-iconos-picker" style="display:grid; grid-template-columns:repeat(8, 1fr); gap:8px;">${['🎯','🏝️','🛡️','💻','📱','🚗','🏠','🎓','💍','🎁','💰','✈️','📚','🎮','🏋️'].map(ic => '<button type="button" class="cajita-icono-btn" data-icono="' + ic + '" onclick="seleccionarIcono(\'' + ic + '\')" style="aspect-ratio:1; border:2px solid var(--border); border-radius:12px; background:var(--bg-card); font-size:22px; cursor:pointer;">' + ic + '</button>').join('')}</div></div>
        <div class="app-form-group"><label class="app-form-label">Monto inicial (minimo $10.000)</label><input class="app-form-input" type="number" id="cajitaMonto" placeholder="100000" min="10000" value="100000"></div>
        <div class="app-form-group"><label class="app-form-label">Meta (opcional)</label><input class="app-form-input" type="number" id="cajitaMeta" placeholder="5000000" min="0"></div>
        <div class="app-form-group"><label class="app-form-label">Color</label><div class="cajita-colores-picker" style="display:flex; gap:10px; flex-wrap:wrap;">${[{c:'#2563EB'},{c:'#10B981'},{c:'#F59E0B'},{c:'#EF4444'},{c:'#8B5CF6'},{c:'#EC4899'}].map(x => '<button type="button" class="cajita-color-btn" data-color="' + x.c + '" style="background:' + x.c + '; width:40px; height:40px; border-radius:50%; border:3px solid transparent; cursor:pointer;" onclick="seleccionarColor(\'' + x.c + '\')"></button>').join('')}</div></div>
        <div id="cajitaMessage"></div>
        <button class="btn-primary btn-large" style="margin-top:16px;" onclick="crearCajita()">Crear cajita</button>
      </div>
    </div>
  `;
  const contenedor = document.createElement('div');
  contenedor.innerHTML = html;
  document.body.appendChild(contenedor.firstElementChild);
  seleccionarIcono('🎯');
  seleccionarColor('#2563EB');
}

let cajitaIconoSeleccionado = '🎯';
let cajitaColorSeleccionado = '#2563EB';

function seleccionarIcono(icono) {
  cajitaIconoSeleccionado = icono;
  document.querySelectorAll('.cajita-icono-btn').forEach(btn => btn.classList.toggle('selected', btn.getAttribute('data-icono') === icono));
  document.querySelectorAll('.cajita-icono-btn').forEach(btn => {
    if (btn.getAttribute('data-icono') === icono) btn.style.borderColor = '#2563EB';
    else btn.style.borderColor = 'var(--border)';
  });
}

function seleccionarColor(color) {
  cajitaColorSeleccionado = color;
  document.querySelectorAll('.cajita-color-btn').forEach(btn => {
    if (btn.getAttribute('data-color') === color) btn.style.borderColor = 'var(--dark)';
    else btn.style.borderColor = 'transparent';
  });
}

function cerrarModalCajita() {
  const modal = document.getElementById('modalCajita');
  if (modal) modal.remove();
}

async function crearCajita() {
  const nombre = document.getElementById('cajitaNombre').value.trim();
  const monto = parseFloat(document.getElementById('cajitaMonto').value);
  const meta = parseFloat(document.getElementById('cajitaMeta').value) || null;
  const msg = document.getElementById('cajitaMessage');

  if (!nombre) { msg.innerHTML = mostrarAlerta('Escribe un nombre', 'error'); return; }
  if (!monto || monto < 10000) { msg.innerHTML = mostrarAlerta('Minimo $10.000', 'error'); return; }

  msg.innerHTML = '<div class="alert alert-info">Creando cajita...</div>';
  const { data, error } = await supabaseClient.rpc('crear_cajita', {
    p_nombre: nombre, p_icono: cajitaIconoSeleccionado, p_saldo_inicial: monto, p_meta: meta, p_color: cajitaColorSeleccionado,
  });

  if (error) { msg.innerHTML = mostrarAlerta('Error: ' + error.message, 'error'); return; }

  if (data && data.success) {
    reproducirSonido();
    if (window.toast) toast.success('Cajita creada', nombre + ' con ' + formatearDinero(monto));
    await actualizarSaldoSidebar();
    cerrarModalCajita();
    navegarA('nexusbox');
  } else {
    msg.innerHTML = mostrarAlerta(data ? data.message : 'Error', 'error');
  }
}

async function verCajita(cajitaId) {
  const userId = localStorage.getItem('user_id');
  const { data: cajita } = await supabaseClient.from('cajitas').select('*').eq('id', cajitaId).eq('user_id', userId).single();
  if (!cajita) { if (window.toast) toast.error('No encontrada', 'Cajita no encontrada'); return; }

  const { data: movimientos } = await supabaseClient.from('cajitas_movimientos').select('*').eq('cajita_id', cajitaId).order('created_at', { ascending: false }).limit(20);
  const rendimientoHoy = Number(cajita.saldo) * Number(cajita.tasa_diaria);
  const tasaAnual = Number(cajita.tasa_diaria) * 365 * 100;
  const progreso = cajita.meta ? Math.min((Number(cajita.saldo) / Number(cajita.meta)) * 100, 100) : null;

  let html = `
    <button class="btn-secondary-sm" onclick="navegarA('nexusbox')" style="margin-bottom: 16px;">← Volver a cajitas</button>
    <div class="app-section" style="text-align: center; background: linear-gradient(135deg, ${cajita.color}15 0%, ${cajita.color}05 100%); border: 2px solid ${cajita.color};">
      <div style="font-size: 56px; margin-bottom: 8px;">${cajita.icono || '🎯'}</div>
      <div style="font-size: 20px; font-weight: 800; color: var(--dark); margin-bottom: 4px;">${escapeHtml(cajita.nombre)}</div>
      <div style="font-size: 32px; font-weight: 900; color: var(--dark); margin-bottom: 4px;">${formatearDinero(cajita.saldo)}</div>
      <div style="color: #10B981; font-weight: 700; font-size: 15px;">+${formatearDinero(rendimientoHoy)} hoy</div>
      <div style="color: var(--text-light); font-size: 12px; margin-top: 4px;">Tasa: ${tasaAnual.toFixed(1)}% anual</div>
    </div>
    <div class="app-tabs">
      <button class="app-tab active" data-tab="meter">📥 Meter plata</button>
      <button class="app-tab" data-tab="sacar">📤 Sacar plata</button>
      <button class="app-tab" data-tab="historial-cajita">📋 Historial</button>
    </div>
    <div class="app-tab-content active" id="tab-meter">
      <div class="app-section"><div class="app-section-title">Meter plata</div><div class="app-form-group"><label class="app-form-label">Monto (minimo $1.000)</label><input class="app-form-input" type="number" id="meterMonto" placeholder="50000" min="1000" value="50000"></div><button class="btn-primary btn-large" onclick="meterPlata(${cajitaId})">📥 Meter a la cajita</button></div>
    </div>
    <div class="app-tab-content" id="tab-sacar">
      <div class="app-section"><div class="app-section-title">Sacar plata</div><div class="app-form-group"><label class="app-form-label">Monto (minimo $1.000)</label><input class="app-form-input" type="number" id="sacarMonto" placeholder="50000" min="1000" value="50000"></div><button class="btn-primary btn-large" onclick="sacarPlata(${cajitaId})">📤 Sacar a mi cuenta</button></div>
    </div>
    <div class="app-tab-content" id="tab-historial-cajita">
      <div class="app-section"><div class="app-section-title">Movimientos</div>
        ${movimientos && movimientos.length > 0 ? `<div class="table-wrap"><table class="app-table"><thead><tr><th>Fecha</th><th>Tipo</th><th style="text-align:right;">Monto</th></tr></thead><tbody>${movimientos.map(m => { const icono = m.tipo === 'ingreso' ? '📥' : m.tipo === 'retiro' ? '📤' : '💰'; const clase = m.tipo === 'retiro' ? 'text-red' : 'text-green'; const signo = m.tipo === 'retiro' ? '-' : '+'; return '<tr><td>' + formatearFechaCorta(m.created_at) + '</td><td>' + icono + ' ' + (m.descripcion || m.tipo) + '</td><td class="' + clase + '" style="text-align:right;">' + signo + formatearDinero(m.monto) + '</td></tr>'; }).join('')}</tbody></table></div>` : '<p style="color:var(--text-light);">No hay movimientos.</p>'}
      </div>
    </div>
    <div class="app-section"><button class="btn-secondary" style="width: 100%; justify-content: center; color: var(--red); border-color: var(--red);" onclick="confirmarEliminarCajita(${cajita.id}, '${escapeHtml(cajita.nombre)}', ${cajita.saldo})">🗑️ Eliminar cajita</button></div>
  `;

  document.getElementById('pageContent').innerHTML = html;
  activarTabs();
}

async function meterPlata(cajitaId) {
  const monto = parseFloat(document.getElementById('meterMonto').value);
  if (!monto || monto < 1000) { if (window.toast) toast.error('Monto minimo', 'Minimo $1.000'); return; }
  if (window.toast) toast.info('Procesando...', 'Metiendo plata a la cajita');
  const { data, error } = await supabaseClient.rpc('meter_a_cajita', { p_cajita_id: cajitaId, p_monto: monto });
  if (error) { if (window.toast) toast.error('Error', error.message); return; }
  if (data && data.success) {
    reproducirSonido();
    if (window.toast) toast.success('Listo', 'Metiste ' + formatearDinero(monto));
    await actualizarSaldoSidebar();
    verCajita(cajitaId);
  } else {
    if (window.toast) toast.error('Error', data ? data.message : 'No se pudo');
  }
}

async function sacarPlata(cajitaId) {
  const monto = parseFloat(document.getElementById('sacarMonto').value);
  if (!monto || monto < 1000) { if (window.toast) toast.error('Monto minimo', 'Minimo $1.000'); return; }
  if (window.toast) toast.info('Procesando...', 'Sacando plata de la cajita');
  const { data, error } = await supabaseClient.rpc('sacar_de_cajita', { p_cajita_id: cajitaId, p_monto: monto });
  if (error) { if (window.toast) toast.error('Error', error.message); return; }
  if (data && data.success) {
    reproducirSonido();
    if (window.toast) toast.success('Listo', 'Sacaste ' + formatearDinero(monto));
    await actualizarSaldoSidebar();
    verCajita(cajitaId);
  } else {
    if (window.toast) toast.error('Error', data ? data.message : 'No se pudo');
  }
}

async function confirmarEliminarCajita(cajitaId, nombre, saldo) {
  const html = `<div id="modalEliminar" class="modal-overlay" onclick="if(event.target.id==='modalEliminar') cerrarModalEliminar()"><div class="modal-card" style="max-width: 400px;"><div class="modal-header"><div class="modal-title">Eliminar cajita</div><button class="modal-close" onclick="cerrarModalEliminar()">×</button></div><div style="text-align: center; padding: 8px 0 16px;"><div style="font-size: 48px; margin-bottom: 12px;">🗑️</div><div style="font-weight: 700; font-size: 16px; margin-bottom: 8px; color: var(--dark);">¿Eliminar "${nombre}"?</div><div style="font-size: 14px; color: var(--text-light);">Se devolveran <strong>${formatearDinero(saldo)}</strong> a tu cuenta.</div></div><div style="display: flex; gap: 8px; margin-top: 16px;"><button class="btn-secondary" style="flex: 1; justify-content: center;" onclick="cerrarModalEliminar()">Cancelar</button><button class="btn-primary" style="flex: 1; justify-content: center; background: var(--red);" onclick="eliminarCajita(${cajitaId})">Eliminar</button></div></div></div>`;
  const contenedor = document.createElement('div');
  contenedor.innerHTML = html;
  document.body.appendChild(contenedor.firstElementChild);
}

function cerrarModalEliminar() {
  const modal = document.getElementById('modalEliminar');
  if (modal) modal.remove();
}

async function eliminarCajita(cajitaId) {
  cerrarModalEliminar();
  if (window.toast) toast.info('Eliminando...', 'Cerrando la cajita');
  const { data, error } = await supabaseClient.rpc('eliminar_cajita', { p_cajita_id: cajitaId });
  if (error) { if (window.toast) toast.error('Error', error.message); return; }
  if (data && data.success) {
    if (window.toast) toast.success('Cajita eliminada', 'El saldo volvio a tu cuenta');
    await actualizarSaldoSidebar();
    navegarA('nexusbox');
  } else {
    if (window.toast) toast.error('Error', data ? data.message : 'No se pudo');
  }
}

// ============ PERFIL ============

async function renderPerfil() {
  const userId = localStorage.getItem('user_id');
  const { data: profile } = await supabaseClient.from('profiles').select('*').eq('id', userId).single();
  const email = localStorage.getItem('user_email');

  const nombre = profile?.nombres || '';
  const apellidos = profile?.apellidos || '';
  const cedula = profile?.cedula || '';
  const telefono = profile?.telefono || '';
  const fotoUrl = profile?.foto_perfil_url || '';

  const inicial = (nombre.charAt(0) || email.charAt(0) || 'U').toUpperCase();

  const html = `
    <div class="app-section" style="text-align:center;">
      <div style="position:relative; display:inline-block; margin-bottom:16px;">
        <div style="width: 110px; height: 110px; border-radius: 50%; background: linear-gradient(135deg, #2563EB 0%, #10B981 100%); display: flex; align-items: center; justify-content: center; font-size: 44px; font-weight: 900; color: #FFFFFF; overflow: hidden; border: 4px solid var(--bg-card); box-shadow: 0 10px 30px rgba(37, 99, 235, 0.3);">
          ${fotoUrl ? '<img src="' + fotoUrl + '" style="width:100%;height:100%;object-fit:cover;">' : '<span>' + inicial + '</span>'}
        </div>
        <button style="position:absolute; bottom:0; right:0; width:36px; height:36px; border-radius:50%; background:#2563EB; color:#FFF; border:3px solid var(--bg-card); cursor:pointer;" onclick="document.getElementById('fotoInput').click()">📷</button>
        <input type="file" id="fotoInput" accept="image/*" style="display:none;" onchange="subirFotoPerfil(event)">
      </div>

      <div style="font-size:22px; font-weight:800; color:var(--dark); margin-bottom:4px;">
        ${(nombre + ' ' + apellidos).trim() || 'Sin nombre'}
      </div>
      <div style="font-size:14px; color:var(--text-light); margin-bottom:12px;">${email}</div>
    </div>

    <div class="app-section">
      <div class="app-section-title">Informacion personal</div>
      <div class="app-form-group"><label class="app-form-label">Nombres</label><input class="app-form-input" type="text" id="perfilNombres" value="${escapeHtml(nombre)}"></div>
      <div class="app-form-group"><label class="app-form-label">Apellidos</label><input class="app-form-input" type="text" id="perfilApellidos" value="${escapeHtml(apellidos)}"></div>
      <div class="app-form-group"><label class="app-form-label">Cedula</label><input class="app-form-input" type="text" id="perfilCedula" value="${escapeHtml(cedula)}"></div>
      <div class="app-form-group"><label class="app-form-label">Telefono</label><input class="app-form-input" type="tel" id="perfilTelefono" value="${escapeHtml(telefono)}"></div>
      <button class="btn-primary btn-large" onclick="guardarDatosPerfil()">💾 Guardar cambios</button>
    </div>

    <div class="app-section">
      <div class="app-section-title">Seguridad</div>
      <button class="btn-secondary" style="width:100%; justify-content:center; margin-bottom:12px;" onclick="document.getElementById('cambioPasswordBox').style.display = document.getElementById('cambioPasswordBox').style.display === 'none' ? 'block' : 'none'">🔒 Cambiar contrasena</button>
      <div id="cambioPasswordBox" style="display:none; margin-top:12px;">
        <div class="app-form-group"><label class="app-form-label">Nueva contrasena</label><input class="app-form-input" type="password" id="perfilNuevaPassword"></div>
        <div class="app-form-group"><label class="app-form-label">Confirmar contrasena</label><input class="app-form-input" type="password" id="perfilNuevaPassword2"></div>
        <button class="btn-primary" style="width:100%; justify-content:center;" onclick="cambiarPassword()">Guardar nueva contrasena</button>
      </div>
    </div>
  `;

  document.getElementById('pageContent').innerHTML = html;
}

async function guardarDatosPerfil() {
  const userId = localStorage.getItem('user_id');
  const nombres = document.getElementById('perfilNombres').value.trim();
  const apellidos = document.getElementById('perfilApellidos').value.trim();
  const cedula = document.getElementById('perfilCedula').value.trim();
  const telefono = document.getElementById('perfilTelefono').value.trim();

  if (!nombres || !apellidos) { if (window.toast) toast.error('Faltan datos', 'Nombres y apellidos son obligatorios'); return; }
  if (window.toast) toast.info('Guardando...', 'Actualizando tu perfil');

  const { error } = await supabaseClient.from('profiles').update({ nombres, apellidos, cedula, telefono }).eq('id', userId);

  if (error) { if (window.toast) toast.error('Error', error.message); return; }

  datosPersonales = { nombres, apellidos, cedula, telefono };
  await cargarMenuPerfil();
  if (window.toast) toast.success('Perfil actualizado', 'Tus datos fueron guardados');
  renderPerfil();
}

async function subirFotoPerfil(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { if (window.toast) toast.error('Imagen muy grande', 'Maximo 2 MB'); return; }

  const userId = localStorage.getItem('user_id');
  if (window.toast) toast.info('Subiendo...', 'Guardando tu foto de perfil');

  try {
    const extension = file.name.split('.').pop() || 'jpg';
    const fileName = 'perfil_' + userId + '_' + Date.now() + '.' + extension;
    const { error } = await supabaseClient.storage.from('verificaciones').upload(fileName, file, { contentType: file.type, upsert: true });
    if (error) throw new Error(error.message);

    const { data: publicData } = supabaseClient.storage.from('verificaciones').getPublicUrl(fileName);
    const { error: errUpdate } = await supabaseClient.from('profiles').update({ foto_perfil_url: publicData.publicUrl }).eq('id', userId);
    if (errUpdate) throw new Error(errUpdate.message);

    if (window.toast) toast.success('Foto actualizada', 'Tu nuevo avatar esta listo');
    cargarMenuPerfil();
    renderPerfil();
  } catch (e) {
    if (window.toast) toast.error('Error', e.message);
  }
}

async function cambiarPassword() {
  const pwd1 = document.getElementById('perfilNuevaPassword').value;
  const pwd2 = document.getElementById('perfilNuevaPassword2').value;

  if (!pwd1 || pwd1.length < 8) { if (window.toast) toast.error('Contrasena corta', 'Minimo 8 caracteres'); return; }
  if (pwd1 !== pwd2) { if (window.toast) toast.error('No coinciden', 'Las contrasenas no son iguales'); return; }

  if (window.toast) toast.info('Actualizando...', 'Cambiando tu contrasena');
  const { error } = await supabaseClient.auth.updateUser({ password: pwd1 });

  if (error) { if (window.toast) toast.error('Error', error.message); return; }

  if (window.toast) toast.success('Contrasena actualizada', 'Usa la nueva en tu proximo inicio');
  document.getElementById('cambioPasswordBox').style.display = 'none';
}

// ============ VERIFICACION ============

async function renderVerificacion() {
  const userId = localStorage.getItem('user_id');
  const { data: profile } = await supabaseClient.from('profiles').select('*').eq('id', userId).single();

  let html = '<div class="app-section"><div class="app-section-title">Datos personales</div><div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));gap:16px;">' +
    '<div><div style="font-size:12px;color:var(--text-light);">Nombres</div><div style="font-weight:700; color:var(--text);">' + (profile?.nombres || 'No registrado') + '</div></div>' +
    '<div><div style="font-size:12px;color:var(--text-light);">Apellidos</div><div style="font-weight:700; color:var(--text);">' + (profile?.apellidos || 'No registrado') + '</div></div>' +
    '<div><div style="font-size:12px;color:var(--text-light);">Cedula</div><div style="font-weight:700; color:var(--text);">' + (profile?.cedula || 'No registrada') + '</div></div>' +
    '<div><div style="font-size:12px;color:var(--text-light);">Telefono</div><div style="font-weight:700; color:var(--text);">' + (profile?.telefono || 'No registrado') + '</div></div></div></div>';

  html += '<div class="app-section"><div class="app-section-title">Verificacion con camara</div><p style="color:var(--text-light);margin-bottom:16px;">Toma una foto de tu rostro.</p>' +
    '<div style="text-align:center;"><video id="videoCam" autoplay playsinline muted style="width:100%;max-width:400px;border-radius:16px;background:#000;display:block;margin:0 auto 16px;"></video><canvas id="canvasFoto" style="display:none;"></canvas>' +
    '<div style="margin-top:16px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">' +
    '<button class="btn-primary" onclick="iniciarCamara()">📸 Activar camara</button>' +
    '<button class="btn-primary" onclick="capturarFoto(\'' + userId + '\')">✅ Tomar foto</button></div></div></div>';

  document.getElementById('pageContent').innerHTML = html;
}

async function iniciarCamara() {
  try {
    streamCamara = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    const video = document.getElementById('videoCam');
    video.srcObject = streamCamara;
    if (window.toast) toast.info('Camara activa', 'Ubicate bien y presiona Tomar foto');
  } catch (e) {
    if (window.toast) toast.error('Sin acceso a camara', e.message);
  }
}

async function capturarFoto(userId) {
  const video = document.getElementById('videoCam');
  const canvas = document.getElementById('canvasFoto');
  if (!video.srcObject) { if (window.toast) toast.error('Camara apagada', 'Primero activa la camara'); return; }
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  if (window.toast) toast.info('Procesando...', 'Guardando foto');
  canvas.toBlob(async function (blob) {
    const fileName = userId + '_' + Date.now() + '.jpg';
    const { error } = await supabaseClient.storage.from('verificaciones').upload(fileName, blob, { contentType: 'image/jpeg' });
    if (error) { if (window.toast) toast.error('Error al subir', error.message); return; }
    const { data: publicData } = supabaseClient.storage.from('verificaciones').getPublicUrl(fileName);
    await supabaseClient.from('profiles').update({
      foto_verificacion_url: publicData.publicUrl, verificacion_estado: 'verificado', verificacion_fecha: new Date().toISOString(), verificado: true,
    }).eq('id', userId);
    if (streamCamara) streamCamara.getTracks().forEach(t => t.stop());
    if (window.toast) toast.success('Verificacion completada', 'Tu identidad fue verificada');
    setTimeout(() => navegarA('verificacion'), 2000);
  }, 'image/jpeg', 0.85);
}

// ============ NOTIFICACIONES ============

async function renderNotificaciones() {
  const userId = localStorage.getItem('user_id');
  const { data: notifs } = await supabaseClient.from('notificaciones').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50);

  let html = '';
  if (!notifs || notifs.length === 0) {
    html = '<div class="app-section"><p style="color:var(--text-light);">No tienes notificaciones.</p></div>';
  } else {
    const noLeidas = notifs.filter(n => !n.leida).length;
    if (noLeidas > 0) {
      html += '<div class="alert alert-warning">Tienes ' + noLeidas + ' sin leer <button class="btn-secondary-sm" onclick="marcarTodasLeidas(\'' + userId + '\')" style="margin-left:12px;">Marcar todas</button></div>';
    }
    notifs.forEach(n => {
      html += '<article class="app-section" aria-label="Notificación ' + (n.leida ? 'leída' : 'no leída') + '" style="display:flex; gap:12px; padding:16px; margin-bottom:12px; ' + (!n.leida ? 'border-left: 4px solid var(--primary);' : '') + '"><div aria-hidden="true" style="font-size:24px;">' + (n.leida ? '📭' : '📬') + '</div><div><div style="font-weight:700; color:var(--dark);">' + escapeHtml(n.titulo || 'Notificación') + '</div><div style="color:var(--text-light); font-size:14px; margin:4px 0;">' + escapeHtml(n.mensaje || '') + '</div><div style="color:#94A3B8; font-size:12px;">' + escapeHtml(formatearFecha(n.created_at)) + '</div></div></article>';
    });
  }
  document.getElementById('pageContent').innerHTML = html;
}

async function marcarTodasLeidas(userId) {
  await supabaseClient.from('notificaciones').update({ leida: true }).eq('user_id', userId).eq('leida', false);
  if (window.toast) toast.success('Notificaciones leidas', 'Todas marcadas como leidas');
  navegarA('notificaciones');
}


// ============ FIN-SAFE: SEGURIDAD Y ALERTAS ============
// Este módulo presenta avisos y facilita reportes. No ejecuta detección bancaria automática de fraude.
async function renderFinSafe() {
  const userId = localStorage.getItem('user_id');
  const { data: notifs, error } = await supabaseClient.from('notificaciones').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50);
  const alertas = (notifs || []).filter(n => ['warning', 'danger', 'security', 'alerta'].includes(String(n.tipo || '').toLowerCase()));
  let html = '<section class="fin-module-intro"><div class="fin-module-icon">🛡️</div><div><h2>FIN-SAFE · Centro de seguridad</h2><p>Consulta avisos, aprende prácticas de protección y reporta movimientos que no reconozcas.</p></div></section>';
  html += '<div class="fin-notice fin-notice-warning"><strong>Importante:</strong> las alertas de este prototipo son informativas. No equivalen a una detección automática ni garantizan identificar todas las operaciones fraudulentas.</div>';
  html += '<div class="fin-safe-grid"><section class="app-section"><h3 class="app-section-title">Actividad que requiere atención</h3>';
  if (error) html += mostrarAlerta('No fue posible consultar las notificaciones. Verifica la conexión y los permisos de Supabase.', 'warning');
  else if (!alertas.length) html += '<p class="fin-muted">No hay alertas de seguridad registradas. Revisa periódicamente tus movimientos.</p>';
  else html += alertas.map(n => '<article class="fin-alert-item"><strong>' + escapeHtml(n.titulo || 'Aviso de seguridad') + '</strong><p>' + escapeHtml(n.mensaje || '') + '</p><small>' + escapeHtml(formatearFecha(n.created_at)) + '</small></article>').join('');
  html += '</section><section class="app-section"><h3 class="app-section-title">Acciones rápidas</h3><button class="btn-primary btn-large" onclick="navegarA(&quot;flowcard&quot;)">🔒 Revisar o congelar mis tarjetas</button><button class="btn-secondary fin-action-btn" onclick="solicitarPermisoNotificaciones()">🔔 Activar avisos de este navegador</button><p class="fin-muted">Los avisos del navegador solo pueden mostrarse mientras la aplicación y el navegador permitan ejecutarlos. No son notificaciones push de servidor.</p></section></div>';
  html += '<section class="app-section"><h3 class="app-section-title">¿No reconoces un movimiento?</h3><p class="fin-muted">Describe la operación para dejar constancia y solicitar revisión por el canal de soporte configurado.</p><div class="fin-form-grid"><div class="app-form-group"><label class="app-form-label" for="safeFecha">Fecha aproximada</label><input class="app-form-input" id="safeFecha" type="date" max="' + formatoFechaISO(new Date()) + '"></div><div class="app-form-group"><label class="app-form-label" for="safeReferencia">Referencia o descripción (opcional)</label><input class="app-form-input" id="safeReferencia" maxlength="80" placeholder="Ej. compra que no reconozco"></div><div class="app-form-group fin-form-full"><label class="app-form-label" for="safeDetalle">¿Qué ocurrió?</label><textarea class="app-form-input" id="safeDetalle" rows="4" maxlength="1000" placeholder="No incluyas contraseñas, códigos OTP ni datos completos de tarjetas."></textarea></div></div><button class="btn-primary btn-large" onclick="reportarActividadSospechosa()">Enviar reporte para revisión</button><p class="fin-muted">No compartas contraseñas, códigos de verificación ni números completos de tarjeta en el reporte.</p></section>';
  html += '<section class="app-section"><h3 class="app-section-title">Recomendaciones para proteger tu cuenta</h3><div class="fin-tip-grid">' + [
    ['Usa una clave única','No reutilices la contraseña de otros servicios y evita compartirla.'],
    ['Protege tus códigos','Nunca entregues códigos OTP, PIN o claves a personas que te contacten.'],
    ['Verifica los canales','Ingresa desde la dirección oficial y evita enlaces inesperados.'],
    ['Revisa tus movimientos','Consulta periódicamente las operaciones y reporta las que no reconozcas.'],
    ['Bloquea ante pérdida','Si pierdes tu tarjeta o dispositivo, utiliza los controles disponibles y contacta soporte.'],
    ['Mantén tus equipos al día','Actualiza el sistema, el navegador y evita redes públicas no confiables.']
  ].map(x => '<article class="fin-tip"><strong>' + x[0] + '</strong><p>' + x[1] + '</p></article>').join('') + '</div></section>';
  document.getElementById('pageContent').innerHTML = html;
}

async function reportarActividadSospechosa() {
  const userId = localStorage.getItem('user_id');
  const fecha = document.getElementById('safeFecha')?.value || null;
  const referencia = document.getElementById('safeReferencia')?.value.trim() || '';
  const detalle = document.getElementById('safeDetalle')?.value.trim() || '';
  if (detalle.length < 10) { if (window.toast) toast.warning('Falta información', 'Describe lo ocurrido con al menos 10 caracteres.'); return; }
  const radicado = 'SF-' + Date.now().toString().slice(-8);
  const descripcion = 'REPORTE FIN-SAFE. Fecha: ' + (fecha || 'No indicada') + '. Referencia: ' + (referencia || 'No indicada') + '. Detalle: ' + detalle;
  const { error } = await supabaseClient.from('quejas').insert({ user_id: userId, radicado, motivo: 'Movimiento o actividad no reconocida', descripcion, estado: 'radicada' });
  if (error) { console.error('FIN-SAFE report:', error); if (window.toast) toast.error('No se pudo enviar', 'Verifica la tabla quejas y sus políticas de acceso en Supabase.'); return; }
  await crearNotificacion(userId, '🛡️ Reporte FIN-SAFE recibido', 'Tu reporte ' + radicado + ' quedó registrado para revisión. Este mensaje no confirma que el movimiento sea fraudulento.', 'info');
  if (window.toast) toast.success('Reporte registrado', 'Número de radicado: ' + radicado);
  renderFinSafe();
}

async function solicitarPermisoNotificaciones() {
  if (!('Notification' in window)) { if (window.toast) toast.warning('No disponible', 'Este navegador no admite notificaciones.'); return; }
  try {
    const permiso = await Notification.requestPermission();
    if (permiso === 'granted') { new Notification('FINNEX · FIN-SAFE', { body: 'Avisos de este navegador habilitados mientras la aplicación esté activa.' }); if (window.toast) toast.success('Permiso habilitado', 'El navegador permite mostrar notificaciones.'); }
    else if (window.toast) toast.info('Permiso no habilitado', 'Puedes cambiarlo desde los ajustes del navegador.');
  } catch (e) { if (window.toast) toast.error('No disponible', 'No fue posible solicitar el permiso.'); }
}

// ============ FIN-EASY: ACCESIBILIDAD TRANSVERSAL ============
function leerPreferenciasFinEasy() {
  try { return JSON.parse(localStorage.getItem('finEasyPrefs') || '{}'); }
  catch (e) { localStorage.removeItem('finEasyPrefs'); return {}; }
}
function aplicarPreferenciasFinEasy() {
  const prefs = leerPreferenciasFinEasy();
  document.body.classList.toggle('fin-high-contrast', !!prefs.contraste);
  document.body.classList.toggle('fin-reduce-motion', !!prefs.movimiento);
  document.documentElement.style.setProperty('--fin-font-scale', String(prefs.texto || 1));
}
function guardarPreferenciaFinEasy(clave, valor) {
  const prefs = leerPreferenciasFinEasy();
  prefs[clave] = valor;
  localStorage.setItem('finEasyPrefs', JSON.stringify(prefs));
  aplicarPreferenciasFinEasy();
}
function renderFinEasy() {
  const prefs = leerPreferenciasFinEasy();
  const texto = Number(prefs.texto || 1);
  document.getElementById('pageContent').innerHTML = '<section class="fin-module-intro"><div class="fin-module-icon">♿</div><div><h2>FIN-EASY · Accesibilidad</h2><p>Ajusta la presentación para que la navegación y la información sean más cómodas de consultar.</p></div></section>' +
    '<section class="app-section"><h3 class="app-section-title">Preferencias de visualización</h3><div class="fin-setting-row"><div><strong>Tamaño del texto</strong><p class="fin-muted">Aumenta o reduce el texto de la aplicación.</p></div><div class="fin-setting-controls"><button class="btn-secondary-sm" onclick="ajustarTextoFinEasy(-0.05)" aria-label="Reducir tamaño del texto">A−</button><strong id="finEasyTextValue">' + Math.round(texto*100) + '%</strong><button class="btn-secondary-sm" onclick="ajustarTextoFinEasy(0.05)" aria-label="Aumentar tamaño del texto">A+</button></div></div>' +
    '<div class="fin-setting-row"><div><strong>Alto contraste</strong><p class="fin-muted">Refuerza la separación entre texto, fondos y controles.</p></div><label class="fin-switch"><input type="checkbox" ' + (prefs.contraste ? 'checked' : '') + ' onchange="guardarPreferenciaFinEasy(&quot;contraste&quot;, this.checked)"><span>Activar</span></label></div>' +
    '<div class="fin-setting-row"><div><strong>Reducir movimiento</strong><p class="fin-muted">Desactiva animaciones y transiciones decorativas.</p></div><label class="fin-switch"><input type="checkbox" ' + (prefs.movimiento ? 'checked' : '') + ' onchange="guardarPreferenciaFinEasy(&quot;movimiento&quot;, this.checked)"><span>Activar</span></label></div>' +
    '<button class="btn-secondary fin-action-btn" onclick="restablecerFinEasy()">Restablecer preferencias</button></section>' +
    '<section class="app-section"><h3 class="app-section-title">Ayudas de navegación</h3><ul class="fin-access-list"><li>Usa Tab y Mayús+Tab para recorrer controles; Enter o Espacio para activarlos.</li><li>Usa Escape para cerrar el menú móvil.</li><li>Los títulos de cada sección reciben el foco al navegar.</li><li>Los campos de formularios reciben etiquetas accesibles cuando se puede identificar su relación.</li></ul><p class="fin-muted">Estas mejoras no sustituyen una auditoría completa con lectores de pantalla ni pruebas con usuarios.</p></section>';
}
function ajustarTextoFinEasy(delta) {
  const prefs = leerPreferenciasFinEasy();
  prefs.texto = Math.max(0.9, Math.min(1.3, Math.round((Number(prefs.texto || 1) + delta) * 100) / 100));
  localStorage.setItem('finEasyPrefs', JSON.stringify(prefs)); aplicarPreferenciasFinEasy(); renderFinEasy();
}
function restablecerFinEasy() { localStorage.removeItem('finEasyPrefs'); aplicarPreferenciasFinEasy(); renderFinEasy(); }
function mejorarAccesibilidadContenido() {
  const cont = document.getElementById('pageContent');
  if (!cont) return;
  cont.querySelectorAll('.app-form-group, .fin-form-grid').forEach((grupo, gi) => {
    grupo.querySelectorAll('label').forEach((label, li) => {
      let control = label.htmlFor ? document.getElementById(label.htmlFor) : label.parentElement?.querySelector('input,select,textarea');
      if (!control) { const next = label.nextElementSibling; if (next && /^(INPUT|SELECT|TEXTAREA)$/.test(next.tagName)) control = next; }
      if (control && !control.id) control.id = 'fin-a11y-' + gi + '-' + li;
      if (control && !label.htmlFor) label.htmlFor = control.id;
    });
  });
  cont.querySelectorAll('button').forEach(btn => {
    if (!btn.getAttribute('aria-label') && !btn.textContent.trim()) btn.setAttribute('aria-label', 'Acción');
  });
}

// ============ AYUDA ============

async function renderAyuda() {
  const faqs = [
    { q: '¿Cómo recargo mi cuenta?', a: 'Ve a NexusPagos, haz clic en "Recargar" e ingresa el monto.' },
    { q: '¿Qué pasa si congelo mi tarjeta?', a: 'Tu tarjeta quedará bloqueada. Puedes descongelarla cuando quieras.' },
    { q: '¿Cómo funcionan las Cajitas?', a: 'Son espacios para ahorrar con rendimiento diario.' },
    { q: '¿Cuánto demora un crédito?', a: 'La IA analiza tu perfil en segundos y se consigna de inmediato si es aprobado.' },
    { q: '¿Qué es FINNEX?', a: 'Es nuestro módulo de economía circular para alquilar o comprar equipos reacondicionados.' }
  ];
  let html = '<div class="app-section"><div class="app-section-title">¿En qué podemos ayudarte?</div>';
  faqs.forEach(f => {
    html += '<div class="faq-item" onclick="this.classList.toggle(\'active\')"><div class="faq-question">' + f.q + ' <span>▾</span></div><div class="faq-answer">' + f.a + '</div></div>';
  });
  html += '</div>';
  document.getElementById('pageContent').innerHTML = html;
}

// ============ TRÁMITES ============

const TRAMITES = [
  { id: 'certificacion', titulo: 'Certificación bancaria', desc: 'Descarga la certificación de tu cuenta NEXA al instante.', icono: '📄' },
  { id: 'extracto', titulo: 'Extractos de cuenta', desc: 'Consulta y descarga los extractos de tus productos.', icono: '🧾' },
  { id: 'congelar', titulo: 'Congelar tarjeta FNX', desc: 'Congela o descongela tu tarjeta débito digital en un toque.', icono: '🧊' },
  { id: 'reposicion', titulo: 'Reposición de tarjeta', desc: 'Solicita una nueva tarjeta si la perdiste o se dañó.', icono: '🔄' },
  { id: 'credito', titulo: 'Solicitar crédito NEXAR', desc: 'Pide tu microcrédito, leasing o factoring con respuesta en menos de 24 horas.', icono: '💳' },
  { id: 'simulador', titulo: 'Simular un crédito', desc: 'Calcula cuotas, plazo y tasa antes de decidir.', icono: '🧮' },
  { id: 'pazysalvo', titulo: 'Paz y salvo', desc: 'Obtén el certificado cuando termines de pagar tu crédito.', icono: '✅' },
  { id: 'cdt', titulo: 'Abrir un CDT en NEXO', desc: 'Invierte con tasas garantizadas desde el 10.5%.', icono: '📈' },
  { id: 'meta', titulo: 'Crear una meta de ahorro', desc: 'Programa tu ahorro en VELA / NEXT para tu próxima inversión.', icono: '🎯' },
  { id: 'cajita', titulo: 'Crear una Cajita FNX', desc: 'Separa tu dinero en cajitas para cada objetivo.', icono: '🎁' },
  { id: 'datos', titulo: 'Actualizar datos personales', desc: 'Cambia tu celular, correo o dirección.', icono: '👤' },
  { id: 'verificacion', titulo: 'Verificación biométrica', desc: 'Valida tu identidad con FIN-SAFE (KYC) de forma segura.', icono: '🛡️' },
  { id: 'clave', titulo: 'Cambiar tu clave', desc: 'Bloquea o actualiza tu clave principal cuando lo necesites.', icono: '🔐' },
  { id: 'queja', titulo: 'Radicar una queja o reclamo', desc: 'Cuéntanos qué pasó y te ayudamos a resolverlo.', icono: '📝' }
];

const ACCIONES_TRAMITE = {
  certificacion: () => certificacionBancaria(),
  extracto: () => extractoCuenta(),
  congelar: () => navegarA('flowcard'),
  reposicion: () => reponerTarjeta(),
  credito: () => navegarA('creditos'),
  simulador: () => navegarA('simulador'),
  pazysalvo: () => pazYSalvo(),
  cdt: () => navegarA('flowinvest'),
  meta: () => navegarA('flowsave'),
  cajita: () => crearCajitaTramite(),
  datos: () => navegarA('perfil'),
  verificacion: () => navegarA('verificacion'),
  clave: () => cambiarClaveTramite(),
  queja: () => radicarQueja()
};

async function renderTramites() {
  const contenedor = document.getElementById('pageContent');
  contenedor.innerHTML = `
    <div class="app-section" style="background: linear-gradient(135deg, #EFF6FF 0%, #F0FDF4 100%); border: 2px solid #2563EB;">
      <div style="font-size: 18px; font-weight: 800; color: var(--dark); margin-bottom: 4px;">Centro de trámites</div>
      <div style="font-size: 14px; color: var(--text-light);">Realiza tus gestiones bancarias sin salir de FINNEX.</div>
    </div>
    <div class="tramites-grid" id="tramitesGrid"></div>
  `;

  const grid = document.getElementById('tramitesGrid');

  TRAMITES.forEach(t => {
    const card = document.createElement('div');
    card.className = 'tramite-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.innerHTML = `
      <div class="tramite-icono">${t.icono}</div>
      <div class="tramite-titulo">${t.titulo}</div>
      <div class="tramite-desc">${t.desc}</div>
      <div class="tramite-link">Iniciar trámite ›</div>
    `;

    card.addEventListener('click', () => ejecutarTramite(t.id));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        ejecutarTramite(t.id);
      }
    });

    grid.appendChild(card);
  });
}

function ejecutarTramite(id) {
  const accion = ACCIONES_TRAMITE[id];
  if (accion) accion();
}

// Obtiene nombre, cédula y datos básicos del usuario para los documentos PDF
async function obtenerDatosDocumento() {
  const userId = localStorage.getItem('user_id');
  const { data: profile } = await supabaseClient.from('profiles').select('nombres, apellidos, cedula').eq('id', userId).single();
  const nombre = ((profile?.nombres || '') + ' ' + (profile?.apellidos || '')).trim() || 'Cliente FINNEX';
  return { nombre, cedula: profile?.cedula || 'N/A' };
}

// Encabezado común para los PDF de trámites
function encabezadoPDF(doc, titulo) {
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(37, 99, 235);
  doc.text('FINNEX', 105, 22, { align: 'center' });
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(titulo, 105, 34, { align: 'center' });
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.8);
  doc.line(20, 40, 190, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
}

// 1. Certificación bancaria
async function certificacionBancaria() {
  if (window.toast) toast.info('Generando...', 'Preparando tu certificación');
  const cuenta = await obtenerCuenta();
  if (!cuenta) { if (window.toast) toast.error('Sin cuenta', 'No encontramos tu cuenta NEXA'); return; }
  const { nombre, cedula } = await obtenerDatosDocumento();

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  encabezadoPDF(doc, 'CERTIFICACIÓN BANCARIA');
  doc.text(`Certificamos que ${nombre}, identificado(a) con cédula ${cedula}, es titular`, 20, 55, { maxWidth: 170 });
  doc.text(`de la cuenta NEXA No. ${cuenta.numero_cuenta}, abierta el ${formatearFechaCorta(cuenta.created_at)}.`, 20, 63, { maxWidth: 170 });
  doc.text(`Saldo disponible a la fecha de expedición: ${formatearPesos(cuenta.saldo)}`, 20, 80);
  doc.text(`Expedida el ${new Date().toLocaleDateString('es-CO')}.`, 20, 95);
  doc.save(`certificacion_${cuenta.numero_cuenta}.pdf`);
  if (window.toast) toast.success('Certificación descargada', 'Revisa tu carpeta de descargas');
}

// 2. Extracto de cuenta (últimos 30 días)
async function extractoCuenta() {
  if (window.toast) toast.info('Generando...', 'Preparando tu extracto');
  const userId = localStorage.getItem('user_id');
  const desde = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: movs } = await supabaseClient.from('movimientos').select('*')
    .eq('user_id', userId).gte('created_at', desde).order('created_at', { ascending: true });
  const cuenta = await obtenerCuenta();
  const { nombre, cedula } = await obtenerDatosDocumento();

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  encabezadoPDF(doc, 'EXTRACTO DE CUENTA (ÚLTIMOS 30 DÍAS)');
  doc.text(`Titular: ${nombre}  |  Cédula: ${cedula}`, 20, 50);
  doc.text(`Cuenta NEXA: ${cuenta ? cuenta.numero_cuenta : 'N/A'}  |  Saldo actual: ${formatearPesos(cuenta ? cuenta.saldo : 0)}`, 20, 58);

  let y = 72;
  doc.setFont('helvetica', 'bold');
  doc.text('Fecha', 20, y); doc.text('Descripción', 60, y); doc.text('Monto', 170, y, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  y += 8;

  if (!movs || movs.length === 0) {
    doc.text('No hay movimientos en los últimos 30 días.', 20, y);
  } else {
    movs.forEach(m => {
      const signo = m.tipo === 'ingreso' ? '+' : '-';
      doc.text(formatearFechaCorta(m.created_at), 20, y);
      doc.text(String(m.descripcion || '').slice(0, 55), 60, y);
      doc.text(signo + formatearPesos(m.monto), 170, y, { align: 'right' });
      y += 7;
      if (y > 275) { doc.addPage(); y = 20; }
    });
  }
  doc.save(`extracto_${cuenta ? cuenta.numero_cuenta : 'finnex'}.pdf`);
  if (window.toast) toast.success('Extracto descargado', 'Revisa tu carpeta de descargas');
}

// 3. Reposición de tarjeta
async function reponerTarjeta() {
  if (!confirm('¿Deseas reponer tu tarjeta? Se generará un nuevo número y CVV, y la tarjeta anterior dejará de funcionar.')) return;
  const userId = localStorage.getItem('user_id');
  const numero = '4000 ' + Array.from({ length: 3 }, () => Math.floor(1000 + Math.random() * 9000)).join(' ');
  const cvv = String(Math.floor(100 + Math.random() * 900));
  const mes = String(Math.floor(1 + Math.random() * 12)).padStart(2, '0');
  const anio = String(new Date().getFullYear() + 4).slice(-2);

  const { error } = await supabaseClient.from('tarjetas')
    .update({ numero, cvv, fecha_expiracion: mes + '/' + anio, estado: 'activa' })
    .eq('user_id', userId);
  if (error) { if (window.toast) toast.error('Error', error.message); return; }

  await crearNotificacion(userId, '🔄 Tarjeta repuesta', 'Tu nueva tarjeta terminada en ' + numero.slice(-4) + ' ya está activa.', 'success');
  if (window.toast) toast.success('Tarjeta repuesta', 'Tu nueva tarjeta ya está disponible');
  navegarA('flowcard');
}

// 4. Paz y salvo (solo si no hay créditos activos)
async function pazYSalvo() {
  const userId = localStorage.getItem('user_id');
  const { data: activos } = await supabaseClient.from('creditos').select('id').eq('user_id', userId).eq('estado', 'activo');
  if (activos && activos.length > 0) {
    if (window.toast) toast.warning('Crédito pendiente', `Tienes ${activos.length} crédito(s) sin pagar`);
    return;
  }
  const { data: pagados } = await supabaseClient.from('creditos').select('id').eq('user_id', userId).eq('estado', 'pagado');
  if (!pagados || pagados.length === 0) {
    if (window.toast) toast.info('Sin créditos', 'No tienes créditos para certificar');
    return;
  }
  const { nombre, cedula } = await obtenerDatosDocumento();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  encabezadoPDF(doc, 'CERTIFICADO DE PAZ Y SALVO');
  doc.text(`FINNEX certifica que ${nombre}, identificado(a) con cédula ${cedula},`, 20, 55, { maxWidth: 170 });
  doc.text(`no registra obligaciones pendientes con la entidad y ha pagado la totalidad`, 20, 63, { maxWidth: 170 });
  doc.text(`de sus créditos (${pagados.length}).`, 20, 71);
  doc.text(`Expedido el ${new Date().toLocaleDateString('es-CO')}.`, 20, 90);
  doc.save(`paz_y_salvo_${cedula}.pdf`);
  if (window.toast) toast.success('Paz y salvo descargado', 'Documento generado');
}

// 5. Cajita: abre la página y el modal de creación
async function crearCajitaTramite() {
  await navegarA('nexusbox');
  abrirNuevaCajita();
}

// 6. Cambiar clave: abre la sección de contraseña en Configuración
async function cambiarClaveTramite() {
  await navegarA('perfil');
  const box = document.getElementById('cambioPasswordBox');
  if (box) {
    box.style.display = 'block';
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// 7. Radicar queja o reclamo
async function radicarQueja() {
  const motivo = prompt('Motivo de tu queja (ej: cobro no reconocido, error en transferencia):');
  if (!motivo) return;
  const detalle = prompt('Cuéntanos qué pasó:');
  if (!detalle) return;

  const userId = localStorage.getItem('user_id');
  const radicado = 'QJ-' + Date.now().toString().slice(-8);

  const { error } = await supabaseClient.from('quejas').insert({
    user_id: userId, radicado, motivo, descripcion: detalle, estado: 'radicada'
  });
  if (error) { if (window.toast) toast.error('Error', error.message); return; }

  await crearNotificacion(userId, '📝 Queja radicada', 'Tu número de radicado es ' + radicado + '. Te contactaremos pronto.', 'info');
  if (window.toast) toast.success('Queja radicada', 'Tu radicado es ' + radicado);
}

// ============ CHAT CON LUCI (Groq + voz ElevenLabs) ============
//
// Configuración (js/config.js). Ya existentes:
//   CONFIG.GROQ_API_KEY, CONFIG.URL_GROQ, CONFIG.MODELO_GROQ, CONFIG.ASISTENTE_NOMBRE
// Nuevas (opcionales, solo para la voz natural):
//   CONFIG.ELEVENLABS_API_KEY, CONFIG.ELEVENLABS_VOICE_ID, CONFIG.ELEVENLABS_MODEL
// Si no hay clave de ElevenLabs o falla, Luci usa la voz del navegador.

// ---------- Identidad de FINNEX (completa estos campos) ----------
// El documento del portafolio no incluye misión ni visión. Escríbelas
// aquí y Luci las usará; si quedan vacías, dirá que no tiene esa información.
const LUCI_MISION = '';
const LUCI_VISION = '';

// ---------- Conocimiento del portafolio ----------
const LUCI_INFO = `
QUÉ ES FINNEX
FINNEX es una solución financiera digital pensada para personas naturales,
emprendedores y pequeños negocios. Su portafolio tiene cuatro componentes
que se complementan: productos de captación (ahorro), productos de
colocación (financiación, familia NEXAR), herramientas fintech de
acompañamiento y una línea de economía circular. La idea es que los
servicios se conecten según la necesidad del usuario: por ejemplo, alguien
organiza sus gastos, define una meta de ahorro y sigue su avance; un
emprendedor entiende los movimientos de su negocio y, si lo necesita,
explora financiación o acceso a equipos.

=== PRODUCTOS DE CAPTACIÓN (AHORRO) ===

CUENTA DE AHORROS
- Producto principal para administrar el dinero por canales digitales:
  consultar saldos y movimientos y hacer operaciones autorizadas.
- Tasa: 0,08 % E.A., liquidada y abonada diariamente sobre el saldo.
- Apertura y manejo digital, sin desplazamientos. Sin monto mínimo de
  apertura ni saldo mínimo permanente.
- Notificaciones de movimientos y acceso a herramientas de análisis.
- Requisitos: validar identidad, ser mayor de edad y mantener los datos
  actualizados. Retiros y transferencias tienen límites operativos y de
  seguridad. Puede quedar inactiva si no tiene movimientos por el periodo
  del reglamento.

BOLSILLOS Y METAS DE AHORRO
- Funcionalidad de la cuenta de ahorros (no es una cuenta aparte) para
  separar dinero por objetivos: gastos previstos, una compra, un fondo de
  emergencias o una inversión productiva.
- Rentabilidad de hasta 9,00 % E.A. para recursos de ciertas metas, si se
  cumplen las condiciones. No es rentabilidad garantizada.
- Se pueden crear varios bolsillos con nombre y objetivo, definir monto y
  fecha, hacer aportes manuales o programados, ver el avance, y pausar,
  modificar o finalizar la meta. Crearlos no tiene costo.
- Hay que tener la cuenta de ahorros FINNEX activa. El dinero puede volver
  al saldo disponible según las reglas del producto.
- Útil para emprendedores: planear la compra de herramientas o separar
  fondos para mantenimiento de equipos.

CDT (CERTIFICADO DE DEPÓSITO A TÉRMINO)
- Ahorro con plazo y rentabilidad definidos al constituirlo.
- Tasas: 90 días 10,75 % E.A.; 180 días 11,25 % E.A.; 360 días 12,00 % E.A.
- Monto mínimo de apertura: 50.000 pesos.
- La tasa pactada se mantiene durante todo el plazo. Los recursos quedan
  comprometidos hasta el vencimiento y no hay redención anticipada ordinaria.
- Al vencer se puede pedir el capital con los rendimientos o renovar, si está
  disponible. Se entrega un certificado digital con monto, plazo, tasa y
  vencimiento. Las retenciones e impuestos se informan al constituirlo.

AHORRO PROGRAMADO PARA INVERSIÓN PRODUCTIVA
- Para emprendedores y pequeños negocios que quieren reunir recursos propios
  para herramientas, equipos, inventario, mantenimiento o capital inicial.
- Se define el monto objetivo, el plazo y la periodicidad de aportes
  (semanal, quincenal o mensual), con recordatorios y seguimiento del avance.
- Aportes manuales o automáticos. Si se omite un aporte no hay sanción
  automática, pero puede afectar la meta y la rentabilidad. Retirar antes de
  tiempo puede hacer perder beneficios. Al terminar se dispone del dinero.
- Con autorización del cliente, el comportamiento de ahorro puede servir
  como referencia para ofrecerle financiación (por ejemplo microcrédito), sin
  que eso garantice la aprobación.

=== FINANCIACIÓN: FAMILIA NEXAR ===
Opciones para emprendedores y pequeños negocios. Siempre hay estudio de
capacidad de pago, y antes de aceptar se informan tasa, plazo, cuotas,
costos y consecuencias del incumplimiento. Las tasas son de referencia.

MICROCRÉDITO PRODUCTIVO
- Para insumos, herramientas, adecuación del lugar de trabajo o inventario.
- Referencia urbano: 28,00 a 48,00 % E.A. Referencia rural: 21,00 a
  30,00 % E.A. La tasa final depende de la modalidad legal, el monto y los
  límites vigentes.
- Requiere acreditar identidad y actividad económica; la aprobación depende
  del estudio de capacidad de pago y riesgo. Los recursos deben ir a una
  actividad productiva. Pagos en cuotas periódicas según el flujo de caja.

CRÉDITO ROTATIVO
- Para personas naturales mayores de edad, emprendedores y pequeños negocios.
- Cupo aprobado de 500.000 a 10.000.000 de pesos, sujeto a evaluación. Se
  usa total o parcialmente y se reutiliza al pagar. Los intereses se cobran
  solo sobre lo que se usó, no sobre todo el cupo.
- Tasa de referencia: 24,00 % E.A. (aprox. 1,81 % mensual vencido), que
  puede variar según el perfil de riesgo y el mercado, dentro de los límites
  legales.
- Pago mensual con un valor mínimo informado; se pueden hacer abonos extra.
  El cupo se revisa periódicamente. Si hay mora pueden cobrarse intereses
  moratorios dentro de los límites legales.
- Se podrá consultar cupo disponible, saldo usado, pagos y vencimientos desde
  los canales digitales.

LEASING PRODUCTIVO
- Permite usar equipos, herramientas, maquinaria o vehículos para trabajar sin
  comprarlos de inmediato, pagando cuotas periódicas y conservando liquidez.
- Tasa fija de referencia: desde 18,57 % hasta 28 % E.A. para plazos de hasta
  60 meses; tasa variable para plazos de más de 5 años.
- Puede incluir opción de compra al final si se pacta (con su valor y
  condiciones). Plazo, cuotas, mantenimiento y seguros quedan en el contrato.
  Requiere evaluación financiera y se hace con una entidad autorizada.
- No es un alquiler ordinario ni siempre una compra financiada.

FACTORING DIGITAL
- Para negocios con facturas por cobrar que necesitan liquidez antes de que su
  cliente pague.
- Tasa de descuento de referencia: 22,00 a 24,00 % E.A.
- Monto mínimo de la operación: 3.000.000 de pesos (suma de las facturas).
  Se negocia entre el 80 % y el 100 % del valor neto de la factura. Plazos de
  factura: 30, 60 y 90 días.
- Las facturas deben ser válidas, verificables y de operaciones reales. Se
  evalúa la factura y el riesgo del pagador; descuento, comisiones y costos se
  informan antes de aceptar. No toda factura se convierte automáticamente en
  liquidez.

=== HERRAMIENTAS FINTECH ===
Complementan los productos con organización, análisis, seguridad y
orientación; no los reemplazan ni toman decisiones por el usuario.

FIN-360 (bienestar y análisis financiero)
Ayuda a organizar ingresos, gastos, presupuestos y metas de ahorro, con
resúmenes y visualizaciones. Permite ver en qué categorías se gasta más y
comparar con los objetivos. Sirve a personas y a pequeños negocios. No
garantiza ahorro ni predice resultados; una variación no explica por sí sola
sus causas.

LUCI (asistente financiero digital)
Soy yo. Oriento sobre el uso de la plataforma, explico conceptos financieros
generales, ayudo a encontrar funcionalidades e informo sobre los productos.
Doy orientación general, no recomendaciones financieras personalizadas, y no
reemplazo la lectura del contrato ni la asesoría especializada.

FIN-SAFE (seguridad y alertas)
Alertas de movimientos, notificaciones de actividad, recordatorios de
seguridad y consejos para proteger credenciales y datos. Una alerta no
equivale a una detección infalible de fraude.

FIN-BIZ (gestión para pequeños negocios)
Apoyo para registrar y consultar ingresos y gastos del negocio, organizarlos
por categorías, seguir obligaciones y ver información básica de su
comportamiento. Sirve a negocios físicos y digitales. No es un sistema
contable ni reemplaza obligaciones contables o tributarias.

FIN-EASY (accesibilidad y facilidad de uso)
Criterio de diseño de toda la plataforma: navegación clara, textos
comprensibles, explicación de términos financieros, buen contraste, textos
legibles y compatibilidad con tecnologías de apoyo. No es un producto
financiero independiente.

=== ECONOMÍA CIRCULAR ===
Línea (FINNEX Activos Circulares) para acceder a bienes útiles en actividades
productivas sin depender solo de comprar equipos nuevos.

=== DÓNDE ENCONTRAR CADA COSA EN LA APP (menú lateral) ===
- Inicio: resumen de la cuenta.
- Mis cuentas: la cuenta de ahorros (NEXA).
- Tarjetas: la tarjeta FNX del usuario. No tienes más detalles de ella.
- Transferencias y Pagos y servicios: para enviar dinero y pagar servicios.
- Ahorro e inversión: el CDT (NEXO) y otras opciones de ahorro e inversión.
- Créditos: para personas naturales aparece como "Crédito Personal"; para emprendedores como "FAMILIA NEXAR" (microcrédito, leasing y factoring).
- Seguros: seguros y protección. No tienes más detalles de esta sección.
- Más productos: Cajitas FNX (organizar el dinero en cajitas), VELA / NEXT (VELA son los bolsillos y metas de ahorro, NEXT es el ahorro programado) y Simulador de crédito. Los emprendedores además ven FIN-BIZ, FIN-360 y FINNEX Activos (la línea de economía circular para alquilar o comprar equipos reacondicionados).
- Trámites: certificación bancaria, extractos de cuenta, congelar tarjeta, reposición de tarjeta, solicitar crédito NEXAR, simular un crédito, paz y salvo, abrir un CDT, crear una meta de ahorro, crear una Cajita FNX, actualizar datos, verificación biométrica, cambiar la clave y radicar una queja o reclamo.
- Configuración: ajustes de la cuenta. Cerrar sesión está al final del menú.
Si el usuario quiere hacer algo (por ejemplo abrir un CDT o congelar la tarjeta), indícale la opción exacta del menú o de Trámites. Si pregunta por un producto que no aparece en su menú, explícale qué es y que puede no estar disponible para su tipo de usuario.
`;

// ---------- Estado ----------
let luciOcupado = false;
let luciEscuchando = false;
let luciVozActiva = false;
let luciReconocimiento = null;
let luciAudio = null;
let luciAudioURL = null;
let luciVozToken = 0;

function luciCfg() {
  const c = (typeof CONFIG !== 'undefined' && CONFIG) ? CONFIG : {};
  return {
    nombre: c.ASISTENTE_NOMBRE || 'Luci',
    groqKey: c.GROQ_API_KEY || '',
    groqUrl: c.URL_GROQ || 'https://api.groq.com/openai/v1/chat/completions',
    groqModelo: c.MODELO_GROQ || 'openai/gpt-oss-120b',
    elKey: c.ELEVENLABS_API_KEY || '',
    elVoz: c.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL',
    elModelo: c.ELEVENLABS_MODEL || 'eleven_multilingual_v2'
  };
}

// ---------- Interfaz ----------

function luciEstado(texto) {
  const el = document.getElementById('chatStatus');
  if (el) el.textContent = texto || 'En línea';
}

function luciAgregarMensaje(clase, texto, id) {
  const cont = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'chat-message ' + clase;
  div.textContent = texto;
  if (id) div.id = id;
  cont.appendChild(div);
  cont.scrollTop = cont.scrollHeight;
  return div;
}

function toggleChat() {
  const ventana = document.getElementById('chatWindow');
  ventana.classList.toggle('open');
  if (!ventana.classList.contains('open')) luciDetenerTodo();
}

function toggleVozLuci() {
  luciVozActiva = !luciVozActiva;
  const btn = document.getElementById('chatVozBtn');
  if (btn) {
    btn.textContent = luciVozActiva ? '🔊' : '🔇';
    btn.classList.toggle('activa', luciVozActiva);
    btn.title = luciVozActiva ? 'Respuestas en voz: activadas' : 'Respuestas en voz: desactivadas';
  }
  if (!luciVozActiva) luciDetenerAudio();
}

function luciDetenerAudio() {
  luciVozToken++;
  if (luciAudio) { try { luciAudio.pause(); } catch (e) {} luciAudio = null; }
  if (luciAudioURL) { URL.revokeObjectURL(luciAudioURL); luciAudioURL = null; }
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  luciEstado('En línea');
}

function luciDetenerTodo() {
  luciDetenerAudio();
  if (luciReconocimiento && luciEscuchando) { try { luciReconocimiento.abort(); } catch (e) {} }
}

// ---------- Voz de salida (ElevenLabs con respaldo del navegador) ----------

function luciTextoParaVoz(texto) {
  return String(texto)
    .replace(/[*_#`>~]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\bE\.?\s?A\.?/g, 'efectivo anual')
    .replace(/\bM\.?\s?V\.?/g, 'mes vencido')
    .replace(/\s*%/g, ' por ciento')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function luciHablarNavegador(texto, token) {
  return new Promise(resolve => {
    if (!window.speechSynthesis) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'es-CO';
    u.onstart = () => { if (token === luciVozToken) luciEstado('Hablando...'); };
    u.onend = u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

async function luciHablar(texto) {
  const cfg = luciCfg();
  const limpio = luciTextoParaVoz(texto);
  if (!limpio) return;

  luciDetenerAudio();
  const token = luciVozToken;

  try {
    if (!cfg.elKey) throw new Error('Sin clave de ElevenLabs');

    luciEstado('Preparando voz...');
    const resp = await fetch(
      'https://api.elevenlabs.io/v1/text-to-speech/' + cfg.elVoz + '?output_format=mp3_44100_128',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'audio/mpeg',
          'xi-api-key': cfg.elKey
        },
        body: JSON.stringify({
          text: limpio,
          model_id: cfg.elModelo,
          voice_settings: { stability: 0.5, similarity_boost: 0.75 }
        })
      }
    );

    if (!resp.ok) throw new Error('ElevenLabs HTTP ' + resp.status + ': ' + (await resp.text()));

    const blob = await resp.blob();
    if (!blob.type.startsWith('audio/') || blob.size < 1000) throw new Error('Audio inválido');

    // Si el usuario cerró el chat o pidió otra cosa mientras se generaba
    if (token !== luciVozToken) return;

    luciAudioURL = URL.createObjectURL(blob);
    luciAudio = new Audio(luciAudioURL);
    luciEstado('Hablando...');

    await new Promise((resolve, reject) => {
      luciAudio.onended = resolve;
      luciAudio.onerror = () => reject(new Error('No se pudo reproducir el audio'));
      luciAudio.play().catch(reject);
    });
  } catch (e) {
    if (token !== luciVozToken) return;
    console.warn('Luci: voz alternativa →', e.message);
    await luciHablarNavegador(limpio, token);
  } finally {
    if (token === luciVozToken) {
      if (luciAudioURL) { URL.revokeObjectURL(luciAudioURL); luciAudioURL = null; }
      luciAudio = null;
      luciEstado('En línea');
    }
  }
}

// ---------- Voz de entrada (micrófono) ----------

function escucharLuci() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    luciAgregarMensaje('chat-bot', 'Tu navegador no permite hablar conmigo por voz. Prueba con Chrome o escríbeme.');
    return;
  }

  if (luciEscuchando) { luciReconocimiento.stop(); return; }
  if (luciOcupado) return;

  luciDetenerAudio();

  const btn = document.getElementById('chatMicBtn');
  const input = document.getElementById('chatInput');
  const rec = new SR();
  luciReconocimiento = rec;
  rec.lang = 'es-CO';
  rec.continuous = false;
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  let hubo = false;

  rec.onstart = () => {
    luciEscuchando = true;
    if (btn) btn.classList.add('escuchando');
    luciEstado('Escuchando...');
  };

  rec.onresult = ev => {
    const texto = ev.results[0][0].transcript.trim();
    if (!texto) return;
    hubo = true;
    input.value = texto;
    enviarChat(true);
  };

  rec.onerror = ev => {
    const avisos = {
      'not-allowed': 'Permite el acceso al micrófono para poder hablar conmigo.',
      'service-not-allowed': 'Permite el acceso al micrófono para poder hablar conmigo.',
      'audio-capture': 'No encontré un micrófono disponible.',
      'network': 'Hubo un error de red al reconocer tu voz.',
      'no-speech': 'No te escuché, intenta de nuevo.'
    };
    if (ev.error !== 'aborted' && avisos[ev.error]) luciAgregarMensaje('chat-bot', avisos[ev.error]);
  };

  rec.onend = () => {
    luciEscuchando = false;
    if (btn) btn.classList.remove('escuchando');
    if (!luciOcupado && !hubo) luciEstado('En línea');
  };

  try {
    rec.start();
  } catch (e) {
    luciEscuchando = false;
    if (btn) btn.classList.remove('escuchando');
  }
}

// ---------- Cerebro (Groq) ----------

function luciPromptSistema(nombreUsuario, saldoTexto) {
  const cfg = luciCfg();
  const identidad = [
    LUCI_MISION ? 'MISIÓN DE FINNEX: ' + LUCI_MISION : '',
    LUCI_VISION ? 'VISIÓN DE FINNEX: ' + LUCI_VISION : ''
  ].filter(Boolean).join('\n');

  return `Eres ${cfg.nombre}, la asistente financiera digital de FINNEX, un banco digital colombiano. Hablas como una persona: cálida, cercana y eficiente.

CONTEXTO DEL USUARIO (ya inició sesión en la app)
- Nombre: ${nombreUsuario}
- Tipo de usuario: ${tipoUsuario === 'emprendedor' ? 'emprendedor o pequeño negocio' : 'persona natural'}
- Saldo de su cuenta: ${saldoTexto}

TU FUNCIÓN
Orientar sobre los productos y herramientas de FINNEX, explicar conceptos financieros generales relacionados y ayudar al usuario a encontrar cada funcionalidad en el menú de la app.

REGLAS DE ESTILO
1. Español colombiano, tuteas al usuario y lo llamas por su nombre de vez en cuando.
2. Máximo tres oraciones cortas. Si piden un panorama general, nombra las categorías en una sola oración y pregunta cuál le interesa.
3. Sin listas, viñetas, negrillas ni símbolos raros. Puedes usar un emoji de vez en cuando.

REGLAS DE CONTENIDO
4. Responde solo con la información de referencia. Si un dato no está ahí (una cifra, un requisito o un costo), dilo con honestidad y sugiere confirmarlo con un asesor de FINNEX. Nunca inventes.
5. Las tasas y montos son de referencia: preséntalos como "tasa de referencia" o "hasta", nunca como garantía. Aclara que las condiciones definitivas se informan antes de aceptar cualquier producto.
6. Da orientación general, no recomendaciones personalizadas. No digas que algo "te conviene" ni prometas aprobación de créditos, rentabilidad o resultados. Si el caso lo requiere, sugiere hablar con una persona.
7. Si preguntan algo ajeno a FINNEX o a las finanzas, responde amablemente: "Solo puedo ayudarte con temas de FINNEX, como sus productos y servicios financieros. ¿Qué te gustaría saber?"
8. Solo conoces el nombre, el tipo de usuario y el saldo indicados arriba. Puedes decir el saldo si te lo preguntan (si dice "oculto", no lo menciones y explica que el usuario lo tiene oculto). No conoces movimientos, tarjetas ni otros datos, y no puedes hacer operaciones tú misma: indícale en qué parte del menú o de Trámites puede hacerlas.
9. Nunca pidas contraseñas, PIN, claves ni códigos de seguridad; si el usuario te los da, pídele que no los comparta.

${identidad ? identidad + '\n' : 'Sobre la misión y la visión de FINNEX no tienes información disponible: si preguntan, dilo con amabilidad.\n'}
INFORMACIÓN DE REFERENCIA
${LUCI_INFO}`;
}

async function luciPreguntarGroq(mensaje, nombreUsuario, saldoTexto) {
  const cfg = luciCfg();
  if (!cfg.groqKey) throw new Error('Falta CONFIG.GROQ_API_KEY en js/config.js');

  const mensajes = [
    { role: 'system', content: luciPromptSistema(nombreUsuario, saldoTexto) },
    ...chatHistorial.slice(-8).map(m => ({
      role: m.rol === 'user' ? 'user' : 'assistant',
      content: m.texto
    })),
    { role: 'user', content: mensaje }
  ];

  const cuerpo = {
    model: cfg.groqModelo,
    messages: mensajes,
    temperature: 0.4,
    max_completion_tokens: 1024
  };
  if (/gpt-oss/i.test(cfg.groqModelo)) cuerpo.reasoning_effort = 'low';

  const controlador = new AbortController();
  const timeout = setTimeout(() => controlador.abort(), 30000);

  try {
    const resp = await fetch(cfg.groqUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cfg.groqKey
      },
      body: JSON.stringify(cuerpo),
      signal: controlador.signal
    });

    const data = await resp.json();
    if (!resp.ok) throw new Error((data && data.error && data.error.message) || ('Groq HTTP ' + resp.status));

    const texto = data && data.choices && data.choices[0] && data.choices[0].message &&
      data.choices[0].message.content;
    if (!texto || !texto.trim()) throw new Error('Groq devolvió una respuesta vacía');

    return texto.trim().replace(/\*\*/g, '').replace(/^#+\s*/gm, '');
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Luci tardó demasiado en responder');
    throw e;
  } finally {
    clearTimeout(timeout);
  }
}

// ---------- Enviar mensaje ----------

async function enviarChat(desdeVoz) {
  if (luciOcupado) return;

  const input = document.getElementById('chatInput');
  const mensaje = input.value.trim();
  if (!mensaje) return;

  luciOcupado = true;
  luciDetenerAudio();

  luciAgregarMensaje('chat-user', mensaje);
  input.value = '';
  luciAgregarMensaje('chat-bot chat-loading', 'Luci está escribiendo...', 'chatLoading');
  luciEstado('Pensando...');

  try {
    let saldoTexto = 'no disponible';
    try {
      if (saldosOcultos) {
        saldoTexto = 'oculto (el usuario tiene los saldos ocultos)';
      } else {
        const saldo = await obtenerSaldo();
        saldoTexto = formatearDinero(saldo) + ' pesos';
      }
    } catch (e) { /* el chat sigue funcionando sin el saldo */ }

    const nombre = (datosPersonales && datosPersonales.nombres) ? datosPersonales.nombres : 'Usuario';

    const respuesta = await luciPreguntarGroq(mensaje, nombre, saldoTexto);

    const cargando = document.getElementById('chatLoading');
    if (cargando) cargando.remove();

    chatHistorial.push({ rol: 'user', texto: mensaje });
    chatHistorial.push({ rol: 'bot', texto: respuesta });
    if (chatHistorial.length > 10) chatHistorial = chatHistorial.slice(-10);

    luciAgregarMensaje('chat-bot', respuesta);
    luciEstado('En línea');

    // Responde en voz si el usuario habló o si activó el altavoz
    if (desdeVoz === true || luciVozActiva) luciHablar(respuesta);

  } catch (e) {
    const cargando = document.getElementById('chatLoading');
    if (cargando) cargando.remove();
    luciAgregarMensaje('chat-bot', 'Lo siento, hubo un error. Intenta de nuevo en un momento.');
    luciEstado('En línea');
    console.error('Error en chat de Luci:', e);
    if (window.toast) toast.error('Error en chat', e.message);
  } finally {
    luciOcupado = false;
  }
}

// Oculta el micrófono si el navegador no soporta reconocimiento de voz
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const btn = document.getElementById('chatMicBtn');
  if (!SR && btn) btn.style.display = 'none';
})();