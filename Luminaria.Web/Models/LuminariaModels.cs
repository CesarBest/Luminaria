namespace Luminaria.Web.Models;

public sealed class UsuarioDemo
{
    public string Id { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string Email { get; set; } = "";
    public string Rol { get; set; } = "";
    public string Etiqueta { get; set; } = "";
    public string Iniciales { get; set; } = "";
}

public sealed class PermisoRol
{
    public string Accion { get; set; } = "";
    public string[] Roles { get; set; } = [];
}

public sealed class MacroZona
{
    public string Id { get; set; } = "";
    public string Nombre { get; set; } = "";
    public int Poblacion { get; set; }
    public int EscalaLuminariasRef { get; set; }
    public double CentroLat { get; set; }
    public double CentroLon { get; set; }
    public int Zoom { get; set; }
    public string Color { get; set; } = "#1d4ed8";
    public string EstadoVerificacion { get; set; } = "SIMULACION_REGLAMENTADA";
    public string Nota { get; set; } = "";
}

public sealed class PosteLuminaria
{
    public int Id { get; set; }
    public string PosteId { get; set; } = "";
    public string MacrozonaId { get; set; } = "";
    public string Direccion { get; set; } = "";
    public double Lat { get; set; }
    public double Lon { get; set; }
    public string CircuitoId { get; set; } = "";
    public string Propiedad { get; set; } = "MUNICIPAL"; // MUNICIPAL | CGE
    public string Tecnologia { get; set; } = "LED"; // LED | LED_SOLAR | NO_LED
    public string Subtipo { get; set; } = "LED"; // LED | LED_SOLAR | SODIO | HALURO | MERCURIO
    public int PotenciaCatastroW { get; set; }
    public int PotenciaCobradaRefW { get; set; }
    public bool ApoyoCobradoCge { get; set; }
    public string EstadoOperativo { get; set; } = "OPERATIVO"; // OPERATIVO | APAGADA | EN_MANTENCION | BAJA
    public string Te2Folio { get; set; } = "PENDIENTE";
    public string CumpleDs1 { get; set; } = "NO_CUMPLE"; // CUMPLE | NO_CUMPLE | EN_REVISION
    public string DuplicadoDe { get; set; } = "";
    public string FechaInspeccion { get; set; } = "";
    public string EstadoVerificacion { get; set; } = "SIMULACION_REGLAMENTADA";
    public string Fuente { get; set; } = "";
}

public sealed class ParametrosTarifa
{
    public double HorasMes { get; set; } = 330;
    public double FactorPerdidasPct { get; set; } = 0;
    public int TarifaKwh { get; set; } = 271;
    public int CargoFijo { get; set; } = 0;
    public int ApoyoPosteCge { get; set; } = 1200;
    public int CostoMantencionOm { get; set; } = 0;
    public double UmbralAdvertenciaPct { get; set; } = 5;
    public double UmbralCriticaPct { get; set; } = 20;
    public double UmbralCumplimientoMinPct { get; set; } = 50;
    public double EstresFacturaPct { get; set; } = 0;

