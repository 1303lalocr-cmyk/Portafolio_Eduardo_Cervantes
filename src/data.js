// Ventas simuladas. Una semilla fija hace que siempre salgan los mismos registros.
export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
export const CANALES = ['Autoservicio', 'Mayoreo', 'Conveniencia', 'En línea']
export const REGIONES = ['CDMX', 'Centro', 'Occidente', 'Norte', 'Sureste']
export const CATEGORIAS = ['Bebidas', 'Botanas', 'Limpieza', 'Cuidado personal']

export function azar(semilla) {
  let a = semilla
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const r = azar(2027)
const elegir = (pesos) => {
  let x = r() * pesos.reduce((a, b) => a + b)
  return pesos.findIndex((p) => (x -= p) < 0)
}
const pesoMes = [6, 6, 7, 7, 9, 8, 7, 8, 7, 9, 13, 11]
const precio = [22, 18, 46, 64]

export const crudos = []
for (let id = 0; id < 1200; id++) {
  const previo = crudos[id - 1]
  if (id % 26 === 25 && previo.importe !== null) {
    crudos.push({ ...previo, id, duplicado: true })
    continue
  }
  const canal = elegir([38, 27, 21, 14])
  const categoria = elegir([34, 26, 22, 18])
  const piezas = Math.ceil((canal === 1 ? 40 : 12) * (0.4 + r()))
  const importe = Math.round(piezas * precio[categoria] * (0.85 + r() * 0.3))
  crudos.push({ id, folio: `V-${1000 + id}`, mes: elegir(pesoMes), canal, categoria, piezas, importe: r() < 0.035 ? null : importe, duplicado: false })
}
// Sorteo aparte, para no alterar los demás campos. Un duplicado repite la región de su original.
const rr = azar(5)
for (const d of crudos) {
  const x = rr()
  d.region = d.duplicado ? crudos[d.id - 1].region : [0.32, 0.55, 0.73, 0.89, 1].findIndex((t) => x < t)
}
export const esError = (d) => d.duplicado || d.importe === null
export const limpios = crudos.filter((d) => !esError(d))
export const contar = (campo, n) => {
  const c = Array(n).fill(0)
  for (const d of limpios) c[d[campo]]++
  return c
}
