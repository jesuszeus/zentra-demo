# Zentra · Demo navegable

Maqueta navegable de Zentra para la Policlínica D'Empaire. **Datos ficticios, nada se guarda**: todo vive en memoria y
al recargar la página vuelve al estado inicial.

- Publicada en: `https://jesuszeus.github.io/zentra-demo/`

## Cómo abrirla

- **Publicada**: abrir el enlace de GitHub Pages.
- **Local**: doble clic en `demo/index.html`. No necesita servidor ni instalación; solo conexión a internet para
  cargar Tailwind, Lucide y Chart.js desde CDN.

## Acceso

| Usuario | Contraseña | Rol |
|---|---|---|
| admin | admin123 | Administrador (todos los módulos) |
| medico | med123 | Médico |
| enfermera | enf123 | Enfermería |
| caja | caja123 | Caja y admisión |
| almacen | alm123 | Almacén y compras |
| rrhh | rrhh123 | Recursos humanos |
| contador | cont123 | Contabilidad |

**Doble factor:** administración y caja piden un código tras la clave. En la demo es `123456` (el cuadro tiene un botón "usar"). Se puede apagar en Configuración → Sesiones y accesos.

Las cuentas son ficticias y aparecen en la pantalla de acceso: al pulsar una se rellena el formulario. En
Configuración → Usuarios se pueden crear usuarios nuevos y entrar con ellos sin recargar.

## Qué se puede editar

Todo cambio vive en memoria hasta recargar o pulsar **Reiniciar**.

- **Pacientes**: registrar, editar ficha, eliminar (si no tiene movimientos), abrir cuenta, cargar y **quitar cargos**
  (el insumo vuelve a su lote).
- **Facturación**: revisar antes de emitir (descuento, pagador), **factura directa**, cobro mixto, **anular** con nota de
  crédito, cierre y apertura de caja.
- **Citas**: agendar, **reprogramar**, cancelar, llegada, inasistencia.
- **Hospitalización**: ingresar, trasladar, alta, **editar diagnóstico y dieta**, crear, editar y bloquear camas.
- **Historia clínica**: notas, diagnósticos CIE-10, alergias, medicación, órdenes de laboratorio y dieta.
- **Quirófano**: programar, editar, cancelar, avanzar fases (el monitor se actualiza).
- **Laboratorio**: nueva orden, toma de muestra, resultado y corrección.
- **Cocina**: comandas desde el censo o manuales, menú del día editable.
- **Lencería** y **Mantenimiento**: movimientos, piezas, activos y órdenes de trabajo.
- **Inventario**: productos nuevos y editables, ajustes, transferencias.
- **Compras**: requisiciones, aprobar o rechazar, recibir o cancelar órdenes, proveedores editables.
- **Configuración**: usuarios, **permisos por rol** (casillas), tarifario, médicos, parámetros (tasa, IVA, IGTF, datos fiscales).

## Del servicio atendido a la nómina

Al **cargar un servicio** (consulta, consulta de enfermería, rayos X…) a la cuenta del paciente se elige el **personal que lo atendió** (se propone el usuario conectado si coincide con la función). Así no depende de quien imprime la factura. Al facturar se genera el asiento contable, y la parte del personal queda "por liquidar" en RRHH y nómina → Servicios atendidos; al procesar la quincena se paga y se contabiliza.

## Guion sugerido (20–25 min)

