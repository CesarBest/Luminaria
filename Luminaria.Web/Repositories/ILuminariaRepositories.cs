using Luminaria.Web.Models;

namespace Luminaria.Web.Repositories;

/// <summary>
/// Contratos Repository preparados para intercambiar la implementación In-Memory
/// por EF Core 10 + SQL Server sin modificar los Razor Components.
/// </summary>
public interface ICatalogoRepository
{
    string Comuna { get; }
    string Distribuidora { get; }
    string Periodo { get; }
    string FolioDte { get; }
    int PoblacionTotal { get; }
    int PoblacionUrbana { get; }
    int PoblacionRural { get; }

    IReadOnlyList<UsuarioDemo> GetUsuarios();
    IReadOnlyList<PermisoRol> GetPermisos();
    IReadOnlyList<MacroZona> GetMacroZonas();
    IReadOnlyList<PosteLuminaria> GetPostesSeed();
    ParametrosTarifa GetParametrosDefault();
    IReadOnlyList<AuditLogEntry> GetAuditSeed();
    IReadOnlyList<CriterioPrd> GetCriteriosPrd();
    IReadOnlyList<SprintPlan> GetSprints();
}
