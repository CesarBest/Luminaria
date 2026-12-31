# PRD Maestro v2.1 — Luminaria (Control, Simulación y Conciliación de Alumbrado Público Municipal)

> **Nombre provisorio del software:** `Luminaria`  
> **Caso de referencia:** Ilustre Municipalidad de Iquique (Chile)  
> **Proveedor eléctrico de referencia:** CGE (empresa distribuidora)  
> **Rol de este documento:** Plano maestro **listo para entregar a desarrolladores o a un orquestador con IA** para construir el **MVP paso a paso**, usando datos muestrales/emulados y referencias oficiales, sin caer en tareas infinitas ni sobre-ingeniería de seguridad.  
> **Stack / Lenguaje / Orquestador:** `C#` · `.NET 10` · `Blazor Server` + `Razor Components` · `CSS nativo` · `Leaflet` (mapa) · `SQL Server` · `EF Core 10` · `Repository + Service` + `DI` · `Visual Studio 2026`  
> **Estado:** v2.1 (stack oficial confirmado + maqueta interactiva HTML5/CSS nativo/Leaflet creada en `maqueta/`).

---

## 1. Visión Ejecutiva y la Historia de un Mes

En Chile, las municipalidades **no pagan por población ni por una tarifa plana por poste**. Pagan a la empresa distribuidora por **energía consumida (`kWh`), potencia contratada (`kW`), cargo fijo, uso/apoyo de infraestructura (postación de terceros)** y **contratos de mantención (O&M)**.

El objetivo del MVP es **entender y demostrar el flujo completo con pocos datos**, desde cada poste individual hasta la decisión final del Alcalde:

```mermaid
flowchart LR
    P["Poste Individual\n(GPS, LED / No LED, W, Propiedad, TE-2)"] --> C["Circuito / Empalme"]
    C --> M["Macro-Zona y Población\n(INE)"]
    M --> K["Motor de Cálculo\n(kWh y $ Teóricos)"]
    K --> T["3-Way Match\n(vs. Contrato y Factura CGE)"]
    T --> O["Contrapropuesta\n(Aceptado vs. Objetado)"]
    O --> A["Semáforo Alcaldía\ny Congelamiento YYYY-MM"]
    A --> NC["Cierre Post-Objeción\n(Nota de Crédito CGE)"]
```

### El flujo explicado en simple (historia de un mes)
1. **Entran los equipos (`A`):** Cada rol municipal (Aseo/SIG, Técnico, Contratos, Control Interno, Finanzas, Alcaldía) entra con un perfil simple; toda modificación queda registrada con nombre, fecha y motivo.
2. **Se ordena la ciudad y se cargan postes (`B`, `C`, `H`):** Se dibujan las macro-zonas con su población y se carga un set pequeño de postes (reales de referencia o ficticios claramente etiquetados). El equipo puede filtrar `LED` vs. luz normal y probar cambios en un **simulador de poste** sin ensuciar el catastro real.
3. **La ciudad saca su propia cuenta (`D`):** Antes de mirar la boleta, el sistema suma la potencia real, las horas encendidas (`~330 h/mes`), la tarifa y el arriendo de postes para obtener **cuánto debería costar el mes**.
4. **Llega la factura y se cruza (`E`):** El sistema compara *Catastro real* vs. *Contrato/Tarifa* vs. *Factura CGE*. Detecta cobros de más (LED cobrado como sodio, postes duplicados, falta de `TE-2`, luces apagadas o apoyos cobrados en postes municipales).
5. **Se arma la contrapropuesta y pasan las firmas (`F`):** Si hay diferencias graves, se **bloquea el decreto** y se emite una contrapropuesta (*aceptado vs. objetado*), pasando por las visaciones municipales.
6. **El Alcalde decide, se congela el mes y se sigue la Nota de Crédito (`F`, `G`):** En una sola pantalla con semáforo (verde/amarillo/rojo), el Alcalde decide; el mes se sella (inmutable) y cualquier objeción abierta queda en seguimiento hasta su Nota de Crédito en el mes siguiente.

---

## 2. Metodología de Trabajo con IA / Orquestador (Reglas de MVP)

Esta sección existe para que los desarrolladores y el orquestador con IA **terminen el MVP rápido y ordenado**, sin abrir ciclos infinitos de pulido ni sobre-diseño de seguridad.

### 2.1 Principios de Ejecución
- **Flujo completo con pocos datos primero:** El MVP se valida de punta a punta con el **seed oficial de 12 postes** (Sección 5) y **1 factura DTE simulada**. No se optimiza para 14.000+ postes hasta que el flujo completo funcione y sea comprensible.
- **1 tarea = 1 entregable verificable:** Cada tarea del plan (Sección 9) debe tener un criterio de término (*Stop Condition*) claro. Una vez cumplido ese criterio, el orquestador **marca la tarea como cerrada y avanza a la siguiente**; no se reabre por mejoras cosméticas.
- **Seguridad mínima viable (MVP de demostración/piloto):** Los datos de trabajo son **muestrales, ficticios o públicos oficiales** — **no** hay datos personales sensibles ni integración bancaria real en el MVP.

