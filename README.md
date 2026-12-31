# Luminaria

> **Sistema de Control, Simulación y Conciliación de Alumbrado Público Municipal**  
> Caso de referencia: Ilustre Municipalidad de Iquique · Proveedor ref.: CGE · Estado: Prototipo MVP real en **.NET 10 + Blazor Server**.

---

## Qué incluye este repositorio

- **`PRD.md`** — Documento maestro v2.1 (visión, normativa D.S. N° 1/2022 y TE-2 SEC, fórmulas, seed oficial, módulos `A`–`H`, vista ejecutiva del Alcalde, modelo conceptual, 4 sprints y pruebas `TEST-01`–`TEST-08`).
- **`Luminaria.slnx` + `Luminaria.Web/`** — Prototipo real en:
  - **C# / .NET 10**
  - **Blazor Server** + **Razor Components**
  - **CSS nativo** (`wwwroot/app.css`, sin React/Tailwind/shadcn)
  - **Arquitectura `Repository + Service` + Dependency Injection** (repositorio In-Memory listo para reemplazar por `EF Core 10 + SQL Server`)
  - **OpenStreetMap / Leaflet** vía JS Interop mínimo (`wwwroot/js/leaflet-interop.js`)
  - **60 postes ficticios** distribuidos proporcionalmente por población en calles reales de Iquique (`SIMULACION_REGLAMENTADA`), incluyendo los 12 del PRD con casos de estrés.
- **`abrir_luminaria.bat`** — Atajo de Windows para levantar la app en `http://localhost:5000` con doble clic.
- **`maqueta/`** — Boceto visual previo en HTML/CSS/JS puro (respaldo histórico de referencia; la app real está en `Luminaria.Web/`).

---

## Cómo ejecutarlo en otro computador

### Requisitos
- **.NET 10 SDK** (`10.0.x` o superior). Verificar con `dotnet --version`.
- *(Opcional)* **Visual Studio 2026** con la carga de trabajo *ASP.NET y desarrollo web*.
- Conexión a internet para cargar las calles de **OpenStreetMap / Leaflet** (el resto funciona offline).

### Opción 1 — Visual Studio 2026
1. Clonar el repositorio.
2. Abrir `Luminaria.slnx`.
3. Presionar **F5** (o `Ctrl + F5`).

### Opción 2 — Terminal o doble clic (Windows)
- **Doble clic** en `abrir_luminaria.bat`, **o** ejecutar:
  ```bash
  cd Luminaria.Web
  dotnet run --urls "http://localhost:5000"
  ```
- Abrir en el navegador: `http://localhost:5000`

### Flujo sugerido para demostración
1. En el Login, elegir cualquier perfil municipal (ej. **Alcaldía / Visación**) y entrar.
2. Revisar **Portada Alcalde** (`/`), **Territorio** (`/zonas`) y **Mapa Leaflet + Simulador** (`/mapa`).
3. Probar el conmutador superior **`Laboratorio / Demo` ↔ `Auditoría Real`** (en modo real los datos simulados quedan excluidos: `$0 exigible`).
4. En **3-Way Match** (`/conciliacion`) probar estrés `+55%` o resolver alertas con acta demo para desbloquear firmas.
5. En **Contrapropuesta** (`/contrapropuesta`) completar firmas, **Congelar periodo (`SHA-256`)**, registrar **Nota de Crédito**, exportar `CSV`/`JSON` o imprimir PDF.
6. Usar **Reiniciar demo** en la barra lateral cuando quieras volver al estado inicial.

---

## Notas importantes
- Todos los registros de postes y facturas de ejemplo están etiquetados como `SIMULACION_REGLAMENTADA` y **no corresponden a pagos ni catastros reales**.
- La población comunal de referencia (`199.587 hab.`) proviene del Censo 2024 / INE.
