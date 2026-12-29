import { describe, expect, it } from 'vitest'
import { leerParametros } from './config'

function form(campos: Record<string, string>): FormData {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  return f
}

describe('leerParametros', () => {
  it('devuelve solo lo que mandó la sección, para no pisar las otras', () => {
    const r = leerParametros(
      form({ topeTarjeta: '2.000.000', topeEfectivo: '1.000.000', umbralCercaPct: '85' }),
    )
    expect(r).toEqual({
      ok: true,
      datos: {
        topeTarjetaCentavos: 200_000_000,
        topeEfectivoCentavos: 100_000_000,
        umbralCercaPct: 85,
      },
    })
  })

  it('un importe vacío es cero, pero uno ausente no aparece', () => {
    expect(leerParametros(form({ metaColchon: '' }))).toEqual({
      ok: true,
      datos: { metaColchonCentavos: 0 },
    })
  })

  it('rechaza basura, negativos y valores fuera de rango', () => {
    expect(leerParametros(form({ topeTarjeta: 'abc' })).ok).toBe(false)
    expect(leerParametros(form({ topeTarjeta: '-5' })).ok).toBe(false)
    expect(leerParametros(form({ metaDiaCierre: '32' })).ok).toBe(false)
    expect(leerParametros(form({ mesesHistorico: '' })).ok).toBe(false)
  })

  it('rechaza un formulario sin ningún parámetro', () => {
    expect(leerParametros(form({ otro: '1' })).ok).toBe(false)
  })
})
