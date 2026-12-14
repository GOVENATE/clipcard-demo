import type { TourStep } from './GuidedTour'

// Los selectores apuntan a elementos que ya tienen aria-label, ruta o data-tour en cada pantalla.

/** Primera vez del vendedor en su panel. */
export const VENDOR_STEPS: TourStep[] = [
  { icon: 'waving_hand', title: '¡Bienvenido a ClipCard!', text: 'Te enseñamos en un minuto cómo activar tarjetas y cobrar tus comisiones. Puedes saltarlo y volver a verlo cuando quieras.', intro: true },
  { icon: 'nfc', title: 'Activa una tarjeta', text: 'Escanea el QR o toca la tarjeta con tu celular. Después registras el cobro y creas la mini web del negocio.', target: '[data-tour="activar"]' },
  { icon: 'credit_card', title: 'Tus tarjetas', text: 'En Disponibles están las que te dieron para activar. En Activadas ves las que ya tienen negocio; toca una para ver sus datos.', target: '[data-tour="mis-tarjetas"]' },
  { icon: 'send', title: 'Envía el acceso al cliente', text: 'Al tocar una tarjeta activada puedes copiar o mandar por WhatsApp su acceso: el ID, la clave o su contraseña temporal.', target: '[data-tour="mis-tarjetas"]' },
  { icon: 'wifi', title: 'Placas WiFi', text: 'Al activar un negocio, elige una de tus placas y pon su WiFi. Va incluida: al escanearla, el celular se conecta solo.', target: '[data-tour="mis-tarjetas"]' },
  { icon: 'payments', title: 'Tu ganancia', text: 'Aquí ves tus cobros, lo que te toca de comisión y tu meta del mes.', target: '[data-tour="ganancias"]' },
  { icon: 'menu_book', title: 'El manual', text: 'Si te surge una duda, el Manual explica cada paso, incluso cómo revisar el chip NFC.', target: '[aria-label="Manual de usuario"]' },
]

/** Primera vez del negocio, después de activar su tarjeta. Cada paso lleva a su pantalla y explica solo lo principal. */
export const CLIENT_STEPS: TourStep[] = [
  { icon: 'celebration', title: '¡Tu ClipCard ya está activa!', text: '¿Quieres un recorrido rápido? Te llevamos por cada parte y te decimos lo principal. Menos de un minuto.', intro: true, route: '/app' },
  { icon: 'home', title: 'Tu resumen', text: 'Aquí ves cuántas personas tocaron o escanearon tus tarjetas hoy y en la semana.', route: '/app', target: '[data-tour="resumen"]' },
  { icon: 'web', title: 'Mi página', text: 'Aquí armas tu mini web: nombre, promociones, reseñas y redes. Lo que llenes es lo que ven tus clientes al escanear.', route: '/app/pagina', target: 'a[href="/app/pagina"]' },
  { icon: 'loyalty', title: 'Lealtad', text: 'Tus clientes juntan sellos con una tarjeta digital en su WhatsApp. Aquí escaneas su QR al cobrar y ves a tus miembros.', route: '/app/lealtad', target: 'a[href="/app/lealtad"]' },
  { icon: 'reviews', title: 'Opiniones', text: 'Aquí lees lo que dicen tus clientes y cómo crecen tus reseñas de Google mes con mes.', route: '/app/opiniones', target: 'a[href="/app/opiniones"]' },
  { icon: 'menu', title: 'Más', text: 'Aquí están tu Menú digital, tus ClipCards, Ajustes y Ayuda.', route: '/app', target: 'a[href="/app/tarjetas"], [data-tour="mas"]' },
  { icon: 'manage_accounts', title: 'Tu cuenta', text: 'Desde aquí cambias tus datos, tu suscripción y tu seguridad. Para volver a ver este tutorial: Mi cuenta > Ver tutorial.', route: '/app', target: '[aria-label="Mi cuenta"]' },
]
