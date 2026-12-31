using Luminaria.Web.Models;

namespace Luminaria.Web.Repositories;

/// <summary>
/// Implementación In-Memory con el seed oficial de PRD v2.1 (12 postes ficticios de Iquique + población INE).
/// </summary>
public sealed class InMemoryCatalogoRepository : ICatalogoRepository
{
    public string Comuna => "Ilustre Municipalidad de Iquique";
    public string Distribuidora => "CGE";
    public string Periodo => "2026-12";
    public string FolioDte => "DTE-CGE-2026-12-00841";
    public int PoblacionTotal => 199_587; // VERIFICADO_COMUNA — Censo 2024 / INE / BCN
    public int PoblacionUrbana => 196_008;
    public int PoblacionRural => 3_579;

    public IReadOnlyList<UsuarioDemo> GetUsuarios() =>
    [
        new() { Id = "u1", Nombre = "Mauricio Soria (Demo)", Email = "alcaldia@iquique-demo.cl", Rol = "ALCALDIA_VISACION", Etiqueta = "Alcaldía / Visación", Iniciales = "AL" },
        new() { Id = "u2", Nombre = "Camila Torres", Email = "sig@iquique-demo.cl", Rol = "SIG_CATASTRO", Etiqueta = "SIG / Aseo y Ornato", Iniciales = "SG" },
        new() { Id = "u3", Nombre = "Rodrigo Vega", Email = "ito@iquique-demo.cl", Rol = "ITO_ELECTRICO", Etiqueta = "ITO / Eléctrico SEC", Iniciales = "IT" },
        new() { Id = "u4", Nombre = "Paola Muñoz", Email = "contratos@iquique-demo.cl", Rol = "CONTRATOS_COMPRAS", Etiqueta = "Contratos / Compras", Iniciales = "CC" },
        new() { Id = "u5", Nombre = "Jorge Salinas", Email = "control@iquique-demo.cl", Rol = "CONTROL_INTERNO", Etiqueta = "Control Interno", Iniciales = "CI" },
        new() { Id = "u6", Nombre = "Andrea Rojas", Email = "daf@iquique-demo.cl", Rol = "FINANZAS_DAF", Etiqueta = "Finanzas / DAF", Iniciales = "DF" },
        new() { Id = "u7", Nombre = "Visita Externa", Email = "lectura@iquique-demo.cl", Rol = "LECTURA", Etiqueta = "Solo Lectura", Iniciales = "LE" }
    ];

    public IReadOnlyList<PermisoRol> GetPermisos() =>
    [
        new() { Accion = "Ver portada ejecutiva y KPIs", Roles = ["ALCALDIA_VISACION", "SIG_CATASTRO", "ITO_ELECTRICO", "CONTRATOS_COMPRAS", "CONTROL_INTERNO", "FINANZAS_DAF", "LECTURA"] },
        new() { Accion = "Cargar / editar catastro de postes", Roles = ["SIG_CATASTRO", "ITO_ELECTRICO"] },
        new() { Accion = "Simular recambio en SIM-POSTE", Roles = ["SIG_CATASTRO", "ITO_ELECTRICO", "CONTRATOS_COMPRAS", "CONTROL_INTERNO", "ALCALDIA_VISACION"] },
        new() { Accion = "Configurar parámetros tarifarios", Roles = ["CONTRATOS_COMPRAS", "FINANZAS_DAF", "CONTROL_INTERNO"] },
        new() { Accion = "Resolver / justificar alertas 3-Way Match", Roles = ["ITO_ELECTRICO", "CONTROL_INTERNO"] },
        new() { Accion = "Firmar etapa técnica / control / DAF / decreto", Roles = ["ITO_ELECTRICO", "CONTROL_INTERNO", "FINANZAS_DAF", "ALCALDIA_VISACION"] },
        new() { Accion = "Congelar periodo y registrar Nota de Crédito", Roles = ["FINANZAS_DAF", "ALCALDIA_VISACION", "CONTROL_INTERNO"] }
    ];