### 2.2 Guardrails: Qué SÍ hacer vs. Qué NO hacer en el MVP
| Dimensión | SÍ hacer en el MVP | NO hacer en el MVP (Fuera de alcance / Stop) |
| --- | --- | --- |
| **Autenticación y roles** | Login simple con usuarios de prueba precargados (1 por rol) o selector de rol en modo demo + RBAC básico por acción | No implementar OAuth/SSO/AD, MFA/2FA, gestión de certificados, rotación de secretos ni hardened IAM |
| **Seguridad / Hardening** | Validaciones básicas de entrada (tipos, obligatorios, no duplicados) y no permitir que `SIMULACION_REGLAMENTADA` entre a pago real | No entrar en bucles de auditoría OWASP, pen-testing, WAF, cifrado a nivel de campo, KMS ni cumplimiento SOC2/ISO |
| **Datos y BD** | Seed inicial con 12 postes + 5 macro-zonas + 1 tarifa + 1 factura muestral (con datos oficiales etiquetados) | No construir scrapers, pipelines masivos ni intentar cargar 14.000 registros reales antes de cerrar el MVP |
| **Integraciones** | Carga manual o por plantilla `CSV` / `GeoJSON` / `JSON` | No integrar en línea SII/DTE, Mercado Público, E-Declarador SEC, ERP municipal ni firma electrónica avanzada |
| **UI / Mapa** | Mapa interactivo funcional con capas, filtros, conteos y portada del Alcalde clara | No diseñar app móvil offline ni micro-animaciones complejas |

### 2.3 Ficha de Stack Oficial (Confirmado)
| Tecnología | Selección Oficial |
| --- | --- |
| **Lenguaje** | `C#` |
| **Framework** | `.NET 10` |
| **Frontend** | `Blazor Server` |
| **Componentes** | `Razor Components` |
| **Estilos** | `CSS nativo` (sin React, sin Tailwind, sin `shadcn/ui`) |
| **Base de datos** | `SQL Server` |
| **ORM** | `Entity Framework Core 10` |
| **Arquitectura** | `Repository + Service` |
| **Dependencias** | `Dependency Injection` (nativa de .NET) |
| **IDE definido** | `Visual Studio 2026` |
| **Maqueta previa** | HTML5 + **CSS nativo** + **Leaflet** (`maqueta/index.html`, traducción 1:1 a `Razor Components`) |
| **Librería de mapa** | `Leaflet` (integrable vía `JS Interop` en Blazor Server) |
| **Orquestador IA** | `[PENDIENTE — indicar si se usa orquestador específico]` |
| **Modo de despliegue MVP** | `[PENDIENTE — ej. local / IIS / sandbox]` |

---

## 3. Reglas de Veracidad y Separación de Datos

Todo registro, capa geográfica, cálculo y exportación lleva obligatoriamente `estado_verificacion`:

| Nivel | Etiqueta | Significado | ¿Puede sumar en Decreto de Pago real? |
| --- | --- | --- | --- |
| 1 | `VERIFICADO_COMUNA` | Dato oficial real de la comuna (ej. población INE Censo 2024 o catastro con respaldo `TE-2`/acta). | **Sí** |
| 2 | `REFERENCIA_EXTERNA_OFICIAL` | Dato real de otra comuna o fuente oficial pública (ej. tarifa BT1 CGE zona norte). | **No** (solo referencia/simulación) |
| 3 | `SIMULACION_REGLAMENTADA` | Dato ficticio/muestral creado bajo reglas técnicas para probar y mostrar el flujo completo. | **No** (solo Modo Laboratorio/Demo) |
| — | `PENDIENTE` | Registro cargado aún sin respaldo documental validado. | **No** (bloquea cierre exigible) |

- **Regla dura (Simular vs. Pagar):** El sistema opera en **Modo Auditoría Real** (solo consolida `VERIFICADO_COMUNA` en el monto exigible) o en **Modo Laboratorio / Demo** (habilita simulación reglamentada para demostración y pruebas).
- **Inmutabilidad histórica:** Al congelar un mes (`YYYY-MM`), los cambios posteriores en postes, tarifas o población **no alteran ese cierre**.
- **Rigor normativo y estrés:** Incluye un Índice de Cumplimiento Normativo (meta piloto configurable `>= 50%`) y detecta desvíos severos (`>= 50%` en `kWh` o potencia).

---

## 4. Marco Normativo y Modelo Financiero ("La Plata")

### 4.1 Estructura de Cobro Municipal en Chile
| Componente | Base de Cobro | Respaldo | Riesgo Principal |
| --- | --- | --- | --- |
| **Energía activa (`kWh`)** | Medidor de circuito o estimación catastral (`potencia × horas`) | Factura/DTE distribuidora + empalme | Cobro por luminarias retiradas, apagadas o potencias antiguas |
| **Potencia / Cargo fijo** | Demanda contratada o cargo administrativo | Pliego tarifario / contrato | Subutilización o tarifa mal clasificada |
| **Apoyo / Uso de poste** | Convenio por luminaria en poste de terceros (CGE) | Contrato / tarifario servicios | Doble cobro o propiedad no acreditada |
| **Mantención / Recambio (O&M)** | Licitación o contrato externo | Bases, actas, estados de pago | Pago por fallas no atendidas o SLA incumplido |

