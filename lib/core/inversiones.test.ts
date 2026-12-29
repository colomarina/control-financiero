import { describe, expect, it } from 'vitest'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import type { Operacion } from '@/lib/schemas/operacion'
import { sumar } from './dinero'
import {
  calcularCartera,
  cobrosPendientes,
  esInversion,
  esSaltoDePrecio,
  faltaCantidad,
  formatoUSD,
  gastoMensualSinInversion,
  importeEnPesos,
  inversionDelMes,
  textoMeses,
  type Cartera,
} from './inversiones'

let n = 0
function op(p: Partial<Operacion> & Pick<Operacion, 'tipo' | 'fecha'>): Operacion {
  n += 1
  return {
    id: String(n),
    ticker: 'DIA',
    clase: 'cedear',
    cantidad: p.tipo === 'cobro' ? 0 : 10,
    usdCentavos: 0,
    arsCentavos: null,
    mepCentavos: null,
    aproximado: false,
    cobradoUsdCentavos: 0,
    ...p,
  }
}
// MEP a $1.000: un precio de $1.000 es un dólar.
const MEP = 100_000
const precios = (o: Record<string, number>) => new Map(Object.entries(o))

/** La suma de las partes tiene que dar el total, siempre. */
function cierra(c: Cartera) {
  const partes = sumar(...c.grupos.flatMap((g) => g.activos.map((a) => a.resultado)))
  expect(partes + c.vendidos.resultado).toBe(c.resultado)
  expect(sumar(...c.grupos.map((g) => g.valor)) + c.sinReinvertir).toBe(c.valor)
}

