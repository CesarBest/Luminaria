using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Luminaria.Web.Models;
using Luminaria.Web.Repositories;

namespace Luminaria.Web.Services;

public static class Fmt
{
    private static readonly CultureInfo Cl = new("es-CL");

    public static string Clp(int value) => "$" + value.ToString("#,0", Cl);
    public static string Int(int value) => value.ToString("#,0", Cl);
    public static string Num(double value, int decimals = 2) => value.ToString("N" + decimals, Cl);
}

public sealed class CalculoService
{
    public ResumenCalculo Calcular(
        IReadOnlyList<PosteLuminaria> postes,
        ParametrosTarifa p,
        bool isReal,
        IReadOnlyDictionary<string, string> resolvedAlerts,
        AprobacionesPeriodo approvals,
        CierreCongelado? frozen,
        NotaCreditoRegistro? notaCredito)
    {
        var multPerdidas = 1.0 + p.FactorPerdidasPct / 100.0;
        var estresMult = 1.0 + p.EstresFacturaPct / 100.0;

        var elegibles = isReal
            ? postes.Where(x => x.EstadoVerificacion == "VERIFICADO_COMUNA").ToList()
            : postes.ToList();
        var excluidosPorOrigen = postes.Count - elegibles.Count;
        var unicos = elegibles.Where(x => string.IsNullOrEmpty(x.DuplicadoDe)).ToList();

        var rows = new List<CalculoPosteRow>(elegibles.Count);
        foreach (var poste in elegibles)
        {
            var isOffGrid = poste.CircuitoId == "OFF-GRID";
            var isDup = !string.IsNullOrEmpty(poste.DuplicadoDe);

            var kwhTeorRaw = isDup || isOffGrid ? 0 : (poste.PotenciaCatastroW / 1000.0) * p.HorasMes * multPerdidas;
            var kwhCobRaw = isOffGrid ? 0 : (poste.PotenciaCobradaRefW / 1000.0) * p.HorasMes * multPerdidas * estresMult;

            var energiaTeorClp = (int)Math.Round(kwhTeorRaw * p.TarifaKwh, MidpointRounding.AwayFromZero);
            var energiaCobClp = (int)Math.Round(kwhCobRaw * p.TarifaKwh, MidpointRounding.AwayFromZero);

            var apoyoTeorClp = !isDup && !isOffGrid && poste.Propiedad == "CGE" ? p.ApoyoPosteCge : 0;
            var apoyoCobClp = !isOffGrid && poste.ApoyoCobradoCge ? p.ApoyoPosteCge : 0;

            var alertas = new List<AlertaAuditoria>();
            if (isDup)
            {
                AddAlert(alertas, resolvedAlerts, $"{poste.PosteId}:DUP", poste.PosteId, poste.MacrozonaId,
                    "DUPLICADO_ESPACIAL", "CRITICA",
                    $"Duplicado espacial de {poste.DuplicadoDe}",
                    "Misma coordenada y empalme; excluido del teórico limpio y cobrado por CGE.",
                    energiaCobClp + apoyoCobClp);
            }
            if (!isDup && poste.PotenciaCobradaRefW > poste.PotenciaCatastroW)
            {
                AddAlert(alertas, resolvedAlerts, $"{poste.PosteId}:POT_OBSOLETA", poste.PosteId, poste.MacrozonaId,
                    "POTENCIA_OBSOLETA", "CRITICA",
                    $"Recambio {poste.Tecnologia} cobrado con potencia antigua",
                    $"Catastro {poste.PotenciaCatastroW} W vs. cobro CGE {poste.PotenciaCobradaRefW} W.",
                    energiaCobClp - energiaTeorClp);
            }
            if (!isDup && !isOffGrid && poste.Propiedad == "MUNICIPAL" && poste.ApoyoCobradoCge)
            {
                AddAlert(alertas, resolvedAlerts, $"{poste.PosteId}:APOYO_INDEBIDO", poste.PosteId, poste.MacrozonaId,
                    "APOYO_INDEBIDO", "CRITICA",
                    "Cobro de apoyo en poste municipal",
                    "El poste pertenece al municipio; no corresponde arriendo CGE.",
                    apoyoCobClp);
            }
            if (poste.Te2Folio == "PENDIENTE")
            {
                var sev = poste.Tecnologia == "LED" ? "CRITICA" : "ADVERTENCIA";
                AddAlert(alertas, resolvedAlerts, $"{poste.PosteId}:SIN_TE2", poste.PosteId, poste.MacrozonaId,
                    "SIN_TE2", sev,
                    "Respaldo SEC TE-2 pendiente",
                    poste.Tecnologia == "LED"
                        ? "Recambio LED sin folio TE-2 vigente (bloquea cierre limpio)."
                        : "Luminaria antigua pendiente de regularización/recambio.",
                    0);
            }
            if (poste.EstadoOperativo == "APAGADA")
            {
                AddAlert(alertas, resolvedAlerts, $"{poste.PosteId}:APAGADA", poste.PosteId, poste.MacrozonaId,
                    "FALLA_APAGADA", "ADVERTENCIA",
                    "Luminaria apagada cobrada como encendida",
                    "Falla operativa reportada; revisar descuento SLA o mantención.",
                    0);
            }
            if (!isDup && poste.Tecnologia == "NO_LED" && poste.Te2Folio != "PENDIENTE" && poste.EstadoOperativo == "OPERATIVO")
            {
                AddAlert(alertas, resolvedAlerts, $"{poste.PosteId}:DS1_LEGACY", poste.PosteId, poste.MacrozonaId,
                    "NO_LED_LEGACY", "ADVERTENCIA",
                    $"Tecnología antigua ({poste.Subtipo}) fuera de D.S. N° 1/2022",
                    "Candidato prioritario para recambio LED eficiente.",
                    0);
            }

            rows.Add(new CalculoPosteRow
            {
                Poste = poste,
                KwhTeorRaw = kwhTeorRaw,
                KwhCobRaw = kwhCobRaw,
                EnergiaTeorClp = energiaTeorClp,
                EnergiaCobClp = energiaCobClp,
                ApoyoTeorClp = apoyoTeorClp,
                ApoyoCobClp = apoyoCobClp,
                Alertas = alertas
            });
        }

        var kwhTeorTotal = rows.Sum(r => r.KwhTeorRaw);
        var kwhCobTotal = rows.Sum(r => r.KwhCobRaw);
        var energiaTeorTotal = (int)Math.Round(kwhTeorTotal * p.TarifaKwh, MidpointRounding.AwayFromZero);
        var energiaCobTotal = (int)Math.Round(kwhCobTotal * p.TarifaKwh, MidpointRounding.AwayFromZero);
        var apoyoTeorTotal = rows.Sum(r => r.ApoyoTeorClp);
        var apoyoCobTotal = rows.Sum(r => r.ApoyoCobClp);
        var extrasFijos = unicos.Count > 0 ? p.CargoFijo + p.CostoMantencionOm : 0;

        var totalTeorico = energiaTeorTotal + apoyoTeorTotal + extrasFijos;
        var totalFacturado = energiaCobTotal + apoyoCobTotal + extrasFijos;
        var brechaKwh = kwhCobTotal - kwhTeorTotal;
        var brechaPct = kwhTeorTotal > 0 ? (brechaKwh / kwhTeorTotal) * 100.0 : 0;
        var brechaClp = totalFacturado - totalTeorico;
        var brechaClpPct = totalTeorico > 0 ? ((double)brechaClp / totalTeorico) * 100.0 : 0;

        var todasAlertas = rows.SelectMany(r => r.Alertas).ToList();
        if (p.EstresFacturaPct >= 50 && kwhTeorTotal > 0)
        {
            var sobrecobroEstres = (int)Math.Round((kwhCobTotal - (kwhCobTotal / estresMult)) * p.TarifaKwh, MidpointRounding.AwayFromZero);
            var key = "GLOBAL:ESTRES_50";
            resolvedAlerts.TryGetValue(key, out var acta);
            todasAlertas.Insert(0, new AlertaAuditoria
            {
                Key = key,
                PosteId = "GLOBAL",
                MacrozonaId = "COMUNA",
                Tipo = "ESTRES_SEVERO",
                Severidad = "CRITICA",
                Titulo = $"Desvío severo de estrés simulado (+{p.EstresFacturaPct:0}% en factura)",
                Detalle = "Escenario TEST-02 activado: supera umbral crítico >= 50%.",
                Sobrecobro = sobrecobroEstres,
                Resuelta = !string.IsNullOrEmpty(acta),
                Acta = acta ?? ""
            });
        }

        var criticasAbiertas = todasAlertas.Where(a => a.Severidad == "CRITICA" && !a.Resuelta).ToList();
        var advAbiertas = todasAlertas.Where(a => a.Severidad == "ADVERTENCIA" && !a.Resuelta).ToList();

        var ledCount = unicos.Count(x => x.Tecnologia is "LED" or "LED_SOLAR");
        var ds1Cumple = unicos.Count(x => x.CumpleDs1 == "CUMPLE");
        var te2Vigentes = unicos.Count(x => !string.IsNullOrEmpty(x.Te2Folio) && x.Te2Folio != "PENDIENTE");
        var pctLed = unicos.Count > 0 ? (ledCount / (double)unicos.Count) * 100.0 : 0;
        var pctDs1 = unicos.Count > 0 ? (ds1Cumple / (double)unicos.Count) * 100.0 : 0;
        var pctTe2 = unicos.Count > 0 ? (te2Vigentes / (double)unicos.Count) * 100.0 : 0;
        var indiceCumplimiento = unicos.Count > 0 ? (pctDs1 + pctTe2) / 2.0 : 0;

        var semaforo = "GREEN";
        var semaforoLabel = "VERDE · LISTO PARA DECRETO";
        if (isReal && excluidosPorOrigen > 0 && unicos.Count == 0)
        {
            semaforo = "RED";
            semaforoLabel = "ROJO · SIN DATOS VERIFICADOS";
        }
        else if (brechaPct >= p.UmbralCriticaPct || criticasAbiertas.Count > 0 || (unicos.Count > 0 && indiceCumplimiento < p.UmbralCumplimientoMinPct))
        {
            semaforo = "RED";
            semaforoLabel = "ROJO · DECRETO BLOQUEADO";
        }
        else if (brechaPct > p.UmbralAdvertenciaPct || advAbiertas.Count > 0)
        {
            semaforo = "AMBER";
            semaforoLabel = "AMARILLO · REVISAR OBSERVACIONES";
        }

        var estadoPeriodo = "CONCILIADO";
        if (notaCredito is not null) estadoPeriodo = "CERRADO_DEFINITIVO";
        else if (frozen is not null && brechaClp > 0) estadoPeriodo = "SEGUIMIENTO_NC";
        else if (frozen is not null) estadoPeriodo = "CONGELADO";
        else if (approvals.Alcaldia) estadoPeriodo = "DECRETADO";
        else if (approvals.Daf) estadoPeriodo = "IMPUTADO_DAF";
        else if (approvals.Control) estadoPeriodo = "VISADO_CONTROL";
        else if (approvals.Tecnico) estadoPeriodo = "APROBADO_TECNICO";
        else if (criticasAbiertas.Count > 0 || brechaClp > 0) estadoPeriodo = "OBJETADO_CONTRAPROPUESTA";

        var bloqueos = new List<string>();
        if (isReal && unicos.Count == 0)
            bloqueos.Add("Modo Auditoría Real sin registros VERIFICADO_COMUNA (12 postes simulados excluidos).");
        if (criticasAbiertas.Count > 0)
            bloqueos.Add($"{criticasAbiertas.Count} alerta(s) CRÍTICA(S) abierta(s) sin acta o resolución.");
        if (unicos.Count > 0 && indiceCumplimiento < p.UmbralCumplimientoMinPct)
            bloqueos.Add($"Índice de cumplimiento ({indiceCumplimiento:0.0}%) bajo umbral mínimo ({p.UmbralCumplimientoMinPct:0}%).");

        return new ResumenCalculo
        {
            IsReal = isReal,
            TotalVisibles = postes.Count,
            TotalElegibles = elegibles.Count,
            ExcluidosPorOrigen = excluidosPorOrigen,
            Unicos = unicos,
            Rows = rows,
            KwhTeorTotal = kwhTeorTotal,
            KwhCobTotal = kwhCobTotal,
            EnergiaTeorTotal = energiaTeorTotal,
            EnergiaCobTotal = energiaCobTotal,
            ApoyoTeorTotal = apoyoTeorTotal,
            ApoyoCobTotal = apoyoCobTotal,
            ExtrasFijos = extrasFijos,
            TotalTeorico = totalTeorico,
            TotalFacturado = totalFacturado,
            BrechaKwh = brechaKwh,
            BrechaPct = brechaPct,
            BrechaClp = brechaClp,
            BrechaClpPct = brechaClpPct,
            TodasAlertas = todasAlertas,
            CriticasAbiertas = criticasAbiertas,
            AdvAbiertas = advAbiertas,
            LedCount = ledCount,
            Ds1Cumple = ds1Cumple,
            Te2Vigentes = te2Vigentes,
            PctLed = pctLed,
            PctDs1 = pctDs1,
            PctTe2 = pctTe2,
            IndiceCumplimiento = indiceCumplimiento,
            Semaforo = semaforo,
            SemaforoLabel = semaforoLabel,
            EstadoPeriodo = estadoPeriodo,
            Bloqueos = bloqueos
        };
    }

