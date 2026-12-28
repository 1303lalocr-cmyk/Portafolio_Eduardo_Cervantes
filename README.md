# Portafolio de Eduardo Cervantes Romero

Portafolio web de un analista de datos y Business Intelligence en Ciudad de México.

Al bajar por la página, 1,200 bloques 3D pasan del desorden a una tabla y luego a una gráfica por mes. Cada bloque es una venta simulada: primero se separan los registros duplicados o sin importe y después se agrupan los que sirven.

## Qué incluye

- Escena 3D con three.js, ligada al desplazamiento con GSAP. Solo dibuja cuando algo cambia y respeta la opción de reducir movimiento.
- Tablero interactivo con filtros por canal y periodo, tabla ordenable, descarga en CSV y la consulta SQL equivalente.
- Formulario de contacto con Web3Forms.
- HTML con todo el contenido, datos estructurados, mapa del sitio y metadatos para buscadores.

Todos los datos de ventas son simulados y no pertenecen a ninguna empresa.

## Verlo en tu computadora

Requiere Node.js 22.

    npm install
    npm run dev

`npm run build` genera `dist/`, la carpeta que se publica.

## Configuración

`site.config.js` tiene dos valores:

- `url`: dirección pública del sitio. Vacía, la página lleva `noindex`.
- `formKey`: access key de Web3Forms. Es pública por diseño, no una contraseña.

## Dónde cambiar cada cosa

| Archivo | Contenido |
| --- | --- |
| `index.html` | Textos, metadatos y datos estructurados |
| `src/style.css` | Colores y estilos |
| `src/escena.js` | Escena 3D |
| `src/data.js` | Datos simulados; si cambian, revisa las cifras escritas en `index.html` |
| `src/main.js` | Tablero, animación y formulario |
| `cv/cv.html` | CV; se exporta a `public/cv-eduardo-cervantes.pdf` |

Para regenerar el PDF:

    google-chrome --headless --no-pdf-header-footer --print-to-pdf=public/cv-eduardo-cervantes.pdf cv/cv.html
