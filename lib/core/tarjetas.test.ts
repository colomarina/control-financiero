import { describe, it, expect } from 'vitest'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import type { Tarjeta } from '@/lib/schemas/tarjeta'
import {
  usaTarjeta,
  ultimaTarjetaPorComercio,
  tarjetaMasUsada,
  tarjetasParaCargar,
  gastoPorTarjeta,
} from './tarjetas'

const T = {
  visa: '00000000-0000-4000-8000-0000000000a1',
  amex: '00000000-0000-4000-8000-0000000000a2',
  galicia: '00000000-0000-4000-8000-0000000000a3',
}
const tarjetas: Tarjeta[] = [
  { id: T.visa, nombre: 'Santander Visa', banco: 'Santander', red: 'visa', sumaMeta: true, activa: true },
  { id: T.amex, nombre: 'Santander Amex', banco: 'Santander', red: 'amex', sumaMeta: true, activa: true },
  { id: T.galicia, nombre: 'Galicia Visa', banco: 'Galicia', red: null, sumaMeta: false, activa: false },
]

let n = 0
function mov(p: Partial<MovimientoDetalle>): MovimientoDetalle {
  n += 1
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    fecha: '2026-10-01', comercioId: 'c1', importeCentavos: 100, formaPago: 'tarjeta_credito',
    banco: null, tarjeta: null, nota: null, comercio: 'X', categoria: 'Y', subcategoria: null,
    esFijo: false, tarjetaId: null, ...p,
  }
}

describe('usaTarjeta', () => {
  it('crédito y débito automático sí; débito de cuenta, efectivo y transferencia no', () => {
    expect(usaTarjeta('tarjeta_credito')).toBe(true)
    expect(usaTarjeta('debito_automatico')).toBe(true)
    expect(usaTarjeta('tarjeta_debito')).toBe(false)
    expect(usaTarjeta('efectivo')).toBe(false)
    expect(usaTarjeta('transferencia')).toBe(false)
  })
})

describe('ultimaTarjetaPorComercio', () => {
  it('se queda con la más reciente de cada comercio', () => {
    const r = ultimaTarjetaPorComercio([
      mov({ comercioId: 'c1', fecha: '2026-10-01', tarjetaId: T.visa }),
      mov({ comercioId: 'c1', fecha: '2026-10-09', tarjetaId: T.amex }),
      mov({ comercioId: 'c2', fecha: '2026-10-05', tarjetaId: T.visa }),
    ], tarjetas)
    expect(r).toEqual({ c1: T.amex, c2: T.visa })
  })

  it('ignora las tarjetas dadas de baja y los movimientos sin tarjeta', () => {
    const r = ultimaTarjetaPorComercio([
      mov({ comercioId: 'c1', fecha: '2026-07-01', tarjetaId: T.visa }),
      mov({ comercioId: 'c1', fecha: '2026-07-20', tarjetaId: T.galicia }),
      mov({ comercioId: 'c2', fecha: '2026-10-01', tarjetaId: null }),
    ], tarjetas)
    expect(r).toEqual({ c1: T.visa })
  })
})

describe('tarjetaMasUsada', () => {
  it('la activa con más movimientos', () => {
    expect(tarjetaMasUsada([
      mov({ tarjetaId: T.amex }), mov({ tarjetaId: T.amex }), mov({ tarjetaId: T.visa }),
      mov({ tarjetaId: T.galicia }), mov({ tarjetaId: T.galicia }), mov({ tarjetaId: T.galicia }),
    ], tarjetas)).toBe(T.amex)
  })

  it('sin historia devuelve la primera activa; sin activas, null', () => {
    expect(tarjetaMasUsada([], tarjetas)).toBe(T.visa)
    expect(tarjetaMasUsada([], [tarjetas[2]])).toBeNull()
  })
})

describe('tarjetasParaCargar', () => {
  it('las activas, más la del gasto que se edita aunque esté de baja', () => {
    expect(tarjetasParaCargar(tarjetas).map((t) => t.id)).toEqual([T.visa, T.amex])
    expect(tarjetasParaCargar(tarjetas, T.galicia).map((t) => t.id)).toEqual([T.visa, T.amex, T.galicia])
  })
})

describe('gastoPorTarjeta', () => {
  it('suma por tarjeta lo del tope del mes, de mayor a menor', () => {
    const r = gastoPorTarjeta(
      [
        mov({ tarjetaId: T.visa, importeCentavos: 300 }),
        mov({ tarjetaId: T.visa, importeCentavos: 200, formaPago: 'debito_automatico' }),
        mov({ tarjetaId: T.amex, importeCentavos: 900 }),
      ],
      tarjetas,
      '2026-10',
    )
    expect(r).toEqual([
      { nombre: 'Santander Amex', red: 'amex', total: 900 },
      { nombre: 'Santander Visa', red: 'visa', total: 500 },
    ])
  })

  it('el efectivo y otros meses no cuentan; una tarjeta dada de baja sigue nombrando su gasto', () => {
    const r = gastoPorTarjeta(
      [
        mov({ tarjetaId: T.visa, fecha: '2026-09-30' }),
        mov({ formaPago: 'efectivo', importeCentavos: 5_000 }),
        mov({ tarjetaId: T.galicia, importeCentavos: 50 }),
      ],
      tarjetas,
      '2026-10',
    )
    expect(r).toEqual([{ nombre: 'Galicia Visa', red: null, total: 50 }])
  })

  it('lo que pesa en el tope sin tarjeta va aparte, así la suma da el tope', () => {
    const r = gastoPorTarjeta(
      [
        mov({ formaPago: 'tarjeta_debito', importeCentavos: 400 }),
        mov({ tarjetaId: null, importeCentavos: 100 }),
      ],
      tarjetas,
      '2026-10',
    )
    expect(r).toEqual([
      { nombre: 'Tarjeta débito', red: null, total: 400 },
      { nombre: 'Sin tarjeta', red: null, total: 100 },
    ])
  })
})