    public IReadOnlyList<MacroZona> GetMacroZonas() =>
    [
        new() { Id = "MZ-BC", Nombre = "Borde Costero y Ejes Turísticos", Poblacion = 24_000, EscalaLuminariasRef = 2_100, CentroLat = -20.2455, CentroLon = -70.1391, Zoom = 15, Color = "#0284c7", Nota = "Hitos reales parciales de renovación LED en borde costero / Playa Brava." },
        new() { Id = "MZ-CT", Nombre = "Centro y Casco Histórico", Poblacion = 32_000, EscalaLuminariasRef = 2_600, CentroLat = -20.2140, CentroLon = -70.1522, Zoom = 15, Color = "#4f46e5", Nota = "Zona patrimonial y Plaza Arturo Prat; mezcla de LED y sodio." },
        new() { Id = "MZ-NT", Nombre = "Sector Norte / Industrial-Barrial", Poblacion = 58_000, EscalaLuminariasRef = 3_900, CentroLat = -20.2060, CentroLon = -70.1379, Zoom = 15, Color = "#0d9488", Nota = "Entorno ZOFRI y acceso industrial norte." },
        new() { Id = "MZ-SR", Nombre = "Sector Sur / Expansión Urbana", Poblacion = 79_587, EscalaLuminariasRef = 5_000, CentroLat = -20.3163, CentroLon = -70.1496, Zoom = 15, Color = "#7c3aed", Nota = "Sector Bajo Molle y expansión residencial sur." },
        new() { Id = "MZ-CS", Nombre = "Caletas Sur (Chanavayita / Caramucho)", Poblacion = 6_000, EscalaLuminariasRef = 400, CentroLat = -20.6820, CentroLon = -70.1850, Zoom = 12, Color = "#ea580c", Nota = "Hitos reales parciales: luminarias solares LED en Chanavayita y LED en Caramucho." }
    ];

