# Inversiones

Diseño — 29 de diciembre de 2026. **Estado: aprobado, con los ajustes de la
crítica de diseño (boceto `inversiones-v2`).**

Todos los números de este documento son inventados.

---

## Por qué

El usuario invierte todos los meses y la app hoy solo ve la salida: un movimiento de categoría
Inversión. Lo que esa plata llegó a ser vive en el broker, que muestra precios y variaciones del
día pero no contesta lo que él quiere saber:

1. ¿Cuánto llevo ahorrado, y cuánto puse yo?
2. ¿Qué significa eso para mi economía?
3. ¿En qué está puesta la plata, dicho simple?

La idea que ordena la pantalla es **"voy construyendo un ahorro"**. Se abre una vez por mes, no
todos los días. Alcanza con números aproximados.

## Objetivos

1. Ver cuánto vale la cartera y cuánto se puso, en dólares MEP y con los pesos debajo.
2. Traducir ese valor a meses de gastos.
3. Ver lo invertido este mes contra lo planeado.
4. Entender qué es cada activo sin saber de finanzas.
5. Cargar una compra con activo, cantidad y fecha.

## No-objetivos

- Explicar por qué cambió el valor (dólar o precios) y comparar contra guardar dólares o comprar
  un fondo índice. Son la etapa siguiente; esta deja guardados los precios que van a necesitar.
- Gráfico de evolución. El primer día no hay historia que dibujar.
- Fondos comunes, cripto, plazos fijos, obligaciones negociables y letras: no hay en la cartera.
- Comisiones, impuestos y rendimiento anualizado.
- Conectarse al broker, operar, precios en vivo, velas, alertas y recomendaciones.

## Anti-objetivos

- **Una ganancia o una pérdida falsa.** Es el riesgo principal: ver *Cobros* y *Cambios de ratio*.
- **Que cambie un número de Este mes, Presupuesto, Fijos o Historial.**
- **Contar dos veces la misma plata**, como ahorro nuevo y como reinversión.
- **Que cargar una compra dé trabajo.**
- **Que las tenencias reales terminen en el repo**, tampoco en tests, bocetos o migraciones.

---

## Alternativas

| Cómo saber qué hay | A favor | En contra |
|---|---|---|
| Conectarse a la API del broker | Se actualiza solo | La misma clave permite operar. Descartada por el usuario |
| Cargar el historial completo | Exacto | Mucho trabajo por una precisión que no hace falta |
| **Saldo inicial y después cada operación (elegida)** | Se empieza en un rato | Lo anterior al saldo queda resumido en un número por activo |

---

## La pantalla

`/inversiones`. En desktop, en la barra lateral, después de Historial. En el celular, en el menú
del encabezado, primera. La barra inferior no cambia. En desktop no usa la columna `max-w-md`.

En este orden:

1. **Lo que construiste.** El valor en dólares, grande, y en pesos debajo. Una barra partida en
   dos: lo que se puso (azulado) y lo que creció (verde), cada parte con su importe. Si vale menos
   de lo puesto, la barra se llena hasta el valor, el resto queda vacío y dice "Bajó". Sin rojo.
2. **Tu respaldo.** "Te cubre 2,5 meses de gastos", con el gasto mensual que se usó.
3. **Este mes invertiste.** Lo invertido contra lo planeado, con link a Presupuesto. Si falta, dice
   "Te faltan $60.000 para lo que planeaste": acá el plan es una meta, no un límite.
4. **Aviso de cobro**, si corresponde (ver *Cobros*). Va después del resumen, no antes.
5. **En qué está.** Los activos agrupados: fondos del exterior, empresas del exterior,
   empresas argentinas y bonos argentinos. Cada grupo muestra porcentaje, barra azulada, valor y
   resultado, y se abre para ver sus activos, de mayor a menor. Los grupos arrancan abiertos y se pueden
   cerrar.
   - Cada activo muestra ticker, nombre, **cantidad**, valor y resultado. La cantidad es lo que más
     importa cuando se junta a largo plazo: se ve sin abrir nada. La explicación de una línea se ve en
     la fila en desktop, y al abrirlo en el celular.
   - Al abrirlo: lo que costó, lo que ya pagó, el último precio con su fecha (en los
     bonos, "cada 100") y sus operaciones, que se pueden editar o borrar.
   - Si vale menos de lo que costó pero ya pagó la diferencia, lo dice: "Vale menos de lo que te
     costó, pero ya te pagó US$ 60. En total ganaste US$ 30".
6. **Mi plan: libertad financiera a los 60.** Al pie, cerrado. El avance hacia la meta, cuánto
   haría falta aportar por mes (`lib/core/libertad.ts`), los principios y los pasos antes de cada
   compra. Es el plan del usuario, escrito por él: la app lo muestra, no recomienda qué comprar.

Arriba, el botón **Cargar compra**, secundario: en desktop, "Cargar gasto" sigue siendo el único
verde.