### 4.2 Normativa Vigente Verificada
- **D.S. N° 1/2022 (MMA) — Norma Lumínica:** Publicado el 18-10-2023; vigente desde el **19-10-2024** (reemplaza al D.S. N° 43/2012). Limita emisión de luz azul (máx. 7% nacional; 1% en Áreas de Protección Especial) e introduce protocolos `PCL N° 1`–`PCL N° 4`.
  - *Fuentes nuevas:* Áreas de Protección Especial desde **19-10-2024**; resto del país desde **19-10-2026**.
  - *Fuentes existentes:* Biodiversidad/planes RECOGE (relevante en Iquique por golondrinas de mar) hasta **19-10-2026**; áreas astronómicas hasta **19-10-2029**; resto del país al momento del recambio.
- **Trámite `TE-2` ante la SEC (E-Declarador):** Formaliza la puesta en servicio de obras de alumbrado público. Lo ingresa un **Instalador Eléctrico Autorizado SEC Clase A o B** (no un administrativo). Requiere memoria de cálculo (**Res. Ex. SEC N° 29.935/2019**), planos, certificaciones, plan de mantención y permisos municipales (DOM/BNUP).
- **Reglamentos Ministerio de Energía:** **D.S. N° 2/2014** (tránsito vehicular) y **D.S. N° 51/2015** (tránsito peatonal).
- **Control Interno / CGR:** Todo decreto exige expediente auditable previo (crítico tras antecedentes históricos en licitaciones LED).

### 4.3 Fórmulas Oficiales del Motor de Cálculo
```text
Potencia_Total_kW         = SUM(N_Luminarias_i * (Potencia_W_i / 1000))
Energia_Teorica_kWh_Mes   = Potencia_Total_kW * Horas_Encendido_Mes * (1 + Factor_Perdidas)
Costo_Energia_Simulado    = Energia_Teorica_kWh_Mes * Tarifa_CLP_kWh
Costo_Total_Referencia    = Costo_Energia_Simulado + Cargo_Fijo + Costo_Apoyo_Postes + Costo_Mantencion_OM
Brecha_kWh                = kWh_Facturado - Energia_Teorica_kWh_Mes
Brecha_Pct                = ((kWh_Facturado - Energia_Teorica_kWh_Mes) / Energia_Teorica_kWh_Mes) * 100
Luminarias_por_1000_Hab   = (Total_Luminarias / Poblacion_INE) * 1000
Costo_Por_Hab_Mes         = Costo_Total_Referencia / Poblacion_INE
Costo_Por_Luminaria_Mes   = Costo_Total_Referencia / Total_Luminarias
```
*(Referencia técnica estándar: `~11 horas/día` ≈ `330 horas/mes`.)*

### 4.4 Datos Oficiales Base y Escala Referencial (Iquique)
| Indicador | Valor | `estado_verificacion` | Fuente / Supuesto |
| --- | --- | --- | --- |
| Población comunal | `199.587 hab.` (`196.008` urb. / `3.579` rur.) | `VERIFICADO_COMUNA` | Censo 2024 / INE / BCN |
| Tarifa energía ref. | `$271 / kWh` (cargo fijo ref. `$1.080`) | `REFERENCIA_EXTERNA_OFICIAL` | Referencia zona norte CGE (BT1) |
| Escala comunal ref. | `14.000` lum. · `~110 W` · `330 h/mes` → `~$137,6M/mes` (`~$690/hab.`) | `SIMULACION_REGLAMENTADA` | Escenario macro de referencia (no usado como seed inicial del MVP) |

*(Macro-zonas de referencia sobre escala `14.000` lum.: Borde Costero `2.100`, Centro `2.600`, Sector Norte `3.900`, Sector Sur `5.000`, Caletas Sur `400`.)*

---

## 5. Dataset Mínimo Muestral del MVP (Seed Oficial — 12 Postes)

> [!IMPORTANT]
> **Para entender el sistema con pocos datos:** el MVP se construye y prueba con **estos 12 postes ficticios** (`SIMULACION_REGLAMENTADA`) sobre coordenadas reales de referencia de las 5 macro-zonas de Iquique + la población oficial INE (`199.587 hab.` como `VERIFICADO_COMUNA`). **Nunca pueden entrar en un decreto real.**

### 5.1 Diccionario de Campos por Poste (`postes_luminarias`)
| Campo | Valores / Tipo | Propósito |
| --- | --- | --- |
| `poste_id` | Texto único (ej. `IQ-BC-0001`) | Llave de auditoría y cruce |
| `macrozona_id` / `direccion_referencia` | Texto | Agrupación territorial y `$/hab.` |
| `lat`, `lon` | Decimal WGS84 | Ubicación en mapa (`MAP-GIS`) |
| `circuito_id` | Texto (`EMP-*` o `OFF-GRID`) | Vinculación con factura/empalme CGE |
| `propiedad_poste` | `MUNICIPAL` \| `CGE` \| `OTRO` | Define si corresponde pago de apoyo en poste |
| `tecnologia` | `LED` \| `LED_SOLAR` \| `NO_LED` (`SODIO`/`HALURO`/`MERCURIO`) | Filtro `LED` vs. luz normal |
| `potencia_catastro_w` | Entero (`W`) | Potencia real del municipio |
| `potencia_cobrada_ref_w` | Entero (`W`) | Potencia reflejada/cobrada por distribuidora |
| `estado_operativo` | `OPERATIVO` \| `APAGADA` \| `EN_MANTENCION` \| `BAJA` | Detección de fallas cobradas como encendidas |
| `te2_folio` | Texto o `PENDIENTE` | Respaldo legal SEC (`TE-2`) |
| `cumple_ds1_2022` | `CUMPLE` \| `NO_CUMPLE` \| `EN_REVISION` | Cumplimiento Norma Lumínica |
| `duplicado_de` | `poste_id` o vacío | Control anti doble conteo |
| `fecha_ultima_inspeccion` | Fecha (`YYYY-MM-DD`) | Trazabilidad temporal |
| `estado_verificacion` | Ver tabla Sección 3 | Regla dura de separación Simular vs. Pagar |

