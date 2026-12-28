import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import config from '../site.config.js'
import { MESES, CANALES, CATEGORIAS, REGIONES, limpios } from './data.js'

gsap.registerPlugin(ScrollTrigger)
const $ = (id) => document.getElementById(id)
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
const num = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 })
const pesos = (n) => `$${num.format(n)}`

/* Tablero */
const kpi = { importe: 0, ventas: 0, ticket: 0 }
$('g-mes').innerHTML = MESES.map((m) => `<div><span></span><i></i><span>${m}</span></div>`).join('')
$('g-cat').innerHTML = CATEGORIAS.map((c) => `<div><p><span>${c}</span><span></span></p><i></i></div>`).join('')
$('filtros').innerHTML = ['Todos', ...CANALES]
  .map((c, i) => `<button type="button" data-canal="${i - 1}">${c}</button>`).join('')

const vista = { canal: -1, meses: 12, col: 'importe', desc: true }
const filtrar = () => limpios.filter((d) => (vista.canal < 0 || d.canal === vista.canal) && d.mes >= 12 - vista.meses)

function tabla(filas) {
  const regiones = REGIONES.map((region, i) => {
    const f = filas.filter((d) => d.region === i)
    const importe = f.reduce((a, d) => a + d.importe, 0)
    return { region, ventas: f.length, importe, ticket: f.length ? importe / f.length : 0 }
  })
  const { col, desc } = vista
  regiones.sort((a, b) => (col === 'region' ? a.region.localeCompare(b.region, 'es') : a[col] - b[col]) * (desc ? -1 : 1))
  $('tabla').tBodies[0].innerHTML = regiones.map((x) =>
    `<tr><th scope="row">${x.region}</th><td>${num.format(x.ventas)}</td><td>${pesos(x.importe)}</td><td>${pesos(x.ticket)}</td></tr>`).join('')
  for (const b of $('tabla').querySelectorAll('button')) {
    const th = b.parentElement
    if (b.dataset.col === col) th.setAttribute('aria-sort', desc ? 'descending' : 'ascending')
    else th.removeAttribute('aria-sort')
  }
}

function tablero(dur) {
  const { canal, meses } = vista
  const filas = filtrar()
  const sumar = (campo, n) => filas.reduce((a, d) => ((a[d[campo]] += d.importe), a), Array(n).fill(0))
  const mes = sumar('mes', 12)
  const cat = sumar('categoria', 4)
  const total = cat.reduce((a, b) => a + b)
  const tope = Math.max(...mes)
  const primero = 12 - meses

  for (const b of $('filtros').children) b.setAttribute('aria-pressed', +b.dataset.canal === canal)
  const cols = [...$('g-mes').children]
  $('g-mes').style.setProperty('--n', meses)
  cols.forEach((el, i) => {
    el.hidden = i < primero
    el.classList.toggle('max', mes[i] === tope)
    el.firstChild.textContent = `${num.format(mes[i] / 1000)}k`
  })
  $('g-mes').setAttribute('aria-label', `Importe por mes: ${MESES.map((m, i) => `${m} ${pesos(mes[i])}`).slice(primero).join(', ')}`)
  const anim = { duration: dur, ease: 'power3.out', overwrite: true }
  gsap.to(cols.map((c) => c.children[1]), { '--v': (i) => mes[i] / tope, ...anim })
  const filasCat = [...$('g-cat').children]
  filasCat.forEach((el, i) => { el.querySelector('span:last-child').textContent = pesos(cat[i]) })
  gsap.to(filasCat.map((f) => f.lastChild), { '--v': (i) => cat[i] / Math.max(...cat), ...anim })
  gsap.to(kpi, {
    importe: total, ventas: filas.length, ticket: total / filas.length, ...anim,
    onUpdate() {
      $('k-importe').textContent = pesos(kpi.importe)
      $('k-ventas').textContent = num.format(kpi.ventas)
      $('k-ticket').textContent = pesos(kpi.ticket)
    },
  })
  tabla(filas)
  const donde = [canal >= 0 && `canal = '${CANALES[canal]}'`, meses < 12 && `mes >= ${primero + 1}`].filter(Boolean).join(' AND ')
  $('sql').textContent = `SELECT mes, SUM(importe) AS importe\nFROM limpias\n${donde && `WHERE ${donde}\n`}GROUP BY mes\nORDER BY mes`
}
tablero(0)
const dur = quieto ? 0 : 0.7
$('filtros').addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (b) { vista.canal = +b.dataset.canal; tablero(dur) }
})
$('periodo').addEventListener('change', (e) => { vista.meses = +e.target.value; tablero(dur) })
$('tabla').addEventListener('click', (e) => {
  const col = e.target.closest('button')?.dataset.col
  if (!col) return
  vista.desc = vista.col === col ? !vista.desc : col !== 'region'
  vista.col = col
  tabla(filtrar())
})

