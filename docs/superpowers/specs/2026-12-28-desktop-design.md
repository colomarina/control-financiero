# Versión desktop: estructura y dashboard de Este mes

Diseño — 28 de diciembre de 2026. **Estado: aprobado
(estructura y boceto de gráficos).**

---

## Por qué

Toda la app vive en una columna `max-w-md`, también en la compu. En el celular está bien: se
usa para cargar un gasto y mirar rápido. En la compu el usuario quiere otra cosa, un
**dashboard** que conteste, en este orden:

1. ¿Cómo viene el mes?
2. ¿En qué se fue la plata?
3. ¿Qué viene y qué falta pagar?

Es la misma app, con los mismos datos y los mismos cálculos. Cambia la disposición.

## Objetivos

1. Ver topes, meta y cierre estimado con su detalle, sin abrir nada, al entrar a Este mes.
2. Ver en la misma pantalla las categorías del mes contra lo habitual y la evolución mensual.
3. Ver presupuesto, fijos sin pagar y próximas cuotas sin cambiar de pantalla.
4. Llegar a cualquier sección con un clic, desde una barra lateral.

## No-objetivos

- Rediseñar Historial, Presupuesto, Fijos, Simulador o Config. Se ven en su columna actual, al
  lado de la barra. Cada una puede tener su etapa después.
- Inversiones. Tiene su propio spec y no aparece en el menú hasta que exista.
- Cargar un gasto sin salir del dashboard. "Cargar gasto" abre `/cargar`.
- Atajos de teclado, tema claro, bloques que se puedan mover o elegir.
- Cambios en la base.

## Anti-objetivos

Lo que haría fracasar esto aunque el código funcione:

- **Que cambie el celular.** Ni el aspecto, ni los números, ni la cantidad de toques.
- **Que un importe dé distinto** en el dashboard y en su pantalla.
- **Dos apps.** Nada de rutas `/desktop` ni cálculos duplicados por tamaño.
- **Que un importe quede a la vista con el ojito puesto.**
- **Que el semáforo pierda sentido** por usar sus colores como decoración.

---

## Alternativas

| Alternativa | A favor | En contra |
|---|---|---|
| Resumen fijo a la izquierda, movimientos al lado | La más barata | Es una lista con resumen; no muestra categorías ni lo que viene |
| **Dashboard por bloques (elegida)** | Contesta las tres preguntas en una pantalla | Suma bloques y una consulta |
| Tres columnas con panel de edición | Cargar y editar sin salir | La más cara, y justa en una notebook |

El usuario pidió un dashboard y aprobó el boceto `dashboard-v1`. Después pidió cuidar los
gráficos y la experiencia: `dashboard-v2` cambia la primera fila de cuatro cards iguales por un
gráfico protagonista. No existe la barra angosta de solo íconos del v1, e Inversiones no aparece
en el menú.

---

## Tamaños

| Ancho | Qué se ve |
|---|---|
| Menos de 1024 px | La app de hoy, tablet incluida |
| 1024 a 1279 px | Barra lateral y dashboard, con los topes y la meta en una fila debajo del gráfico |
| 1280 px o más | Barra lateral y dashboard, con los topes y la meta al costado del gráfico |

El contenido del dashboard llega a 1440 px y se centra. Las demás pantallas mantienen
`max-w-md`, centradas en el espacio que deja la barra. El login no cambia.

La elección se hace con CSS (`lg:` y `xl:`), no detectando el dispositivo en el servidor. Así la
pantalla no salta al cargar y responde al achicar la ventana.

## Barra lateral

`components/NavLateral.tsx`, fija a la izquierda, de 224 px y alto completo:

- Arriba: nombre de la app y "Cargar gasto" como botón principal.
- Secciones: Este mes, Presupuesto, Fijos y cuotas, Historial, Simulador.
- Abajo: Configuración y Cerrar sesión.

En desktop se ocultan el header, la barra inferior y el botón +. La sección actual va en verde y
lleva `aria-current`. Al hacer clic se acusa en el acto con `useLinkStatus`, como en `NavMobile`.

Las secciones salen de una lista única que comparten `NavLateral`, `NavMobile` y
`MenuEncabezado`, para que no se desincronicen. En el celular cada una conserva su etiqueta y su
lugar actuales.

---

## El dashboard

### Fila 1 — Cómo viene el mes

**Recorrido del mes**, el gráfico protagonista. Muestra un tope por vez, Tarjeta al entrar:

- Línea verde: lo gastado, acumulado día por día hasta hoy.
- Línea gris: el acumulado de un mes habitual, promedio de los meses de histórico.
- Línea punteada: el tope. Abanico: del cierre optimista al pesimista, con el normal al medio.
- Arriba, lo gastado contra el tope y el cierre estimado en una frase. Abajo, el desglose por
  tarjeta. En Efectivo no hay desglose.
