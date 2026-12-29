import { describe, expect, it } from 'vitest'
import { aporteNecesario, estadoDelPlan, PLAN_LIBERTAD } from './libertad'

const base = { valor: 1_000_000, meta: 22_500_000, meses: 240, rendimientoAnual: 0.05 }

describe('aporteNecesario', () => {
  it('aportar eso todos los meses llega justo a la meta', () => {
    const aporte = aporteNecesario(base)!
    const mensual = 1.05 ** (1 / 12)
    let saldo = base.valor
    for (let i = 0; i < base.meses; i++) saldo = saldo * mensual + aporte
    expect(Math.abs(saldo - base.meta)).toBeLessThan(500)
  })
  it('sin rendimiento reparte lo que falta en partes iguales', () => {
    expect(aporteNecesario({ valor: 100, meta: 1_300, meses: 12, rendimientoAnual: 0 })).toBe(100)
  })
  it('cubre los bordes: ya llegó, llega solo, no queda plazo', () => {
    expect(aporteNecesario({ ...base, valor: 30_000_000 })).toBe(0)
    expect(aporteNecesario({ ...base, valor: 20_000_000 })).toBe(0)
    expect(aporteNecesario({ ...base, meses: 0 })).toBeNull()
  })
})

it('estadoDelPlan mide el avance y los años que faltan', () => {
  const e = estadoDelPlan(PLAN_LIBERTAD.metaUsdCentavos / 10, '2026-12')
  expect(e.pct).toBeCloseTo(10)
  expect(e.aniosQueFaltan).toBe(31)
})