- El resultado lleva signo, moneda y color neutro, también si es negativo. El rojo sigue siendo
  "excedido".
- El ojito actúa también acá: tapa importes y cantidades. Los porcentajes quedan a la vista, como
  en Este mes.
- El contenido llega a 1120 px, para que el valor no quede lejos del nombre.
- Sin operaciones, la pantalla lo explica y ofrece cargar la primera.

### Cargar una operación

Tres tipos: **Compra** (al entrar), **Venta** y **Cobro**.

- **Compra y venta:** activo, cantidad y fecha. El precio en pesos se completa con el de ese día,
  dice "aproximado" y se puede corregir. Debajo se ve el total. En los bonos el campo aclara que
  el precio es cada 100 nominales.
- **Cobro:** activo, fecha e importe, en pesos o en dólares.
- El activo se busca por ticker o por nombre, entre los que tienen precio en la fuente.
- No se puede vender más de lo que había en esa fecha. Tampoco editar o borrar una compra si eso
  deja una venta posterior sin respaldo.
- Si no hay precio para la fecha, el campo queda vacío y se completa a mano.

**Una operación no crea un movimiento.** La plata ya salió de Este mes cuando se cargó el
movimiento de Inversión. La pantalla no lo pide ni lo duplica.

---

## Las cuentas

Van en `lib/core/inversiones.ts`, puras y con tests. Importes en centavos enteros, de peso o de
dólar. Las cantidades de esta cartera son enteras.

### Valor

`cantidad × precio ÷ MEP`. En los bonos, además, dividido 100. El MEP es el de venta.

### Lo que se puso

El usuario **reinvierte todo lo que cobra**. Por eso una compra pagada con cobros o con una venta
no es ahorro nuevo:

```
disponible    = cobros + ventas todavía sin reinvertir
puesto        = Σ (costo − cobrado antes) del saldo inicial
en cada compra, por orden de fecha:
                usa primero el disponible; solo el resto suma a "puesto"
valor total   = valor de los activos + disponible
resultado     = valor total − puesto
```

El disponible se muestra como "Sin reinvertir" y solo si es mayor que cero. Si no entrara en el
total, cobrar un bono parecería una pérdida hasta la compra siguiente. Una compra del mismo día
que un cobro lo usa.

Todo se convierte a dólares al MEP de la fecha de cada operación.

### Resultado de cada activo

`valor + ventas + cobros − costo de todas las compras`. La suma de los activos da el resultado
total, y hay un test que lo exige. Vender todo saca el activo de la lista, y su resultado va en una fila
"Ya vendidos" para que la suma siga cerrando.

### Cobros

Los bonos devuelven capital y pagan renta: su precio baja porque ya pagaron. Sin registrar cobros,
un bono sano se ve como pérdida. El saldo inicial trae, por activo, lo cobrado hasta ese día.

Para no depender de la memoria, desde el día en que paga un bono de la cartera y por 45 días
aparece un aviso: "AL30 pagó el 9 de enero. ¿Ya lo cobraste?", que abre el formulario en Cobro y
con el activo elegido. Se va al cargar el cobro. Solo avisa por bonos con fechas de pago
confirmadas en una fuente. Los dividendos son chicos y frecuentes: se pueden cargar juntos, una
vez por año, y no hay aviso.

### Meses de gastos

Valor total en pesos, dividido por el gasto promedio de los últimos `config.mesesHistorico` meses
cerrados. El promedio usa **movimientos + cuotas, cortando en el mes actual, sin la categoría
Inversión**. No es el promedio de Historial, que incluye la inversión y todos los meses, y por eso
la pantalla muestra el número que usó. Sin meses cerrados, el bloque no se dibuja.

### Este mes

- **Invertido:** movimientos reales del mes con categoría Inversión.
- **Planeado:** líneas de Presupuesto del mes cuyos comercios son de esa categoría. Sin plan, se
  ve solo lo invertido.

---

## Precios

| Dato | Fuente |
|---|---|
| Acciones, cedears y bonos, hoy | data912, `/live/arg_stocks`, `arg_cedears`, `arg_bonds` |
| Precio de una fecha | data912, `/historical/...`; si falta ese día, el hábil anterior hasta 7 días |
| MEP de hoy | DolarApi, `/v1/dolares/bolsa` |
| MEP de una fecha | ArgentinaDatos, `/v1/cotizaciones/dolares/bolsa` |

Son gratuitas, sin clave y sin garantía. A ellas solo viaja el ticker en la consulta histórica:
nunca cantidades, importes ni datos personales.

- Un adaptador por fuente en `lib/precios/`, con la respuesta validada con Zod. Cambiar una fuente
  toca un archivo.
- Al abrir la pantalla, si el último precio tiene más de una hora, se consulta y se guarda, con un
  límite de 4 segundos. Si falla, se usa el último guardado.