| Min. | Qué mostrar | Mensaje |
|---|---|---|
| 0–2 | Acceso con `caja` / `caja123` | Cada rol ve solo sus módulos (M01). |
| 2–4 | Salir y entrar con `admin` / `admin123`. Panel de control | La clínica entera en una pantalla, calculada en vivo. |
| 4–16 | **Recorrido guiado** (botón en la barra lateral), 8 pasos con "Hacerlo por mí" o a mano | Un paciente recorre admisión → cita → cama → historia → cargos → inventario → factura. |
| 16–18 | Abrir **Transacciones** (barra superior) | Cada operación tocó varios módulos sin transcribir nada. |
| 18–20 | Quirófano → avanzar fase → **Monitor de sala** | Mismo concepto que el SADQ, ya integrado. |
| 20–22 | Configuración → cambiar **tasa BCV** → facturar otra cuenta | La tasa del día manda en todo el sistema. |
| 22–25 | Configuración → **Bitácora** | Todo queda auditado, por usuario y por módulo. Cierre con el plan por etapas. |

Consejos:
- Antes de empezar, pulse **Reiniciar** para partir del estado inicial.
- Si algo sale mal en vivo, **Reiniciar** (barra lateral) deja los datos como nuevos y vuelve a la pantalla de acceso.
- Pida a alguien de la clínica que registre un paciente o cambie un precio en el tarifario: la demo es editable.

## Qué cubre

| Vista | Módulo | Qué se puede hacer |
|---|---|---|
| Panel de control | M14 | KPI en vivo, ingresos 7 días, ocupación, pendientes, alertas, actividad |
| Pacientes y cuentas | M04 | Buscar, registrar (control de duplicados), abrir cuenta, cargar servicios e insumos, facturar |
| Citas y agenda | M05 | Agenda por médico, agendar en hueco libre, llegada, consulta, inasistencia |
| Hospitalización | M06 | Mapa de camas, ingreso, traslado, alta, limpieza, censo |
| Historia clínica | M07 | Alergias, vitales, CIE-10, evolución, nota firmada, órdenes de laboratorio y dieta |
| Quirófano y monitor | M08 | Fases, programación, consumo de insumos, lista de verificación, monitor de sala |
| Laboratorio | M15 | Cola, toma de muestra, resultado y validación (aparece en la historia) |
| Cocina y dietas | M09 | Comandas desde el censo, alertas de alergia, despacho |
| Facturación y caja | M13 + M17 | Factura con control, IVA, tasa BCV, medio fiscal simulado, cobro mixto con IGTF, cierre de caja |
| Inventario | M03 | Existencias por almacén, lotes FEFO, vencimientos, transferencias, kardex |
| Compras | M12 | Requisición → aprobación → OC → recepción, proveedores |
| Reportes | M14 | Gráficos y exportación simulada |
| Lencería | M10 | Piezas, entregas a piso, lavandería, mermas |
| Esterilización externa | M20 | Envíos a proveedor tercerizado con guía, recepción por lote con certificado e indicador, costo contabilizado |
| Contabilidad | M18 | Asientos automáticos (facturas, compras, esterilización, nómina) con partida doble, plan de cuentas, balanza, asiento manual |
| RRHH y nómina | M19 | Trabajadores, servicios atendidos por el personal, nómina quincenal, bono compensatorio con tasa BCV, archivo bancario .TXT |
| Mantenimiento | M11 | Activos, preventivos, órdenes de trabajo |
| Notificaciones | M02 | Campana con avisos generados por las operaciones |
| Configuración | M16 + M01 | Usuarios, permisos editables, tarifario, médicos, parámetros, bitácora |

## Estructura

```
demo/
├── index.html        shell y carga de scripts (sin compilación)
├── assets/app.css    estilos basados en el SADQ
└── js/
    ├── data.js       estado inicial ficticio
    ├── store.js      estado en memoria, acciones, bitácora y transacciones
    ├── ui.js         formato, modales, toasts, tablas
    ├── app.js        acceso, roles, menú, router y panel de transacciones
    ├── tour.js       recorrido guiado
    └── views/        una vista por módulo
```

## Publicación

GitHub Pages: Settings → Pages → *Deploy from a branch* → `main` / `(root)`.

Este repositorio es solo la copia publicable de la demo. Los cambios se hacen en el repositorio del proyecto y se
envían aquí, así que no conviene editar archivos directamente en GitHub.