    private static void AddAlert(
        List<AlertaAuditoria> list,
        IReadOnlyDictionary<string, string> resolved,
        string key,
        string posteId,
        string mzId,
        string tipo,
        string severidad,
        string titulo,
        string detalle,
        int sobrecobro)
    {
        resolved.TryGetValue(key, out var acta);
        list.Add(new AlertaAuditoria
        {
            Key = key,
            PosteId = posteId,
            MacrozonaId = mzId,
            Tipo = tipo,
            Severidad = severidad,
            Titulo = titulo,
            Detalle = detalle,
            Sobrecobro = sobrecobro,
            Resuelta = !string.IsNullOrEmpty(acta),
            Acta = acta ?? ""
        });
    }
}

public sealed class SimuladorService
{
    public SimPosteResult Simular(PosteLuminaria referencia, SimPosteInput input, ParametrosTarifa p)
    {
        var h = input.HorasMes > 0 ? input.HorasMes : 330;
        var potOld = referencia.PotenciaCatastroW;
        var potNew = input.NuevaTecnologia == "LED_SOLAR" ? 0 : Math.Max(0, input.NuevaPotenciaW);
        var kwhOld = (potOld / 1000.0) * h;
        var kwhNew = (potNew / 1000.0) * h;
        var apoyoOld = referencia.Propiedad == "CGE" ? p.ApoyoPosteCge : 0;
        var apoyoNew = input.NuevaPropiedad == "CGE" && input.NuevaTecnologia != "LED_SOLAR" ? p.ApoyoPosteCge : 0;
        var ahorroMes = (int)Math.Round((kwhOld - kwhNew) * p.TarifaKwh + (apoyoOld - apoyoNew), MidpointRounding.AwayFromZero);

        return new SimPosteResult
        {
            Referencia = referencia,
            PotOldW = potOld,
            PotNewW = potNew,
            DeltaW = potNew - potOld,
            KwhOld = kwhOld,
            KwhNew = kwhNew,
            DeltaKwh = kwhNew - kwhOld,
            AhorroMes = ahorroMes,
            AhorroAno = ahorroMes * 12
        };
    }
}