- Siempre se ve de cuándo son: "Precios del 29/12, 11:05".
- Se guarda un precio por activo y por día, el último. Es lo que va a usar la etapa siguiente.
- **Un activo sin ningún precio se avisa y queda fuera del total y de lo puesto.** Nunca vale cero.
- Sin ningún MEP guardado ni disponible, la pantalla lo dice y no muestra importes en dólares.

### Cambios de ratio

Un cedear puede cambiar de ratio: la cantidad se multiplica y el precio se divide. En 2026 uno
bajó a un tercio de un día para otro. Sin tratarlo, parece una pérdida del 66%.

Si un precio nuevo es menor que 0,6 veces o mayor que 1,7 veces el último guardado, **no se usa**.
Se sigue con el anterior y aparece un aviso con dos salidas: "Cambió la cantidad", que pide la
cantidad nueva y guarda un ajuste, o "El precio es correcto". Un ajuste cambia la cantidad, nunca
el costo.

---

## Datos

Dos tablas en `public`, con la misma política que las demás (dueño y usuario de finanzas) y sin
permisos para `anon`:

- **`operaciones`:** tipo (`inicial`, `compra`, `venta`, `cobro`, `ajuste`), ticker, clase
  (`accion`, `cedear`, `bono`), fecha, cantidad, importe en centavos de dólar, importe en centavos de
  peso y MEP usado si se cargó en pesos, si el precio es aproximado, y lo cobrado antes en los
  `inicial`. En un `ajuste`, la cantidad es la nueva.
- **`cotizaciones`:** ticker (o `MEP`), fecha, precio en centavos de peso y hora de la consulta.
  Única por usuario, ticker y fecha.

El importe en dólares de una operación se guarda porque es un hecho: lo que costó ese día. Valor,
puesto y resultado se derivan siempre.

La migración se aplica solo después de mostrar un `--dry-run`. No toca tablas existentes ni los
esquemas de Mise. No hacen falta funciones nuevas.

### Explicaciones

`lib/core/activos.ts`: un catálogo de unos 40 activos comunes con nombre, grupo, explicación y, en
los bonos, los meses de pago. Es un catálogo general, no la lista de tenencias. Un activo fuera del
catálogo funciona igual: muestra el ticker, su grupo según la clase y ninguna explicación.

Las explicaciones dicen qué es, nunca si conviene: "Las 500 empresas más grandes de Estados
Unidos, en una sola compra".

### Saldo inicial

Sale de una captura del broker, ya pasada a una tabla y revisada. Por activo: cantidad, costo
(`cantidad × precio promedio`) y lo cobrado antes, que es la ganancia que informa el broker menos
`valor − costo`. Una diferencia negativa de centavos es redondeo y vale cero.

Se carga directo en la base con la sesión del usuario. No pasa por el repo ni por una migración.

---

## Experiencia, carga y errores

- `loading.tsx` propio, con la forma de esta pantalla.
- Guardar muestra el toast y vuelve a la pantalla con los números nuevos.
- Los campos son los de siempre: `CampoImporte`, `CampoFecha`, `CampoSelect`.
- Las barras son HTML. No se carga Recharts.

## Reglas del proyecto que cambian

- **`CLAUDE.md`:** la pantalla nueva, las filas de "qué lista recibe cada pantalla" (gasto
  promedio: movimientos + cuotas sin Inversión; invertido este mes: solo reales) y la regla de no
  crear movimientos.
- **`DESIGN_SYSTEM.md`:** ganancia y pérdida con signo y color neutro.

## Orden de construcción

1. Probar las fuentes de precios desde Vercel. Si no responden, se revisa este diseño antes de
   seguir.
2. Cuentas y catálogo, con tests.
3. Tablas, repositorio y adaptadores.
4. Pantalla, y formulario de carga.
5. Saldo inicial y comparación con el broker.

## Cómo se verifica

- Tests: bonos cada 100, compra pagada en parte con cobros, venta parcial y total, cobro sin
  reinvertir, varias operaciones el mismo día, ajuste de cantidad, salto de precio, activo sin precio, y suma de
  activos igual al total.
- Tests del gasto promedio: sin meses cerrados, con cuotas y sin contar Inversión.
- El total coincide con el del broker en el mismo momento, con hasta 1% de diferencia.
- Este mes, Presupuesto, Fijos e Historial dan lo mismo que antes.
- Tests, lint y build en verde. Capturas a 390, 1024 y 1440 px.
- Con el ojito puesto no queda ningún importe ni cantidad a la vista.

## Lo que decidí yo

No se conversó; se puede cambiar al revisar:

- Los cobros anteriores al saldo inicial se descuentan de "lo que pusiste", porque ya estaban
  reinvertidos.
- Los meses de gastos usan los meses recientes, no todo el histórico.
- El aviso de cobro desde que paga un bono, por 45 días.
- Los límites 0,6 y 1,7, la hora de vigencia de los precios y los cuatro grupos.

## Queda para quien lo construya

- Verificar los meses de pago de cada bono del catálogo contra una fuente oficial.
- Si el formulario es una ruta o un panel, y el reparto en componentes.