describe('calcularCartera', () => {
  it('sin operaciones da todo en cero y no divide por cero', () => {
    const c = calcularCartera([], new Map(), MEP)
    expect(c).toMatchObject({ valor: 0, puesto: 0, resultado: 0, resultadoPct: null, grupos: [] })
  })

  it('un bono vale su precio cada 100 nominales', () => {
    expect(importeEnPesos(200, 9_000_000, 'bono')).toBe(18_000_000)
    expect(importeEnPesos(200, 9_000_000, 'cedear')).toBe(1_800_000_000)
  })

  it('lo cobrado antes del saldo inicial no es plata puesta', () => {
    const c = calcularCartera(
      [op({ tipo: 'inicial', fecha: '2026-01-01', ticker: 'GD35', clase: 'bono', cantidad: 100, usdCentavos: 10_000, cobradoUsdCentavos: 3_000 })],
      precios({ GD35: 9_000_000 }),
      MEP,
    )
    // Vale US$ 90, costó 100 y pagó 30: ganó 20 sobre 70 puestos.
    expect(c).toMatchObject({ valor: 9_000, puesto: 7_000, resultado: 2_000 })
    cierra(c)
  })

  it('una compra usa primero lo cobrado; solo el resto es plata nueva', () => {
    const c = calcularCartera(
      [
        op({ tipo: 'compra', fecha: '2026-01-01', usdCentavos: 10_000 }),
        op({ tipo: 'cobro', fecha: '2026-02-01', usdCentavos: 2_000 }),
        op({ tipo: 'compra', fecha: '2026-03-01', usdCentavos: 5_000 }),
      ],
      precios({ DIA: 1_000_000 }),
      MEP,
    )
    expect(c.puesto).toBe(13_000)
    expect(c.sinReinvertir).toBe(0)
    cierra(c)
  })

  it('un cobro sin reinvertir sigue contando en el total', () => {
    const c = calcularCartera(
      [
        op({ tipo: 'compra', fecha: '2026-01-01', usdCentavos: 10_000 }),
        op({ tipo: 'cobro', fecha: '2026-02-01', usdCentavos: 2_000 }),
      ],
      precios({ DIA: 1_000_000 }),
      MEP,
    )
    expect(c).toMatchObject({ sinReinvertir: 2_000, valor: 12_000, puesto: 10_000, resultado: 2_000 })
    cierra(c)
  })

  it('una compra del mismo día que una venta la usa, en cualquier orden de carga', () => {
    const ops = [
      op({ tipo: 'compra', fecha: '2026-02-01', ticker: 'PEP', usdCentavos: 6_000 }),
      op({ tipo: 'venta', fecha: '2026-02-01', cantidad: 5, usdCentavos: 6_000 }),
      op({ tipo: 'compra', fecha: '2026-01-01', usdCentavos: 10_000 }),
    ]
    const c = calcularCartera(ops, precios({ DIA: 1_000_000, PEP: 600_000 }), MEP)
    expect(c.puesto).toBe(10_000)
    expect(c.sinReinvertir).toBe(0)
    cierra(c)
  })

  it('vender todo saca el activo, pero su resultado sigue sumando', () => {
    const c = calcularCartera(
      [
        op({ tipo: 'compra', fecha: '2026-01-01', usdCentavos: 10_000 }),
        op({ tipo: 'venta', fecha: '2026-02-01', usdCentavos: 13_000 }),
      ],
      new Map(),
      MEP,
    )
    expect(c.grupos).toEqual([])
    expect(c.sinPrecio).toEqual([])
    expect(c.vendidos).toEqual({ cantidad: 1, resultado: 3_000 })
    cierra(c)
  })

  it('un ajuste cambia la cantidad, nunca el costo', () => {
    const c = calcularCartera(
      [
        op({ tipo: 'compra', fecha: '2026-01-01', usdCentavos: 10_000 }),
        op({ tipo: 'ajuste', fecha: '2026-05-29', cantidad: 30 }),
      ],
      precios({ DIA: 400_000 }),
      MEP,
    )
    const [activo] = c.grupos[0].activos
    expect(activo).toMatchObject({ cantidad: 30, costo: 10_000, valor: 12_000, resultado: 2_000 })
    cierra(c)
  })

  it('un activo sin precio queda fuera del valor y de lo puesto', () => {
    const c = calcularCartera(
      [
        op({ tipo: 'compra', fecha: '2026-01-01', usdCentavos: 10_000 }),
        op({ tipo: 'compra', fecha: '2026-01-01', ticker: 'RARO', usdCentavos: 99_000 }),
      ],
      precios({ DIA: 1_000_000 }),
      MEP,
    )
    expect(c.sinPrecio).toEqual(['RARO'])
    expect(c).toMatchObject({ valor: 10_000, puesto: 10_000 })
    cierra(c)
  })

  it('agrupa y ordena de mayor a menor', () => {
    const c = calcularCartera(
      [
        op({ tipo: 'compra', fecha: '2026-01-01', usdCentavos: 100 }),
        op({ tipo: 'compra', fecha: '2026-01-01', ticker: 'PEP', usdCentavos: 100 }),
        op({ tipo: 'compra', fecha: '2026-01-01', ticker: 'AMZN', usdCentavos: 100 }),
      ],
      precios({ DIA: 1_000_000, PEP: 1_000_000, AMZN: 2_000_000 }),
      MEP,
    )
    expect(c.grupos.map((g) => [g.nombre, g.pct])).toEqual([
      ['Empresas del exterior', 75],
      ['Fondos del exterior', 25],
    ])
    expect(c.grupos[0].activos.map((a) => a.ticker)).toEqual(['AMZN', 'PEP'])
  })
})

describe('faltaCantidad', () => {
  const compra = op({ tipo: 'compra', fecha: '2026-02-01', cantidad: 5 })
  it('no deja vender más de lo que había en esa fecha', () => {
    expect(faltaCantidad([compra, op({ tipo: 'venta', fecha: '2026-03-01', cantidad: 5 })])).toBeNull()
    expect(faltaCantidad([compra, op({ tipo: 'venta', fecha: '2026-03-01', cantidad: 6 })])).toEqual({ ticker: 'DIA', fecha: '2026-03-01' })
    expect(faltaCantidad([compra, op({ tipo: 'venta', fecha: '2026-01-01', cantidad: 1 })])).toEqual({ ticker: 'DIA', fecha: '2026-01-01' })
  })
  it('deja comprar y vender el mismo día', () => {
    expect(faltaCantidad([op({ tipo: 'venta', fecha: '2026-02-01', cantidad: 5 }), compra])).toBeNull()
  })
})