public sealed class IngestaService
{
    public IngestaResultado ValidarLote(IEnumerable<IngestaItemInput> rows, IEnumerable<string> existingIds, string archivo)
    {
        var res = new IngestaResultado { Archivo = archivo };
        var ids = new HashSet<string>(existingIds, StringComparer.OrdinalIgnoreCase);

        foreach (var r in rows)
        {
            if (string.IsNullOrWhiteSpace(r.PosteId))
            {
                res.Rechazadas.Add(("(vacío)", "Falta poste_id."));
                continue;
            }
            if (ids.Contains(r.PosteId))
            {
                res.Rechazadas.Add((r.PosteId, "ID duplicado en catastro."));
                continue;
            }
            if (double.IsNaN(r.Lat) || double.IsNaN(r.Lon) || Math.Abs(r.Lat) > 90 || Math.Abs(r.Lon) > 180)
            {
                res.Rechazadas.Add((r.PosteId, "Coordenadas lat/lon inválidas."));
                continue;
            }
            if (string.IsNullOrWhiteSpace(r.EstadoVerificacion))
            {
                res.Rechazadas.Add((r.PosteId, "Falta estado_verificacion obligatorio."));
                continue;
            }
            ids.Add(r.PosteId);
            res.Aceptadas.Add((r.PosteId, $"Válido ({r.Lat:0.0000}, {r.Lon:0.0000}) · {r.EstadoVerificacion}"));
        }

        return res;
    }

