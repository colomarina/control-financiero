import { connection } from 'next/server'

// TEMPORAL: comprueba que las fuentes públicas de precios respondan desde
// Vercel. No usa sesión ni datos propios. Se borra al terminar la prueba.
const FUENTES = [
  'https://data912.com/live/arg_stocks',
  'https://data912.com/live/arg_cedears',
  'https://data912.com/live/arg_bonds',
  'https://data912.com/historical/cedears/SPY',
  'https://data912.com/historical/bonds/AL30',
  'https://dolarapi.com/v1/dolares/bolsa',
  'https://api.argentinadatos.com/v1/cotizaciones/dolares/bolsa',
]

async function probar(url: string) {
  const inicio = Date.now()
  try {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    const texto = await r.text()
    let forma: string
    try {
      const json: unknown = JSON.parse(texto)
      forma = Array.isArray(json)
        ? `${json.length} filas, última ${JSON.stringify(json.at(-1))}`
        : JSON.stringify(json).slice(0, 200)
    } catch {
      forma = `no es JSON: ${texto.slice(0, 120)}`
    }
    return `${r.status} en ${Date.now() - inicio} ms, ${forma}`
  } catch (e) {
    return `FALLÓ en ${Date.now() - inicio} ms: ${String(e)}`
  }
}

export default async function PruebaPrecios() {
  await connection()
  const resultados = await Promise.all(FUENTES.map(probar))
  return (
    <pre className="p-4 text-xs whitespace-pre-wrap">
      {`región ${process.env.VERCEL_REGION ?? 'local'}\n`}
      {FUENTES.map((u, i) => `${u}\n  ${resultados[i]}\n`).join('')}
    </pre>
  )
}