- Sin tope no se dibuja la punteada. Sin histórico no hay línea gris, y mientras la predicción
  diga `temprano` no hay abanico y la frase es su mensaje.
- Los colores siguen el semáforo del tope; si el cierre se pasa, lo avisa la frase en ámbar.

**Al costado**, Tarjeta y Efectivo son botones que eligen qué muestra el gráfico, cada uno con
su barra y cuánto se puede gastar por día. Debajo va la Meta, que no es un botón. Sin meta
configurada quedan los dos botones.

La card Cierre estimado no se repite: es el final del gráfico. Sus datos restantes (rango, ritmo,
puntuales y fijos pendientes) van en el globo del cierre. El celular conserva sus cuatro cards.

### Fila 2 — En qué se va

**Categorías del mes.** Las siete con más gasto y una fila "Otras" con el resto. Cada una muestra
importe, barra, una marca con el promedio a esta altura y la diferencia en porcentaje.

- Las barras son de un solo color. La diferencia va en `on-surface-variant`: gastar más que lo
  habitual en una categoría no es "excedido", porque las categorías no tienen tope.
- Cada fila es un botón que filtra Movimientos por esa categoría; tocarla de nuevo saca el
  filtro. "Otras" no filtra.
- Sin meses anteriores no hay marca ni porcentaje. Si el promedio es cero, dice "Nuevo".

**Evolución.** Columnas con los últimos seis meses, incluido el que está en curso, y una línea
punteada con el promedio. El promedio mensual es el mismo de Historial, sobre todos los meses cerrados. Con menos de
dos meses de datos el bloque no se dibuja y Categorías ocupa la fila.

Los dos bloques llevan a Historial.

### Fila 3 — El día a día y lo que viene

**Movimientos**, a la izquierda y más ancho. Tabla con fecha, comercio (con `2/12` si es cuota),
categoría, medio de pago con su logo e importe.

- El buscador y los filtros están siempre a la vista, en una fila. Son los de
  `FiltrosMovimientos`, con otra disposición; no se duplica su lógica.
- Muestra los primeros 10 y un botón para ver todos. Con un filtro puesto muestra todos los
  resultados y su total.
- El comercio es un link a `rutaDeMovimiento`, que también funciona con teclado.

**Al costado**, tres cards con link a su pantalla:

- **Presupuesto:** cuánto queda o cuánto se excedió, la barra y hasta tres comercios excedidos o
  al límite. Sin plan, lo dice y lleva a cargarlo.
- **Fijos sin pagar:** el total pendiente y hasta cinco fijos pendientes o parciales. Si no
  falta ninguno, "Todo pago".
- **Cuotas que vienen:** el total de los próximos tres meses, uno por fila. Sin cuotas
  comprometidas, la card no se dibuja.

---

## Datos y cálculos

### Qué recibe cada bloque

Es la regla más importante de este spec. Violarla no da error: informa mal la plata.

| Bloque | Qué recibe |
|---|---|
| Topes, recorrido, categorías, evolución, movimientos | Movimientos + cuotas, hasta el mes actual |
| Cierre estimado y meta | Solo reales **de la ventana de histórico**, y las cuotas del mes aparte |
| Presupuesto y fijos | Solo movimientos reales |
| Cuotas que vienen | Las compras, sin materializar, desde el mes siguiente |

### El histórico completo no puede llegar a la meta

Evolución necesita todo el histórico para dar el mismo promedio que Historial. Hoy el Home trae
solo el mes actual más `config.mesesHistorico`.

`prediccionDelTope` recorta los meses por su cuenta, pero `metaDelMes` llama a
`ultimaTarjetaPorComercio` con toda la lista que recibe. Con el histórico completo, un fijo
pagado con Santander hace un año empezaría a sumar a la meta, y el número cambiaría también en el
celular.

Por eso la página hace **una sola consulta** con todo el histórico y separa dos listas: la
completa, para Evolución, y la recortada a la ventana actual, para todo lo que ya existe.

### Promedio a esta altura del mes

Función pura nueva en `lib/core/historial.ts`, con tests. Para cada categoría:

- Mira los `config.mesesHistorico` meses anteriores que tengan datos.
- Suma en cada uno lo gastado hasta el mismo número de día que hoy, y divide por la cantidad de
  meses. **Las cuotas cuentan enteras en todos los meses**, sin mirar el día: la del mes actual ya
  pesa desde el día 1, y recortarla solo en los anteriores haría parecer que se gasta de más. Un mes sin gasto en esa categoría cuenta como cero.