    public IReadOnlyList<PosteLuminaria> GetPostesSeed()
    {
        var list = new List<PosteLuminaria>
        {
            new() { Id = 1, PosteId = "IQ-BC-0001", MacrozonaId = "MZ-BC", Direccion = "Playa Brava — Tramo Norte", Lat = -20.2455, Lon = -70.1391, CircuitoId = "EMP-BC-01", Propiedad = "MUNICIPAL", Tecnologia = "LED", Subtipo = "LED", PotenciaCatastroW = 120, PotenciaCobradaRefW = 120, ApoyoCobradoCge = false, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-101", CumpleDs1 = "CUMPLE", FechaInspeccion = "2026-11-18", Fuente = "Seed PRD v2.1" },
            new() { Id = 2, PosteId = "IQ-BC-0002", MacrozonaId = "MZ-BC", Direccion = "Playa Brava — Eje Costanera", Lat = -20.2461, Lon = -70.1389, CircuitoId = "EMP-BC-01", Propiedad = "CGE", Tecnologia = "LED", Subtipo = "LED", PotenciaCatastroW = 90, PotenciaCobradaRefW = 250, ApoyoCobradoCge = true, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-102", CumpleDs1 = "CUMPLE", FechaInspeccion = "2026-11-22", Fuente = "Seed PRD v2.1 — Recambio no actualizado en factura" },
            new() { Id = 3, PosteId = "IQ-BC-0003", MacrozonaId = "MZ-BC", Direccion = "Playa Brava — Acceso Parque", Lat = -20.2448, Lon = -70.1396, CircuitoId = "EMP-BC-02", Propiedad = "CGE", Tecnologia = "NO_LED", Subtipo = "HALURO", PotenciaCatastroW = 150, PotenciaCobradaRefW = 150, ApoyoCobradoCge = true, EstadoOperativo = "OPERATIVO", Te2Folio = "PENDIENTE", CumpleDs1 = "NO_CUMPLE", FechaInspeccion = "2026-10-05", Fuente = "Seed PRD v2.1 — Luz normal pendiente recambio" },
            new() { Id = 4, PosteId = "IQ-CT-0001", MacrozonaId = "MZ-CT", Direccion = "Plaza Arturo Prat", Lat = -20.2141, Lon = -70.1524, CircuitoId = "EMP-CT-01", Propiedad = "MUNICIPAL", Tecnologia = "LED", Subtipo = "LED", PotenciaCatastroW = 100, PotenciaCobradaRefW = 100, ApoyoCobradoCge = false, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-201", CumpleDs1 = "CUMPLE", FechaInspeccion = "2026-12-01", Fuente = "Seed PRD v2.1" },
            new() { Id = 5, PosteId = "IQ-CT-0002", MacrozonaId = "MZ-CT", Direccion = "Casco Histórico — Calle Baquedano", Lat = -20.2135, Lon = -70.1519, CircuitoId = "EMP-CT-01", Propiedad = "CGE", Tecnologia = "NO_LED", Subtipo = "SODIO", PotenciaCatastroW = 250, PotenciaCobradaRefW = 250, ApoyoCobradoCge = true, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-055", CumpleDs1 = "NO_CUMPLE", FechaInspeccion = "2026-09-14", Fuente = "Seed PRD v2.1 — Alto consumo antiguo" },
            new() { Id = 6, PosteId = "IQ-CT-0003", MacrozonaId = "MZ-CT", Direccion = "Casco Histórico — Calle Baquedano (dup)", Lat = -20.2135, Lon = -70.1519, CircuitoId = "EMP-CT-01", Propiedad = "CGE", Tecnologia = "NO_LED", Subtipo = "SODIO", PotenciaCatastroW = 250, PotenciaCobradaRefW = 250, ApoyoCobradoCge = true, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-055", CumpleDs1 = "NO_CUMPLE", DuplicadoDe = "IQ-CT-0002", FechaInspeccion = "2026-09-14", Fuente = "Seed PRD v2.1 — Duplicado espacial" },
            new() { Id = 7, PosteId = "IQ-NT-0001", MacrozonaId = "MZ-NT", Direccion = "Entorno ZOFRI — Acceso Principal", Lat = -20.2057, Lon = -70.1382, CircuitoId = "EMP-NT-01", Propiedad = "CGE", Tecnologia = "LED", Subtipo = "LED", PotenciaCatastroW = 110, PotenciaCobradaRefW = 110, ApoyoCobradoCge = true, EstadoOperativo = "OPERATIVO", Te2Folio = "PENDIENTE", CumpleDs1 = "CUMPLE", FechaInspeccion = "2026-11-30", Fuente = "Seed PRD v2.1 — TE-2 faltante" },
            new() { Id = 8, PosteId = "IQ-NT-0002", MacrozonaId = "MZ-NT", Direccion = "Entorno ZOFRI — Eje Industrial", Lat = -20.2063, Lon = -70.1375, CircuitoId = "EMP-NT-01", Propiedad = "MUNICIPAL", Tecnologia = "NO_LED", Subtipo = "MERCURIO", PotenciaCatastroW = 125, PotenciaCobradaRefW = 125, ApoyoCobradoCge = false, EstadoOperativo = "APAGADA", Te2Folio = "TE2-SIM-012", CumpleDs1 = "NO_CUMPLE", FechaInspeccion = "2026-12-10", Fuente = "Seed PRD v2.1 — Falla activa cobrada encendida" },
            new() { Id = 9, PosteId = "IQ-SR-0001", MacrozonaId = "MZ-SR", Direccion = "Bajo Molle — Avenida Costanera Sur", Lat = -20.3167, Lon = -70.1500, CircuitoId = "EMP-SR-01", Propiedad = "MUNICIPAL", Tecnologia = "LED", Subtipo = "LED", PotenciaCatastroW = 90, PotenciaCobradaRefW = 90, ApoyoCobradoCge = true, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-301", CumpleDs1 = "CUMPLE", FechaInspeccion = "2026-12-03", Fuente = "Seed PRD v2.1 — Apoyo indebido en poste municipal" },
            new() { Id = 10, PosteId = "IQ-SR-0002", MacrozonaId = "MZ-SR", Direccion = "Bajo Molle — Sector Residencial", Lat = -20.3159, Lon = -70.1492, CircuitoId = "EMP-SR-02", Propiedad = "CGE", Tecnologia = "NO_LED", Subtipo = "SODIO", PotenciaCatastroW = 150, PotenciaCobradaRefW = 150, ApoyoCobradoCge = true, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-088", CumpleDs1 = "NO_CUMPLE", FechaInspeccion = "2026-10-19", Fuente = "Seed PRD v2.1 — Candidato recambio LED" },
            new() { Id = 11, PosteId = "IQ-CS-0001", MacrozonaId = "MZ-CS", Direccion = "Caleta Caramucho — Acceso", Lat = -20.6619, Lon = -70.1832, CircuitoId = "EMP-CS-01", Propiedad = "MUNICIPAL", Tecnologia = "LED", Subtipo = "LED", PotenciaCatastroW = 95, PotenciaCobradaRefW = 95, ApoyoCobradoCge = false, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-401", CumpleDs1 = "CUMPLE", FechaInspeccion = "2026-11-12", Fuente = "Seed PRD v2.1 — Hito referencial Caramucho" },
            new() { Id = 12, PosteId = "IQ-CS-0002", MacrozonaId = "MZ-CS", Direccion = "Caleta Chanavayita — Costanera", Lat = -20.7027, Lon = -70.1874, CircuitoId = "OFF-GRID", Propiedad = "MUNICIPAL", Tecnologia = "LED_SOLAR", Subtipo = "LED_SOLAR", PotenciaCatastroW = 60, PotenciaCobradaRefW = 0, ApoyoCobradoCge = false, EstadoOperativo = "OPERATIVO", Te2Folio = "TE2-SIM-402", CumpleDs1 = "CUMPLE", FechaInspeccion = "2026-11-12", Fuente = "Seed PRD v2.1 — Hito solar Chanavayita" }
        };

        // Postes ficticios adicionales distribuidos por población en coordenadas urbanas reales (tierra) de Iquique
        var nextId = 13;
        void AddSeries(string prefix, string mzId, string area, string circuito, int startNum, int count,
            double baseLat, double baseLon, double dLat, double dLon, int rows)
        {
            for (var i = 0; i < count; i++)
            {
                var r = i % rows;
                var c = i / rows;
                var lat = Math.Round(baseLat + r * dLat, 4);
                var lon = Math.Round(baseLon + c * dLon, 4);
                var isLed = (i % 3) != 2; // ~67% LED, ~33% No LED
                var isMunicipal = (i % 2) == 0;
                var isOffGrid = circuito == "OFF-GRID" && i == count - 1;
                var subtipo = isOffGrid ? "LED_SOLAR" : isLed ? "LED" : (i % 6 == 2 ? "SODIO" : "HALURO");
                var tech = isOffGrid ? "LED_SOLAR" : isLed ? "LED" : "NO_LED";
                var potCat = isOffGrid ? 60 : isLed ? (i % 4 == 0 ? 120 : 90) : (subtipo == "SODIO" ? 150 : 125);
                var potCob = isOffGrid ? 0 : potCat;
                // Dos casos leves de recambio LED aún cobrado como 150W en macro-zonas grandes
                if (prefix == "IQ-SR" && i == 4) potCob = 150;
                if (prefix == "IQ-NT" && i == 6) potCob = 150;
                var te2 = isLed || isOffGrid ? $"TE2-SIM-{500 + nextId}" : $"TE2-ANT-{200 + nextId}";
                var num = startNum + i;
                list.Add(new PosteLuminaria
                {
                    Id = nextId++,
                    PosteId = $"{prefix}-{num:0000}",
                    MacrozonaId = mzId,
                    Direccion = $"{area} — Punto #{num}",
                    Lat = lat,
                    Lon = lon,
                    CircuitoId = circuito,
                    Propiedad = isOffGrid ? "MUNICIPAL" : (isMunicipal ? "MUNICIPAL" : "CGE"),
                    Tecnologia = tech,
                    Subtipo = subtipo,
                    PotenciaCatastroW = potCat,
                    PotenciaCobradaRefW = potCob,
                    ApoyoCobradoCge = !isOffGrid && !isMunicipal,
                    EstadoOperativo = (prefix == "IQ-CT" && i == 5) ? "APAGADA" : "OPERATIVO",
                    Te2Folio = te2,
                    CumpleDs1 = isLed || isOffGrid ? "CUMPLE" : "NO_CUMPLE",
                    FechaInspeccion = "2026-12-05",
                    EstadoVerificacion = "SIMULACION_REGLAMENTADA",
                    Fuente = "Simulación proporcional por población (demo)"
                });
            }
        }

        // Borde Costero (24.000 hab -> 10 postes total)
        AddSeries("IQ-BC", "MZ-BC", "Av. Arturo Prat / Playa Brava", "EMP-BC-02", 4, 7, -20.2420, -70.1365, -0.0022, 0.0018, 4);
        // Centro (32.000 hab -> 12 postes total)
        AddSeries("IQ-CT", "MZ-CT", "Centro / Casco Histórico", "EMP-CT-02", 4, 9, -20.2125, -70.1500, -0.0020, 0.0022, 3);
        // Sector Norte / ZOFRI (58.000 hab -> 16 postes total)
        AddSeries("IQ-NT", "MZ-NT", "Sector Norte / ZOFRI", "EMP-NT-02", 3, 14, -20.2030, -70.1365, -0.0019, 0.0021, 4);
        // Sector Sur / Bajo Molle (79.587 hab -> 18 postes total)
        AddSeries("IQ-SR", "MZ-SR", "Bajo Molle / Expansión Sur", "EMP-SR-02", 3, 16, -20.3120, -70.1475, -0.0020, 0.0022, 4);
        // Caletas Sur (6.000 hab -> 4 postes total)
        AddSeries("IQ-CS", "MZ-CS", "Caramucho / Borde Sur", "EMP-CS-01", 3, 1, -20.6612, -70.1818, 0.001, 0.001, 1);
        AddSeries("IQ-CS", "MZ-CS", "Chanavayita / Borde Sur", "OFF-GRID", 4, 1, -20.7018, -70.1858, 0.001, 0.001, 1);

        return list;
    }

    public ParametrosTarifa GetParametrosDefault() => new();

    public IReadOnlyList<AuditLogEntry> GetAuditSeed() =>
    [
        new() { Timestamp = "2026-12-28 09:15:00", Usuario = "Camila Torres", Rol = "SIG_CATASTRO", Accion = "SEED_INICIAL", Entidad = "postes_luminarias", Detalle = "Carga de 12 postes muestrales (SIMULACION_REGLAMENTADA) sobre 5 macro-zonas de Iquique." },
        new() { Timestamp = "2026-12-29 11:02:44", Usuario = "Paola Muñoz", Rol = "CONTRATOS_COMPRAS", Accion = "CARGA_TARIFA", Entidad = "parametros_tarifa", Detalle = "Tarifa ref. $271/kWh (REFERENCIA_EXTERNA_OFICIAL), 330 h/mes y apoyo CGE $1.200/mes." },
        new() { Timestamp = "2026-12-30 14:40:12", Usuario = "Andrea Rojas", Rol = "FINANZAS_DAF", Accion = "CARGA_DTE", Entidad = "facturas_dte", Detalle = "Ingreso DTE-CGE-2026-12-00841 por 557,70 kWh y $159.537 (simulada para 3-Way Match)." }
    ];

    public IReadOnlyList<CriterioPrd> GetCriteriosPrd() =>
    [
        new() { Id = "TEST-01", Titulo = "Bloqueo de datos simulados", Modulo = "D / F", Regla = "En Modo Auditoría Real, los 12 postes simulados quedan excluidos ($0 exigible)." },
        new() { Id = "TEST-02", Titulo = "Desvío severo (>= 50%)", Modulo = "E", Regla = "Botón de estrés +55% en Módulo E dispara alerta CRITICA y retención." },
        new() { Id = "TEST-03", Titulo = "Recambio LED no reflejado", Modulo = "E", Regla = "Poste IQ-BC-0002 (LED 90W cobrado 250W) detecta +$14.309/mes." },
        new() { Id = "TEST-04", Titulo = "Falta de respaldo TE-2", Modulo = "C / E", Regla = "Poste IQ-NT-0001 con TE-2 PENDIENTE genera alerta documental bloqueante." },
        new() { Id = "TEST-05", Titulo = "Duplicidad espacial", Modulo = "C / E", Regla = "Poste IQ-CT-0003 duplicado de IQ-CT-0002 excluido del neto y marcado en mapa." },
        new() { Id = "TEST-06", Titulo = "Simulador de poste (SIM-POSTE)", Modulo = "C", Regla = "Sodio 250W → LED 90W (330 h) entrega ΔW=-160W y ΔkWh=-52,8 sin tocar catastro." },
        new() { Id = "TEST-07", Titulo = "Congelamiento histórico", Modulo = "F", Regla = "Congelar 2026-12 guarda snapshot JSON + hash SHA-256 inmutable." },
        new() { Id = "TEST-08", Titulo = "Seguimiento Nota de Crédito", Modulo = "F", Regla = "Permite registrar NC CGE y pasar a CERRADO_DEFINITIVO." }
    ];

    public IReadOnlyList<SprintPlan> GetSprints() =>
    [
        new()
        {
            Nombre = "Sprint 1 — Base Confiable y Datos Muestrales",
            Modulos = "A, B, H",
            Tareas =
            [
                "T1.1 — Entidades / DbContext (EF Core 10 + SQL Server, Repository + Service) y seed de 12 postes",
                "T1.2 — Login demo (7 roles) y bitácora audit_log append-only",
                "T1.3 — CRUD macro-zonas y población INE (199.587 hab.)",
                "T1.4 — Importador CSV / GeoJSON con validación de duplicados"
            ]
        },
        new()
        {
            Nombre = "Sprint 2 — Mapa, Simulador y Cuenta Propia",
            Modulos = "C, D",
            Tareas =
            [
                "T2.1 — Mapa Leaflet/OpenStreetMap con capas, filtros LED/no LED y alertas espaciales",
                "T2.2 — Simulador SIM-POSTE sin contaminar catastro real",
                "T2.3 — Motor de parámetros versionados y totales ($120.470 base)",
                "T2.4 — Conmutador Modo Auditoría Real vs. Laboratorio/Demo"
            ]
        },
        new()
        {
            Nombre = "Sprint 3 — Lupa contra la Factura CGE",
            Modulos = "E",
            Tareas =
            [
                "T3.1 — Carga DTE / factura simulada (557,70 kWh / $159.537)",
                "T3.2 — Cruce 3-Way Match (+135,30 kWh / +$39.067)",
                "T3.3 — Motor de alertas por severidad y estrés >= 50%",
                "T3.4 — Vista de conciliación circuito por circuito"
            ]
        },
        new()
        {
            Nombre = "Sprint 4 — Contrapropuesta, Congelamiento y Alcalde",
            Modulos = "F, G",
            Tareas =
            [
                "T4.1 — Expediente imprimible (@media print) + exportación CSV / JSON",
                "T4.2 — Flujo de firmas secuencial con bloqueos duros",
                "T4.3 — Congelamiento mensual YYYY-MM con hash SHA-256",
                "T4.4 — Seguimiento de Nota de Crédito CGE → CERRADO_DEFINITIVO",
                "T4.5 — Portada ejecutiva de 1 pantalla para el Alcalde"
            ]
        }
    ];
}
