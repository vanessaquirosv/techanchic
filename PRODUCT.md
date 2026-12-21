# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Personas en Costa Rica que compran tecnología, moda, hogar y belleza a un precio conocido en colones (₡), desde el celular, casi siempre llegando desde Instagram o WhatsApp. Buscan algo puntual, quieren confirmar disponibilidad y pagar por SINPE Móvil sin complicaciones. No quieren crear una cuenta para comprar.

## Product Purpose
Tienda en línea de dos personas (Tech & Chic) que vende tecnología, moda, hogar y belleza. La tienda es una SPA propia con rutas hash (#/inicio, #/tienda, #/carrito, #/compras, #/cuenta), instalable como PWA. Sirve para mostrar el catálogo, armar un carrito y enviar un pedido por WhatsApp o Instagram. Éxito: que la persona llegue, encuentre lo que busca y termine el pedido sin fricción.

## Positioning
Compra sin cuenta ni tarjeta. Eliges, nos escribes, te confirmamos disponibilidad y pagas por SINPE Móvil. Sin pasarela de pago ni cobro antes de confirmar. Un negocio local de Costa Rica con trato directo y un tono cercano.

## Operating Context
- El pedido se arma en el carrito, que genera un mensaje automático con código de orden. Ese mensaje se envía por WhatsApp (o Instagram) y ahí se confirma disponibilidad y se coordina el pago por SINPE Móvil.
- Dos formas de comprar, ambas válidas y ambas se quedan:
  1. Invitado (sin cuenta): al terminar recibe un número de compra y con ese número rastrea su pedido en "Compras". No puede dejar comentarios públicos en los productos.
  2. Con cuenta (opcional): puede registrarse e iniciar sesión. En su perfil ve la lista de todas sus compras con su estado. Puede dejar un comentario público en los productos de pedidos ya entregados ("Entrega Completada").
- El reto de diseño es comunicar que la cuenta es opcional y qué gana con ella, sin que parezca obligatoria ni frene al invitado.
- Reseñas (decisión confirmada por el dueño): sí van. Solo usuarios con cuenta pueden comentar, y solo sobre productos de un pedido en estado "Entrega Completada". Esa es la única condición: no se usa "vendido" ni se crea un campo de producto vendido. Los invitados no pueden comentar: ven las reseñas y un mensaje corto que explica que comentar requiere cuenta y un pedido entregado. Cada reseña muestra "Compra verificada". La verificación en el servidor y el almacenamiento real son una tarea aparte, con copia de prueba de la hoja y del Apps Script.
- Los productos se cargan desde afuera con un proceso externo que ya existe. No cambiar el formato de datos, cómo se cargan ni los nombres de campos.

## Capabilities and Constraints
- Funciones: catálogo por departamento, ficha de producto, carrito con cantidades, envío del pedido por WhatsApp o Instagram, número de compra para rastrear, registro e inicio de sesión opcionales, perfil con historial de compras, comentarios públicos de clientes con cuenta que compraron el producto.
- Precios en colones (₡). Texto en español de Costa Rica, tono cercano y amable.
- Restricciones no negociables: no cambiar la lógica del carrito, el número de compra, el mensaje de WhatsApp o Instagram, el seguimiento, la autenticación ni las reglas de quién puede comentar. Solo se toca la presentación.
- No agregar pasarelas de pago. No hacer obligatoria la cuenta. No agregar dependencias pesadas.
- Si una mejora necesita un campo nuevo en los datos de producto, se propone y es opcional, con valor por defecto si falta.
- El catálogo actual son datos de prueba: nombres, fotos, precios, descuentos, insignias y secciones. El catálogo real todavía no está cargado. Se usa para probar que el diseño aguanta un catálogo real y creciente, pero su contenido no se reporta ni se corrige.
- Debe aguantar datos imperfectos: nombres largos, fotos de cualquier proporción o con fondo, productos sin descuento, sin colores, sin marca, agotados o sin comentarios, departamentos con 0 o 1 producto, precios de 7 dígitos y muchos comentarios en un mismo producto. Y 100 o más productos sin que se rompa.
- Pendiente: el envío está como "Por confirmar". Las promociones están vacías por ahora y se definirán con el dueño más adelante.

## Brand Commitments
- Identidad: tema oscuro, acento violeta, títulos serif y el logo actual. La intención es refinar el estilo actual, no reemplazarlo.
- Nombre: Tech & Chic (techanchic.com).
- Tono: español de Costa Rica, cercano y amable. Los textos de la tienda no llevan guiones largos ni frases de IA.

## Evidence on Hand
- Sitio en producción: https://techanchic.com.
- Código en el repo local; catálogo de prueba en data/catalog.json. Fotos actuales de relleno (picsum). Sin fotos ni contenido reales todavía.
- Sin métricas de uso ni testimonios a la fecha. No inventar ninguno.

## Product Principles
- Comprar tiene que ser más fácil que escribir en el chat: pocos pasos, lenguaje directo, sin pedir datos que no hacen falta.
- La cuenta siempre es opcional y se presenta como un beneficio, nunca como un requisito.
- Primero el celular. La mayoría llega desde Instagram o WhatsApp.
- El catálogo puede crecer y tener datos imperfectos. El diseño tiene que aguantarlo sin romperse.
- Cero promesas falsas: sin cantidades de stock ni urgencias inventadas. "Agotado" solo si se marca a mano.

## Accessibility & Inclusion
- Uso principal en celular, con pantallas de tamaño variado y conexiones que pueden ser lentas (la tienda es una PWA instalable).
- Áreas táctiles de al menos 44px. Contraste AA sobre el fondo oscuro.
