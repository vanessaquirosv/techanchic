---
name: Tech & Chic
description: Tienda en línea de tecnología, moda, hogar y belleza en Costa Rica. Tema oscuro con acento violeta.
colors:
  violet-accent: "#a78bfa"
  fuchsia-accent: "#e879f9"
  violet-deep: "#7c3aed"
  fuchsia-deep: "#d946ef"
  surface-page: "#0a0a0a"
  surface-panel: "#121016"
  surface-raised: "#1a1721"
  surface-footer: "#0f0e12"
  text-primary: "#f5f5f5"
  text-body: "#d4d4d4"
  text-muted: "#a3a3a3"
  text-faint: "#737373"
  border-violet: "rgba(139, 92, 246, 0.15)"
  hot-orange: "#f97316"
  hot-red: "#ef4444"
  success-green: "#22c55e"
typography:
  display:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "1.6rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.68rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.06em"
rounded:
  sm: "0.6rem"
  md: "0.8rem"
  lg: "1rem"
  pill: "999px"
spacing:
  xs: "0.35rem"
  sm: "0.6rem"
  md: "0.9rem"
  lg: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.violet-deep}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    padding: "0.65rem 1.5rem"
  button-primary-hover:
    backgroundColor: "{colors.fuchsia-deep}"
  button-secondary:
    backgroundColor: "rgba(124, 58, 237, 0.06)"
    textColor: "#e9d5ff"
    rounded: "{rounded.pill}"
    padding: "0.6rem 1.3rem"
  product-card:
    backgroundColor: "{colors.surface-raised}"
    rounded: "{rounded.lg}"
  input:
    backgroundColor: "rgba(10, 10, 12, 0.7)"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: "0.6rem 0.9rem"
---

# Design System: Tech & Chic

## Overview
**Creative North Star: "La boutique nocturna"**
Tech & Chic se siente como una boutique con las luces bajas: fondo casi negro, el violeta como luz que guía la mirada y títulos serif que le dan carácter sin ponerse solemnes. Es una tienda de barrio en Costa Rica que habla de tú a tú, así que la interfaz tiene que ser cálida y cercana, no fría ni corporativa. El producto aparece en tarjetas que se elevan un poco al tocarlas, y el resto de la pantalla se queda callado.

La marca ya tiene identidad: fondo oscuro neutro, acento violeta con fucsia, Playfair Display para títulos e Inter para todo lo demás. El trabajo es refinar esa base, no reemplazarla.

No queremos: brillos neón, degradados en cada elemento, emojis como íconos, ni fondos claros que rompan la noche de la boutique.

**Key Characteristics:**
- Fondo casi negro con gradientes violeta muy suaves.
- Violeta y fucsia como acento, usados con moderación.
- Serif para títulos, sans para todo lo demás.
- Tarjetas con borde violeta tenue y sombra que se eleva al pasar el cursor.
- Pastillas redondeadas para botones y etiquetas.

## Colors
Paleta de noche con un solo acento de dos tonos. El violeta guía las acciones principales y el fucsia responde en los estados activos.