- El último día del mes compara contra los meses enteros. Si no, el 28 de febrero dejaría afuera
  los días 29 a 31 de los otros meses.
- "Otras" suma el gasto y el promedio de todo lo que no entró en las siete, incluidas las
  categorías habituales sin gasto este mes.

Los importes se redondean a centavos enteros. El total de las categorías coincide con la suma de
los dos topes.

### Recorrido del mes

Función pura nueva, con tests. Devuelve el acumulado por día de un tope y el de un mes habitual.

- Las cuotas entran el día 1, porque son plata comprometida desde el principio.
- Un movimiento con fecha posterior a hoy se suma hoy. Así el último punto es siempre el
  `gastado` del tope, que es lo que muestra el botón.
- El mes habitual promedia los acumulados de los meses de histórico con datos. En un mes más corto,
  los días que faltan repiten su total.
- El cierre sale de `prediccionDelTope`. El gráfico no calcula una predicción propia.

### Consultas

Se suma `getPlanDelMes` a las que ya hace el Home. El celular también paga esa consulta y el
histórico completo, que son pocos cientos de filas. Al navegador solo viajan los resultados y
los movimientos del mes, no el histórico.

---

## Modo privado

El ojito sigue en Este mes y actúa sobre todo el dashboard. Los importes nuevos usan `Monto`,
`MontoHero` o `ConMontos`. En los gráficos se ocultan los importes de ejes y etiquetas, y se tapan los
del globo; las formas quedan. Los porcentajes no se tapan, como hoy.

## Experiencia

- Los dos gráficos muestran el detalle al pasar el mouse, y lo mismo con teclado.
- Todo dato de un globo se puede consultar también en la pantalla o en una tabla para lectores.
- Un solo momento de animación: la línea del mes se dibuja al entrar y al cambiar de tope. Con
  movimiento reducido no hay animación.
- Los gráficos usan un solo color. Sin torta: las categorías son muchas y se comparan mejor en
  barras.
- Los títulos de bloque van en `headline-sm`, como en `Seccion`.

## Carga y errores

- `app/(app)/loading.tsx` toma la forma del dashboard en desktop y conserva la actual en el
  celular.
- Los gráficos se montan solo en desktop, con su alto reservado: ocultos medirían 0×0, y en el
  celular harían descargar Recharts para nada.
- Los errores siguen yendo a `error.tsx`.

## Reglas del proyecto que cambian

- **`DESIGN_SYSTEM.md`:** "nada de layouts que asuman desktop" pasa a "primero celular; desde
  1024 px puede haber un layout propio". Se agregan barra lateral, anchos y tabla, y se corrige
  la lista de tabs, que todavía nombra Config.
- **`CLAUDE.md`:** contenedor, navegación, checklist y las filas nuevas en la tabla de qué lista
  recibe cada pantalla.

---

## Orden de construcción

1. Reglas, lista única de secciones y barra lateral. Ya se puede usar, con las pantallas como hoy.
2. Cálculos de categorías y del recorrido con sus tests, y separación de las dos listas de movimientos.
3. Fila 1 y Movimientos. Es lo primero que se ve y lo que más se usa.
4. Categorías, Evolución y las tres cards del costado.
5. Modo privado, carga y revisión final.

## Cómo se verifica

- Tests del promedio: sin histórico, menos meses que los configurados, categoría nueva,
  categoría sin gasto este mes, cuotas, último día del mes y meses de distinto largo.
- Tests del recorrido: termina en el gastado del tope, cuotas, fecha futura, meses cortos, sin
  histórico.
- Test de que un pago anterior a la ventana no cambia la meta.
- `npm test`, `npm run lint` y `npm run build` en verde. Si se suman clases que cambien las
  tablas de `cn`, `npm run cn:build`.
- Presupuesto, fijos, cuotas y promedio mensual coinciden con sus pantallas.
- Capturas a 390, 1023, 1024, 1280 y 1440 px. La de 390 es igual a la anterior al cambio.
- Con el ojito puesto no queda ningún importe a la vista, tampoco en el globo del gráfico.
- Recorrido completo con teclado, con el foco visible.

## Lo que decidí yo

Estos puntos no se conversaron; se pueden cambiar al revisar:

- Siete categorías más "Otras", diez movimientos y seis meses de evolución.
- La diferencia contra el promedio en gris, sin semáforo.
- Las cards de presupuesto, fijos y cuotas muestran un resumen y no se editan desde ahí.

## Queda para quien lo construya

- Cómo indica cada pantalla si usa el ancho completo o la columna.
- Nombres de componentes y reparto en archivos, salvo los que se nombran acá.
