import {
  WebGLRenderer, Scene, OrthographicCamera, DirectionalLight, HemisphereLight, InstancedMesh, BoxGeometry,
  MeshStandardMaterial, ShadowMaterial, PlaneGeometry, Mesh, Color, Object3D, Quaternion, Euler, Vector3, PCFSoftShadowMap,
} from 'three'
import { crudos, esError, contar, azar, CANALES, MESES } from './data.js'

const N = crudos.length
const LADO = 0.86
const suave = (t) => t * t * (3 - 2 * t)
const limitar = (x) => Math.min(1, Math.max(0, x))
const mezclar = (a, b, t) => a + (b - a) * t

// Encuadre de cada estado: ancho y alto del contenido, giro y elevación de la cámara, altura del punto de mira.
const VISTAS = [
  { w: 38, h: 25, giro: 0.7, elev: 0.5, y: 2 },
  { w: 51, h: 36, giro: 0.78, elev: 0.78, y: 0 },
  { w: 41, h: 34, giro: 0.5, elev: 0.42, y: 7 },
  { w: 57, h: 32, giro: 0.32, elev: 0.36, y: 4.5 },
]

function calcularEstados() {
  const r = azar(7)
  const normal = () => Math.min(2.1, Math.sqrt(-2 * Math.log(1 - r()))) * Math.cos(2 * Math.PI * r())
  const q = new Quaternion()
  const e = new Euler()
  const nuevo = () => ({ pos: new Float32Array(N * 3), rot: new Float32Array(N * 4), esc: new Float32Array(N).fill(1) })
  const poner = (s, i, x, y, z, rot = q.identity()) => { s.pos.set([x, y, z], i * 3); rot.toArray(s.rot, i * 4) }
  const S = [nuevo(), nuevo(), nuevo(), nuevo()]

  // 0: montón. Cada bloque cae sobre lo que ya hay en su celda.
  const altura = new Map()
  for (let i = 0; i < N; i++) {
    const x = normal() * 6.6
    const z = normal() * 6.6
    const c = `${Math.round(x)},${Math.round(z)}`
    const n = altura.get(c) ?? 0
    altura.set(c, n + 1)
    const ladeo = n ? 0.7 : 0
    poner(S[0], i, x, n * 0.74 + LADO / 2 + (n ? 0.12 : 0), z, q.setFromEuler(e.set((r() - 0.5) * ladeo, r() * 6.3, (r() - 0.5) * ladeo)))
  }
  // 1: tabla de 40 por 30; los errores se levantan de su fila.
  crudos.forEach((d, i) => poner(S[1], i, (i % 40) - 19.5, LADO / 2 + (esError(d) ? 1.6 : 0), Math.floor(i / 40) - 14.5))

  // 2 y 3: columnas; los errores se quedan fuera (escala 0).
  const columnas = (s, campo, n, base, paso) => {
    const c = Array(n).fill(0)
    crudos.forEach((d, i) => {
      const g = esError(d) ? -1 : d[campo]
      if (g < 0) {
        poner(s, i, (i % 40) - 19.5, 9, Math.floor(i / 40) - 14.5)
        s.esc[i] = 0
        return
      }
      const k = c[g]++
      poner(s, i, (g - (n - 1) / 2) * paso + (k % base) - (base - 1) / 2,
        Math.floor(k / base ** 2) * 0.9 + LADO / 2, (Math.floor(k / base) % base) - (base - 1) / 2)
    })
  }
  columnas(S[2], 'canal', 4, 5, 9)
  columnas(S[3], 'mes', 12, 3, 4.5)
  return S
}