    public List<IngestaItemInput> ParsearArchivo(string fileName, string content)
    {
        var list = new List<IngestaItemInput>();
        if (fileName.EndsWith(".csv", StringComparison.OrdinalIgnoreCase))
        {
            var lines = content.Split(["\r\n", "\n"], StringSplitOptions.RemoveEmptyEntries).Skip(1);
            foreach (var ln in lines)
            {
                var parts = ln.Split([';', ',']);
                if (parts.Length < 3) continue;
                var latOk = double.TryParse(parts[1].Trim(), NumberStyles.Any, CultureInfo.InvariantCulture, out var lat);
                var lonOk = double.TryParse(parts[2].Trim(), NumberStyles.Any, CultureInfo.InvariantCulture, out var lon);
                list.Add(new IngestaItemInput
                {
                    PosteId = parts[0].Trim(),
                    Lat = latOk ? lat : double.NaN,
                    Lon = lonOk ? lon : double.NaN,
                    EstadoVerificacion = parts.Length >= 6 ? parts[5].Trim() : ""
                });
            }
            return list;
        }

        using var doc = JsonDocument.Parse(content);
        if (doc.RootElement.ValueKind == JsonValueKind.Object && doc.RootElement.TryGetProperty("features", out var features))
        {
            foreach (var f in features.EnumerateArray())
            {
                var props = f.GetProperty("properties");
                var coords = f.GetProperty("geometry").GetProperty("coordinates");
                list.Add(new IngestaItemInput
                {
                    PosteId = props.TryGetProperty("poste_id", out var idEl) ? idEl.GetString() ?? "" : "",
                    Lon = coords[0].GetDouble(),
                    Lat = coords[1].GetDouble(),
                    EstadoVerificacion = props.TryGetProperty("estado_verificacion", out var stEl) ? stEl.GetString() ?? "" : ""
                });
            }
        }
        else if (doc.RootElement.ValueKind == JsonValueKind.Array)
        {
            foreach (var el in doc.RootElement.EnumerateArray())
            {
                list.Add(new IngestaItemInput
                {
                    PosteId = el.TryGetProperty("poste_id", out var idEl) ? idEl.GetString() ?? "" : "",
                    Lat = el.TryGetProperty("lat", out var latEl) ? latEl.GetDouble() : double.NaN,
                    Lon = el.TryGetProperty("lon", out var lonEl) ? lonEl.GetDouble() : double.NaN,
                    EstadoVerificacion = el.TryGetProperty("estado_verificacion", out var stEl) ? stEl.GetString() ?? "" : ""
                });
            }
        }
        return list;
    }
}

