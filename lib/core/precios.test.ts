import { expect, it } from 'vitest'
import { precioEnFecha, soloEnPesos } from './precios'
import { buscarActivos, infoDeActivo, ultimoPago } from './activos'

it('soloEnPesos saca las variantes en dólares y deja los que solo se parecen', () => {
  const p = (ticker: string, precioCentavos: number) => ({ ticker, precioCentavos })
  const lista = [p('AL30', 8_780_000), p('AL30D', 5_300), p('AL30C', 5_200), p('BA', 1_500_000), p('BAC', 2_000_000), p('YPFD', 700_000), p('YPFDD', 402), p('AMD', 900_000)]
  expect(soloEnPesos(lista).map((x) => x.ticker)).toEqual(['AL30', 'BA', 'BAC', 'YPFD', 'AMD'])
})

it('precioEnFecha usa el hábil anterior, hasta 7 días', () => {
  const serie = [{ fecha: '2026-12-24', precio: 10 }, { fecha: '2026-12-28', precio: 12 }]
  expect(precioEnFecha(serie, '2026-12-28')).toBe(12)
  expect(precioEnFecha(serie, '2026-12-27')).toBe(10)
  expect(precioEnFecha(serie, '2026-12-20')).toBeNull()
  expect(precioEnFecha(serie, '2027-01-05')).toBeNull()
})

it('un activo fuera del catálogo toma el grupo de su clase', () => {
  expect(infoDeActivo('ZZZ', 'accion')).toEqual({ nombre: 'ZZZ', explicacion: null, grupo: 'Empresas argentinas' })
  expect(infoDeActivo('SPY', 'cedear').grupo).toBe('Fondos del exterior')
})

it('ultimoPago cruza el año', () => {
  expect(ultimoPago('AL30', '2027-01-08')).toBe('2026-07-09')
  expect(ultimoPago('DICP', '2027-01-08')).toBe('2026-12-31')
  expect(ultimoPago('PARP', '2027-01-08')).toBeNull()
})

it('buscarActivos encuentra por ticker y por nombre, el exacto primero', () => {
  const o = (ticker: string) => ({ ticker, clase: 'cedear' as const, nombre: infoDeActivo(ticker, 'cedear').nombre })
  const lista = ['MA', 'V', 'VIST', 'VALE', 'KO', 'BAC'].map(o)
  const t = (q: string) => buscarActivos(lista, q).map((x) => x.ticker)
  expect(t('v')[0]).toBe('V')
  expect(t('coca')).toEqual(['KO'])
  expect(t('america')).toEqual(['BAC'])
  expect(t(' ')).toEqual([])
})