/* Descargas. Dentro de un marco (la vista previa) el navegador las bloquea, así que se avisa. */
$('csv').addEventListener('click', () => {
  if (self !== top) return
  const lineas = filtrar().map((d) => [d.folio, d.mes + 1, CANALES[d.canal], REGIONES[d.region], CATEGORIAS[d.categoria], d.piezas, d.importe].join(','))
  const url = URL.createObjectURL(new Blob([`\ufefffolio,mes,canal,region,categoria,piezas,importe\n${lineas.join('\n')}\n`], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: 'ventas-simuladas.csv' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
})
if (self !== top) {
  for (const el of document.querySelectorAll('[data-descarga]')) {
    el.addEventListener('click', (e) => {
      e.preventDefault()
      el.closest('div, section').querySelector('.estado-descarga').textContent = 'La descarga funciona en el sitio publicado, no en esta vista previa.'
    })
  }
}

/* Escena: avanza de 0 (desorden) a 3 (ventas por mes) con el desplazamiento */
let escena
const estado = { p: 0, entrada: quieto ? 1 : 0 }
const pasos = [...document.querySelectorAll('.paso')]
const avances = []
for (const el of pasos.slice(1)) avances.push(ScrollTrigger.create({
  trigger: el.firstElementChild, start: 'top 110%', end: 'top 45%', onUpdate: mover, onRefresh: mover,
}))
function mover() {
  const p = avances.reduce((s, a) => s + a.progress, 0)
  if (quieto) { estado.p = Math.round(p); escena?.pedir() }
  else gsap.to(estado, { p, duration: 0.7, ease: 'power2.out', overwrite: 'auto', onUpdate: () => escena?.pedir() })
}
// En pantallas verticales el texto pasa sobre la escena: se desvanece al subir.
gsap.matchMedia().add('(max-width: 860px) and (orientation: portrait), (max-width: 600px)', () => {
  for (const el of pasos) {
    gsap.to(el.firstElementChild, {
      autoAlpha: 0, ease: 'none',
      scrollTrigger: { trigger: el.firstElementChild, start: 'top 38%', end: 'top 12%', scrub: true },
    })
  }
})
import('./escena.js').then(({ crearEscena }) => {
  escena = crearEscena($('lienzo'), $('rotulos'), estado)
  mover()
  if (!quieto) gsap.to(estado, { entrada: 1, duration: 1.6, ease: 'none', onUpdate: escena.pedir })
}).catch((e) => {
  // Sin WebGL queda una imagen fija del montón.
  console.warn('Sin escena 3D:', e.message)
  const img = new Image()
  img.alt = ''
  img.src = './escena.webp'
  $('lienzo').replaceWith(img)
})
document.fonts?.ready.then(() => ScrollTrigger.refresh())

/* Contacto */
const forma = $('forma')
const estadoForma = $('estado')
// Dentro de un marco (la vista previa) los envíos están bloqueados.
const activo = !!config.formKey && self === top
$('aviso').hidden = activo
const errores = {
  nombre: 'Escribe tu nombre.',
  correo: 'Escribe un correo válido, como nombre@empresa.com.',
  mensaje: 'Escribe tu mensaje.',
  acepto: 'Marca la casilla para que pueda responderte.',
}
const CLAVE = 'borrador-contacto'
const campos = ['nombre', 'correo', 'empresa', 'motivo', 'mensaje']
try {
  const previo = JSON.parse(localStorage.getItem(CLAVE) ?? '{}')
  for (const id of campos) if (previo[id]) $(id).value = previo[id]
} catch { /* sin almacenamiento o borrador dañado: se empieza en blanco */ }
const guardar = (datos) => {
  try { datos ? localStorage.setItem(CLAVE, JSON.stringify(datos)) : localStorage.removeItem(CLAVE) } catch { /* opcional */ }
}
forma.addEventListener('input', (e) => {
  e.target.removeAttribute('aria-invalid')
  guardar(Object.fromEntries(campos.map((id) => [id, $(id).value])))
})
forma.addEventListener('submit', async (e) => {
  e.preventDefault()
  const malos = Object.keys(errores).filter((id) => !$(id).checkValidity() || !$(id).value.trim())
  for (const id of Object.keys(errores)) $(id).toggleAttribute('aria-invalid', false)
  if (malos.length) {
    malos.forEach((id) => $(id).setAttribute('aria-invalid', 'true'))
    estadoForma.textContent = malos.map((id) => errores[id]).join(' ')
    return $(malos[0]).focus()
  }
  if (!activo) {
    estadoForma.textContent = 'No se envió: el formulario funciona en el sitio publicado, no en esta vista previa.'
    return
  }
  const boton = forma.querySelector('button')
  boton.disabled = true
  estadoForma.textContent = 'Enviando…'
  try {
    const datos = new FormData(forma)
    datos.append('access_key', config.formKey)
    datos.append('subject', `Portafolio: ${datos.get('motivo')}`)
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: datos, headers: { Accept: 'application/json' } })
    const res = await r.json()
    if (!r.ok || !res.success) throw new Error(res.message)
    forma.reset()
    guardar(null)
    estadoForma.textContent = 'Mensaje enviado. Te responderé por correo.'
  } catch {
    estadoForma.textContent = 'No se pudo enviar. Tu mensaje sigue aquí; inténtalo de nuevo en un momento.'
  } finally {
    boton.disabled = false
  }
})
