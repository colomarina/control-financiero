import { describe, it, expect } from 'vitest'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import type { Cuota } from './cuotas'
import { sumar } from './dinero'
import { gastoTotalMes } from './gastos'
import { MAX_CATEGORIAS, categoriasDelMes } from './categorias'

let n = 0
function mov(fecha: string, categoria: string, importeCentavos: number): MovimientoDetalle {
  n += 1
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    fecha,
    comercioId: '00000000-0000-4000-8000-000000000001',
    importeCentavos,
    formaPago: 'tarjeta_credito',
    banco: null,
    tarjeta: null,
    nota: null,
    comercio: 'Coto',
    categoria,
    subcategoria: null,
    esFijo: false,
  }
}
const cuota = (fecha: string, categoria: string, importe: number): Cuota => ({
  ...mov(fecha, categoria, importe),
  cuota: { compraId: 'x', numero: 2, total: 12 },
})
const base = { mes: '2026-09', diaActual: 10, mesesHistorico: 3 }

describe('categoriasDelMes', () => {
  it('sin histórico no compara contra nada', () => {
    expect(categoriasDelMes({ ...base, movs: [mov('2026-09-01', 'Salud', 500)] })).toEqual([
      { categoria: 'Salud', esResto: false, total: 500, promedio: null, diferenciaPct: null },
    ])
  })

  it('compara contra el mismo día de los meses anteriores con datos', () => {
    const [salud] = categoriasDelMes({
      ...base,
      movs: [
        mov('2026-09-01', 'Salud', 600),
        mov('2026-08-10', 'Salud', 800),
        mov('2026-08-11', 'Salud', 9_000), // después del día 10: no entra
        mov('2026-07-01', 'Hogar', 100), // julio tiene datos, pero nada de Salud
      ],
    })
    // (800 + 0) / 2: junio no tiene datos y no divide.
    expect(salud).toMatchObject({ promedio: 400, diferenciaPct: 50 })
  })

  it('una categoría nueva tiene promedio cero y ningún porcentaje', () => {
    const [nueva] = categoriasDelMes({
      ...base,
      movs: [mov('2026-09-01', 'Animales', 600), mov('2026-08-01', 'Salud', 1)],
    })
    expect(nueva).toMatchObject({ promedio: 0, diferenciaPct: null })
  })

  it('las cuotas cuentan enteras en todos los meses', () => {
    const [hogar] = categoriasDelMes({
      ...base,
      movs: [cuota('2026-09-25', 'Hogar', 700), cuota('2026-08-25', 'Hogar', 700)],
    })
    expect(hogar).toMatchObject({ total: 700, promedio: 700, diferenciaPct: 0 })
  })

  it('el último día compara meses enteros', () => {
    const [salud] = categoriasDelMes({
      ...base,
      diaActual: 30,
      movs: [mov('2026-09-30', 'Salud', 500), mov('2026-08-31', 'Salud', 500)],
    })
    expect(salud.promedio).toBe(500)
  })

  it('junta el resto, con lo habitual que este mes no apareció', () => {
    const delMes = Array.from({ length: MAX_CATEGORIAS + 2 }, (_, i) =>
      mov('2026-09-01', `C${i}`, 1_000 - i),
    )
    const movs = [...delMes, mov('2026-08-01', 'Ausente', 300), mov('2026-08-01', 'C8', 50)]
    const filas = categoriasDelMes({ ...base, movs })
    expect(filas).toHaveLength(MAX_CATEGORIAS + 1)
    expect(filas.at(-1)).toMatchObject({
      categoria: 'Otras',
      esResto: true,
      total: 993 + 992,
      promedio: 350,
    })
    // Nada se pierde: las filas suman el gasto del mes.
    expect(sumar(...filas.map((f) => f.total))).toBe(gastoTotalMes(movs, '2026-09'))
  })
})