    public ParametrosTarifa Clone() => new()
    {
        HorasMes = HorasMes,
        FactorPerdidasPct = FactorPerdidasPct,
        TarifaKwh = TarifaKwh,
        CargoFijo = CargoFijo,
        ApoyoPosteCge = ApoyoPosteCge,
        CostoMantencionOm = CostoMantencionOm,
        UmbralAdvertenciaPct = UmbralAdvertenciaPct,
        UmbralCriticaPct = UmbralCriticaPct,
        UmbralCumplimientoMinPct = UmbralCumplimientoMinPct,
        EstresFacturaPct = EstresFacturaPct
    };
}

public sealed class AuditLogEntry
{
    public string Timestamp { get; set; } = "";
    public string Usuario { get; set; } = "";
    public string Rol { get; set; } = "";
    public string Accion { get; set; } = "";
    public string Entidad { get; set; } = "";
    public string Detalle { get; set; } = "";
}

public sealed class AlertaAuditoria
{
    public string Key { get; set; } = "";
    public string PosteId { get; set; } = "";
    public string MacrozonaId { get; set; } = "";
    public string Tipo { get; set; } = "";
    public string Severidad { get; set; } = "ADVERTENCIA"; // CRITICA | ADVERTENCIA | INFO
    public string Titulo { get; set; } = "";
    public string Detalle { get; set; } = "";
    public int Sobrecobro { get; set; }
    public bool Resuelta { get; set; }
    public string Acta { get; set; } = "";
}

public sealed class CalculoPosteRow
{
    public required PosteLuminaria Poste { get; init; }
    public double KwhTeorRaw { get; init; }
    public double KwhCobRaw { get; init; }
    public int EnergiaTeorClp { get; init; }
    public int EnergiaCobClp { get; init; }
    public int ApoyoTeorClp { get; init; }
    public int ApoyoCobClp { get; init; }
    public double BrechaKwhRaw => KwhCobRaw - KwhTeorRaw;
    public int BrechaClp => (EnergiaCobClp + ApoyoCobClp) - (EnergiaTeorClp + ApoyoTeorClp);
    public List<AlertaAuditoria> Alertas { get; init; } = [];
}

public sealed class ResumenCalculo
{
    public bool IsReal { get; init; }
    public int TotalVisibles { get; init; }
    public int TotalElegibles { get; init; }
    public int ExcluidosPorOrigen { get; init; }
    public List<PosteLuminaria> Unicos { get; init; } = [];
    public List<CalculoPosteRow> Rows { get; init; } = [];
    public double KwhTeorTotal { get; init; }
    public double KwhCobTotal { get; init; }
    public int EnergiaTeorTotal { get; init; }
    public int EnergiaCobTotal { get; init; }
    public int ApoyoTeorTotal { get; init; }
    public int ApoyoCobTotal { get; init; }
    public int ExtrasFijos { get; init; }
    public int TotalTeorico { get; init; }
    public int TotalFacturado { get; init; }
    public double BrechaKwh { get; init; }
    public double BrechaPct { get; init; }
    public int BrechaClp { get; init; }
    public double BrechaClpPct { get; init; }
    public List<AlertaAuditoria> TodasAlertas { get; init; } = [];
    public List<AlertaAuditoria> CriticasAbiertas { get; init; } = [];
    public List<AlertaAuditoria> AdvAbiertas { get; init; } = [];
    public int LedCount { get; init; }
    public int Ds1Cumple { get; init; }
    public int Te2Vigentes { get; init; }
    public double PctLed { get; init; }
    public double PctDs1 { get; init; }
    public double PctTe2 { get; init; }
    public double IndiceCumplimiento { get; init; }
    public string Semaforo { get; init; } = "RED"; // GREEN | AMBER | RED
    public string SemaforoLabel { get; init; } = "";
    public string EstadoPeriodo { get; init; } = "CONCILIADO";
    public List<string> Bloqueos { get; init; } = [];
}

public sealed class CierreCongelado
{
    public string HashSha256 { get; set; } = "";
    public string SnapshotJson { get; set; } = "";
    public string Fecha { get; set; } = "";
    public string CerradoPor { get; set; } = "";
}

public sealed class NotaCreditoRegistro
{
    public string Folio { get; set; } = "";
    public int Monto { get; set; }
    public string Fecha { get; set; } = "";
}

public sealed class AprobacionesPeriodo
{
    public bool Tecnico { get; set; }
    public bool Control { get; set; }
    public bool Daf { get; set; }
    public bool Alcaldia { get; set; }
}

public sealed class SimPosteInput
{
    public string PosteRefId { get; set; } = "IQ-CT-0002";
    public string NuevaTecnologia { get; set; } = "LED";
    public int NuevaPotenciaW { get; set; } = 90;
    public double HorasMes { get; set; } = 330;
    public string NuevaPropiedad { get; set; } = "CGE";
}

public sealed class SimPosteResult
{
    public required PosteLuminaria Referencia { get; init; }
    public int PotOldW { get; init; }
    public int PotNewW { get; init; }
    public int DeltaW { get; init; }
    public double KwhOld { get; init; }
    public double KwhNew { get; init; }
    public double DeltaKwh { get; init; }
    public int AhorroMes { get; init; }
    public int AhorroAno { get; init; }
}

public sealed class IngestaItemInput
{
    public string PosteId { get; set; } = "";
    public double Lat { get; set; }
    public double Lon { get; set; }
    public string EstadoVerificacion { get; set; } = "";
}

public sealed class IngestaResultado
{
    public string Archivo { get; set; } = "";
    public List<(string PosteId, string Detalle)> Aceptadas { get; init; } = [];
    public List<(string PosteId, string Motivo)> Rechazadas { get; init; } = [];
}

public sealed class CriterioPrd
{
    public string Id { get; set; } = "";
    public string Titulo { get; set; } = "";
    public string Modulo { get; set; } = "";
    public string Regla { get; set; } = "";
}

public sealed class SprintPlan
{
    public string Nombre { get; set; } = "";
    public string Modulos { get; set; } = "";
    public string[] Tareas { get; set; } = [];
}

public sealed class MapPosteDto
{
    public string PosteId { get; set; } = "";
    public string Direccion { get; set; } = "";
    public double Lat { get; set; }
    public double Lon { get; set; }
    public string Subtipo { get; set; } = "";
    public string Tecnologia { get; set; } = "";
    public string Propiedad { get; set; } = "";
    public int PotenciaCatastroW { get; set; }
    public int PotenciaCobradaRefW { get; set; }
    public string Te2Folio { get; set; } = "";
    public string CumpleDs1 { get; set; } = "";
    public string EstadoOperativo { get; set; } = "";
    public string DuplicadoDe { get; set; } = "";
    public string KwhTeorTexto { get; set; } = "";
    public string EnergiaTeorTexto { get; set; } = "";
    public string Color { get; set; } = "#15803d";
    public bool HasCrit { get; set; }
    public string AlertasResumen { get; set; } = "";
}

public sealed class MapZonaDto
{
    public string Id { get; set; } = "";
    public string Nombre { get; set; } = "";
    public double Lat { get; set; }
    public double Lon { get; set; }
    public double Radius { get; set; }
    public string Color { get; set; } = "#0284c7";
    public string PoblacionTexto { get; set; } = "";
    public string Nota { get; set; } = "";
}