/// <summary>
/// Estado Scoped de la sesión Blazor Server: coordina Repository + Services y notifica cambios en tiempo real.
/// </summary>
public sealed class LuminariaSessionService
{
    public ICatalogoRepository Catalogo { get; }
    private readonly CalculoService _calculo;
    private readonly SimuladorService _simulador;
    private readonly IngestaService _ingesta;
    private readonly Random _rng = new();

    public UsuarioDemo? CurrentUser { get; private set; }
    public string Mode { get; private set; } = "DEMO"; // DEMO | REAL
    public ParametrosTarifa Params { get; private set; }
    public List<PosteLuminaria> Postes { get; }
    public List<AuditLogEntry> AuditLog { get; }
    public Dictionary<string, string> ResolvedAlerts { get; } = [];
    public AprobacionesPeriodo Approvals { get; } = new();
    public CierreCongelado? Frozen { get; private set; }
    public NotaCreditoRegistro? NotaCredito { get; private set; }
    public IngestaResultado? UltimaIngesta { get; private set; }
    public string? PendingFocusZoneId { get; set; }
    public string ToastMessage { get; private set; } = "";

    public SimPosteInput SimInput { get; } = new();

    public event Action? OnChange;

    public LuminariaSessionService(
        ICatalogoRepository catalogo,
        CalculoService calculo,
        SimuladorService simulador,
        IngestaService ingesta)
    {
        Catalogo = catalogo;
        _calculo = calculo;
        _simulador = simulador;
        _ingesta = ingesta;
        Params = catalogo.GetParametrosDefault();
        Postes = catalogo.GetPostesSeed().ToList();
        AuditLog = catalogo.GetAuditSeed().ToList();
    }