export function crearEscena(lienzo, capa, estado) {
  const caja = lienzo.parentElement
  const render = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: 'low-power' })
  render.shadowMap.enabled = true
  render.shadowMap.type = PCFSoftShadowMap

  const escena = new Scene()
  const camara = new OrthographicCamera(-1, 1, 1, -1, 1, 260)
  escena.add(new HemisphereLight(0xffffff, 0xb9b9b2, 1.9))
  const sol = new DirectionalLight(0xffffff, 2.5)
  sol.position.set(-26, 44, 22)
  sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048)
  Object.assign(sol.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 120 })
  sol.shadow.bias = -0.0006
  sol.shadow.normalBias = 0.03
  escena.add(sol)

  const suelo = new Mesh(new PlaneGeometry(400, 400), new ShadowMaterial({ opacity: 0.24 }))
  suelo.rotation.x = -Math.PI / 2
  suelo.receiveShadow = true
  escena.add(suelo)

  const bloques = new InstancedMesh(new BoxGeometry(LADO, LADO, LADO), new MeshStandardMaterial({ roughness: 0.9 }), N)
  bloques.castShadow = bloques.receiveShadow = true
  bloques.frustumCulled = false
  escena.add(bloques)

  const S = calcularEstados()
  const r = azar(99)
  const demora = Float32Array.from({ length: N }, r)
  const amarillo = new Color(0xffe600) // errores
  const verde = new Color(0x1f9d63) // mejor mes
  const base = crudos.map((d) => (esError(d) ? amarillo : new Color().setHSL(0.17, 0.02, 0.62 + r() * 0.24)))
  const porMes = contar('mes', 12)
  const pico = porMes.indexOf(Math.max(...porMes))
  const color = new Color()

  // Rótulos HTML de las columnas: [grupo de estado, elemento, punto en la escena]
  const rotulos = []
  const rotular = (est, nombres, cuenta, piso, paso) => nombres.forEach((nombre, g) => {
    const el = document.createElement('span')
    const b = document.createElement('b')
    b.textContent = cuenta[g]
    el.append(b, nombre)
    capa.append(el)
    rotulos.push({ est, el, punto: new Vector3((g - (nombres.length - 1) / 2) * paso, Math.ceil(cuenta[g] / piso) * 0.9 + (est === 2 ? 2.6 : 1.6), 0) })
  })
  rotular(2, CANALES, contar('canal', 4), 25, 9)
  rotular(3, MESES, porMes, 9, 4.5)

  const obj = new Object3D()
  const qa = new Quaternion()
  const qb = new Quaternion()
  const v = new Vector3()
  const vertical = matchMedia('(max-width: 860px) and (orientation: portrait), (max-width: 600px)')
  const texto = document.querySelector('.paso > div')
  let finTexto = 0
  let ancho = 0
  let alto = 0
  let pendiente = 0
  let visible = true
  let previo = ''

  function acomodar(p, entrada) {
    const i0 = Math.min(2, Math.floor(p))
    const f = p - i0
    const A = S[i0]
    const B = S[i0 + 1]
    for (let i = 0; i < N; i++) {
      const t = suave(limitar((f - demora[i] * 0.45) / 0.55))
      const j = i * 3
      const e = 1 - limitar((entrada - demora[i] * 0.6) / 0.4)
      obj.position.set(
        mezclar(A.pos[j], B.pos[j], t),
        mezclar(A.pos[j + 1], B.pos[j + 1], t) + Math.sin(Math.PI * t) * (1.5 + demora[(i * 7) % N] * 4) + e * e * 26,
        mezclar(A.pos[j + 2], B.pos[j + 2], t),
      )
      obj.quaternion.copy(qa.fromArray(A.rot, i * 4)).slerp(qb.fromArray(B.rot, i * 4), t)
      obj.scale.setScalar(Math.max(0.0001, mezclar(A.esc[i], B.esc[i], t)) * (e < 1 ? 1 : 0.0001))
      obj.updateMatrix()
      bloques.setMatrixAt(i, obj.matrix)
      color.copy(base[i])
      if (i0 === 2 && crudos[i].mes === pico && !esError(crudos[i])) color.lerp(verde, t)
      bloques.setColorAt(i, color)
    }
    bloques.instanceMatrix.needsUpdate = true
    bloques.instanceColor.needsUpdate = true
  }

  function encuadrar(p) {
    const i0 = Math.min(2, Math.floor(p))
    const t = suave(p - i0)
    const m = (k) => mezclar(VISTAS[i0][k], VISTAS[i0 + 1][k], t)
    const angosto = vertical.matches
    // En horizontal la escena ocupa lo que queda entre el texto y el borde.
    const izq = angosto ? ancho * 0.04 : finTexto + 24
    const der = angosto ? ancho * 0.96 : ancho - 32
    const cx = (izq + der) / 2 / ancho
    const cy = angosto ? 0.23 : 0.52
    // Unidades de la escena por píxel, para que el contenido quepa en su zona.
    const u = Math.max(m('w') / (der - izq), m('h') / (alto * (angosto ? 0.4 : 0.82)))
    camara.left = -ancho * cx * u
    camara.right = ancho * (1 - cx) * u
    camara.top = alto * cy * u
    camara.bottom = -alto * (1 - cy) * u
    const g = m('giro')
    const el = m('elev')
    camara.position.set(Math.sin(g) * Math.cos(el) * 110, Math.sin(el) * 110 + m('y'), Math.cos(g) * Math.cos(el) * 110)
    camara.lookAt(0, m('y'), 0)
    camara.updateProjectionMatrix()
    camara.updateMatrixWorld()
  }

  function dibujar() {
    pendiente = 0
    if (!ancho || !visible) return
    const p = Math.min(3, Math.max(0, estado.p))
    const clave = `${p}|${estado.entrada}`
    if (clave !== previo) { acomodar(p, estado.entrada); previo = clave }
    encuadrar(p)
    for (const { est, el, punto } of rotulos) {
      const op = limitar(1 - Math.abs(p - est) * 5)
      el.style.opacity = op
      if (!op) continue
      v.copy(punto).project(camara)
      el.style.transform = `translate(${((v.x + 1) / 2) * ancho}px,${((1 - v.y) / 2) * alto}px) translate(-50%,-100%)`
    }
    render.render(escena, camara)
  }
  const pedir = () => { pendiente ||= requestAnimationFrame(dibujar) }

  new ResizeObserver(() => {
    ancho = caja.clientWidth
    alto = caja.clientHeight
    finTexto = texto.getBoundingClientRect().right
    render.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    render.setSize(ancho, alto, false)
    pedir()
  }).observe(caja)
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) pedir() }).observe(caja)
  lienzo.addEventListener('webglcontextrestored', () => { previo = ''; pedir() })
  return { pedir }
}