### 5.2 Tabla Seed de 12 Postes Emulados (Incluye Casos de Estrés)
*(Parámetros muestrales: `330 h/mes`, tarifa ref. `$271/kWh`, `factor_perdidas = 0%`, apoyo simulado CGE `$1.200/mes` y `$0` si es municipal o solar autónomo.)*

| # | `poste_id` | Macro-zona / Ref. (`lat`, `lon`) | Circuito | Propiedad | Tecnología | Pot. Cat. (W) | Pot. Cob. CGE (W) | Estado Op. | `TE-2` | D.S. 1/2022 | kWh Teór. | Energía Teór. ($) | Apoyo Teór. ($) | Alerta Esperada |
| ---: | --- | --- | --- | --- | --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | --- |
| 1 | `IQ-BC-0001` | Borde Costero · Playa Brava (`-20.2455, -70.1391`) | `EMP-BC-01` | `MUNICIPAL` | `LED` | 120 | 120 | `OPERATIVO` | `TE2-SIM-101` | `CUMPLE` | 39,60 | $10.732 | $0 | OK |
| 2 | `IQ-BC-0002` | Borde Costero · Playa Brava (`-20.2461, -70.1389`) | `EMP-BC-01` | `CGE` | `LED` | 90 | **250** | `OPERATIVO` | `TE2-SIM-102` | `CUMPLE` | 29,70 | $8.049 | $1.200 | **CRÍTICA:** LED cobrado como Sodio 250W (`+$14.309`) |
| 3 | `IQ-BC-0003` | Borde Costero · Playa Brava (`-20.2448, -70.1396`) | `EMP-BC-02` | `CGE` | `NO_LED (Haluro)` | 150 | 150 | `OPERATIVO` | `PENDIENTE` | `NO_CUMPLE` | 49,50 | $13.415 | $1.200 | **ADVERTENCIA:** luz normal pendiente recambio |
| 4 | `IQ-CT-0001` | Centro · Plaza A. Prat (`-20.2141, -70.1524`) | `EMP-CT-01` | `MUNICIPAL` | `LED` | 100 | 100 | `OPERATIVO` | `TE2-SIM-201` | `CUMPLE` | 33,00 | $8.943 | $0 | OK |
| 5 | `IQ-CT-0002` | Centro · Casco Histórico (`-20.2135, -70.1519`) | `EMP-CT-01` | `CGE` | `NO_LED (Sodio)` | 250 | 250 | `OPERATIVO` | `TE2-SIM-055` | `NO_CUMPLE` | 82,50 | $22.358 | $1.200 | **ADVERTENCIA:** alto consumo antiguo |
| 6 | `IQ-CT-0003` | Centro · Casco Histórico (`-20.2135, -70.1519`) | `EMP-CT-01` | `CGE` | `NO_LED (Sodio)` | 250 | **250** | `OPERATIVO` | `TE2-SIM-055` | `NO_CUMPLE` | *82,50 (dup)* | *$22.358 (dup)* | *$1.200 (dup)* | **CRÍTICA:** duplicado espacial de `IQ-CT-0002` |
| 7 | `IQ-NT-0001` | Sector Norte · Entorno ZOFRI (`-20.2057, -70.1382`) | `EMP-NT-01` | `CGE` | `LED` | 110 | 110 | `OPERATIVO` | **`PENDIENTE`** | `CUMPLE` | 36,30 | $9.837 | $1.200 | **CRÍTICA:** falta folio `TE-2` |
| 8 | `IQ-NT-0002` | Sector Norte · Entorno ZOFRI (`-20.2063, -70.1375`) | `EMP-NT-01` | `MUNICIPAL` | `NO_LED (Mercurio)` | 125 | 125 | **`APAGADA`** | `TE2-SIM-012` | `NO_CUMPLE` | 41,25 | $11.179 | $0 | **ADVERTENCIA:** falla activa cobrada encendida |
| 9 | `IQ-SR-0001` | Sector Sur · Bajo Molle (`-20.3167, -70.1500`) | `EMP-SR-01` | `MUNICIPAL` | `LED` | 90 | 90 | `OPERATIVO` | `TE2-SIM-301` | `CUMPLE` | 29,70 | $8.049 | $0 *(cob. $1.200)* | **CRÍTICA:** apoyo cobrado en poste municipal (`+$1.200`) |
| 10 | `IQ-SR-0002` | Sector Sur · Bajo Molle (`-20.3159, -70.1492`) | `EMP-SR-02` | `CGE` | `NO_LED (Sodio)` | 150 | 150 | `OPERATIVO` | `TE2-SIM-088` | `NO_CUMPLE` | 49,50 | $13.415 | $1.200 | Candidato a recambio LED |
| 11 | `IQ-CS-0001` | Caletas Sur · Caramucho (`-20.6619, -70.1832`) | `EMP-CS-01` | `MUNICIPAL` | `LED` | 95 | 95 | `OPERATIVO` | `TE2-SIM-401` | `CUMPLE` | 31,35 | $8.496 | $0 | OK |
| 12 | `IQ-CS-0002` | Caletas Sur · Chanavayita (`-20.7027, -70.1874`) | `OFF-GRID` | `MUNICIPAL` | `LED_SOLAR` | 60 | 0 | `OPERATIVO` | `TE2-SIM-402` | `CUMPLE` | 0,00 *(red)* | $0 | $0 | OK (solar autónoma) |