    public ResumenCalculo GetResumen() => _calculo.Calcular(
        Postes, Params, Mode == "REAL", ResolvedAlerts, Approvals, Frozen, NotaCredito);

    public SimPosteResult GetSimResult()
    {
        var refPoste = Postes.FirstOrDefault(p => p.PosteId == SimInput.PosteRefId) ?? Postes[0];
        return _simulador.Simular(refPoste, SimInput, Params);
    }

    public void Login(UsuarioDemo user)
    {
        CurrentUser = user;
        AddAudit("LOGIN", "usuarios", $"Inicio de sesión como {user.Rol}.");
        Notify($"Bienvenido, {user.Nombre}");
    }

    public void Logout()
    {
        if (CurrentUser is not null)
            AddAudit("LOGOUT", "usuarios", $"Cierre de sesión de {CurrentUser.Rol}.");
        CurrentUser = null;
        Notify("Sesión cerrada.");
    }

    public void SetMode(string mode)
    {
        Mode = mode;
        AddAudit("CAMBIO_MODO", "sistema", mode == "REAL"
            ? "Cambio a Modo Auditoría Real (excluye simulados)."
            : "Cambio a Modo Laboratorio / Demo.");
        Notify(mode == "REAL"
            ? "Modo Auditoría Real: simulados excluidos ($0 exigible)."
            : "Modo Laboratorio / Demo activo.");
    }

    public void ApplyParams(ParametrosTarifa next)
    {
        if (Frozen is not null) return;
        Params = next.Clone();
        AddAudit("ACTUALIZA_PARAMETROS", "parametros_tarifa",
            $"h={Params.HorasMes}, tarifa={Params.TarifaKwh}, apoyo={Params.ApoyoPosteCge}, perdidas={Params.FactorPerdidasPct}%.");
        Notify("Parámetros actualizados y totales recalculados.");
    }

    public void ResetParams()
    {
        Params = Catalogo.GetParametrosDefault();
        AddAudit("RESET_PARAMETROS", "parametros_tarifa", "Restauración a seed oficial PRD v2.1.");
        Notify("Parámetros restaurados al seed PRD.");
    }

    public void ToggleStress55()
    {
        Params.EstresFacturaPct = Params.EstresFacturaPct >= 50 ? 0 : 55;
        AddAudit("PRUEBA_ESTRES", "conciliaciones_3way", $"Estrés factura ajustado a +{Params.EstresFacturaPct:0}% (TEST-02).");
        Notify(Params.EstresFacturaPct >= 50 ? "Escenario TEST-02 (+55%) activado." : "Estrés desactivado.");
    }

    public void ToggleAlertResolution(string key)
    {
        if (Frozen is not null) return;
        if (ResolvedAlerts.Remove(key))
        {
            AddAudit("REABRE_ALERTA", "alertas_auditoria", $"Alerta reabierta: {key}");
            Notify("Alerta crítica reabierta.");
        }
        else
        {
            var acta = $"ACTA-DEMO-{_rng.Next(100, 999)}";
            ResolvedAlerts[key] = acta;
            AddAudit("RESUELVE_ALERTA", "alertas_auditoria", $"Respaldo cargado ({acta}) para {key}.");
            Notify($"Alerta respaldada con {acta}.");
        }
    }