describe('cobrosPendientes', () => {
  const tengo = op({ tipo: 'inicial', fecha: '2026-12-29', ticker: 'AL30', clase: 'bono' })
  it('avisa desde el día del pago y hasta que se carga', () => {
    expect(cobrosPendientes([tengo], '2027-01-08')).toEqual([])
    expect(cobrosPendientes([tengo], '2027-01-09')).toEqual([{ ticker: 'AL30', fecha: '2027-01-09' }])
    const cobro = op({ tipo: 'cobro', fecha: '2027-01-12', ticker: 'AL30', clase: 'bono' })
    expect(cobrosPendientes([tengo, cobro], '2027-01-15')).toEqual([])
  })
  it('deja de insistir a los 45 días', () => {
    expect(cobrosPendientes([tengo], '2027-02-23')).toHaveLength(1)
    expect(cobrosPendientes([tengo], '2027-02-24')).toEqual([])
  })
  it('no avisa por un bono comprado después, vendido antes o sin fechas conocidas', () => {
    const despues = op({ tipo: 'compra', fecha: '2027-01-09', ticker: 'AL30', clase: 'bono' })
    const venta = op({ tipo: 'venta', fecha: '2027-01-05', ticker: 'AL30', clase: 'bono' })
    const otro = op({ tipo: 'inicial', fecha: '2026-01-01', ticker: 'PARP', clase: 'bono' })
    expect(cobrosPendientes([despues], '2027-01-15')).toEqual([])
    expect(cobrosPendientes([tengo, venta], '2027-01-15')).toEqual([])
    expect(cobrosPendientes([otro], '2027-01-15')).toEqual([])
  })
})

it('esSaltoDePrecio distingue un cambio de ratio de un mal día', () => {
  expect(esSaltoDePrecio(100, 34)).toBe(true)
  expect(esSaltoDePrecio(100, 300)).toBe(true)
  expect(esSaltoDePrecio(100, 75)).toBe(false)
  expect(esSaltoDePrecio(100, 130)).toBe(false)
})

function mov(fecha: string, categoria: string, importeCentavos: number): MovimientoDetalle {
  return {
    id: 'm', fecha, comercioId: 'c', importeCentavos, formaPago: 'transferencia', banco: null,
    tarjeta: null, nota: null, comercio: 'X', categoria, subcategoria: null, esFijo: false,
  }
}

describe('gasto e inversión del mes', () => {
  it('reconoce la categoría con y sin tilde', () => {
    expect(['Inversion', 'Inversión', 'inversiones'].every(esInversion)).toBe(true)
    expect(esInversion('Salud')).toBe(false)
  })
  it('promedia los meses cerrados con datos, sin inversión ni mes en curso', () => {
    const movs = [
      mov('2026-10-05', 'Salud', 1_000),
      mov('2026-10-06', 'Inversion', 9_000),
      mov('2026-11-05', 'Salud', 3_000),
      mov('2026-12-05', 'Salud', 50_000),
      mov('2026-01-05', 'Salud', 50_000),
    ]
    expect(gastoMensualSinInversion(movs, '2026-12', 3)).toBe(2_000)
    expect(gastoMensualSinInversion([], '2026-12', 3)).toBeNull()
  })
  it('compara lo invertido con el plan de esa categoría', () => {
    expect(
      inversionDelMes({
        movsReales: [mov('2026-12-05', 'Inversion', 700), mov('2026-12-05', 'Salud', 5), mov('2026-11-05', 'Inversion', 9)],
        plan: [
          { mes: '2026-12', comercioId: 'broker', planeadoCentavos: 1_000 },
          { mes: '2026-12', comercioId: 'gym', planeadoCentavos: 50 },
        ],
        comercios: [{ id: 'broker', categoria: 'Inversion' }, { id: 'gym', categoria: 'Salud' }],
        mes: '2026-12',
      }),
    ).toEqual({ invertido: 700, planeado: 1_000 })
  })
})

it('formatoUSD redondea al dólar y pone el signo adelante', () => {
  expect(formatoUSD(354_049)).toBe('US$\u00a03.540')
  expect(formatoUSD(3_000, true)).toBe('+US$\u00a030')
  expect(formatoUSD(-3_000)).toBe('−US$\u00a030')
  expect(formatoUSD(-20, true)).toBe('US$\u00a00')
})

it('textoMeses habla en días cuando es menos de un mes', () => {
  expect(textoMeses(2.54)).toBe('2,5 meses')
  expect(textoMeses(1.02)).toBe('1 mes')
  expect(textoMeses(3)).toBe('3 meses')
  expect(textoMeses(0.5)).toBe('15 días')
})