### 5.3 Cuadratura Exacta del Seed (Resultado Esperado del Flujo Completo)
- **Parque único depurado (11 postes, excluyendo `#6` duplicado):** `6 LED` (red) + `1 LED_SOLAR` + `4 NO_LED` · Propiedad: `6 MUNICIPAL` + `5 CGE`.
- **Total Teórico (11 únicos):** `422,40 kWh/mes` → `$114.470` *(exacto `422,40 × $271 = $114.470,40`; la suma de filas redondeadas da `$114.473`, dif. `$3` por redondeo)* + apoyo `5 × $1.200 = $6.000` = **`$120.470`**.
- **Total Facturado Simulado CGE (12 registros brutos):** `557,70 kWh/mes` → `$151.137` + apoyo `7 × $1.200 = $8.400` = **`$159.537`**.
- **Brecha / Contrapropuesta Automática:** **`+$135,30 kWh/mes` (`+32,0%`)** y **`+$39.067 / mes` (`+32,4%`)** = `$14.309` (`#2`) + `$22.358` (`#6` energía) + `$1.200` (`#6` apoyo) + `$1.200` (`#9` apoyo indebido) → Semáforo **`ROJO`**.
- **Observaciones documentales/SLA adicionales:** `#7` (`TE-2` pendiente) y `#8` (`APAGADA`) quedan marcadas para regularización previa.

---

## 6. Especificación Funcional por Módulos (`A`–`H`)

| ID | Módulo | Qué hace | Entradas clave | Salidas clave | Reglas duras y simplificación MVP |
| --- | --- | --- | --- | --- | --- |
| **A** | `AUTH-AUD` Acceso, Roles y Bitácora | Login por perfil (`SIG_CATASTRO`, `ITO_ELECTRICO`, `CONTRATOS_COMPRAS`, `FINANZAS_DAF`, `CONTROL_INTERNO`, `ALCALDIA_VISACION`, `LECTURA`) y log inmutable de cambios. | Usuario/rol, acción, entidad, antes/después, motivo. | Sesión activa, permisos, `audit_log` *append-only*. | `REQ-A01`/`A02`. **MVP:** usuarios demo precargados sin SSO/MFA. |
| **B** | `ZONA-POB` Territorio y Población | Polígonos comunales y macro-zonas con población INE y vigencia temporal. | GeoJSON, población, vigencia, `estado_verificacion`. | Catálogo zonas, `lum/1.000 hab`, `$/hab./mes`. | `REQ-B01`/`B02`: cambio poblacional versionado. |
| **C** | `MAP-GIS` + `SIM-POSTE` Mapa, Catastro y Simulador | Mapa con 3 capas (`REAL_OFICIAL`, `LEVANTAMIENTO_MUNICIPAL`, `SIMULACION_AUDITORIA`), filtros (`LED`/`NO_LED`, propiedad, `TE-2`, estado), duplicados, fallas `APAGADA` y **simulador de poste** (`Sodio 250W → LED 90W`). | Postes (`CSV`/`GeoJSON`/manual) o parámetros de simulación. | Mapa interactivo, conteos, ficha poste, delta `ΔW`, `ΔkWh`, `Δ$` del simulador. | `REQ-C01`/`C02`. **MVP:** fallas `APAGADA` viven aquí (no módulo extra). Simulador siempre nace `SIMULACION_REGLAMENTADA`. |
| **D** | `CALC-ENG` Motor de Parámetros y Totales | Versiona tarifas, `horas_mes`, pérdidas, apoyo poste y contratos O&M; calcula sumas y totales por zona/circuito/comuna. | Parámetros del periodo, `YYYY-MM`, modo (`AUDITORIA_REAL` \| `SIMULACION_DEMO`). | `kW`, `kWh`, `$` energía/apoyo/O&M, comparador de escenarios. | `REQ-D01`/`D02`: en `AUDITORIA_REAL` excluye no verificados e informa excluidos. |
| **E** | `BILL-3WM` Conciliación 3-Way Match y Alertas | Carga DTE/factura CGE y cruza: Catastro vs. Contrato/Tarifa vs. Factura. | DTE (`CSV`/`JSON`/manual), snapshot catastro, contrato. | Brecha `kWh`/`$`/`%`, alertas (`INFO`, `ADVERTENCIA`, `CRITICA`). | Umbrales: `>5%` adv., `>=20%` crítica, `>=50%` estrés. Detecta LED cobrado como antiguo, sin `TE-2`, circuito baja, apoyo indebido. |
| **F** | `PAY-FREEZE` Contrapropuesta, Firmas, Cierre y Nota de Crédito | Emite expediente de contrapropuesta, gestiona aprobaciones secuenciales, congela `YYYY-MM` con hash SHA-256 y **sigue la respuesta/Nota de Crédito de CGE**. | Resultados `BILL-3WM`, objeciones, visaciones, estado respuesta CGE. | Contrapropuesta (`PDF`/`CSV`/`JSON`), decreto, snapshot congelado, saldo Nota de Crédito. | `REQ-F01`–`F04`: bloquea decreto si hay alertas `CRITICAS`, datos no verificados o cumplimiento bajo umbral. |
| **G** | `DASH-CGR` Tablero Ejecutivo y Alcaldía | KPIs comunales/macro-zona comparando `Auditoría Real` vs. `Demo`, semáforo del Alcalde y paquete auditable CGR. | Datos consolidados de `B`–`F`. | Portada de 1 pantalla para Alcalde + reporte exportable. | Mostrar claramente qué datos son reales vs. muestrales. |
| **H** | `DATA-ING` Ingesta de Datos | Importa plantillas `CSV`, `GeoJSON`, `JSON` y valida formato, coordenadas, duplicados y `estado_verificacion`. | Archivo cargado. | Filas aceptadas/rechazadas con detalle de error. | **MVP:** sin conectores automáticos externos. |

