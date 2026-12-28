import { describe, it, expect } from 'vitest'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import type { Cuota } from './cuotas'
import { gastoTarjetaMes } from './gastos'
import type { Prediccion } from './prediccion'
import { recorridoDelMes } from './recorrido'

let n = 0
function mov(p: Partial<MovimientoDetalle> = {}): MovimientoDetalle {
  n += 1
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    fecha: '2026-09-05',
    comercioId: '00000000-0000-4000-8000-000000000001',
    importeCentavos: 1_000,
    formaPago: 'tarjeta_credito',
    banco: null,
    tarjeta: null,
    nota: null,
    comercio: 'Coto',
    categoria: 'Supermercado',
    subcategoria: null,
    esFijo: false,
    ...p,
  }
}
const cuota = (p: Partial<MovimientoDetalle> = {}): Cuota => ({
  ...mov(p),
  cuota: { compraId: 'x', numero: 2, total: 12 },
})

const temprano: Prediccion = { status: 'temprano', mensaje: '', diasParaProyectar: 1 }
const proyeccion: Prediccion = {
  status: 'proyeccion',
  base: 0,
  optimista: 20_000,
  normal: 30_000,
  pesimista: 50_000,
  ritmoDiario: 0,
  puntualesEsperados: 0,
  diasRestantes: 20,
}
const base = {
  mes: '2026-09',
  tope: 'tarjeta' as const,
  diaActual: 10,
  mesesHistorico: 3,
  prediccion: temprano,
}

describe('recorridoDelMes', () => {
  it('da un punto por día y acumula hasta hoy', () => {
    const r = recorridoDelMes({
      ...base,
      movs: [mov({ fecha: '2026-09-02' }), mov({ fecha: '2026-09-05' })],
    })
    expect(r).toHaveLength(30)
    expect(r.slice(0, 5).map((p) => p.real)).toEqual([0, 1_000, 1_000, 1_000, 2_000])
    expect(r[9].real).toBe(2_000)
    expect(r[10].real).toBeNull()
  })

  it('termina hoy en el gastado del tope, con cuotas y fechas futuras', () => {
    const movs = [
      mov(),
      mov({ fecha: '2026-09-25', importeCentavos: 500 }),
      cuota({ fecha: '2026-09-28', importeCentavos: 7_000 }),
      mov({ formaPago: 'efectivo', importeCentavos: 99_000 }),
    ]
    const r = recorridoDelMes({ ...base, movs })
    expect(r[9].real).toBe(gastoTarjetaMes(movs, '2026-09'))
    // La cuota pesa desde el día 1, aunque su fecha sea el 28.
    expect(r[0].real).toBe(7_000)
  })

  it('separa los topes', () => {
    const r = recorridoDelMes({
      ...base,
      tope: 'efectivo',
      movs: [mov(), mov({ formaPago: 'transferencia', importeCentavos: 300 })],
    })
    expect(r[9].real).toBe(300)
  })

  it('sin histórico no hay mes habitual', () => {
    expect(recorridoDelMes({ ...base, movs: [mov()] })[0].habitual).toBeNull()
  })

  it('el mes habitual promedia solo los meses con datos', () => {
    const r = recorridoDelMes({
      ...base,
      movs: [
        mov({ fecha: '2026-08-10', importeCentavos: 1_000 }),
        mov({ fecha: '2026-07-20', importeCentavos: 3_000 }),
      ],
    })
    expect(r[8].habitual).toBe(0)
    expect(r[9].habitual).toBe(500)
    expect(r[29].habitual).toBe(2_000)
  })

  it('ajusta los meses de distinto largo: nunca pierde plata', () => {
    // Agosto tiene 31 días y septiembre 30.
    const largo = recorridoDelMes({ ...base, movs: [mov({ fecha: '2026-08-31' })] })
    expect(largo[28].habitual).toBe(0)
    expect(largo[29].habitual).toBe(1_000)
    // Febrero tiene 28 y marzo 31.
    const corto = recorridoDelMes({
      ...base,
      mes: '2026-03',
      movs: [mov({ fecha: '2026-02-28' })],
    })
    expect(corto[30].habitual).toBe(1_000)
  })

  it('la proyección sale de lo gastado hoy y llega a los tres cierres', () => {
    const r = recorridoDelMes({
      ...base,
      prediccion: proyeccion,
      movs: [mov({ importeCentavos: 10_000 })],
    })
    expect(r[8].estimado).toBeNull()
    expect(r[9]).toMatchObject({ real: 10_000, estimado: 10_000, rango: [10_000, 10_000] })
    expect(r[19].estimado).toBe(20_000)
    expect(r[29]).toMatchObject({ estimado: 30_000, rango: [20_000, 50_000] })
  })

  it('temprano, o el último día, no proyecta', () => {
    expect(recorridoDelMes({ ...base, movs: [mov()] })[29].estimado).toBeNull()
    const fin = recorridoDelMes({ ...base, diaActual: 30, prediccion: proyeccion, movs: [mov()] })
    expect(fin[29]).toMatchObject({ real: 1_000, estimado: null, rango: null })
  })
})
