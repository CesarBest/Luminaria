/* =========================================================
   Luminaria — Seed Oficial del PRD v2.1 (Datos Muestrales)
   Población INE (VERIFICADO_COMUNA) + 12 postes emulados
   ========================================================= */

window.LUMINARIA_SEED = {
  comuna: "Ilustre Municipalidad de Iquique",
  distribuidora: "CGE",
  periodo: "2026-12",
  folioDte: "DTE-CGE-2026-12-00841",
  poblacionTotal: 199587, // VERIFICADO_COMUNA — Censo 2024 / INE / BCN
  poblacionUrbana: 196008,
  poblacionRural: 3579,

  usuarios: [
    { id: "u1", nombre: "Mauricio Soria (Demo)", email: "alcaldia@iquique-demo.cl", rol: "ALCALDIA_VISACION", etiqueta: "Alcaldía / Visación", iniciales: "AL" },
    { id: "u2", nombre: "Camila Torres", email: "sig@iquique-demo.cl", rol: "SIG_CATASTRO", etiqueta: "SIG / Aseo y Ornato", iniciales: "SG" },
    { id: "u3", nombre: "Rodrigo Vega", email: "ito@iquique-demo.cl", rol: "ITO_ELECTRICO", etiqueta: "ITO / Eléctrico SEC", iniciales: "IT" },
    { id: "u4", nombre: "Paola Muñoz", email: "contratos@iquique-demo.cl", rol: "CONTRATOS_COMPRAS", etiqueta: "Contratos / Compras", iniciales: "CC" },
    { id: "u5", nombre: "Jorge Salinas", email: "control@iquique-demo.cl", rol: "CONTROL_INTERNO", etiqueta: "Control Interno", iniciales: "CI" },
    { id: "u6", nombre: "Andrea Rojas", email: "daf@iquique-demo.cl", rol: "FINANZAS_DAF", etiqueta: "Finanzas / DAF", iniciales: "DF" },
    { id: "u7", nombre: "Visita Externa", email: "lectura@iquique-demo.cl", rol: "LECTURA", etiqueta: "Solo Lectura", iniciales: "LE" }
  ],

  permisos: [
    { accion: "Ver portada ejecutiva y KPIs", roles: ["ALCALDIA_VISACION", "SIG_CATASTRO", "ITO_ELECTRICO", "CONTRATOS_COMPRAS", "CONTROL_INTERNO", "FINANZAS_DAF", "LECTURA"] },
    { accion: "Cargar / editar catastro de postes", roles: ["SIG_CATASTRO", "ITO_ELECTRICO"] },
    { accion: "Simular recambio en SIM-POSTE", roles: ["SIG_CATASTRO", "ITO_ELECTRICO", "CONTRATOS_COMPRAS", "CONTROL_INTERNO", "ALCALDIA_VISACION"] },
    { accion: "Configurar parámetros tarifarios", roles: ["CONTRATOS_COMPRAS", "FINANZAS_DAF", "CONTROL_INTERNO"] },
    { accion: "Resolver / justificar alertas 3-Way Match", roles: ["ITO_ELECTRICO", "CONTROL_INTERNO"] },
    { accion: "Firmar etapa técnica / control / DAF / decreto", roles: ["ITO_ELECTRICO", "CONTROL_INTERNO", "FINANZAS_DAF", "ALCALDIA_VISACION"] },
    { accion: "Congelar periodo y registrar Nota de Crédito", roles: ["FINANZAS_DAF", "ALCALDIA_VISACION", "CONTROL_INTERNO"] }
  ],

  parametrosDefault: {
    horasMes: 330,
    factorPerdidasPct: 0,
    tarifaKwh: 271, // REFERENCIA_EXTERNA_OFICIAL — CGE Zona Norte BT1
    cargoFijo: 0, // En muestra base $0 (ref. real BT1 $1.080)
    apoyoPosteCge: 1200, // SIMULACION_REGLAMENTADA
    costoMantencionOm: 0,
    umbralAdvertenciaPct: 5,
    umbralCriticaPct: 20,
    umbralCumplimientoMinPct: 50,
    estresFacturaPct: 0 // Permite simular TEST-02 (+55%)
  },

  macrozonas: [
    {
      id: "MZ-BC",
      nombre: "Borde Costero y Ejes Turísticos",
      poblacion: 24000,
      escalaLuminariasRef: 2100,
      centro: [-20.2455, -70.1391],
      zoom: 15,
      color: "#0284c7",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      nota: "Hitos reales parciales de renovación LED en borde costero / Playa Brava."
    },
    {
      id: "MZ-CT",
      nombre: "Centro y Casco Histórico",
      poblacion: 32000,
      escalaLuminariasRef: 2600,
      centro: [-20.2140, -70.1522],
      zoom: 15,
      color: "#4f46e5",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      nota: "Zona patrimonial y Plaza Arturo Prat; mezcla de LED y sodio."
    },
    {
      id: "MZ-NT",
      nombre: "Sector Norte / Industrial-Barrial",
      poblacion: 58000,
      escalaLuminariasRef: 3900,
      centro: [-20.2060, -70.1379],
      zoom: 15,
      color: "#0d9488",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      nota: "Entorno ZOFRI y acceso industrial norte."
    },
    {
      id: "MZ-SR",
      nombre: "Sector Sur / Expansión Urbana",
      poblacion: 79587,
      escalaLuminariasRef: 5000,
      centro: [-20.3163, -70.1496],
      zoom: 15,
      color: "#7c3aed",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      nota: "Sector Bajo Molle y expansión residencial sur."
    },
    {
      id: "MZ-CS",
      nombre: "Caletas Sur (Chanavayita / Caramucho)",
      poblacion: 6000,
      escalaLuminariasRef: 400,
      centro: [-20.6820, -70.1850],
      zoom: 12,
      color: "#ea580c",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      nota: "Hitos reales parciales: luminarias solares LED en Chanavayita y LED en Caramucho."
    }
  ],

  postes: [
    {
      id: 1,
      posteId: "IQ-BC-0001",
      macrozonaId: "MZ-BC",
      direccion: "Playa Brava — Tramo Norte",
      lat: -20.2455,
      lon: -70.1391,
      circuitoId: "EMP-BC-01",
      propiedad: "MUNICIPAL",
      tecnologia: "LED",
      subtipo: "LED",
      potenciaCatastroW: 120,
      potenciaCobradaRefW: 120,
      apoyoCobradoCge: false,
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-101",
      cumpleDs1: "CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-11-18",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1"
    },
    {
      id: 2,
      posteId: "IQ-BC-0002",
      macrozonaId: "MZ-BC",
      direccion: "Playa Brava — Eje Costanera",
      lat: -20.2461,
      lon: -70.1389,
      circuitoId: "EMP-BC-01",
      propiedad: "CGE",
      tecnologia: "LED",
      subtipo: "LED",
      potenciaCatastroW: 90,
      potenciaCobradaRefW: 250,
      apoyoCobradoCge: true,
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-102",
      cumpleDs1: "CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-11-22",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Caso recambio no actualizado en factura"
    },
    {
      id: 3,
      posteId: "IQ-BC-0003",
      macrozonaId: "MZ-BC",
      direccion: "Playa Brava — Acceso Parque",
      lat: -20.2448,
      lon: -70.1396,
      circuitoId: "EMP-BC-02",
      propiedad: "CGE",
      tecnologia: "NO_LED",
      subtipo: "HALURO",
      potenciaCatastroW: 150,
      potenciaCobradaRefW: 150,
      apoyoCobradoCge: true,
      estadoOperativo: "OPERATIVO",
      te2Folio: "PENDIENTE",
      cumpleDs1: "NO_CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-10-05",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Luz normal pendiente recambio"
    },
    {
      id: 4,
      posteId: "IQ-CT-0001",
      macrozonaId: "MZ-CT",
      direccion: "Plaza Arturo Prat",
      lat: -20.2141,
      lon: -70.1524,
      circuitoId: "EMP-CT-01",
      propiedad: "MUNICIPAL",
      tecnologia: "LED",
      subtipo: "LED",
      potenciaCatastroW: 100,
      potenciaCobradaRefW: 100,
      apoyoCobradoCge: false,
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-201",
      cumpleDs1: "CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-12-01",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1"
    },
    {
      id: 5,
      posteId: "IQ-CT-0002",
      macrozonaId: "MZ-CT",
      direccion: "Casco Histórico — Calle Baquedano",
      lat: -20.2135,
      lon: -70.1519,
      circuitoId: "EMP-CT-01",
      propiedad: "CGE",
      tecnologia: "NO_LED",
      subtipo: "SODIO",
      potenciaCatastroW: 250,
      potenciaCobradaRefW: 250,
      apoyoCobradoCge: true,
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-055",
      cumpleDs1: "NO_CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-09-14",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Alto consumo antiguo"
    },
    {
      id: 6,
      posteId: "IQ-CT-0003",
      macrozonaId: "MZ-CT",
      direccion: "Casco Histórico — Calle Baquedano (dup)",
      lat: -20.2135,
      lon: -70.1519,
      circuitoId: "EMP-CT-01",
      propiedad: "CGE",
      tecnologia: "NO_LED",
      subtipo: "SODIO",
      potenciaCatastroW: 250,
      potenciaCobradaRefW: 250,
      apoyoCobradoCge: true,
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-055",
      cumpleDs1: "NO_CUMPLE",
      duplicadoDe: "IQ-CT-0002",
      fechaInspeccion: "2026-09-14",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Caso duplicado espacial"
    },
    {
      id: 7,
      posteId: "IQ-NT-0001",
      macrozonaId: "MZ-NT",
      direccion: "Entorno ZOFRI — Acceso Principal",
      lat: -20.2057,
      lon: -70.1382,
      circuitoId: "EMP-NT-01",
      propiedad: "CGE",
      tecnologia: "LED",
      subtipo: "LED",
      potenciaCatastroW: 110,
      potenciaCobradaRefW: 110,
      apoyoCobradoCge: true,
      estadoOperativo: "OPERATIVO",
      te2Folio: "PENDIENTE",
      cumpleDs1: "CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-11-30",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Caso TE-2 faltante"
    },
    {
      id: 8,
      posteId: "IQ-NT-0002",
      macrozonaId: "MZ-NT",
      direccion: "Entorno ZOFRI — Eje Industrial",
      lat: -20.2063,
      lon: -70.1375,
      circuitoId: "EMP-NT-01",
      propiedad: "MUNICIPAL",
      tecnologia: "NO_LED",
      subtipo: "MERCURIO",
      potenciaCatastroW: 125,
      potenciaCobradaRefW: 125,
      apoyoCobradoCge: false,
      estadoOperativo: "APAGADA",
      te2Folio: "TE2-SIM-012",
      cumpleDs1: "NO_CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-12-10",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Caso falla activa cobrada encendida"
    },
    {
      id: 9,
      posteId: "IQ-SR-0001",
      macrozonaId: "MZ-SR",
      direccion: "Bajo Molle — Avenida Costanera Sur",
      lat: -20.3167,
      lon: -70.1500,
      circuitoId: "EMP-SR-01",
      propiedad: "MUNICIPAL",
      tecnologia: "LED",
      subtipo: "LED",
      potenciaCatastroW: 90,
      potenciaCobradaRefW: 90,
      apoyoCobradoCge: true, // Indebido: poste municipal
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-301",
      cumpleDs1: "CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-12-03",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Caso apoyo cobrado en poste municipal"
    },
    {
      id: 10,
      posteId: "IQ-SR-0002",
      macrozonaId: "MZ-SR",
      direccion: "Bajo Molle — Sector Residencial",
      lat: -20.3159,
      lon: -70.1492,
      circuitoId: "EMP-SR-02",
      propiedad: "CGE",
      tecnologia: "NO_LED",
      subtipo: "SODIO",
      potenciaCatastroW: 150,
      potenciaCobradaRefW: 150,
      apoyoCobradoCge: true,
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-088",
      cumpleDs1: "NO_CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-10-19",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Candidato recambio LED"
    },
    {
      id: 11,
      posteId: "IQ-CS-0001",
      macrozonaId: "MZ-CS",
      direccion: "Caleta Caramucho — Acceso",
      lat: -20.6619,
      lon: -70.1832,
      circuitoId: "EMP-CS-01",
      propiedad: "MUNICIPAL",
      tecnologia: "LED",
      subtipo: "LED",
      potenciaCatastroW: 95,
      potenciaCobradaRefW: 95,
      apoyoCobradoCge: false,
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-401",
      cumpleDs1: "CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-11-12",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Hito referencial Caramucho"
    },
    {
      id: 12,
      posteId: "IQ-CS-0002",
      macrozonaId: "MZ-CS",
      direccion: "Caleta Chanavayita — Costanera",
      lat: -20.7027,
      lon: -70.1874,
      circuitoId: "OFF-GRID",
      propiedad: "MUNICIPAL",
      tecnologia: "LED_SOLAR",
      subtipo: "LED_SOLAR",
      potenciaCatastroW: 60,
      potenciaCobradaRefW: 0,
      apoyoCobradoCge: false,
      estadoOperativo: "OPERATIVO",
      te2Folio: "TE2-SIM-402",
      cumpleDs1: "CUMPLE",
      duplicadoDe: "",
      fechaInspeccion: "2026-11-12",
      estadoVerificacion: "SIMULACION_REGLAMENTADA",
      fuente: "Seed PRD v2.1 — Hito referencial solar Chanavayita"
    }
  ],

  auditInicial: [
    {
      ts: "2026-12-28 09:15:00",
      usuario: "Camila Torres",
      rol: "SIG_CATASTRO",
      accion: "SEED_INICIAL",
      entidad: "postes_luminarias",
      detalle: "Carga de 12 postes muestrales (SIMULACION_REGLAMENTADA) sobre 5 macro-zonas de Iquique."
    },
    {
      ts: "2026-12-29 11:02:44",
      usuario: "Paola Muñoz",
      rol: "CONTRATOS_COMPRAS",
      accion: "CARGA_TARIFA",
      entidad: "parametros_tarifa",
      detalle: "Tarifa ref. $271/kWh (REFERENCIA_EXTERNA_OFICIAL), 330 h/mes y apoyo CGE $1.200/mes."
    },
    {
      ts: "2026-12-30 14:40:12",
      usuario: "Andrea Rojas",
      rol: "FINANZAS_DAF",
      accion: "CARGA_DTE",
      entidad: "facturas_dte",
      detalle: "Ingreso DTE-CGE-2026-12-00841 por 557,70 kWh y $159.537 (simulada para 3-Way Match)."
    }
  ],

  criteriosPrd: [
    { id: "TEST-01", titulo: "Bloqueo de datos simulados", regla: "En Modo Auditoría Real, los 12 postes simulados quedan excluidos ($0 exigible).", modulo: "D / F" },
    { id: "TEST-02", titulo: "Desvío severo (>= 50%)", regla: "Botón de estrés +55% en Módulo E dispara alerta CRITICA y retención.", modulo: "E" },
    { id: "TEST-03", titulo: "Recambio LED no reflejado", regla: "Poste IQ-BC-0002 (LED 90W cobrado 250W) detecta +$14.309/mes.", modulo: "E" },
    { id: "TEST-04", titulo: "Falta de respaldo TE-2", regla: "Poste IQ-NT-0001 con TE-2 PENDIENTE genera alerta documental bloqueante.", modulo: "C / E" },
    { id: "TEST-05", titulo: "Duplicidad espacial", regla: "Poste IQ-CT-0003 duplicado de IQ-CT-0002 excluido del neto y marcado en mapa.", modulo: "C / E" },
    { id: "TEST-06", titulo: "Simulador de poste (SIM-POSTE)", regla: "Sodio 250W → LED 90W (330 h) entrega ΔW=-160W y ΔkWh=-52,8 sin tocar catastro.", modulo: "C" },
    { id: "TEST-07", titulo: "Congelamiento histórico", regla: "Congelar 2026-12 guarda snapshot JSON + hash SHA-256 inmutable.", modulo: "F" },
    { id: "TEST-08", titulo: "Seguimiento Nota de Crédito", regla: "Permite registrar NC CGE y pasar a CERRADO_DEFINITIVO.", modulo: "F" }
  ],

  sprints: [
    {
      nombre: "Sprint 1 — Base Confiable y Datos Muestrales",
      modulos: "A, B, H",
      tareas: [
        "T1.1 — Entidades / DbContext (EF Core 10 + SQL Server, Repository + Service) y seed de 12 postes",
        "T1.2 — Login demo (7 roles) y bitácora audit_log append-only",
        "T1.3 — CRUD macro-zonas y población INE (199.587 hab.)",
        "T1.4 — Importador CSV / GeoJSON con validación de duplicados"
      ]
    },
    {
      nombre: "Sprint 2 — Mapa, Simulador y Cuenta Propia",
      modulos: "C, D",
      tareas: [
        "T2.1 — Mapa Leaflet con capas, filtros LED/no LED y alertas espaciales",
        "T2.2 — Simulador SIM-POSTE sin contaminar catastro real",
        "T2.3 — Motor de parámetros versionados y totales ($120.470 base)",
        "T2.4 — Conmutador Modo Auditoría Real vs. Laboratorio/Demo"
      ]
    },
    {
      nombre: "Sprint 3 — Lupa contra la Factura CGE",
      modulos: "E",
      tareas: [
        "T3.1 — Carga DTE / factura simulada (557,70 kWh / $159.537)",
        "T3.2 — Cruce 3-Way Match (+135,30 kWh / +$39.067)",
        "T3.3 — Motor de alertas por severidad y estrés >= 50%",
        "T3.4 — Vista de conciliación circuito por circuito"
      ]
    },
    {
      nombre: "Sprint 4 — Contrapropuesta, Congelamiento y Alcalde",
      modulos: "F, G",
      tareas: [
        "T4.1 — Expediente imprimible (@media print) + exportación CSV / JSON",
        "T4.2 — Flujo de firmas secuencial con bloqueos duros",
        "T4.3 — Congelamiento mensual YYYY-MM con hash SHA-256",
        "T4.4 — Seguimiento de Nota de Crédito CGE → CERRADO_DEFINITIVO",
        "T4.5 — Portada ejecutiva de 1 pantalla para el Alcalde"
      ]
    }
  ]
};