---

## 7. Flujo de Estados, Expediente de Contrapropuesta y Vista del Alcalde

### 7.1 Estados del Periodo Mensual (`YYYY-MM`)
```mermaid
stateDiagram-v2
    [*] --> BORRADOR
    BORRADOR --> CONCILIADO : Ejecutar 3-Way Match
    CONCILIADO --> OBJETADO_CONTRAPROPUESTA : Brechas / alertas críticas
    CONCILIADO --> APROBADO_TECNICO : Sin objeciones críticas
    OBJETADO_CONTRAPROPUESTA --> APROBADO_TECNICO : Contrapropuesta visada
    APROBADO_TECNICO --> VISADO_CONTROL : Control Interno
    VISADO_CONTROL --> IMPUTADO_DAF : Finanzas / DAF
    IMPUTADO_DAF --> DECRETADO : Firma Alcaldía
    DECRETADO --> CONGELADO : Hash SHA-256 (inmutable)
    CONGELADO --> SEGUIMIENTO_NC : Si existe objeción abierta
    SEGUIMIENTO_NC --> CERRADO_DEFINITIVO : Nota de Crédito aplicada / resuelta
    CONGELADO --> [*]
    CERRADO_DEFINITIVO --> [*]
```

### 7.2 Expediente Mínimo de Contrapropuesta a CGE
1. **Identificación:** ID expediente, `periodo_yyyy_mm`, comuna, distribuidora, folio DTE, hash de integridad.
2. **Resumen financiero:** `Monto Facturado ($)`, `Monto Aceptado ($)`, `Monto Objetado/Retenido ($)`, `Diferencia (%)`.
3. **Detalle por circuito/poste:** `kWh` teóricos vs. cobrados, `W` catastro vs. cobrados, causal/norma invocada, evidencia (`TE-2`, acta, foto, SIG).
4. **Firmas y trazabilidad:** historial de aprobaciones con usuario y timestamp.
5. **Exportación:** `PDF`, `CSV` y `JSON`.

### 7.3 Vista Ejecutiva para el Alcalde (1 Pantalla)
- **Semáforo del mes:** `VERDE` (`<= 5%`, sin críticas) · `AMARILLO` (brecha moderada o `TE-2` pendiente) · `ROJO` (`>= 20%`, estrés `>= 50%` o intento de pagar datos simulados → **decreto bloqueado**).
- **5 números clave:** Cobrado por CGE (`$`), Calculado por Municipio (`$`), Riesgo de Sobrepago (`$` y `%`), Monto Recomendado vs. Retenido (`$`), Costo por vecino (`$/hab./mes`) y `%` cumplimiento D.S. N° 1/2022.
- **Mapa de calor por macro-zona** coloreado según semáforo.
- **Top 3 motivos de la diferencia** en lenguaje simple.
- **Barra de firmas previas:** `SIG/Aseo` → `ITO/Eléctrico` → `Control Interno` → `DAF` → `Alcaldía`.

---

## 8. Modelo de Datos Conceptual (Entidades Core)

