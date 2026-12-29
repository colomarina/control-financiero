# Cerrar el mes: plan de implementación

> **Para agentes:** seguir las tareas en orden con superpowers:executing-plans.

**Objetivo:** cargar desde Presupuesto lo que falta de una línea, o de todas, como movimientos comunes.

**Arquitectura:** `lib/core/cierre.ts` decide ventana, fecha, líneas y validez. La action recalcula
contra la base y escribe un solo insert. Una ruta, `/presupuesto/cerrar`, sirve a las dos entradas.

**Stack:** el del proyecto; sin dependencias ni migraciones nuevas.

**Spec:** `docs/superpowers/specs/2026-12-29-cerrar-mes-design.md`

## Restricciones

- Importes en centavos; "hoy" siempre con `hoyISO()`.
- `puntual = false` explícito.
- El presupuesto y lo que falta se calculan solo con movimientos reales; las cuotas solo avisan.
- Solo tokens del design system; el celular no cambia fuera de la pantalla nueva.

## Foco de revisión

- El mismo envío llega dos veces: no duplica y responde éxito.
- Una línea ya completada en otra pestaña: no se guarda ninguna.
- `?mes=2026-13` o un mes futuro: no rompe ni carga.
- Un monto vacío, en cero o mayor a lo que falta: bloquea el botón y lo rechaza el server.
- Efectivo con una tarjeta elegida antes: se guarda sin tarjeta.

## Tarea 1: reglas puras

**Archivos:** `lib/core/cierre.ts`, `lib/core/cierre.test.ts`, `lib/schemas/cierre.ts`

**Produce:**
- `aperturaDelCierre(mes): FechaISO`, `puedeCerrar(mes, hoy): boolean`
- `mesAnteriorPorCerrar(hoy): Mes | null`, `fechaDelCierre(mes, hoy): FechaISO`
- `lineasPorCerrar({ filas, cuotas, movs, tarjetas }): LineaCierre[]`
- `problemaDeMonto(centavos: number | null, falta: number): string | null`
- `validarCierre(filas, gastos, tarjetas): { ok: true } | { ok: false; error }`
- `cierreSchema`, `GastoCierre`

- [x] Tests en rojo: febrero, bisiesto, cambio de año, mes futuro, líneas, montos y validación.
- [x] Implementar y dejar en verde: `npx vitest run lib/core/cierre.test.ts`.

## Tarea 2: guardar y deshacer

**Archivos:** `lib/db/movimientos.ts`, `app/actions/cierre.ts`

**Produce:**
- `crearMovimientos(ms): Promise<'creados' | 'repetidos'>` (`repetidos` = clave duplicada, 23505)
- `contarMovimientos(ids): Promise<number>`, `borrarMovimientos(ids): Promise<number>`
- `cerrarMes(entrada: unknown)` → `{ ok: true; mensaje; ids } | { ok: false; error }`
- `deshacerCierre(ids: unknown)` → `{ ok: true; mensaje } | { ok: false; error }`

- [x] Orden de la action: Zod → ventana → ¿ya están todos los ids? → validar contra la base → insert.
- [x] Probarla con la base simulada: éxito, repetido, línea sin plata, fuera de fecha, deshacer.

## Tarea 3: pantallas

**Archivos:** `app/(app)/presupuesto/cerrar/{page,loading}.tsx`, `components/FormCierre.tsx`,
`components/AccesoCierre.tsx`, `components/FilaPresupuesto.tsx`, `app/(app)/presupuesto/page.tsx`,
`app/(app)/layout.tsx`

- [x] `FormCierre` congela sus datos al montar, así la revalidación no muestra "nada para cerrar"
      justo antes de volver.
- [x] El layout esconde la bottom-nav y el FAB cuando la pantalla marca `data-tarea`.
- [x] Revisar a 390, 1024 y 1440 px con una página temporal, y borrarla.

## Tarea 4: cierre

- [x] `CLAUDE.md` al día; `test`, `lint` y `build` en verde.