    public void ResolveAllCriticalAlerts()
    {
        if (Frozen is not null) return;
        var m = GetResumen();
        var count = 0;
        foreach (var a in m.CriticasAbiertas)
        {
            ResolvedAlerts[a.Key] = $"ACTA-PRESENTACION-{100 + count}";
            count++;
        }
        AddAudit("RESUELVE_TODAS_CRITICAS", "alertas_auditoria", $"Se respaldaron {count} alerta(s) crítica(s) con actas demo para presentación.");
        Notify($"{count} alerta(s) crítica(s) respaldadas. Flujo de firmas desbloqueado.");
    }

    public void ResetDemo()
    {
        Mode = "DEMO";
        Params = Catalogo.GetParametrosDefault();
        ResolvedAlerts.Clear();
        Approvals.Tecnico = false;
        Approvals.Control = false;
        Approvals.Daf = false;
        Approvals.Alcaldia = false;
        Frozen = null;
        NotaCredito = null;
        UltimaIngesta = null;
        AddAudit("RESET_DEMO", "sistema", "Estado de demostración reiniciado al punto inicial.");
        Notify("Demo reiniciada al estado inicial.");
    }

    public void RegisterSimScenario()
    {
        var r = GetSimResult();
        AddAudit("SIM_POSTE", "postes_luminarias",
            $"Escenario SIMULACION_REGLAMENTADA sobre {r.Referencia.PosteId}: {r.PotOldW}W → {r.PotNewW}W ({SimInput.NuevaTecnologia}), ΔkWh={r.DeltaKwh:0.0}/mes, ahorro={Fmt.Clp(r.AhorroMes)}/mes.");
        Notify("Escenario registrado en bitácora sin modificar catastro real.");
    }

    public void SignStep(string step)
    {
        if (Frozen is not null) return;
        switch (step)
        {
            case "tecnico": Approvals.Tecnico = true; break;
            case "control": Approvals.Control = true; break;
            case "daf": Approvals.Daf = true; break;
            case "alcaldia": Approvals.Alcaldia = true; break;
        }
        AddAudit("FIRMA_" + step.ToUpperInvariant(), "contrapropuestas", $"Etapa visada: {step}.");
        Notify($"Firma registrada: {step}");
    }

    public void FreezePeriod()
    {
        if (Frozen is not null) return;
        var m = GetResumen();
        var payload = JsonSerializer.Serialize(new
        {
            periodo = Catalogo.Periodo,
            modo = Mode,
            totalFacturado = m.TotalFacturado,
            totalTeorico = m.TotalTeorico,
            brechaClp = m.BrechaClp,
            postes = Postes.Count,
            paramsTarifa = Params,
            approvals = Approvals
        });
        var hashBytes = SHA256.HashData(Encoding.UTF8.GetBytes(payload));
        var hash = Convert.ToHexStringLower(hashBytes);
        Frozen = new CierreCongelado
        {
            HashSha256 = hash,
            SnapshotJson = payload,
            Fecha = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"),
            CerradoPor = CurrentUser?.Nombre ?? "Alcaldía"
        };
        AddAudit("CONGELAR_PERIODO", "periodos_congelados", $"Snapshot {Catalogo.Periodo} sellado con SHA-256 {hash[..16]}…");
        Notify($"Periodo {Catalogo.Periodo} congelado con SHA-256.");
    }

    public void RegisterNotaCredito(string folio, int monto)
    {
        var clean = string.IsNullOrWhiteSpace(folio) ? "NC-CGE-DEMO" : folio.Trim();
        NotaCredito = new NotaCreditoRegistro
        {
            Folio = clean,
            Monto = Math.Max(0, monto),
            Fecha = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
        };
        AddAudit("NOTA_CREDITO", "contrapropuestas", $"Registrada {clean} por {Fmt.Clp(monto)} → CERRADO_DEFINITIVO.");
        Notify($"Nota de Crédito {clean} registrada.");
    }