| Entidad | Campos Clave | Notas |
| --- | --- | --- |
| `usuarios` | `id`, `nombre`, `email`, `rol`, `activo` | Perfiles demo MVP |
| `audit_log` | `id`, `usuario_id`, `accion`, `entidad`, `entidad_id`, `valor_antes`, `valor_despues`, `motivo`, `timestamp_utc` | *Append-only* |
| `macrozonas` | `id`, `nombre`, `poligono_geojson`, `poblacion`, `vigencia_desde`, `vigencia_hasta`, `estado_verificacion` | Versionado temporal |
| `circuitos` | `id`, `codigo_empalme`, `macrozona_id`, `tipo_medicion`, `estado`, `tarifa_codigo` | Agrupa postes y cruza DTE |
| `postes_luminarias` | Ver diccionario completo en Sección 5.1 | Base atómica de pago |
| `parametros_tarifa` | `id`, `periodo_yyyy_mm`, `horas_mes`, `factor_perdidas`, `tarifa_kwh`, `cargo_fijo`, `apoyo_poste_unitario`, `vigencia_desde`, `vigencia_hasta`, `estado_verificacion` | Histórico exacto |
| `contratos_om` | `id`, `proveedor`, `licitacion_id`, `monto_mensual`, `sla_horas`, `vigencia_desde`, `vigencia_hasta` | Referencia O&M |
| `facturas_dte` | `id`, `periodo_yyyy_mm`, `folio_dte`, `proveedor`, `circuito_id`, `kwh_facturado`, `kw_facturado`, `monto_total`, `archivo_ref` | Ingresa de distribuidora |
| `conciliaciones_3way` | `id`, `periodo_yyyy_mm`, `circuito_id`, `kwh_teorico`, `kwh_facturado`, `brecha_kwh`, `brecha_pct`, `monto_aceptado`, `monto_objetado`, `estado` | Salida de `BILL-3WM` |
| `alertas_auditoria` | `id`, `conciliacion_id`, `tipo`, `severidad`, `descripcion`, `resuelta`, `acta_resolucion_ref` | Bloquea si `CRITICA` |
| `contrapropuestas` | `id`, `periodo_yyyy_mm`, `factura_id`, `monto_facturado`, `monto_aceptado`, `monto_objetado`, `estado`, `nota_credito_ref`, `expediente_ref` | Incluye seguimiento NC |
| `periodos_congelados` | `periodo_yyyy_mm`, `snapshot_json`, `hash_sha256`, `indice_cumplimiento`, `cerrado_por`, `cerrado_en` | Foto inmutable |

---

## 9. Plan de Desarrollo Paso a Paso (4 Sprints para Orquestador / Equipo)

> **Instrucción al orquestador:** ejecutar estrictamente en orden (`T1.1` → `T4.5`). No agregar hardening de seguridad ni funciones fuera de alcance. Al cumplir la **Stop Condition**, cerrar tarea y avanzar.

### Sprint 1 — Base Confiable y Datos Muestrales (`A`, `B`, `H`)
| ID | Módulo | Tarea concreta | Dep. | Stop Condition (Terminado cuando...) |
| --- | --- | --- | --- | --- |
| `T1.1` | Core | Crear entidades/DbContext (`EF Core 10` + `SQL Server`, `Repository + Service` + `DI`, Sección 8) y seed automático con 5 macro-zonas, población INE (`199.587 hab.`), tarifa `$271/kWh` y los **12 postes emulados** (Sección 5.2). | — | La BD arranca poblada y distingue `VERIFICADO_COMUNA`, `REFERENCIA_EXTERNA_OFICIAL` y `SIMULACION_REGLAMENTADA`. |
| `T1.2` | `AUTH-AUD` | Login simple con 7 usuarios de prueba (1 por rol) y bitácora `audit_log` *append-only* al crear/editar registros. | `T1.1` | Cambiar un poste registra usuario, antes/después, fecha y motivo en `audit_log`. |
| `T1.3` | `ZONA-POB` | CRUD básico de macro-zonas y población con cálculo de `luminarias_por_1000_hab`. | `T1.1` | Se listan las 5 macro-zonas con conteo de postes y densidad. |
| `T1.4` | `DATA-ING` | Importador `CSV`/`GeoJSON` que valida columnas, coordenadas, duplicados y `estado_verificacion`. | `T1.1` | Un archivo con fila duplicada/inválida se reporta y no rompe la carga. |

### Sprint 2 — Mapa, Simulador de Poste y Cuenta Propia (`C`, `D`)
| ID | Módulo | Tarea concreta | Dep. | Stop Condition (Terminado cuando...) |
| --- | --- | --- | --- | --- |
| `T2.1` | `MAP-GIS` | Mapa interactivo con capas diferenciadas, clustering, ficha de poste y alertas de duplicados (`#6`) y fuera de límite. | `T1.1` | Los 12 postes se ven sobre Iquique con filtros `LED` / `LED_SOLAR` / `NO_LED`, propiedad, `TE-2` y estado. |
| `T2.2` | `SIM-POSTE` | Simulador de poste/lote (ej. `Sodio 250W → LED 90W`, `330 h/mes`). | `T2.1` | Calcula `ΔW = -160W`, `ΔkWh = -52,8/mes` y ahorro `$` marcado `SIMULACION_REGLAMENTADA` sin modificar catastro real. |
| `T2.3` | `CALC-ENG` | Configurador versionado de parámetros (`horas_mes`, tarifa, pérdidas, apoyo poste, O&M) y motor de totales. | `T1.3` | Para los 11 postes únicos da `422,40 kWh/mes` y `$120.470` (con tolerancia redondeo `<= $3`). |
| `T2.4` | `CALC-ENG` | Conmutador **Modo Auditoría Real** vs. **Modo Laboratorio/Demo**. | `T2.3` | En `AUDITORIA_REAL` los 12 postes simulados quedan excluidos (`$0` exigible) e informa `12 excluidos`. |