### Primary
- **Violeta Acento** (#a78bfa): títulos con degradado, bordes activos y puntos de énfasis en texto.
- **Violeta Profundo** (#7c3aed): inicio del degradado de los botones principales e insignias.

### Secondary
- **Fucsia Acento** (#e879f9): enlaces en hover, bordes en foco y final del degradado.
- **Fucsia Profundo** (#d946ef): final del degradado de botones y del contador del carrito.

### Neutral
- **Negro Boutique** (#0a0a0a): fondo de página.
- **Panel Nocturno** (#121016) y **Panel Elevado** (#1a1721): superficies de tarjetas y paneles.
- **Pie Oscuro** (#0f0e12): fondo del pie de página.
- **Texto Claro** (#f5f5f5), **Texto Cuerpo** (#d4d4d4), **Texto Suave** (#a3a3a3) y **Texto Tenue** (#737373): jerarquía de texto.

### Semantic
- **Naranja Hot** (#f97316) a **Rojo Hot** (#ef4444): insignia "HOT".
- **Verde Éxito** (#22c55e): botón de WhatsApp y estados de éxito.

### Named Rules
**The One Glow Rule.** El violeta se usa como luz, nunca como fondo de superficies grandes. Solo una acción principal por pantalla lleva el degradado completo.

**The Quiet Page Rule.** El fondo es casi negro y no compite con el producto. Los degradados de fondo son sutiles.

## Typography
**Display:** Playfair Display, con Georgia de respaldo. **Body y Label:** Inter, con system-ui de respaldo.

### Hierarchy
- **Display** (600, 1.6rem, interlineado 1.2): títulos de sección, con degradado violeta a fucsia.
- **Body** (400, 0.9rem, interlineado 1.5): texto de interfaz y descripciones.
- **Label** (700, 0.68rem, mayúsculas, espaciado 0.06em): insignias y etiquetas cortas.
- **Precio**: usar números tabulares para que se alineen en la cuadrícula. Precio anterior tachado en Texto Tenue.

**The Serif Titles Rule.** Playfair solo para títulos. Todo lo demás es Inter.

## Layout
Contenedor centrado con márgenes laterales de 1.5rem. Cuadrícula de productos de 2 columnas en móvil y de 3 a 4 en escritorio. Ritmo de espacio con pasos de 0.35, 0.6, 0.9 y 1.5rem. Barra de navegación pegada arriba con fondo semitransparente y desenfoque.

## Elevation & Depth
Profundidad por sombra suave, no por bordes duros. En reposo las tarjetas tienen un fondo degradado y un borde violeta de 15%. Al pasar el cursor (solo en dispositivos con puntero) se elevan 3px, el borde pasa a fucsia y la sombra crece.

**Shadow Vocabulary:**
- `0 4px 16px rgba(124, 58, 237, 0.35)`: sombra del botón principal, con brillo violeta.
- `0 12px 32px rgba(0, 0, 0, 0.5)`: tarjeta en hover.
- `0 2px 10px rgba(239, 68, 68, 0.5)`: insignia HOT.

**The Lift Only On Pointer Rule.** El efecto de elevar la tarjeta solo aplica con `hover: hover`. En móvil no se usa.

## Shapes
Formas redondeadas. Botones, chips y contadores son pastillas (999px). Tarjetas y paneles usan 1rem, entradas de texto 0.7rem. Bordes finos violeta tenues, nunca gruesos.

## Components
**Botón principal:** pastilla con degradado de violeta profundo a fucsia profundo, texto blanco de 600. En hover sube 1px y se aclara. Deshabilitado al 50% de opacidad.

**Botón secundario:** pastilla con borde violeta de 35% y fondo tenue. En hover el borde pasa a fucsia.

**Botón de WhatsApp:** pastilla verde de éxito. Es la única acción verde de la interfaz.

**Tarjeta de producto:** fondo degradado de panel, borde violeta de 15%, radio de 1rem. Imagen cuadrada de 1:1 sobre fondo casi negro. En hover se eleva.

**Insignias:** pastillas pequeñas de mayúsculas. HOT en naranja a rojo, promoción en violeta a fucsia. Solo una visible por tarjeta.

**Entradas de texto:** fondo casi negro al 70%, borde violeta de 25%. En foco el borde pasa a fucsia con un halo tenue.

**Selector de color:** círculos de 1.45rem con borde blanco tenue. Seleccionado con anillo fucsia.

**Cantidad (stepper):** pastilla con borde violeta de 30% y botones de 2rem.

**Línea de tiempo de pedido:** línea violeta tenue, puntos rellenos en degradado para los pasos hechos y un punto pulsante para el paso actual.

## Do's and Don'ts
### Do:
- **Do** usar el degradado violeta a fucsia solo en botones principales, títulos de sección y contadores.
- **Do** mantener Playfair Display para títulos e Inter para la interfaz.
- **Do** dejar que la imagen del producto sea la protagonista sobre fondo casi negro.
- **Do** usar pastillas para acciones y chips, y radios de 1rem para tarjetas.
- **Do** aplicar el efecto de elevar solo con puntero.

### Don't:
- **Don't** usar degradados en fondos grandes ni en texto de párrafo.
- **Don't** usar emojis como íconos de interfaz.
- **Don't** introducir fondos claros ni grises medios como superficie principal.
- **Don't** usar más de un botón de degradado completo por pantalla.
- **Don't** usar sombras de colores neón fuera de la insignia HOT y el botón principal.
