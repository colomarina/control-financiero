import { describe, it, expect } from 'vitest'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import type { Tarjeta } from '@/lib/schemas/tarjeta'
import type { GastoCierre } from '@/lib/schemas/cierre'
import type { FilaPresupuesto } from './presupuesto'
import type { Cuota } from './cuotas'
import {
  aperturaDelCierre,
  fechaDelCierre,
  lineasPorCerrar,
  mesAnteriorPorCerrar,
  problemaDeMonto,
  puedeCerrar,
  validarCierre,
} from './cierre'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const VERDULERIA = id(1)
const GYM = id(2)
const FULBITO = id(3)
const VISA = id(50)
const VIEJA = id(51)

function fila(p: Partial<FilaPresupuesto> & { comercioId: string }): FilaPresupuesto {
  const planeado = p.planeado ?? 10_000_00
  const real = p.real ?? 0
  return {
    comercio: 'Comercio',
    planeado,
    real,
    diferencia: planeado - real,
    porcentajeUsado: 0,
    estado: 'ok',
    ...p,
  }
}

function mov(p: Partial<MovimientoDetalle> = {}): MovimientoDetalle {
  return {
    id: id(900),
    fecha: '2026-12-05',
    comercioId: VERDULERIA,
    importeCentavos: 100_00,
    formaPago: 'efectivo',
    banco: null,
    tarjeta: null,
    nota: null,
    comercio: 'Verdulería',
    categoria: 'Comida',
    subcategoria: null,
    esFijo: false,
    ...p,
  }
}

const tarjeta = (p: Partial<Tarjeta> = {}): Tarjeta => ({
  id: VISA,
  nombre: 'Visa',
  banco: 'Banco',
  red: 'visa',
  sumaMeta: false,
  activa: true,
  ...p,
})

describe('ventana del cierre', () => {
  it('abre siete días antes de que termine el mes', () => {
    expect(aperturaDelCierre('2026-12')).toBe('2026-12-25')
    expect(aperturaDelCierre('2026-11')).toBe('2026-11-24')
  })

  it('en febrero cuenta los días que tiene ese año', () => {
    expect(aperturaDelCierre('2026-02')).toBe('2026-02-22')
    expect(aperturaDelCierre('2028-02')).toBe('2028-02-23')
  })

  it('en el mes en curso, solo los últimos siete días', () => {
    expect(puedeCerrar('2026-12', '2026-12-05')).toBe(false)
    expect(puedeCerrar('2026-12', '2026-12-24')).toBe(false)
    expect(puedeCerrar('2026-12', '2026-12-25')).toBe(true)
    expect(puedeCerrar('2026-12', '2026-12-31')).toBe(true)
  })

  it('un mes cerrado siempre, también al cambiar de año', () => {
    expect(puedeCerrar('2026-12', '2027-01-01')).toBe(true)
    expect(puedeCerrar('2025-03', '2026-12-05')).toBe(true)
  })

  it('un mes futuro nunca', () => {
    expect(puedeCerrar('2027-01', '2026-12-31')).toBe(false)
  })
})

describe('mesAnteriorPorCerrar', () => {
  it('se ofrece del 1 al 7, cruzando el año', () => {
    expect(mesAnteriorPorCerrar('2027-01-01')).toBe('2026-12')
    expect(mesAnteriorPorCerrar('2027-01-07')).toBe('2026-12')
    expect(mesAnteriorPorCerrar('2027-01-08')).toBeNull()
  })
})

describe('fechaDelCierre', () => {
  it('hoy en el mes en curso', () => {
    expect(fechaDelCierre('2026-12', '2026-12-29')).toBe('2026-12-29')
  })

  it('el último día si el mes ya cerró', () => {
    expect(fechaDelCierre('2026-12', '2027-01-02')).toBe('2026-12-31')
    expect(fechaDelCierre('2026-02', '2026-03-01')).toBe('2026-02-28')
    expect(fechaDelCierre('2028-02', '2028-03-01')).toBe('2028-02-29')
  })
})