### Sprint 3 — Lupa contra la Factura CGE (`E`)
| ID | Módulo | Tarea concreta | Dep. | Stop Condition (Terminado cuando...) |
| --- | --- | --- | --- | --- |
| `T3.1` | `BILL-3WM` | Formulario / carga `CSV`/`JSON` de factura DTE + seed de 1 factura simulada CGE (`557,70 kWh`, `$159.537`). | `T2.3` | La factura queda vinculada al periodo y a sus circuitos `EMP-*`. |
| `T3.2` | `BILL-3WM` | Motor de cruce **3-Way Match** (catastro vs. contrato/tarifa vs. factura). | `T3.1` | Detecta brecha exacta `+135,30 kWh` (`+32,0%`) y `+$39.067` (`+32,4%`). |
| `T3.3` | `BILL-3WM` | Motor de alertas con severidad (`INFO`, `ADVERTENCIA`, `CRITICA`, estrés `>= 50%`). | `T3.2` | Dispara todas las alertas esperadas sobre los postes `#2`, `#3`, `#5`, `#6`, `#7`, `#8` y `#9`. |
| `T3.4` | `BILL-3WM` | Pantalla de conciliación por circuito/poste con detalle de cada diferencia. | `T3.3` | Un revisor ve en 1 clic por qué se generó cada peso de diferencia. |

### Sprint 4 — Contrapropuesta, Congelamiento y Portada del Alcalde (`F`, `G`)
| ID | Módulo | Tarea concreta | Dep. | Stop Condition (Terminado cuando...) |
| --- | --- | --- | --- | --- |
| `T4.1` | `PAY-FREEZE` | Generador de expediente de contrapropuesta exportable (`PDF`/`CSV`/`JSON`). | `T3.4` | Exporta los 5 bloques de la Sección 7.2 con `Aceptado: $120.470` / `Objetado: $39.067`. |
| `T4.2` | `PAY-FREEZE` | Flujo de aprobaciones secuencial + reglas de bloqueo duras (`REQ-F01`–`F03`). | `T4.1` | Impide decretar con alertas críticas abiertas, `TE-2` pendiente bloqueante o datos no verificados. |
| `T4.3` | `PAY-FREEZE` | Congelamiento mensual `YYYY-MM` con snapshot JSON + hash SHA-256. | `T4.2` | Editar un poste después del cierre no altera el periodo congelado ni su hash. |
| `T4.4` | `PAY-FREEZE` | Estado `SEGUIMIENTO_NC` para registrar respuesta de CGE y Nota de Crédito aplicada. | `T4.3` | Permite vincular una Nota de Crédito a la objeción y marcar `CERRADO_DEFINITIVO`. |
| `T4.5` | `DASH-CGR` | Tablero ejecutivo y **Vista de 1 Pantalla para el Alcalde** (Sección 7.3). | `T4.1`, `T4.3` | Muestra semáforo `ROJO` para el seed, 5 números clave, mapa por macro-zona, top 3 motivos y barra de firmas. |

---

## 10. Plan de Pruebas de Auditoría y Criterios de Aceptación MVP

| ID | Prueba | Entrada | Resultado Esperado |
| --- | --- | --- | --- |
| `TEST-01` | Bloqueo de datos simulados | 12 postes `SIMULACION_REGLAMENTADA` en `AUDITORIA_REAL` | Excluidos del monto exigible (`$0`) y bloqueo si se intenta decretar. |
| `TEST-02` | Desvío severo (`>= 50%`) | Factura cobra `+55%` sobre `kWh` teóricos | Alerta `CRITICA`, decreto bloqueado y contrapropuesta con retención. |
| `TEST-03` | Recambio LED no reflejado | Poste `#2`: `LED 90W` con `TE-2`, cobrado `250W` | Alerta `CRITICA` y sobrecobro exacto `+$14.309/mes`. |
| `TEST-04` | Falta de `TE-2` | Poste `#7` con `TE-2 = PENDIENTE` | Alerta documental y bloqueo de cierre limpio. |
| `TEST-05` | Duplicidad espacial | Postes `#5` y `#6` con misma coordenada | Excluido del teórico limpio y alerta `CRITICA`. |
| `TEST-06` | Simulador de poste | Virtual `Sodio 250W → LED 90W` (`330 h/mes`) | `ΔkW = -0,16 kW`, `ΔkWh = -52,8/mes` sin alterar catastro. |
| `TEST-07` | Congelamiento histórico | Congelar `2026-12` y luego editar tarifa/poste | Snapshot y hash SHA-256 intactos. |
| `TEST-08` | Cierre Nota de Crédito | Registrar NC de CGE por `$39.067` sobre objeción | Transiciona de `SEGUIMIENTO_NC` a `CERRADO_DEFINITIVO`. |

---

## 11. Fuentes Oficiales de Referencia (Iquique / Chile)
- **Geoportal Ilustre Municipalidad de Iquique (SIG / SECPLAC):** https://geoportalilustremunicipalidaddeiquique-sig-iquique.hub.arcgis.com/
- **Geoportal de Chile (IDE Chile):** https://geoportal.cl/
- **Visor IDE Chile (Tarapacá / Iquique):** https://geoportal.cl/geoportal/map/4
- **Datos Abiertos IDE Chile:** https://datos.gob.cl/organization/infraestructura-de-datos-geoespaciales-de-chile
- **Geo Portal CNE (Energía Maps):** https://energiamaps.cne.cl/
- **Geodatos Abiertos INE:** https://www.ine.gob.cl/herramientas/portal-de-mapas/geodatos-abiertos
- **Pendientes de carga documental real (fuera del MVP):** Mercado Público (licitaciones/O&M), Transparencia Activa (decretos/pagos), comprobantes `TE-2` (SEC) y facturas DTE / mapa de apoyo de redes CGE.