    public void ValidateDemoBatch()
    {
        var batch = new[]
        {
            new IngestaItemInput { PosteId = "IQ-BC-0099", Lat = -20.2470, Lon = -70.1385, EstadoVerificacion = "SIMULACION_REGLAMENTADA" },
            new IngestaItemInput { PosteId = "IQ-CT-0002", Lat = -20.2135, Lon = -70.1519, EstadoVerificacion = "SIMULACION_REGLAMENTADA" },
            new IngestaItemInput { PosteId = "IQ-ERR-01", Lat = 999, Lon = -70.15, EstadoVerificacion = "" }
        };
        UltimaIngesta = _ingesta.ValidarLote(batch, Postes.Select(p => p.PosteId), "lote_demo.csv");
        AddAudit("INGESTA_VALIDACION", "postes_luminarias",
            $"lote_demo.csv: {UltimaIngesta.Aceptadas.Count} aceptada(s), {UltimaIngesta.Rechazadas.Count} rechazada(s).");
        Notify($"Validación lista: {UltimaIngesta.Aceptadas.Count} aceptadas, {UltimaIngesta.Rechazadas.Count} rechazadas.");
    }

    public void ValidateUploadedFile(string fileName, string content)
    {
        try
        {
            var rows = _ingesta.ParsearArchivo(fileName, content);
            UltimaIngesta = _ingesta.ValidarLote(rows, Postes.Select(p => p.PosteId), fileName);
            AddAudit("INGESTA_VALIDACION", "postes_luminarias",
                $"{fileName}: {UltimaIngesta.Aceptadas.Count} aceptada(s), {UltimaIngesta.Rechazadas.Count} rechazada(s).");
            Notify($"Validación lista: {UltimaIngesta.Aceptadas.Count} aceptadas, {UltimaIngesta.Rechazadas.Count} rechazadas.");
        }
        catch
        {
            Notify("No se pudo parsear el archivo cargado.");
        }
    }

    public string BuildCsvExport(ResumenCalculo m)
    {
        var sb = new StringBuilder();
        sb.AppendLine("poste_id;circuito;tecnologia;propiedad;potencia_cat_w;potencia_cob_w;kwh_teor;kwh_cob;energia_teor_clp;brecha_clp;te2");
        foreach (var r in m.Rows)
        {
            sb.AppendLine(string.Join(";",
                r.Poste.PosteId, r.Poste.CircuitoId, r.Poste.Subtipo, r.Poste.Propiedad,
                r.Poste.PotenciaCatastroW, r.Poste.PotenciaCobradaRefW,
                r.KwhTeorRaw.ToString("0.00", CultureInfo.InvariantCulture),
                r.KwhCobRaw.ToString("0.00", CultureInfo.InvariantCulture),
                r.EnergiaTeorClp, r.BrechaClp, r.Poste.Te2Folio));
        }
        return sb.ToString();
    }

    public string BuildJsonExport(ResumenCalculo m) => JsonSerializer.Serialize(new
    {
        sistema = "Luminaria",
        periodo = Catalogo.Periodo,
        modo = Mode,
        folioDte = Catalogo.FolioDte,
        facturadoClp = m.TotalFacturado,
        aceptadoClp = m.TotalTeorico,
        objetadoClp = Math.Max(0, m.BrechaClp),
        hashCongelado = Frozen?.HashSha256,
        alertas = m.TodasAlertas
    }, new JsonSerializerOptions { WriteIndented = true });

    public void ClearToast()
    {
        ToastMessage = "";
        OnChange?.Invoke();
    }

    private void AddAudit(string accion, string entidad, string detalle)
    {
        AuditLog.Insert(0, new AuditLogEntry
        {
            Timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"),
            Usuario = CurrentUser?.Nombre ?? "Sistema",
            Rol = CurrentUser?.Rol ?? "SYSTEM",
            Accion = accion,
            Entidad = entidad,
            Detalle = detalle
        });
    }

    private void Notify(string message)
    {
        ToastMessage = message;
        OnChange?.Invoke();
    }
}
