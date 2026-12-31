/* =========================================================
   Luminaria — Lógica Interactiva (Vanilla JS, 0 frameworks)
   Replica exactamente el PRD v2.1 y cuadra al peso los 12 postes
   ========================================================= */

(function () {
  "use strict";

  const SEED = window.LUMINARIA_SEED;

  const state = {
    user: null,
    activeView: "home",
    mode: "DEMO", // "DEMO" | "REAL"
    params: { ...SEED.parametrosDefault },
    postes: JSON.parse(JSON.stringify(SEED.postes)),
    auditLog: JSON.parse(JSON.stringify(SEED.auditInicial)),
    resolvedAlerts: {}, // key -> nota/acta
    approvals: {
      tecnico: false,
      control: false,
      daf: false,
      alcaldia: false
    },
    frozen: null, // { hash, snapshotJson, fecha, por }
    notaCredito: null, // { folio, monto, fecha }
    filters: {
      zona: "TODAS",
      tecnologia: "TODAS",
      propiedad: "TODAS",
      te2: "TODAS",
      operativo: "TODOS",
      soloAlertas: false
    },
    layers: {
      zonas: true,
      catastro: true,
      alertas: true
    },
    alertFilter: "TODAS",
    sim: {
      posteRefId: "IQ-CT-0002",
      nuevaTech: "LED",
      nuevaPotenciaW: 90,
      horasMes: 330,
      nuevaPropiedad: "CGE"
    },
    ingestaResultado: null,
    leafletMap: null,
    leafletLayers: { zonas: null, catastro: null, alertas: null },
    pendingFocusZone: null
  };

  /* -------------------- HELPERS -------------------- */
  const fmtCLP = (n) => "$" + Math.round(n).toLocaleString("es-CL");
  const fmtNum = (n, d = 2) => Number(n).toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtInt = (n) => Math.round(n).toLocaleString("es-CL");

  function nowTimestamp() {
    const d = new Date();
    const pad = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function addAudit(accion, entidad, detalle) {
    state.auditLog.unshift({
      ts: nowTimestamp(),
      usuario: state.user ? state.user.nombre : "Sistema",
      rol: state.user ? state.user.rol : "SYSTEM",
      accion,
      entidad,
      detalle
    });
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 3200);
  }

  function escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function computeSha256(text) {
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode(text);
      const hash = await window.crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Fallback determinista simple si se abre sin contexto seguro
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ("fallback-" + (h >>> 0).toString(16).padStart(8, "0")).repeat(4).slice(0, 64);
  }

  /* -------------------- MOTOR DE CÁLCULO & 3-WAY MATCH -------------------- */
  function calculateModel() {
    const p = state.params;
    const isReal = state.mode === "REAL";
    const multPerdidas = 1 + (Number(p.factorPerdidasPct) || 0) / 100;
    const estresMult = 1 + (Number(p.estresFacturaPct) || 0) / 100;

    // Separación estricta Simular vs. Pagar
    const visibles = state.postes;
    const elegibles = isReal
      ? visibles.filter((x) => x.estadoVerificacion === "VERIFICADO_COMUNA")
      : visibles;
    const excluidosPorOrigen = visibles.length - elegibles.length;

    const unicos = elegibles.filter((x) => !x.duplicadoDe);
    const rows = elegibles.map((poste) => {
      const isOffGrid = poste.circuitoId === "OFF-GRID";
      const kwhTeorRaw = poste.duplicadoDe || isOffGrid
        ? 0
        : (poste.potenciaCatastroW / 1000) * p.horasMes * multPerdidas;
      const kwhCobRaw = isOffGrid
        ? 0
        : (poste.potenciaCobradaRefW / 1000) * p.horasMes * multPerdidas * estresMult;

      const energiaTeorClp = Math.round(kwhTeorRaw * p.tarifaKwh);
      const energiaCobClp = Math.round(kwhCobRaw * p.tarifaKwh);

      const apoyoTeorClp = !poste.duplicadoDe && !isOffGrid && poste.propiedad === "CGE" ? p.apoyoPosteCge : 0;
      const apoyoCobClp = !isOffGrid && poste.apoyoCobradoCge ? p.apoyoPosteCge : 0;

      const alertas = [];
      if (poste.duplicadoDe) {
        alertas.push({
          key: `${poste.posteId}:DUP`,
          tipo: "DUPLICADO_ESPACIAL",
          severidad: "CRITICA",
          titulo: `Duplicado espacial de ${poste.duplicadoDe}`,
          detalle: `Misma coordenada y empalme; excluido del teórico limpio y cobrado por CGE.`,
          sobrecobro: energiaCobClp + apoyoCobClp
        });
      }
      if (!poste.duplicadoDe && poste.potenciaCobradaRefW > poste.potenciaCatastroW) {
        alertas.push({
          key: `${poste.posteId}:POT_OBSOLETA`,
          tipo: "POTENCIA_OBSOLETA",
          severidad: "CRITICA",
          titulo: `Recambio ${poste.tecnologia} cobrado con potencia antigua`,
          detalle: `Catastro ${poste.potenciaCatastroW} W vs. cobro CGE ${poste.potenciaCobradaRefW} W.`,
          sobrecobro: energiaCobClp - energiaTeorClp
        });
      }
      if (!poste.duplicadoDe && !isOffGrid && poste.propiedad === "MUNICIPAL" && poste.apoyoCobradoCge) {
        alertas.push({
          key: `${poste.posteId}:APOYO_INDEBIDO`,
          tipo: "APOYO_INDEBIDO",
          severidad: "CRITICA",
          titulo: "Cobro de apoyo en poste municipal",
          detalle: `El poste pertenece al municipio; no corresponde arriendo CGE.`,
          sobrecobro: apoyoCobClp
        });
      }
      if (poste.te2Folio === "PENDIENTE") {
        const sev = poste.tecnologia === "LED" ? "CRITICA" : "ADVERTENCIA";
        alertas.push({
          key: `${poste.posteId}:SIN_TE2`,
          tipo: "SIN_TE2",
          severidad: sev,
          titulo: "Respaldo SEC TE-2 pendiente",
          detalle: poste.tecnologia === "LED"
            ? "Recambio LED sin folio TE-2 vigente (bloquea cierre limpio)."
            : "Luminaria antigua pendiente de regularización/recambio.",
          sobrecobro: 0
        });
      }
      if (poste.estadoOperativo === "APAGADA") {
        alertas.push({
          key: `${poste.posteId}:APAGADA`,
          tipo: "FALLA_APAGADA",
          severidad: "ADVERTENCIA",
          titulo: "Luminaria apagada cobrada como encendida",
          detalle: "Falla operativa reportada; revisar descuento SLA o mantención.",
          sobrecobro: 0
        });
      }
      if (!poste.duplicadoDe && poste.tecnologia === "NO_LED" && poste.te2Folio !== "PENDIENTE" && poste.estadoOperativo === "OPERATIVO") {
        alertas.push({
          key: `${poste.posteId}:DS1_LEGACY`,
          tipo: "NO_LED_LEGACY",
          severidad: "ADVERTENCIA",
          titulo: `Tecnología antigua (${poste.subtipo}) fuera de D.S. N° 1/2022`,
          detalle: "Candidato prioritario para recambio LED eficiente.",
          sobrecobro: 0
        });
      }

      return {
        poste,
        kwhTeorRaw,
        kwhCobRaw,
        energiaTeorClp,
        energiaCobClp,
        apoyoTeorClp,
        apoyoCobClp,
        brechaKwhRaw: kwhCobRaw - kwhTeorRaw,
        brechaClp: (energiaCobClp + apoyoCobClp) - (energiaTeorClp + apoyoTeorClp),
        alertas
      };
    });

    // Totales exactos (evitando error de redondeo por fila)
    const kwhTeorTotal = rows.reduce((s, r) => s + r.kwhTeorRaw, 0);
    const kwhCobTotal = rows.reduce((s, r) => s + r.kwhCobRaw, 0);
    const energiaTeorTotal = Math.round(kwhTeorTotal * p.tarifaKwh);
    const energiaCobTotal = Math.round(kwhCobTotal * p.tarifaKwh);
    const apoyoTeorTotal = rows.reduce((s, r) => s + r.apoyoTeorClp, 0);
    const apoyoCobTotal = rows.reduce((s, r) => s + r.apoyoCobClp, 0);
    const extrasFijos = unicos.length > 0 ? (Number(p.cargoFijo) || 0) + (Number(p.costoMantencionOm) || 0) : 0;

    const totalTeorico = energiaTeorTotal + apoyoTeorTotal + extrasFijos;
    const totalFacturado = energiaCobTotal + apoyoCobTotal + extrasFijos;
    const brechaKwh = kwhCobTotal - kwhTeorTotal;
    const brechaPct = kwhTeorTotal > 0 ? (brechaKwh / kwhTeorTotal) * 100 : 0;
    const brechaClp = totalFacturado - totalTeorico;
    const brechaClpPct = totalTeorico > 0 ? (brechaClp / totalTeorico) * 100 : 0;

    const todasAlertas = rows.flatMap((r) => r.alertas.map((a) => ({
      ...a,
      posteId: r.poste.posteId,
      macrozonaId: r.poste.macrozonaId,
      resuelta: Boolean(state.resolvedAlerts[a.key]),
      acta: state.resolvedAlerts[a.key] || ""
    })));

    if (p.estresFacturaPct >= 50 && kwhTeorTotal > 0) {
      todasAlertas.unshift({
        key: "GLOBAL:ESTRES_50",
        posteId: "GLOBAL",
        macrozonaId: "COMUNA",
        tipo: "ESTRES_SEVERO",
        severidad: "CRITICA",
        titulo: `Desvío severo de estrés simulado (+${p.estresFacturaPct}% en factura)`,
        detalle: "Escenario TEST-02 activado: supera umbral crítico de >= 50%.",
        sobrecobro: Math.round((kwhCobTotal - (kwhCobTotal / estresMult)) * p.tarifaKwh),
        resuelta: Boolean(state.resolvedAlerts["GLOBAL:ESTRES_50"]),
        acta: state.resolvedAlerts["GLOBAL:ESTRES_50"] || ""
      });
    }

    const criticasAbiertas = todasAlertas.filter((a) => a.severidad === "CRITICA" && !a.resuelta);
    const advAbiertas = todasAlertas.filter((a) => a.severidad === "ADVERTENCIA" && !a.resuelta);

    const ledCount = unicos.filter((x) => x.tecnologia === "LED" || x.tecnologia === "LED_SOLAR").length;
    const ds1Cumple = unicos.filter((x) => x.cumpleDs1 === "CUMPLE").length;
    const te2Vigentes = unicos.filter((x) => x.te2Folio && x.te2Folio !== "PENDIENTE").length;
    const pctLed = unicos.length ? (ledCount / unicos.length) * 100 : 0;
    const pctDs1 = unicos.length ? (ds1Cumple / unicos.length) * 100 : 0;
    const pctTe2 = unicos.length ? (te2Vigentes / unicos.length) * 100 : 0;
    const indiceCumplimiento = unicos.length ? (pctDs1 + pctTe2) / 2 : 0;

    // Semáforo ejecutivo
    let semaforo = "GREEN";
    let semaforoLabel = "VERDE · LISTO PARA DECRETO";
    if (isReal && excluidosPorOrigen > 0 && unicos.length === 0) {
      semaforo = "RED";
      semaforoLabel = "ROJO · SIN DATOS VERIFICADOS";
    } else if (brechaPct >= p.umbralCriticaPct || criticasAbiertas.length > 0 || indiceCumplimiento < p.umbralCumplimientoMinPct) {
      semaforo = "RED";
      semaforoLabel = "ROJO · DECRETO BLOQUEADO";
    } else if (brechaPct > p.umbralAdvertenciaPct || advAbiertas.length > 0) {
      semaforo = "AMBER";
      semaforoLabel = "AMARILLO · REVISAR OBSERVACIONES";
    }

    // Estado del periodo
    let estadoPeriodo = "CONCILIADO";
    if (state.notaCredito) estadoPeriodo = "CERRADO_DEFINITIVO";
    else if (state.frozen && brechaClp > 0) estadoPeriodo = "SEGUIMIENTO_NC";
    else if (state.frozen) estadoPeriodo = "CONGELADO";
    else if (state.approvals.alcaldia) estadoPeriodo = "DECRETADO";
    else if (state.approvals.daf) estadoPeriodo = "IMPUTADO_DAF";
    else if (state.approvals.control) estadoPeriodo = "VISADO_CONTROL";
    else if (state.approvals.tecnico) estadoPeriodo = "APROBADO_TECNICO";
    else if (criticasAbiertas.length > 0 || brechaClp > 0) estadoPeriodo = "OBJETADO_CONTRAPROPUESTA";

    // Bloqueos duros REQ-F01..F03
    const bloqueos = [];
    if (isReal && unicos.length === 0) {
      bloqueos.push("Modo Auditoría Real sin registros VERIFICADO_COMUNA (12 postes simulados excluidos).");
    }
    if (criticasAbiertas.length > 0) {
      bloqueos.push(`${criticasAbiertas.length} alerta(s) CRÍTICA(S) abierta(s) sin acta o resolución.`);
    }
    if (indiceCumplimiento < p.umbralCumplimientoMinPct && unicos.length > 0) {
      bloqueos.push(`Índice de cumplimiento (${indiceCumplimiento.toFixed(1)}%) bajo umbral mínimo (${p.umbralCumplimientoMinPct}%).`);
    }

    return {
      isReal,
      visibles,
      elegibles,
      unicos,
      excluidosPorOrigen,
      rows,
      kwhTeorTotal,
      kwhCobTotal,
      energiaTeorTotal,
      energiaCobTotal,
      apoyoTeorTotal,
      apoyoCobTotal,
      extrasFijos,
      totalTeorico,
      totalFacturado,
      brechaKwh,
      brechaPct,
      brechaClp,
      brechaClpPct,
      todasAlertas,
      criticasAbiertas,
      advAbiertas,
      ledCount,
      ds1Cumple,
      te2Vigentes,
      pctLed,
      pctDs1,
      pctTe2,
      indiceCumplimiento,
      semaforo,
      semaforoLabel,
      estadoPeriodo,
      bloqueos
    };
  }

  function zoneName(id) {
    const z = SEED.macrozonas.find((m) => m.id === id);
    return z ? z.nombre : id;
  }

  /* -------------------- LOGIN & NAVEGACIÓN -------------------- */
  function initLogin() {
    const sel = document.getElementById("login-user-select");
    const email = document.getElementById("login-email");
    const grid = document.getElementById("login-role-grid");

    sel.innerHTML = SEED.usuarios
      .map((u) => `<option value="${u.id}">${escHtml(u.etiqueta)} — ${escHtml(u.nombre)}</option>`)
      .join("");

    grid.innerHTML = SEED.usuarios
      .map(
        (u, idx) => `
      <button type="button" class="role-quick-btn ${idx === 0 ? "selected" : ""}" data-uid="${u.id}">
        <strong>${escHtml(u.etiqueta)}</strong>
        <span>${escHtml(u.rol)}</span>
      </button>`
      )
      .join("");

    const syncUser = (uid) => {
      const u = SEED.usuarios.find((x) => x.id === uid) || SEED.usuarios[0];
      sel.value = u.id;
      email.value = u.email;
      grid.querySelectorAll(".role-quick-btn").forEach((b) => {
        b.classList.toggle("selected", b.dataset.uid === u.id);
      });
    };

    syncUser(SEED.usuarios[0].id);
    sel.addEventListener("change", () => syncUser(sel.value));
    grid.querySelectorAll(".role-quick-btn").forEach((b) => {
      b.addEventListener("click", () => syncUser(b.dataset.uid));
    });

    document.getElementById("login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const u = SEED.usuarios.find((x) => x.id === sel.value) || SEED.usuarios[0];
      state.user = u;
      addAudit("LOGIN", "usuarios", `Inicio de sesión como ${u.rol}.`);
      document.getElementById("login-screen").classList.add("hidden");
      document.getElementById("app-shell").classList.remove("hidden");
      document.getElementById("user-avatar").textContent = u.iniciales;
      document.getElementById("user-name").textContent = u.nombre;
      document.getElementById("user-role").textContent = u.rol;
      navigateTo("home");
      showToast(`Bienvenido, ${u.nombre}`);
    });

    document.getElementById("btn-logout").addEventListener("click", () => {
      addAudit("LOGOUT", "usuarios", `Cierre de sesión de ${state.user.rol}.`);
      state.user = null;
      document.getElementById("app-shell").classList.add("hidden");
      document.getElementById("login-screen").classList.remove("hidden");
    });
  }

  const VIEW_META = {
    home: { bc: "Módulo G · Vista Ejecutiva", title: "Portada Ejecutiva — Decisión del Alcalde" },
    zonas: { bc: "Módulo B · Territorio", title: "Macro-Zonas y Población (INE)" },
    mapa: { bc: "Módulo C · GIS + SIM-POSTE", title: "Mapa Interactivo Leaflet y Simulador" },
    calculo: { bc: "Módulo D · Motor Financiero", title: "Parámetros, Sumas y Totales Teóricos" },
    conciliacion: { bc: "Módulo E · 3-Way Match", title: "Conciliación contra Factura CGE y Alertas" },
    contrapropuesta: { bc: "Módulo F · Auditoría y Cierre", title: "Contrapropuesta, Firmas y Congelamiento" },
    auditoria: { bc: "Módulo A · Gobernanza", title: "Acceso, Roles y Bitácora Forense" },
    ingesta: { bc: "Módulo H · Carga Controlada", title: "Ingesta de Plantillas CSV / GeoJSON" },
    criterios: { bc: "QA & Hoja de Ruta", title: "Criterios de Aceptación, Pruebas y Sprints" }
  };

  function navigateTo(view) {
    state.activeView = view;
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });
    document.querySelectorAll(".view").forEach((sec) => {
      sec.classList.toggle("active", sec.dataset.view === view);
    });
    const meta = VIEW_META[view] || VIEW_META.home;
    document.getElementById("topbar-breadcrumb").textContent = meta.bc;
    document.getElementById("topbar-title").textContent = meta.title;
    document.getElementById("sidebar").classList.remove("open");
    renderAll();

    if (view === "mapa") {
      setTimeout(() => {
        ensureLeafletMap();
        refreshLeafletMarkers();
        if (state.leafletMap) {
          state.leafletMap.invalidateSize();
          if (state.pendingFocusZone) {
            const z = SEED.macrozonas.find((m) => m.id === state.pendingFocusZone);
            if (z) state.leafletMap.setView(z.centro, z.zoom);
            state.pendingFocusZone = null;
          }
        }
      }, 60);
    }
  }

  function updateChrome(m) {
    document.getElementById("mode-demo").classList.toggle("active", state.mode === "DEMO");
    document.getElementById("mode-real").classList.toggle("active", state.mode === "REAL");

    const banner = document.getElementById("mode-banner");
    if (state.mode === "DEMO") {
      banner.className = "mode-banner banner-demo";
      banner.innerHTML = `<strong>Modo Laboratorio / Demo activo:</strong> muestra los <code>${m.visibles.length}</code> postes muestrales (<code>SIMULACION_REGLAMENTADA</code>) para entender el flujo completo. <strong>No son exigibles en un decreto real.</strong>`;
    } else {
      banner.className = "mode-banner banner-real";
      banner.innerHTML = `<strong>Modo Auditoría Real activo:</strong> excluye automáticamente <code>${m.excluidosPorOrigen}</code> registro(s) no verificados. Solo suma <code>VERIFICADO_COMUNA</code> en el monto exigible (<code>${fmtCLP(m.totalTeorico)}</code>).`;
    }

    document.getElementById("period-status-chip").textContent = m.estadoPeriodo;
    const pill = document.getElementById("topbar-semaphore");
    pill.textContent = `SEMÁFORO ${m.semaforo === "GREEN" ? "VERDE" : m.semaforo === "AMBER" ? "AMARILLO" : "ROJO"}`;
    pill.className = `traffic-pill traffic-${m.semaforo.toLowerCase()}`;

    const badge = document.getElementById("nav-alert-count");
    badge.textContent = m.criticasAbiertas.length;
    badge.style.display = m.criticasAbiertas.length > 0 ? "inline-block" : "none";
  }

  function renderAll() {
    const m = calculateModel();
    updateChrome(m);

    if (state.activeView === "home") renderHome(m);
    if (state.activeView === "zonas") renderZonas(m);
    if (state.activeView === "mapa") renderMapaView(m);
    if (state.activeView === "calculo") renderCalculo(m);
    if (state.activeView === "conciliacion") renderConciliacion(m);
    if (state.activeView === "contrapropuesta") renderContrapropuesta(m);
    if (state.activeView === "auditoria") renderAuditoria(m);
    if (state.activeView === "ingesta") renderIngesta(m);
    if (state.activeView === "criterios") renderCriterios(m);
  }

  /* ==================== RENDER: HOME (ALCALDE) ==================== */
  function renderHome(m) {
    const heroClass = m.semaforo === "GREEN" ? "hero-green" : m.semaforo === "AMBER" ? "hero-amber" : "hero-red";
    const heroTitle = m.semaforo === "GREEN"
      ? "Pago listo para decreto municipal"
      : m.semaforo === "AMBER"
        ? "Aprobar solo con observaciones técnicas"
        : m.isReal && m.unicos.length === 0
          ? "Decreto bloqueado — Sin postes verificados en Auditoría Real"
          : `Decreto bloqueado — Sobrecobro detectado (${fmtCLP(m.brechaClp)})`;

    const heroDesc = m.isReal && m.unicos.length === 0
      ? "Como los 12 postes de la muestra están marcados SIMULACION_REGLAMENTADA, el motor los protege y excluye del monto exigible ($0). Cambia a Modo Laboratorio / Demo para revisar la simulación completa."
      : `Cruce 3-Way Match sobre ${m.unicos.length} poste(s) únicos depurados (periodo 2026-12, ${SEED.folioDte}). Brecha energética: ${m.brechaKwh >= 0 ? "+" : ""}${fmtNum(m.brechaKwh)} kWh (${m.brechaPct >= 0 ? "+" : ""}${fmtNum(m.brechaPct, 1)}%).`;

    const costoHabMuestra = m.unicos.length ? (m.totalTeorico / SEED.poblacionTotal) : 0;
    const topMotivos = [...m.todasAlertas]
      .sort((a, b) => (b.sobrecobro - a.sobrecobro) || (a.severidad === "CRITICA" ? -1 : 1))
      .slice(0, 3);

    const zoneCards = SEED.macrozonas.map((z) => {
      const zRows = m.rows.filter((r) => r.poste.macrozonaId === z.id);
      const zCrit = m.todasAlertas.filter((a) => a.macrozonaId === z.id && a.severidad === "CRITICA" && !a.resuelta).length;
      const zAdv = m.todasAlertas.filter((a) => a.macrozonaId === z.id && a.severidad === "ADVERTENCIA" && !a.resuelta).length;
      const zBrecha = zRows.reduce((s, r) => s + r.brechaClp, 0);
      const sev = zCrit > 0 ? "sev-red" : zAdv > 0 ? "sev-amber" : "sev-green";
      const badge = zCrit > 0 ? `<span class="badge badge-red">${zCrit} crítica</span>` : zAdv > 0 ? `<span class="badge badge-amber">${zAdv} obs.</span>` : `<span class="badge badge-green">OK</span>`;
      return `
        <div class="zone-tile ${sev}" data-jump-zone="${z.id}">
          <div class="zone-tile-top">
            <strong style="font-size:12.5px;">${escHtml(z.nombre.split("/")[0].trim())}</strong>
            ${badge}
          </div>
          <div style="font-size:11.5px; color:var(--text-muted);">
            ${fmtInt(z.poblacion)} hab. · ${zRows.length} reg. muestra
          </div>
          <div style="font-size:12.5px; font-weight:700; margin-top:4px; color:${zBrecha > 0 ? "var(--red)" : "var(--text)"};">
            Brecha: ${zBrecha > 0 ? "+" : ""}${fmtCLP(zBrecha)}
          </div>
        </div>`;
    }).join("");

    const steps = [
      { n: "1", t: "SIG / Aseo", s: "Catastro cargado", cls: "done" },
      { n: "2", t: "ITO / Eléctrico", s: state.approvals.tecnico ? "Visado" : (m.bloqueos.length ? "Bloqueado" : "Pendiente"), cls: state.approvals.tecnico ? "done" : (m.bloqueos.length ? "blocked" : "current") },
      { n: "3", t: "Control Interno", s: state.approvals.control ? "Visado" : "Pendiente", cls: state.approvals.control ? "done" : (state.approvals.tecnico ? "current" : "") },
      { n: "4", t: "Finanzas (DAF)", s: state.approvals.daf ? "Imputado" : "Pendiente", cls: state.approvals.daf ? "done" : (state.approvals.control ? "current" : "") },
      { n: "5", t: "Alcaldía / Cierre", s: state.frozen ? (state.notaCredito ? "Cerrado NC" : "Congelado") : (state.approvals.alcaldia ? "Decretado" : "Pendiente"), cls: state.frozen || state.approvals.alcaldia ? "done" : (state.approvals.daf ? "current" : "") }
    ];

    document.getElementById("home-container").innerHTML = `
      <div class="stack">
        <div class="hero-semaphore ${heroClass}">
          <div>
            <div class="hero-kicker">Decisión Ejecutiva · ${SEED.comuna} · ${SEED.periodo}</div>
            <h3>${escHtml(heroTitle)}</h3>
            <p>${escHtml(heroDesc)}</p>
          </div>
          <div class="hero-actions">
            <button class="btn" style="background:rgba(255,255,255,0.16); border-color:rgba(255,255,255,0.35); color:#fff;" data-nav-go="conciliacion">Ver 3-Way Match</button>
            <button class="btn" style="background:#fff; color:#0f172a; border-color:#fff;" data-nav-go="contrapropuesta">Ir a Contrapropuesta</button>
          </div>
        </div>

        <div class="grid grid-5">
          <div class="kpi-card">
            <div class="kpi-label">1. Cobrado por CGE</div>
            <div class="kpi-value">${fmtCLP(m.totalFacturado)}</div>
            <div class="kpi-sub">${fmtNum(m.kwhCobTotal)} kWh · ${m.elegibles.length} reg.</div>
          </div>
          <div class="kpi-card kpi-green">
            <div class="kpi-label">2. Calculado Municipio</div>
            <div class="kpi-value">${fmtCLP(m.totalTeorico)}</div>
            <div class="kpi-sub">${fmtNum(m.kwhTeorTotal)} kWh · ${m.unicos.length} únicos</div>
          </div>
          <div class="kpi-card ${m.brechaClp > 0 ? "kpi-red" : "kpi-green"}">
            <div class="kpi-label">3. Riesgo de Sobrepago</div>
            <div class="kpi-value">${m.brechaClp > 0 ? "+" : ""}${fmtCLP(m.brechaClp)}</div>
            <div class="kpi-sub">${m.brechaClpPct >= 0 ? "+" : ""}${fmtNum(m.brechaClpPct, 1)}% sobre teórico</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">4. Aceptado vs. Retenido</div>
            <div class="kpi-value">${fmtCLP(m.totalTeorico)}</div>
            <div class="kpi-sub">Retenido/obj.: <strong>${fmtCLP(Math.max(0, m.brechaClp))}</strong></div>
          </div>
          <div class="kpi-card ${m.pctDs1 < 50 ? "kpi-amber" : "kpi-green"}">
            <div class="kpi-label">5. % LED y D.S. N° 1/2022</div>
            <div class="kpi-value">${fmtNum(m.pctLed, 0)}% LED</div>
            <div class="kpi-sub">Cumpl. D.S. 1: ${fmtNum(m.pctDs1, 0)}% · Muestra $${costoHabMuestra.toFixed(2)}/hab.</div>
          </div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Top 3 motivos de la diferencia (en lenguaje simple)</div>
                <div class="card-subtitle">Explicación ejecutiva antes de aprobar o retener el pago.</div>
              </div>
              <button class="btn btn-sm" data-nav-go="mapa">Abrir mapa</button>
            </div>
            ${topMotivos.length === 0 ? `<div class="callout callout-green">No hay alertas activas en el modo seleccionado.</div>` : `
              <div class="reason-list">
                ${topMotivos.map((a) => `
                  <div class="reason-item">
                    <div>
                      <strong>${escHtml(a.posteId)} — ${escHtml(a.titulo)}</strong>
                      <span>${escHtml(a.detalle)}</span>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                      <span class="badge ${a.severidad === "CRITICA" ? "badge-red" : "badge-amber"}">${a.severidad}</span>
                      ${a.sobrecobro > 0 ? `<div style="font-weight:800; color:var(--red); margin-top:4px;">+${fmtCLP(a.sobrecobro)}</div>` : ""}
                    </div>
                  </div>`).join("")}
              </div>
            `}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Mapa de calor por macro-zona (Iquique)</div>
                <div class="card-subtitle">Haz clic en cualquier zona para enfocarla en el mapa Leaflet.</div>
              </div>
              <span class="badge badge-blue">199.587 hab. INE</span>
            </div>
            <div class="grid grid-2" style="gap:10px;">
              ${zoneCards}
            </div>
            <div class="callout callout-blue mt-12">
              <strong>Escala comunal de referencia (PRD):</strong> sobre un escenario de <code>14.000</code> luminarias LED equivalentes (<code>110 W</code>, <code>330 h/mes</code>, <code>$271/kWh</code>), el gasto comunal estimado es <strong>~$137,6M/mes (~$690/hab./mes)</strong>. Esta maqueta valida el motor exacto con <strong>12 postes muestrales</strong>.
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Trazabilidad de firmas previas (circuito municipal)</div>
              <div class="card-subtitle">Flujo secuencial exigido antes de emitir decreto y congelar el mes.</div>
            </div>
            <span class="status-chip">${m.estadoPeriodo}</span>
          </div>
          <div class="stepper">
            ${steps.map((s) => `
              <div class="step-box ${s.cls}">
                <div class="step-num">Paso ${s.n}</div>
                <strong style="font-size:13px;">${escHtml(s.t)}</strong>
                <span style="font-size:11.5px; color:var(--text-muted);">${escHtml(s.s)}</span>
              </div>`).join("")}
          </div>
        </div>
      </div>
    `;

    document.querySelectorAll("[data-nav-go]").forEach((b) => b.addEventListener("click", () => navigateTo(b.dataset.navGo)));
    document.querySelectorAll("[data-jump-zone]").forEach((el) => {
      el.addEventListener("click", () => {
        state.pendingFocusZone = el.dataset.jumpZone;
        state.filters.zona = el.dataset.jumpZone;
        navigateTo("mapa");
      });
    });
  }

  /* ==================== RENDER: MÓDULO B (ZONAS) ==================== */
  function renderZonas(m) {
    const rows = SEED.macrozonas.map((z) => {
      const zRows = m.rows.filter((r) => r.poste.macrozonaId === z.id && !r.poste.duplicadoDe);
      const zKwh = zRows.reduce((s, r) => s + r.kwhTeorRaw, 0);
      const zClp = zRows.reduce((s, r) => s + r.energiaTeorClp + r.apoyoTeorClp, 0);
      const lum1000Escala = ((z.escalaLuminariasRef / z.poblacion) * 1000).toFixed(1);
      return `
        <tr>
          <td><strong>${escHtml(z.nombre)}</strong><div style="font-size:11px; color:var(--text-muted);">${escHtml(z.nota)}</div></td>
          <td class="num">${fmtInt(z.poblacion)}</td>
          <td class="num">${zRows.length}</td>
          <td class="num">${fmtNum(zKwh)}</td>
          <td class="num">${fmtCLP(zClp)}</td>
          <td class="num">${fmtInt(z.escalaLuminariasRef)}</td>
          <td class="num">${lum1000Escala}</td>
          <td><span class="badge badge-blue">${z.estadoVerificacion}</span></td>
          <td><button class="btn btn-sm" data-focus-z="${z.id}">Ver en mapa</button></td>
        </tr>`;
    }).join("");

    document.getElementById("zonas-container").innerHTML = `
      <div class="stack">
        <div class="grid grid-3">
          <div class="kpi-card">
            <div class="kpi-label">Población oficial Iquique (Censo 2024)</div>
            <div class="kpi-value">${fmtInt(SEED.poblacionTotal)} hab.</div>
            <div class="kpi-sub">Urbana: ${fmtInt(SEED.poblacionUrbana)} · Rural: ${fmtInt(SEED.poblacionRural)} · <span class="badge badge-green">VERIFICADO_COMUNA</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Macro-zonas activas</div>
            <div class="kpi-value">${SEED.macrozonas.length}</div>
            <div class="kpi-sub">Vigencia versionada (REQ-B02)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Ratio cobertura escala comunal</div>
            <div class="kpi-value">70,1 lum.</div>
            <div class="kpi-sub">Por cada 1.000 habitantes (sobre 14.000 ref.)</div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Matriz territorial y cobertura por macro-zona</div>
              <div class="card-subtitle">Distingue la muestra activa (11 postes únicos) de la escala comunal referencial (14.000).</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Macro-zona</th>
                  <th class="num">Hab. est.</th>
                  <th class="num">Postes únicos (muestra)</th>
                  <th class="num">kWh/mes (muestra)</th>
                  <th class="num">$ teórico (muestra)</th>
                  <th class="num">Lum. ref. (escala)</th>
                  <th class="num">Lum / 1.000 hab.</th>
                  <th>Trazabilidad</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.querySelectorAll("[data-focus-z]").forEach((b) => {
      b.addEventListener("click", () => {
        state.pendingFocusZone = b.dataset.focusZ;
        state.filters.zona = b.dataset.focusZ;
        navigateTo("mapa");
      });
    });
  }

  /* ==================== RENDER: MÓDULO C (MAPA + SIMULADOR) ==================== */
  function getFilteredRows(m) {
    const f = state.filters;
    return m.rows.filter((r) => {
      const p = r.poste;
      if (f.zona !== "TODAS" && p.macrozonaId !== f.zona) return false;
      if (f.tecnologia !== "TODAS" && p.tecnologia !== f.tecnologia) return false;
      if (f.propiedad !== "TODAS" && p.propiedad !== f.propiedad) return false;
      if (f.te2 === "CON_TE2" && p.te2Folio === "PENDIENTE") return false;
      if (f.te2 === "PENDIENTE" && p.te2Folio !== "PENDIENTE") return false;
      if (f.operativo !== "TODOS" && p.estadoOperativo !== f.operativo) return false;
      if (f.soloAlertas && r.alertas.length === 0) return false;
      return true;
    });
  }

  function computeSimResult() {
    const ref = state.postes.find((p) => p.posteId === state.sim.posteRefId) || state.postes[0];
    const h = Number(state.sim.horasMes) || 330;
    const potOldW = ref.potenciaCatastroW;
    const potNewW = state.sim.nuevaTech === "LED_SOLAR" ? 0 : (Number(state.sim.nuevaPotenciaW) || 0);
    const dw = potNewW - potOldW;
    const kwhOld = (potOldW / 1000) * h;
    const kwhNew = (potNewW / 1000) * h;
    const dkwh = kwhNew - kwhOld;
    const apoyoOld = ref.propiedad === "CGE" ? state.params.apoyoPosteCge : 0;
    const apoyoNew = state.sim.nuevaPropiedad === "CGE" && state.sim.nuevaTech !== "LED_SOLAR" ? state.params.apoyoPosteCge : 0;
    const ahorroMes = Math.round((kwhOld - kwhNew) * state.params.tarifaKwh + (apoyoOld - apoyoNew));
    return { ref, potOldW, potNewW, dw, kwhOld, kwhNew, dkwh, ahorroMes, ahorroAno: ahorroMes * 12 };
  }

  function renderMapaView(m) {
    const filtered = getFilteredRows(m);
    const simRes = computeSimResult();

    const tableRows = filtered.map((r) => {
      const p = r.poste;
      const crit = r.alertas.some((a) => a.severidad === "CRITICA");
      const adv = r.alertas.some((a) => a.severidad === "ADVERTENCIA");
      const techBadge = p.tecnologia === "LED" ? "badge-green" : p.tecnologia === "LED_SOLAR" ? "badge-blue" : "badge-amber";
      return `
        <tr class="${p.duplicadoDe ? "row-dup" : ""}">
          <td><strong>${escHtml(p.posteId)}</strong>${p.duplicadoDe ? `<div class="badge badge-red">DUP ${escHtml(p.duplicadoDe)}</div>` : ""}</td>
          <td>${escHtml(p.direccion)}<div style="font-size:11px; color:var(--text-muted);">${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}</div></td>
          <td><span class="badge ${techBadge}">${escHtml(p.subtipo)}</span></td>
          <td>${escHtml(p.propiedad)}</td>
          <td class="num">${p.potenciaCatastroW} W</td>
          <td class="num" style="color:${p.potenciaCobradaRefW > p.potenciaCatastroW ? "var(--red)" : "inherit"}; font-weight:${p.potenciaCobradaRefW > p.potenciaCatastroW ? "800" : "400"};">${p.potenciaCobradaRefW} W</td>
          <td><span class="badge ${p.te2Folio === "PENDIENTE" ? "badge-red" : "badge-slate"}">${escHtml(p.te2Folio)}</span></td>
          <td><span class="badge ${p.estadoOperativo === "APAGADA" ? "badge-amber" : "badge-green"}">${escHtml(p.estadoOperativo)}</span></td>
          <td>${crit ? `<span class="badge badge-red">CRÍTICA</span>` : adv ? `<span class="badge badge-amber">OBS.</span>` : `<span class="badge badge-green">OK</span>`}</td>
          <td><button class="btn btn-sm" data-sim-pick="${escHtml(p.posteId)}">Simular</button></td>
        </tr>`;
    }).join("");

    const zOptions = SEED.macrozonas.map((z) => `<option value="${z.id}" ${state.filters.zona === z.id ? "selected" : ""}>${escHtml(z.nombre.split("/")[0].trim())}</option>`).join("");
    const simPosteOptions = state.postes.filter((p) => !p.duplicadoDe).map((p) => `<option value="${p.posteId}" ${state.sim.posteRefId === p.posteId ? "selected" : ""}>${p.posteId} (${p.subtipo} ${p.potenciaCatastroW}W)</option>`).join("");

    document.getElementById("mapa-container").innerHTML = `
      <div class="stack">
        <div class="grid grid-map">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Mapa interactivo Leaflet — Iquique (${filtered.length} postes visibles)</div>
                <div class="card-subtitle">Coordenadas reales de referencia por macro-zona · Datos marcados <code>SIMULACION_REGLAMENTADA</code>.</div>
              </div>
              <button class="btn btn-sm" id="btn-fit-iquique">Ver toda la comuna</button>
            </div>

            <div class="layer-toggles">
              <label><input type="checkbox" id="layer-zonas" ${state.layers.zonas ? "checked" : ""} /> Capa referencia macro-zonas</label>
              <label><input type="checkbox" id="layer-catastro" ${state.layers.catastro ? "checked" : ""} /> Capa catastro postes</label>
              <label><input type="checkbox" id="layer-alertas" ${state.layers.alertas ? "checked" : ""} /> Anillos de alerta crítica</label>
            </div>

            <div class="map-toolbar">
              <label class="field"><span>Macro-zona</span><select id="f-zona"><option value="TODAS">Todas</option>${zOptions}</select></label>
              <label class="field"><span>Tecnología</span><select id="f-tech">
                <option value="TODAS" ${state.filters.tecnologia === "TODAS" ? "selected" : ""}>Todas</option>
                <option value="LED" ${state.filters.tecnologia === "LED" ? "selected" : ""}>LED</option>
                <option value="LED_SOLAR" ${state.filters.tecnologia === "LED_SOLAR" ? "selected" : ""}>LED Solar</option>
                <option value="NO_LED" ${state.filters.tecnologia === "NO_LED" ? "selected" : ""}>No LED (normal)</option>
              </select></label>
              <label class="field"><span>Propiedad</span><select id="f-prop">
                <option value="TODAS" ${state.filters.propiedad === "TODAS" ? "selected" : ""}>Todas</option>
                <option value="MUNICIPAL" ${state.filters.propiedad === "MUNICIPAL" ? "selected" : ""}>Municipal</option>
                <option value="CGE" ${state.filters.propiedad === "CGE" ? "selected" : ""}>CGE</option>
              </select></label>
              <label class="field"><span>Respaldo TE-2</span><select id="f-te2">
                <option value="TODAS" ${state.filters.te2 === "TODAS" ? "selected" : ""}>Todos</option>
                <option value="CON_TE2" ${state.filters.te2 === "CON_TE2" ? "selected" : ""}>Con TE-2</option>
                <option value="PENDIENTE" ${state.filters.te2 === "PENDIENTE" ? "selected" : ""}>TE-2 Pendiente</option>
              </select></label>
              <label class="field" style="flex:0; min-width:110px;">
                <span>&nbsp;</span>
                <label style="display:flex; gap:6px; align-items:center; height:34px; font-size:12px; cursor:pointer;">
                  <input type="checkbox" id="f-alertas" ${state.filters.soloAlertas ? "checked" : ""} /> Solo alertas
                </label>
              </label>
            </div>

            <div id="leaflet-map" class="leaflet-box"></div>

            <div class="map-legend">
              <span><span class="dot" style="background:#15803d;"></span>LED operativo OK</span>
              <span><span class="dot" style="background:#0284c7;"></span>LED Solar off-grid</span>
              <span><span class="dot" style="background:#d97706;"></span>No LED / Advertencia</span>
              <span><span class="dot" style="background:#b91c1c;"></span>Alerta crítica / Duplicado</span>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Simulador de Poste (<code>SIM-POSTE</code>)</div>
                <div class="card-subtitle">Prueba un recambio (ej. Sodio 250W → LED 90W) sin contaminar el catastro real.</div>
              </div>
              <span class="badge badge-blue">SIMULACIÓN</span>
            </div>

            <div class="stack" style="gap:10px;">
              <label class="field"><span>Poste base</span><select id="sim-poste">${simPosteOptions}</select></label>
              <div class="grid grid-2" style="gap:10px;">
                <label class="field"><span>Nueva tecnología</span><select id="sim-tech">
                  <option value="LED" ${state.sim.nuevaTech === "LED" ? "selected" : ""}>LED (red)</option>
                  <option value="LED_SOLAR" ${state.sim.nuevaTech === "LED_SOLAR" ? "selected" : ""}>LED Solar (0 kWh red)</option>
                  <option value="NO_LED" ${state.sim.nuevaTech === "NO_LED" ? "selected" : ""}>No LED</option>
                </select></label>
                <label class="field"><span>Nueva potencia (W)</span><input id="sim-w" type="number" min="0" max="500" value="${state.sim.nuevaPotenciaW}" ${state.sim.nuevaTech === "LED_SOLAR" ? "disabled" : ""} /></label>
              </div>
              <div class="grid grid-2" style="gap:10px;">
                <label class="field"><span>Horas / mes</span><input id="sim-horas" type="number" min="30" max="720" value="${state.sim.horasMes}" /></label>
                <label class="field"><span>Propiedad poste</span><select id="sim-prop">
                  <option value="MUNICIPAL" ${state.sim.nuevaPropiedad === "MUNICIPAL" ? "selected" : ""}>MUNICIPAL ($0 apoyo)</option>
                  <option value="CGE" ${state.sim.nuevaPropiedad === "CGE" ? "selected" : ""}>CGE (${fmtCLP(state.params.apoyoPosteCge)} apoyo)</option>
                </select></label>
              </div>
            </div>

            <div class="sim-result">
              <div class="sim-metric">
                <strong style="color:${simRes.dw <= 0 ? "var(--green)" : "var(--red)"};">${simRes.dw > 0 ? "+" : ""}${simRes.dw} W</strong>
                <span>Delta potencia (ΔW)</span>
              </div>
              <div class="sim-metric">
                <strong style="color:${simRes.dkwh <= 0 ? "var(--green)" : "var(--red)"};">${simRes.dkwh > 0 ? "+" : ""}${fmtNum(simRes.dkwh, 1)} kWh</strong>
                <span>Delta energía / mes</span>
              </div>
              <div class="sim-metric">
                <strong style="color:${simRes.ahorroMes >= 0 ? "var(--green)" : "var(--red)"};">${simRes.ahorroMes >= 0 ? fmtCLP(simRes.ahorroMes) : "-" + fmtCLP(Math.abs(simRes.ahorroMes))}</strong>
                <span>Ahorro estimado / mes</span>
              </div>
              <div class="sim-metric">
                <strong style="color:${simRes.ahorroAno >= 0 ? "var(--green)" : "var(--red)"};">${simRes.ahorroAno >= 0 ? fmtCLP(simRes.ahorroAno) : "-" + fmtCLP(Math.abs(simRes.ahorroAno))}</strong>
                <span>Ahorro proyectado / año</span>
              </div>
            </div>

            <div class="callout ${state.sim.nuevaTech === "NO_LED" ? "callout-amber" : "callout-green"} mt-12">
              <strong>Impacto normativo:</strong> ${state.sim.nuevaTech === "NO_LED"
                ? "No cumple D.S. N° 1/2022 para recambio."
                : "Cumple D.S. N° 1/2022 (requiere luminaria certificada y actualizar trámite SEC TE-2 con instalador Clase A o B)."}
            </div>

            <button class="btn btn-primary btn-block mt-12" id="btn-save-sim">Registrar escenario en bitácora (sin tocar catastro)</button>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Catastro tabular de postes (Base atómica de pago)</div>
              <div class="card-subtitle">Mostrando ${filtered.length} de ${m.elegibles.length} registros elegibles en modo ${state.mode}.</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Poste ID</th>
                  <th>Lugar / Coordenadas</th>
                  <th>Tecnología</th>
                  <th>Propiedad</th>
                  <th class="num">Cat. (W)</th>
                  <th class="num">Cob. CGE (W)</th>
                  <th>TE-2</th>
                  <th>Estado op.</th>
                  <th>Auditoría</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                ${tableRows || `<tr><td colspan="10" style="text-align:center; color:var(--text-muted); padding:20px;">Sin postes para este filtro / modo.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    // Bind filter events
    const bindFilter = (id, key, isCheck = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("change", () => {
        state.filters[key] = isCheck ? el.checked : el.value;
        renderMapaView(calculateModel());
        ensureLeafletMap();
        refreshLeafletMarkers();
      });
    };
    bindFilter("f-zona", "zona");
    bindFilter("f-tech", "tecnologia");
    bindFilter("f-prop", "propiedad");
    bindFilter("f-te2", "te2");
    bindFilter("f-alertas", "soloAlertas", true);

    ["zonas", "catastro", "alertas"].forEach((k) => {
      const el = document.getElementById("layer-" + k);
      if (el) {
        el.addEventListener("change", () => {
          state.layers[k] = el.checked;
          refreshLeafletMarkers();
        });
      }
    });

    document.getElementById("btn-fit-iquique")?.addEventListener("click", () => {
      if (state.leafletMap) state.leafletMap.setView([-20.34, -70.15], 11);
    });

    // Simulador
    const updateSim = () => {
      state.sim.posteRefId = document.getElementById("sim-poste").value;
      state.sim.nuevaTech = document.getElementById("sim-tech").value;
      state.sim.nuevaPotenciaW = Number(document.getElementById("sim-w").value) || 0;
      state.sim.horasMes = Number(document.getElementById("sim-horas").value) || 330;
      state.sim.nuevaPropiedad = document.getElementById("sim-prop").value;
      renderMapaView(calculateModel());
      ensureLeafletMap();
      refreshLeafletMarkers();
    };
    ["sim-poste", "sim-tech", "sim-w", "sim-horas", "sim-prop"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", updateSim);
    });
    document.querySelectorAll("[data-sim-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = state.postes.find((p) => p.posteId === btn.dataset.simPick);
        if (picked) {
          state.sim.posteRefId = picked.posteId;
          state.sim.nuevaPropiedad = picked.propiedad;
          renderMapaView(calculateModel());
          ensureLeafletMap();
          refreshLeafletMarkers();
          showToast(`Cargado ${picked.posteId} en simulador.`);
        }
      });
    });

    document.getElementById("btn-save-sim")?.addEventListener("click", () => {
      const r = computeSimResult();
      addAudit(
        "SIM_POSTE",
        "postes_luminarias",
        `Escenario SIMULACION_REGLAMENTADA sobre ${r.ref.posteId}: ${r.potOldW}W → ${r.potNewW}W (${state.sim.nuevaTech}), ΔkWh=${r.dkwh.toFixed(1)}/mes, ahorro=${fmtCLP(r.ahorroMes)}/mes.`
      );
      showToast("Escenario registrado en bitácora sin modificar catastro real.");
    });

    // Asegurar mapa cuando se re-renderiza
    if (document.getElementById("leaflet-map")) {
      setTimeout(() => {
        ensureLeafletMap();
        refreshLeafletMarkers();
      }, 10);
    }
  }

  function ensureLeafletMap() {
    const el = document.getElementById("leaflet-map");
    if (!el) return;
    if (!window.L) {
      el.innerHTML = `<div style="padding:24px; color:#334155;"><strong>Leaflet no cargó (posible entorno sin internet).</strong> La tabla inferior y el simulador siguen funcionando completos.</div>`;
      return;
    }
    if (state.leafletMap && state.leafletMap._container === el) return;
    if (state.leafletMap) {
      state.leafletMap.remove();
      state.leafletMap = null;
    }
    const map = window.L.map(el).setView([-20.34, -70.15], 11);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);
    state.leafletMap = map;
    state.leafletLayers.zonas = window.L.layerGroup().addTo(map);
    state.leafletLayers.catastro = window.L.layerGroup().addTo(map);
    state.leafletLayers.alertas = window.L.layerGroup().addTo(map);
  }

  function refreshLeafletMarkers() {
    if (!state.leafletMap || !window.L) return;
    const { zonas, catastro, alertas } = state.leafletLayers;
    zonas.clearLayers();
    catastro.clearLayers();
    alertas.clearLayers();

    const m = calculateModel();
    const filtered = getFilteredRows(m);

    if (state.layers.zonas) {
      SEED.macrozonas.forEach((z) => {
        const radius = z.id === "MZ-CS" ? 3000 : 750;
        window.L.circle(z.centro, {
          radius,
          color: z.color,
          fillColor: z.color,
          fillOpacity: 0.12,
          weight: 1.5,
          dashArray: "4 4"
        }).bindPopup(`<strong>${escHtml(z.nombre)}</strong><br/>Población est.: ${fmtInt(z.poblacion)} hab.<br/>${escHtml(z.nota)}`).addTo(zonas);
      });
    }

    filtered.forEach((r) => {
      const p = r.poste;
      const hasCrit = r.alertas.some((a) => a.severidad === "CRITICA" && !a.resuelta);
      const hasAdv = r.alertas.some((a) => a.severidad === "ADVERTENCIA" && !a.resuelta);
      const color = hasCrit ? "#b91c1c" : p.tecnologia === "LED_SOLAR" ? "#0284c7" : (hasAdv || p.tecnologia === "NO_LED") ? "#d97706" : "#15803d";

      if (state.layers.alertas && hasCrit) {
        window.L.circleMarker([p.lat, p.lon], {
          radius: 17,
          color: "#ef4444",
          fillColor: "#ef4444",
          fillOpacity: 0.18,
          weight: 2
        }).addTo(alertas);
      }

      if (state.layers.catastro) {
        const jitterLat = p.duplicadoDe ? p.lat + 0.00018 : p.lat;
        const jitterLon = p.duplicadoDe ? p.lon + 0.00022 : p.lon;
        const popup = `
          <div style="font-size:12px; line-height:1.45; min-width:210px;">
            <strong>${escHtml(p.posteId)}</strong> ${p.duplicadoDe ? '<span style="color:#b91c1c;">(DUP)</span>' : ""}<br/>
            <span>${escHtml(p.direccion)}</span><br/>
            <hr style="margin:6px 0; border:0; border-top:1px solid #e2e8f0;"/>
            Tecnología: <strong>${escHtml(p.subtipo)}</strong><br/>
            Propiedad: <strong>${escHtml(p.propiedad)}</strong><br/>
            Potencia catastro / cobro: <strong>${p.potenciaCatastroW}W / ${p.potenciaCobradaRefW}W</strong><br/>
            TE-2: <strong>${escHtml(p.te2Folio)}</strong> · D.S. 1/2022: <strong>${escHtml(p.cumpleDs1)}</strong><br/>
            Estado: <strong>${escHtml(p.estadoOperativo)}</strong><br/>
            Energía teórica: <strong>${fmtNum(r.kwhTeorRaw)} kWh/mes</strong> (${fmtCLP(r.energiaTeorClp)})
            ${r.alertas.length ? `<div style="margin-top:6px; color:#b91c1c;"><strong>Alertas:</strong> ${r.alertas.map((a) => escHtml(a.titulo)).join(" · ")}</div>` : ""}
          </div>`;

        window.L.circleMarker([jitterLat, jitterLon], {
          radius: 9,
          color: "#ffffff",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.96
        }).bindPopup(popup).addTo(catastro);
      }
    });
  }

  /* ==================== RENDER: MÓDULO D (CÁLCULO) ==================== */
  function renderCalculo(m) {
    const p = state.params;
    const byCircuito = {};
    m.rows.forEach((r) => {
      const c = r.poste.circuitoId;
      if (!byCircuito[c]) byCircuito[c] = { count: 0, kw: 0, kwhTeor: 0, kwhCob: 0, teorClp: 0, cobClp: 0 };
      if (!r.poste.duplicadoDe) {
        byCircuito[c].count += 1;
        byCircuito[c].kw += (c === "OFF-GRID" ? 0 : r.poste.potenciaCatastroW / 1000);
      }
      byCircuito[c].kwhTeor += r.kwhTeorRaw;
      byCircuito[c].kwhCob += r.kwhCobRaw;
      byCircuito[c].teorClp += r.energiaTeorClp + r.apoyoTeorClp;
      byCircuito[c].cobClp += r.energiaCobClp + r.apoyoCobClp;
    });

    document.getElementById("calculo-container").innerHTML = `
      <div class="stack">
        <div class="grid grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Parámetros tarifarios y operativos (versionables)</div>
                <div class="card-subtitle">Modificar cualquier valor recalcula al instante los totales, 3-Way Match y portada del Alcalde.</div>
              </div>
              <button class="btn btn-sm" id="btn-reset-params">Restaurar seed PRD</button>
            </div>
            <div class="grid grid-2" style="gap:12px;">
              <label class="field"><span>Horas de encendido / mes</span><input id="p-horas" type="number" value="${p.horasMes}" /></label>
              <label class="field"><span>Tarifa energía ($/kWh)</span><input id="p-tarifa" type="number" value="${p.tarifaKwh}" /></label>
              <label class="field"><span>Factor pérdidas técnicas (%)</span><input id="p-perdidas" type="number" step="0.5" value="${p.factorPerdidasPct}" /></label>
              <label class="field"><span>Apoyo poste CGE ($/mes)</span><input id="p-apoyo" type="number" value="${p.apoyoPosteCge}" /></label>
              <label class="field"><span>Cargo fijo empalme ($/mes)</span><input id="p-fijo" type="number" value="${p.cargoFijo}" /></label>
              <label class="field"><span>Mantención O&M ($/mes)</span><input id="p-om" type="number" value="${p.costoMantencionOm}" /></label>
            </div>
            <button class="btn btn-primary mt-12" id="btn-apply-params" ${state.frozen ? "disabled" : ""}>Aplicar parámetros y recalcular</button>
            ${state.frozen ? `<div class="callout callout-amber mt-8">Periodo congelado: para cambiar tarifas debes abrir un periodo nuevo.</div>` : ""}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Resumen del motor de cálculo (<code>CALC-ENG</code>)</div>
                <div class="card-subtitle">Modo activo: <strong>${state.mode}</strong> · Excluidos por origen: <strong>${m.excluidosPorOrigen}</strong></div>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <tbody>
                  <tr><td>Postes únicos depurados</td><td class="num"><strong>${m.unicos.length}</strong> (${m.ledCount} LED/solar)</td></tr>
                  <tr><td>Energía teórica mensual</td><td class="num"><strong>${fmtNum(m.kwhTeorTotal)} kWh</strong></td></tr>
                  <tr><td>Costo energía teórico</td><td class="num">${fmtCLP(m.energiaTeorTotal)}</td></tr>
                  <tr><td>Apoyo postación CGE teórico</td><td class="num">${fmtCLP(m.apoyoTeorTotal)}</td></tr>
                  <tr><td>Cargo fijo + O&M</td><td class="num">${fmtCLP(m.extrasFijos)}</td></tr>
                  <tr style="background:var(--primary-soft);"><td><strong>Costo Total de Referencia</strong></td><td class="num"><strong style="font-size:15px;">${fmtCLP(m.totalTeorico)}</strong></td></tr>
                  <tr><td>Cumplimiento D.S. N° 1/2022</td><td class="num">${fmtNum(m.pctDs1, 1)}%</td></tr>
                  <tr><td>Respaldo SEC TE-2 vigente</td><td class="num">${fmtNum(m.pctTe2, 1)}%</td></tr>
                </tbody>
              </table>
            </div>
            <div class="callout callout-blue mt-12">
              <code>Costo_Total = (kW × h × (1 + pérdidas) × $/kWh) + Cargo_Fijo + Apoyo_Postes + O&amp;M</code>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Desglose por circuito / empalme</div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Circuito</th>
                  <th class="num">Postes únicos</th>
                  <th class="num">Potencia red (kW)</th>
                  <th class="num">kWh teórico</th>
                  <th class="num">kWh facturado</th>
                  <th class="num">Teórico ($)</th>
                  <th class="num">Facturado ($)</th>
                </tr>
              </thead>
              <tbody>
                ${Object.entries(byCircuito).map(([c, v]) => `
                  <tr>
                    <td><strong>${escHtml(c)}</strong></td>
                    <td class="num">${v.count}</td>
                    <td class="num">${fmtNum(v.kw, 3)}</td>
                    <td class="num">${fmtNum(v.kwhTeor)}</td>
                    <td class="num">${fmtNum(v.kwhCob)}</td>
                    <td class="num">${fmtCLP(v.teorClp)}</td>
                    <td class="num">${fmtCLP(v.cobClp)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-apply-params")?.addEventListener("click", () => {
      state.params.horasMes = Number(document.getElementById("p-horas").value) || 0;
      state.params.tarifaKwh = Number(document.getElementById("p-tarifa").value) || 0;
      state.params.factorPerdidasPct = Number(document.getElementById("p-perdidas").value) || 0;
      state.params.apoyoPosteCge = Number(document.getElementById("p-apoyo").value) || 0;
      state.params.cargoFijo = Number(document.getElementById("p-fijo").value) || 0;
      state.params.costoMantencionOm = Number(document.getElementById("p-om").value) || 0;
      addAudit("ACTUALIZA_PARAMETROS", "parametros_tarifa", `h=${state.params.horasMes}, tarifa=${state.params.tarifaKwh}, apoyo=${state.params.apoyoPosteCge}, perdidas=${state.params.factorPerdidasPct}%.`);
      renderAll();
      showToast("Parámetros actualizados y totales recalculados.");
    });

    document.getElementById("btn-reset-params")?.addEventListener("click", () => {
      state.params = { ...SEED.parametrosDefault };
      addAudit("RESET_PARAMETROS", "parametros_tarifa", "Restauración a seed oficial PRD v2.1.");
      renderAll();
      showToast("Parámetros restaurados al seed PRD.");
    });
  }

  /* ==================== RENDER: MÓDULO E (3-WAY MATCH) ==================== */
  function renderConciliacion(m) {
    const filteredAlerts = m.todasAlertas.filter((a) => {
      if (state.alertFilter === "CRITICA") return a.severidad === "CRITICA";
      if (state.alertFilter === "ADVERTENCIA") return a.severidad === "ADVERTENCIA";
      if (state.alertFilter === "ABIERTAS") return !a.resuelta;
      return true;
    });

    document.getElementById("conciliacion-container").innerHTML = `
      <div class="stack">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Cruce 3-Way Match — Factura ${SEED.folioDte}</div>
              <div class="card-subtitle">Catastro real vs. Contrato/Tarifa vigente vs. Factura CGE.</div>
            </div>
            <div class="flex-row">
              <button class="btn ${state.params.estresFacturaPct >= 50 ? "btn-danger" : "btn-sm"}" id="btn-toggle-stress">
                ${state.params.estresFacturaPct >= 50 ? "Desactivar estrés +55%" : "Simular estrés +55% (TEST-02)"}
              </button>
            </div>
          </div>
          <div class="grid grid-4">
            <div class="kpi-card">
              <div class="kpi-label">Catastro Teórico (kWh)</div>
              <div class="kpi-value">${fmtNum(m.kwhTeorTotal)}</div>
              <div class="kpi-sub">${fmtCLP(m.totalTeorico)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Factura CGE (kWh)</div>
              <div class="kpi-value">${fmtNum(m.kwhCobTotal)}</div>
              <div class="kpi-sub">${fmtCLP(m.totalFacturado)}</div>
            </div>
            <div class="kpi-card ${m.brechaClp > 0 ? "kpi-red" : "kpi-green"}">
              <div class="kpi-label">Brecha Total</div>
              <div class="kpi-value">${m.brechaClp > 0 ? "+" : ""}${fmtCLP(m.brechaClp)}</div>
              <div class="kpi-sub">${m.brechaKwh >= 0 ? "+" : ""}${fmtNum(m.brechaKwh)} kWh (${fmtNum(m.brechaPct, 1)}%)</div>
            </div>
            <div class="kpi-card ${m.criticasAbiertas.length > 0 ? "kpi-red" : "kpi-green"}">
              <div class="kpi-label">Alertas Críticas Abiertas</div>
              <div class="kpi-value">${m.criticasAbiertas.length}</div>
              <div class="kpi-sub">${m.advAbiertas.length} advertencia(s)</div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Bandeja de alertas de auditoría (${filteredAlerts.length})</div>
              <div class="card-subtitle">Las alertas <strong>CRÍTICAS</strong> abiertas bloquean el decreto de pago en el Módulo F hasta su resolución con acta.</div>
            </div>
            <div class="flex-row">
              <select id="alert-filter" class="btn btn-sm" style="padding:5px 8px;">
                <option value="TODAS" ${state.alertFilter === "TODAS" ? "selected" : ""}>Todas</option>
                <option value="ABIERTAS" ${state.alertFilter === "ABIERTAS" ? "selected" : ""}>Solo abiertas</option>
                <option value="CRITICA" ${state.alertFilter === "CRITICA" ? "selected" : ""}>Solo críticas</option>
                <option value="ADVERTENCIA" ${state.alertFilter === "ADVERTENCIA" ? "selected" : ""}>Solo advertencias</option>
              </select>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Severidad</th>
                  <th>Poste / Alcance</th>
                  <th>Hallazgo</th>
                  <th class="num">Sobrecobro est.</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                ${filteredAlerts.map((a) => `
                  <tr>
                    <td><span class="badge ${a.severidad === "CRITICA" ? "badge-red" : "badge-amber"}">${a.severidad}</span></td>
                    <td><strong>${escHtml(a.posteId)}</strong></td>
                    <td><strong>${escHtml(a.titulo)}</strong><div style="font-size:11.5px; color:var(--text-muted);">${escHtml(a.detalle)}</div></td>
                    <td class="num" style="font-weight:700; color:${a.sobrecobro > 0 ? "var(--red)" : "var(--text-muted)"};">${a.sobrecobro > 0 ? "+" + fmtCLP(a.sobrecobro) : "—"}</td>
                    <td>${a.resuelta ? `<span class="badge badge-green">RESUELTA</span><div style="font-size:10.5px; color:var(--text-muted);">${escHtml(a.acta)}</div>` : `<span class="badge badge-red">ABIERTA</span>`}</td>
                    <td>
                      ${a.severidad === "CRITICA"
                        ? `<button class="btn btn-sm" data-toggle-alert="${escHtml(a.key)}" ${state.frozen ? "disabled" : ""}>${a.resuelta ? "Reabrir" : "Respaldar acta"}</button>`
                        : `<span style="font-size:11px; color:var(--text-muted);">Seguimiento</span>`}
                    </td>
                  </tr>`).join("") || `<tr><td colspan="6" style="text-align:center; padding:18px; color:var(--text-muted);">Sin alertas para este filtro.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById("alert-filter")?.addEventListener("change", (e) => {
      state.alertFilter = e.target.value;
      renderConciliacion(calculateModel());
    });

    document.getElementById("btn-toggle-stress")?.addEventListener("click", () => {
      state.params.estresFacturaPct = state.params.estresFacturaPct >= 50 ? 0 : 55;
      addAudit("PRUEBA_ESTRES", "conciliaciones_3way", `Estrés factura ajustado a +${state.params.estresFacturaPct}% (TEST-02).`);
      renderAll();
      showToast(state.params.estresFacturaPct >= 50 ? "Escenario TEST-02 (+55%) activado." : "Estrés desactivado.");
    });

    document.querySelectorAll("[data-toggle-alert]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.toggleAlert;
        if (state.resolvedAlerts[key]) {
          delete state.resolvedAlerts[key];
          addAudit("REABRE_ALERTA", "alertas_auditoria", `Alerta reabierta: ${key}`);
          showToast("Alerta crítica reabierta.");
        } else {
          state.resolvedAlerts[key] = `ACTA-DEMO-${Math.floor(100 + Math.random() * 899)}`;
          addAudit("RESUELVE_ALERTA", "alertas_auditoria", `Respaldo cargado (${state.resolvedAlerts[key]}) para ${key}.`);
          showToast(`Alerta respaldada con ${state.resolvedAlerts[key]}.`);
        }
        renderAll();
      });
    });
  }

  /* ==================== RENDER: MÓDULO F (CONTRAPROPUESTA) ==================== */
  function renderContrapropuesta(m) {
    const canSignTecnico = m.bloqueos.length === 0 && !state.frozen;
    const canSignControl = state.approvals.tecnico && m.bloqueos.length === 0 && !state.frozen;
    const canSignDaf = state.approvals.control && m.bloqueos.length === 0 && !state.frozen;
    const canSignAlcaldia = state.approvals.daf && m.bloqueos.length === 0 && !state.frozen;
    const canFreeze = state.approvals.alcaldia && !state.frozen;

    const itemRows = m.rows.filter((r) => r.brechaClp !== 0 || r.alertas.some((a) => a.severidad === "CRITICA")).map((r) => `
      <tr>
        <td><strong>${escHtml(r.poste.posteId)}</strong> · ${escHtml(r.poste.circuitoId)}</td>
        <td class="num">${fmtNum(r.kwhTeorRaw)} / ${fmtNum(r.kwhCobRaw)}</td>
        <td class="num">${r.poste.potenciaCatastroW}W / ${r.poste.potenciaCobradaRefW}W</td>
        <td>${r.alertas.map((a) => escHtml(a.titulo)).join("; ") || "—"}</td>
        <td class="num" style="font-weight:700; color:var(--red);">${fmtCLP(Math.max(0, r.brechaClp))}</td>
      </tr>`).join("");

    document.getElementById("contrapropuesta-container").innerHTML = `
      <div class="stack">
        ${m.bloqueos.length > 0 && !state.frozen ? `
          <div class="callout callout-red no-print">
            <strong>Reglas de bloqueo activas (REQ-F01 a REQ-F03):</strong>
            <ul style="margin:6px 0 0 18px; padding:0;">
              ${m.bloqueos.map((b) => `<li>${escHtml(b)}</li>`).join("")}
            </ul>
            <div style="margin-top:6px; font-size:12px;">Para probar el flujo completo de firmas y congelamiento en demo, resuelve las alertas críticas en el módulo <strong>E — 3-Way Match</strong>.</div>
          </div>` : ""}

        <div class="card no-print">
          <div class="card-header">
            <div>
              <div class="card-title">Circuito de firmas, congelamiento y Nota de Crédito</div>
              <div class="card-subtitle">Estado actual del periodo: <strong>${m.estadoPeriodo}</strong></div>
            </div>
            <div class="flex-row">
              <button class="btn btn-sm" id="btn-export-csv">Exportar CSV</button>
              <button class="btn btn-sm" id="btn-export-json">Exportar JSON</button>
              <button class="btn btn-primary btn-sm" id="btn-print-pdf">Imprimir / PDF</button>
            </div>
          </div>

          <div class="flex-row">
            <button class="btn btn-sm ${state.approvals.tecnico ? "btn-success" : ""}" id="btn-sign-tecnico" ${canSignTecnico && !state.approvals.tecnico ? "" : "disabled"}>
              1. Visar Técnico (ITO) ${state.approvals.tecnico ? "✓" : ""}
            </button>
            <button class="btn btn-sm ${state.approvals.control ? "btn-success" : ""}" id="btn-sign-control" ${canSignControl && !state.approvals.control ? "" : "disabled"}>
              2. Visar Control Interno ${state.approvals.control ? "✓" : ""}
            </button>
            <button class="btn btn-sm ${state.approvals.daf ? "btn-success" : ""}" id="btn-sign-daf" ${canSignDaf && !state.approvals.daf ? "" : "disabled"}>
              3. Imputar DAF ${state.approvals.daf ? "✓" : ""}
            </button>
            <button class="btn btn-sm ${state.approvals.alcaldia ? "btn-success" : ""}" id="btn-sign-alcaldia" ${canSignAlcaldia && !state.approvals.alcaldia ? "" : "disabled"}>
              4. Decreto Alcaldía ${state.approvals.alcaldia ? "✓" : ""}
            </button>
            <button class="btn btn-sm btn-primary" id="btn-freeze" ${canFreeze ? "" : "disabled"}>
              5. Congelar ${SEED.periodo} (SHA-256)
            </button>
          </div>

          ${state.frozen ? `
            <div class="callout callout-green mt-12">
              <strong>Periodo ${SEED.periodo} congelado e inmutable</strong> (${escHtml(state.frozen.fecha)} por ${escHtml(state.frozen.por)}):
              <div class="hash-box mt-8">SHA-256: ${escHtml(state.frozen.hash)}</div>
            </div>
            ${!state.notaCredito ? `
              <div class="card mt-12" style="background:var(--surface-subtle);">
                <div class="card-title mb-12">Seguimiento Post-Objeción — Nota de Crédito CGE</div>
                <div class="flex-row">
                  <input id="nc-folio" type="text" placeholder="Ej. NC-CGE-2027-01-442" value="NC-CGE-2027-01-442" style="max-width:240px; padding:7px 10px; border:1px solid var(--border-strong); border-radius:8px;" />
                  <input id="nc-monto" type="number" value="${Math.max(0, m.brechaClp)}" style="max-width:160px; padding:7px 10px; border:1px solid var(--border-strong); border-radius:8px;" />
                  <button class="btn btn-success btn-sm" id="btn-register-nc">Registrar Nota de Crédito y Cerrar</button>
                </div>
              </div>` : `
              <div class="callout callout-blue mt-12">
                <strong>CERRADO_DEFINITIVO:</strong> Nota de Crédito <code>${escHtml(state.notaCredito.folio)}</code> por <strong>${fmtCLP(state.notaCredito.monto)}</strong> registrada el ${escHtml(state.notaCredito.fecha)}.
              </div>`}
          ` : ""}
        </div>

        <div class="expediente-sheet">
          <div class="expediente-head">
            <div>
              <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.08em; color:var(--text-muted); font-weight:700;">Expediente de Contrapropuesta de Pago</div>
              <h3 style="font-size:20px; margin-top:2px;">${SEED.comuna} → ${SEED.distribuidora}</h3>
              <div style="font-size:12.5px; color:var(--text-muted);">Periodo: <strong>${SEED.periodo}</strong> · Factura ref.: <strong>${SEED.folioDte}</strong> · Modo: <strong>${state.mode}</strong></div>
            </div>
            <div style="text-align:right;">
              <span class="traffic-pill traffic-${m.semaforo.toLowerCase()}">${m.semaforoLabel}</span>
              <div style="font-size:11px; color:var(--text-muted); margin-top:6px;">Respaldo: D.S. N° 1/2022 · SEC TE-2 · CGR</div>
            </div>
          </div>

          <div class="grid grid-4 mb-12">
            <div class="kpi-card"><div class="kpi-label">Monto Facturado</div><div class="kpi-value">${fmtCLP(m.totalFacturado)}</div></div>
            <div class="kpi-card kpi-green"><div class="kpi-label">Monto Aceptado</div><div class="kpi-value">${fmtCLP(m.totalTeorico)}</div></div>
            <div class="kpi-card kpi-red"><div class="kpi-label">Monto Objetado / Retenido</div><div class="kpi-value">${fmtCLP(Math.max(0, m.brechaClp))}</div></div>
            <div class="kpi-card"><div class="kpi-label">Diferencia %</div><div class="kpi-value">${fmtNum(m.brechaClpPct, 1)}%</div></div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Poste / Circuito</th>
                  <th class="num">kWh Teór. / Fact.</th>
                  <th class="num">W Cat. / Cob.</th>
                  <th>Causal / Observación</th>
                  <th class="num">Monto Objetado</th>
                </tr>
              </thead>
              <tbody>${itemRows || `<tr><td colspan="5" style="text-align:center; padding:14px; color:var(--text-muted);">Sin diferencias en el modo actual.</td></tr>`}</tbody>
            </table>
          </div>
          <p style="font-size:11px; color:var(--text-muted); margin-top:14px;">
            Nota: Documento generado por maqueta MVP <strong>Luminaria</strong>. En <code>Modo Laboratorio / Demo</code> ningún monto tiene validez de decreto real.
          </p>
        </div>
      </div>
    `;

    const signStep = (step, label) => {
      state.approvals[step] = true;
      addAudit("FIRMA_" + step.toUpperCase(), "contrapropuestas", `Etapa visada: ${label}.`);
      renderAll();
      showToast(`Firma registrada: ${label}`);
    };
    document.getElementById("btn-sign-tecnico")?.addEventListener("click", () => signStep("tecnico", "Validación Técnica (ITO)"));
    document.getElementById("btn-sign-control")?.addEventListener("click", () => signStep("control", "Control Interno"));
    document.getElementById("btn-sign-daf")?.addEventListener("click", () => signStep("daf", "Imputación DAF"));
    document.getElementById("btn-sign-alcaldia")?.addEventListener("click", () => signStep("alcaldia", "Decreto Alcaldía"));

    document.getElementById("btn-freeze")?.addEventListener("click", async () => {
      const payload = JSON.stringify({
        periodo: SEED.periodo,
        modo: state.mode,
        totalFacturado: m.totalFacturado,
        totalTeorico: m.totalTeorico,
        brechaClp: m.brechaClp,
        postes: state.postes.length,
        params: state.params,
        approvals: state.approvals
      });
      const hash = await computeSha256(payload);
      state.frozen = { hash, snapshotJson: payload, fecha: nowTimestamp(), por: state.user ? state.user.nombre : "Alcaldía" };
      addAudit("CONGELAR_PERIODO", "periodos_congelados", `Snapshot ${SEED.periodo} sellado con SHA-256 ${hash.slice(0, 16)}…`);
      renderAll();
      showToast(`Periodo ${SEED.periodo} congelado con SHA-256.`);
    });

    document.getElementById("btn-register-nc")?.addEventListener("click", () => {
      const folio = document.getElementById("nc-folio").value.trim() || "NC-CGE-DEMO";
      const monto = Number(document.getElementById("nc-monto").value) || 0;
      state.notaCredito = { folio, monto, fecha: nowTimestamp() };
      addAudit("NOTA_CREDITO", "contrapropuestas", `Registrada ${folio} por ${fmtCLP(monto)} → CERRADO_DEFINITIVO.`);
      renderAll();
      showToast(`Nota de Crédito ${folio} registrada.`);
    });

    document.getElementById("btn-print-pdf")?.addEventListener("click", () => window.print());
    document.getElementById("btn-export-json")?.addEventListener("click", () => {
      const obj = {
        sistema: "Luminaria",
        periodo: SEED.periodo,
        modo: state.mode,
        folioDte: SEED.folioDte,
        facturadoClp: m.totalFacturado,
        aceptadoClp: m.totalTeorico,
        objetadoClp: Math.max(0, m.brechaClp),
        hashCongelado: state.frozen ? state.frozen.hash : null,
        alertas: m.todasAlertas
      };
      downloadFile(`contrapropuesta_${SEED.periodo}.json`, JSON.stringify(obj, null, 2), "application/json");
      showToast("JSON descargado.");
    });
    document.getElementById("btn-export-csv")?.addEventListener("click", () => {
      const lines = [
        "poste_id;circuito;tecnologia;propiedad;potencia_cat_w;potencia_cob_w;kwh_teor;kwh_cob;energia_teor_clp;brecha_clp;te2",
        ...m.rows.map((r) => [
          r.poste.posteId, r.poste.circuitoId, r.poste.subtipo, r.poste.propiedad,
          r.poste.potenciaCatastroW, r.poste.potenciaCobradaRefW,
          r.kwhTeorRaw.toFixed(2), r.kwhCobRaw.toFixed(2), r.energiaTeorClp, r.brechaClp, r.poste.te2Folio
        ].join(";"))
      ];
      downloadFile(`contrapropuesta_${SEED.periodo}.csv`, lines.join("\n"), "text/csv;charset=utf-8");
      showToast("CSV descargado.");
    });
  }

  /* ==================== RENDER: MÓDULO A (ROLES Y BITÁCORA) ==================== */
  function renderAuditoria() {
    document.getElementById("auditoria-container").innerHTML = `
      <div class="stack">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Matriz de roles municipales (RBAC simplificado MVP)</div>
              <div class="card-subtitle">Sin SSO/MFA en el MVP: 7 perfiles demo para validar separación de funciones.</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Acción</th>
                  ${SEED.usuarios.map((u) => `<th style="text-align:center;">${escHtml(u.iniciales)}<div style="font-size:9px;">${escHtml(u.rol.split("_")[0])}</div></th>`).join("")}
                </tr>
              </thead>
              <tbody>
                ${SEED.permisos.map((pm) => `
                  <tr>
                    <td>${escHtml(pm.accion)}</td>
                    ${SEED.usuarios.map((u) => `<td style="text-align:center;">${pm.roles.includes(u.rol) ? '<span class="badge badge-green">✓</span>' : '<span style="color:#cbd5e1;">—</span>'}</td>`).join("")}
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Bitácora forense inmutable (<code>audit_log</code> — append-only)</div>
              <div class="card-subtitle">${state.auditLog.length} evento(s) registrado(s) en la sesión actual.</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Timestamp</th><th>Usuario</th><th>Rol</th><th>Acción</th><th>Entidad</th><th>Detalle</th></tr>
              </thead>
              <tbody>
                ${state.auditLog.map((e) => `
                  <tr>
                    <td style="white-space:nowrap; font-family:var(--mono); font-size:11.5px;">${escHtml(e.ts)}</td>
                    <td><strong>${escHtml(e.usuario)}</strong></td>
                    <td><span class="badge badge-slate">${escHtml(e.rol)}</span></td>
                    <td><span class="badge badge-blue">${escHtml(e.accion)}</span></td>
                    <td><code>${escHtml(e.entidad)}</code></td>
                    <td>${escHtml(e.detalle)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /* ==================== RENDER: MÓDULO H (INGESTA) ==================== */
  function renderIngesta() {
    const res = state.ingestaResultado;
    document.getElementById("ingesta-container").innerHTML = `
      <div class="stack">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Importación controlada de lotes (CSV / GeoJSON)</div>
              <div class="card-subtitle">Valida columnas obligatorias, coordenadas, duplicados y <code>estado_verificacion</code> sin romper el catastro.</div>
            </div>
          </div>
          <div class="dropzone">
            <div style="font-size:14px; font-weight:700;">Arrastra o selecciona un archivo CSV / JSON / GeoJSON</div>
            <div style="font-size:12px; color:var(--text-muted);">Columnas mínimas: <code>poste_id, lat, lon, tecnologia, potencia_w, estado_verificacion</code></div>
            <div class="flex-row mt-8">
              <input type="file" id="ingesta-file" accept=".csv,.json,.geojson" style="font-size:12px;" />
              <button class="btn btn-primary btn-sm" id="btn-demo-ingesta">Probar con lote demo (1 válido, 1 duplicado, 1 inválido)</button>
            </div>
          </div>

          ${res ? `
            <div class="grid grid-2 mt-16">
              <div class="kpi-card kpi-green"><div class="kpi-label">Filas aceptadas</div><div class="kpi-value">${res.aceptadas.length}</div></div>
              <div class="kpi-card kpi-red"><div class="kpi-label">Filas rechazadas</div><div class="kpi-value">${res.rechazadas.length}</div></div>
            </div>
            <div class="table-wrap mt-12">
              <table class="data-table">
                <thead><tr><th>Estado</th><th>Poste ID</th><th>Detalle / Motivo</th></tr></thead>
                <tbody>
                  ${res.aceptadas.map((a) => `<tr><td><span class="badge badge-green">ACEPTADA</span></td><td><strong>${escHtml(a.posteId)}</strong></td><td>${escHtml(a.detalle)}</td></tr>`).join("")}
                  ${res.rechazadas.map((r) => `<tr><td><span class="badge badge-red">RECHAZADA</span></td><td><strong>${escHtml(r.posteId)}</strong></td><td>${escHtml(r.motivo)}</td></tr>`).join("")}
                </tbody>
              </table>
            </div>` : ""}
        </div>
      </div>
    `;

    document.getElementById("btn-demo-ingesta")?.addEventListener("click", () => {
      const muestra = [
        { posteId: "IQ-BC-0099", lat: -20.2470, lon: -70.1385, estado: "SIMULACION_REGLAMENTADA" },
        { posteId: "IQ-CT-0002", lat: -20.2135, lon: -70.1519, estado: "SIMULACION_REGLAMENTADA" },
        { posteId: "IQ-ERR-01", lat: 999, lon: -70.15, estado: "" }
      ];
      validarLote(muestra, "lote_demo.csv");
    });

    document.getElementById("ingesta-file")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || "");
        const rows = [];
        try {
          if (file.name.endsWith(".csv")) {
            const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
            lines.forEach((ln) => {
              const [posteId, lat, lon, , , estado] = ln.split(/[;,]/).map((s) => (s || "").trim());
              rows.push({ posteId, lat: Number(lat), lon: Number(lon), estado: estado || "" });
            });
          } else {
            const j = JSON.parse(text);
            const arr = j.features ? j.features.map((f) => ({
              posteId: f.properties?.poste_id || "",
              lat: f.geometry?.coordinates?.[1],
              lon: f.geometry?.coordinates?.[0],
              estado: f.properties?.estado_verificacion || ""
            })) : Array.isArray(j) ? j : [];
            arr.forEach((x) => rows.push(x));
          }
        } catch {
          showToast("No se pudo parsear el archivo.");
          return;
        }
        validarLote(rows, file.name);
      };
      reader.readAsText(file);
    });
  }

  function validarLote(rows, filename) {
    const aceptadas = [];
    const rechazadas = [];
    const existingIds = new Set(state.postes.map((p) => p.posteId));
    rows.forEach((r) => {
      if (!r.posteId) { rechazadas.push({ posteId: "(vacío)", motivo: "Falta poste_id." }); return; }
      if (existingIds.has(r.posteId)) { rechazadas.push({ posteId: r.posteId, motivo: "ID duplicado en catastro." }); return; }
      if (!Number.isFinite(r.lat) || !Number.isFinite(r.lon) || Math.abs(r.lat) > 90 || Math.abs(r.lon) > 180) {
        rechazadas.push({ posteId: r.posteId, motivo: "Coordenadas lat/lon inválidas." }); return;
      }
      if (!r.estado) { rechazadas.push({ posteId: r.posteId, motivo: "Falta estado_verificacion obligatorio." }); return; }
      aceptadas.push({ posteId: r.posteId, detalle: `Válido (${r.lat}, ${r.lon}) · ${r.estado}` });
    });
    state.ingestaResultado = { aceptadas, rechazadas };
    addAudit("INGESTA_VALIDACION", "postes_luminarias", `Archivo ${filename}: ${aceptadas.length} aceptada(s), ${rechazadas.length} rechazada(s).`);
    renderAll();
    showToast(`Validación lista: ${aceptadas.length} aceptadas, ${rechazadas.length} rechazadas.`);
  }

  /* ==================== RENDER: QA / CRITERIOS Y SPRINTS ==================== */
  function renderCriterios() {
    document.getElementById("criterios-container").innerHTML = `
      <div class="stack">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Pruebas de auditoría y criterios de aceptación (PRD v2.1)</div>
              <div class="card-subtitle">Las 8 pruebas obligatorias que ya puedes validar interactivamente en esta maqueta.</div>
            </div>
            <span class="badge badge-blue">.NET 10 + Blazor Server</span>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Prueba</th><th>Módulo</th><th>Regla verificable en maqueta</th></tr></thead>
              <tbody>
                ${SEED.criteriosPrd.map((c) => `
                  <tr>
                    <td><code>${c.id}</code></td>
                    <td><strong>${escHtml(c.titulo)}</strong></td>
                    <td><span class="badge badge-slate">${escHtml(c.modulo)}</span></td>
                    <td>${escHtml(c.regla)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid grid-2">
          ${SEED.sprints.map((sp) => `
            <div class="card">
              <div class="card-header">
                <div class="card-title">${escHtml(sp.nombre)}</div>
                <span class="badge badge-blue">Módulos ${escHtml(sp.modulos)}</span>
              </div>
              <ul style="margin:0; padding-left:18px; line-height:1.8; font-size:12.5px; color:var(--text);">
                ${sp.tareas.map((t) => `<li>${escHtml(t)}</li>`).join("")}
              </ul>
            </div>`).join("")}
        </div>
      </div>
    `;
  }

  /* -------------------- BOOT -------------------- */
  document.addEventListener("DOMContentLoaded", () => {
    initLogin();

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.view));
    });

    document.getElementById("mode-demo").addEventListener("click", () => {
      state.mode = "DEMO";
      addAudit("CAMBIO_MODO", "sistema", "Cambio a Modo Laboratorio / Demo.");
      renderAll();
      showToast("Modo Laboratorio / Demo activo.");
    });

    document.getElementById("mode-real").addEventListener("click", () => {
      state.mode = "REAL";
      addAudit("CAMBIO_MODO", "sistema", "Cambio a Modo Auditoría Real (excluye simulados).");
      renderAll();
      showToast("Modo Auditoría Real: simulados excluidos ($0 exigible).");
    });

    document.getElementById("btn-menu").addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("open");
    });
  });
})();
