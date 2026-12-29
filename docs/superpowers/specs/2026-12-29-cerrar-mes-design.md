# Cerrar el mes desde Presupuesto

Diseño — 29 de diciembre de 2026. **Estado: aprobado e implementado.** Los montos de este documento son inventados.

## Por qué

El usuario se olvida de cargar lo que paga en efectivo o transferencia. Lo que planifica casi
siempre lo gasta entero, así que el "real" del presupuesto queda más bajo de lo que fue.

## Objetivos

1. Registrar en pocos toques lo que falta de una línea del plan ("Ya lo gasté") o de todas
   ("Cerrar mes").
2. Que lo cargado sean movimientos comunes, que después se editan o se borran.
3. Que Presupuesto siga siendo una pantalla para consultar.

## No-objetivos

- Guardar un estado "cerrado". El movimiento es el hecho; el estado se deriva.
- Cargar cuotas, o gastos de comercios que no están en el plan.
- Migraciones de la base.

## Patrones comparados

Toques desde Presupuesto, con forma de pago conocida y sin ajustes.

| Patrón | Una línea | Mes entero | Por qué sí o no |
|---|---|---|---|
| A. Formulario en la fila + pantalla de cierre | 3 | 2 | La fila queda con dos montos y tres botones; dos formularios con las mismas reglas |
| B. Solo "Cerrar mes" | 4 | 2 | Lo más simple, pero para una línea hay que desmarcar el resto |
| **C. Una pantalla, dos entradas** | **3** | **2** | **Elegido.** Un formulario y una validación; Presupuesto no carga nada |

Es una ruta y no un panel porque la app no usa paneles, el botón Atrás funciona solo y el teclado
no tapa medio formulario.

## Reglas

- **Ventana**: los últimos 7 días del mes en curso y los meses cerrados. Nunca un mes futuro.
  Cargar el mes entero el día 5 dispararía el ritmo diario y el cierre estimado.
- **Fecha**: hoy en el mes en curso; el último día del mes si ya cerró.
- **Qué entra**: las líneas del plan con diferencia mayor a cero. Monto: lo que falta. Forma de
  pago y tarjeta: las últimas usadas en el comercio, con el criterio de `FormGasto`. Sin forma
  previa, hay que elegirla.
- **Monto**: entre un centavo y lo que falta. Si se carga menos, la línea sigue mostrando el resto.
- **`puntual = false` explícito**: con `null`, el umbral podría sacarlo del ritmo.
- **Línea con una cuota ese mes**: entra desmarcada y con aviso. Presupuesto no cuenta cuotas, así
  que esa línea figura con plata aunque ya se haya pagado. La cuota solo avisa: no cambia montos.
- **Del 1 al 7** se ofrece además cerrar el mes anterior, si le queda plata. Sin eso el cierre
  queda escondido justo cuando uno se acuerda.

## Guardar y deshacer

- El server recalcula mes, ventana y lo que falta contra la base. Si una línea no pasa, no se
  guarda ninguna.
- El lote es un solo insert; deshacer es un solo delete por ids.
- Los ids nacen al abrir la pantalla. Si el mismo envío llega dos veces, la clave primaria impide
  el duplicado y la respuesta es la de éxito.
- Límite aceptado: dos pestañas que confirman en el mismo instante pueden pasar las dos.

## Pantallas

- `/presupuesto/cerrar?mes=AAAA-MM`, y `&comercio=<id>` para una sola línea.
- En el celular esta pantalla no muestra la bottom-nav ni el FAB: el botón de cargar ocupa ese
  lugar. Así hay una sola acción principal, y para salir está el link de volver.
- La línea sin forma de pago ofrece "Efectivo", "Transferencia" y "Otra" en la misma fila.
- Desde `lg`, los campos de cada línea están a la vista, sin abrir la fila.
- Estados: cargando, error (toast, y se conserva lo editado), nada para cerrar y fuera de fecha.