describe('lineasPorCerrar', () => {
  const base = { cuotas: [] as Cuota[], movs: [] as MovimientoDetalle[], tarjetas: [tarjeta()] }

  it('entran solo las líneas con plata, con lo que falta', () => {
    const lineas = lineasPorCerrar({
      ...base,
      filas: [
        fila({ comercioId: VERDULERIA, planeado: 100_00, real: 80_00 }),
        fila({ comercioId: GYM, planeado: 100_00, real: 100_00 }),
        fila({ comercioId: FULBITO, planeado: 100_00, real: 130_00 }),
      ],
    })
    expect(lineas.map((l) => [l.comercioId, l.falta])).toEqual([[VERDULERIA, 20_00]])
  })

  it('trae la última forma de pago, y null si no hay', () => {
    const [v, g] = lineasPorCerrar({
      ...base,
      filas: [fila({ comercioId: VERDULERIA }), fila({ comercioId: GYM })],
      movs: [
        mov({ fecha: '2026-12-10', formaPago: 'transferencia' }),
        mov({ fecha: '2026-11-10', formaPago: 'efectivo' }),
      ],
    })
    expect(v.formaPago).toBe('transferencia')
    expect(g.formaPago).toBeNull()
  })

  it('la tarjeta: la última del comercio y, sin historia, la más usada', () => {
    const otra = tarjeta({ id: id(52), nombre: 'Amex' })
    const [v, g] = lineasPorCerrar({
      cuotas: [],
      tarjetas: [tarjeta(), otra],
      filas: [fila({ comercioId: VERDULERIA }), fila({ comercioId: GYM })],
      movs: [
        mov({ formaPago: 'tarjeta_credito', tarjetaId: VISA }),
        mov({ comercioId: FULBITO, formaPago: 'tarjeta_credito', tarjetaId: otra.id }),
        mov({ comercioId: FULBITO, formaPago: 'tarjeta_credito', tarjetaId: otra.id }),
      ],
    })
    expect(v.tarjetaId).toBe(VISA)
    expect(g.tarjetaId).toBe(otra.id)
  })

  it('marca la línea que ya tiene una cuota ese mes, sin tocar lo que falta', () => {
    const cuota: Cuota = {
      ...mov({ comercioId: GYM, importeCentavos: 40_00 }),
      cuota: { compraId: id(70), numero: 1, total: 3 },
    }
    const [v, g] = lineasPorCerrar({
      ...base,
      cuotas: [cuota],
      filas: [
        fila({ comercioId: VERDULERIA, planeado: 100_00 }),
        fila({ comercioId: GYM, planeado: 100_00 }),
      ],
    })
    expect(v.conCuota).toBe(false)
    expect(g).toMatchObject({ conCuota: true, falta: 100_00 })
  })
})

describe('problemaDeMonto', () => {
  it('acepta desde un centavo hasta lo que falta', () => {
    expect(problemaDeMonto(1, 20_000_00)).toBeNull()
    expect(problemaDeMonto(20_000_00, 20_000_00)).toBeNull()
  })

  it('rechaza vacío, cero, negativo y de más', () => {
    for (const malo of [null, 0, -5]) expect(problemaDeMonto(malo, 100)).not.toBeNull()
    expect(problemaDeMonto(20_000_01, 20_000_00)).toContain('$20.000')
  })
})

describe('validarCierre', () => {
  const filas = [
    fila({ comercioId: VERDULERIA, comercio: 'Verdulería', planeado: 100_00, real: 80_00 }),
    fila({ comercioId: GYM, comercio: 'Gym', planeado: 50_00, real: 50_00 }),
  ]
  const tarjetas = [tarjeta(), tarjeta({ id: VIEJA, activa: false })]
  const gasto = (p: Partial<GastoCierre> = {}): GastoCierre => ({
    id: id(200),
    comercioId: VERDULERIA,
    importeCentavos: 20_00,
    formaPago: 'efectivo',
    tarjetaId: null,
    ...p,
  })
  const error = (gastos: GastoCierre[], ts = tarjetas) => {
    const r = validarCierre(filas, gastos, ts)
    return r.ok ? null : r.error
  }

  it('acepta lo que falta o menos', () => {
    expect(error([gasto()])).toBeNull()
    expect(error([gasto({ importeCentavos: 5_00 })])).toBeNull()
  })

  it('rechaza de más, la línea completa y la que no está en el plan', () => {
    expect(error([gasto({ importeCentavos: 20_01 })])).toContain('Verdulería')
    expect(error([gasto({ comercioId: GYM })])).toBe('A Gym ya no le queda plata.')
    expect(error([gasto({ comercioId: FULBITO })])).toContain('plan')
  })

  it('rechaza un comercio o un id repetido: juntos pasarían el tope', () => {
    expect(error([gasto(), gasto({ id: id(201) })])).toContain('repetid')
    expect(
      validarCierre(
        [...filas, fila({ comercioId: FULBITO })],
        [gasto(), gasto({ comercioId: FULBITO })],
        tarjetas,
      ).ok,
    ).toBe(false)
  })

  it('con tarjeta, tiene que ser una activa', () => {
    const con = (tarjetaId: string | null) => gasto({ formaPago: 'tarjeta_credito', tarjetaId })
    expect(error([con(VISA)])).toBeNull()
    expect(error([con(null)])).toContain('tarjeta')
    expect(error([con(VIEJA)])).toContain('tarjeta')
    expect(error([con(null)], [])).toBeNull()
  })
})
