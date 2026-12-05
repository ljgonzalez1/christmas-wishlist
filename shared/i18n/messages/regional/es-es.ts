import type { MessageOverrides } from '../../message-types'

/** Spanish as used in Spain: only the texts that differ from the base dictionary (móvil, ordenador, camiseta…). */
export const es_ES: MessageOverrides = {
  landing: { f5: 'Instálala en tu móvil u ordenador como app' },
  about: { tech2: 'Se instala como app en móviles y ordenadores, y funciona sin conexión.' },
  profile: { shirt: 'Camiseta {size}' },
  settings: { shirt: 'Talla de camiseta', pants: 'Talla de pantalón', shoes: 'Talla de calzado', phone: 'Móvil' },
  extras: { empty: '¿Le regalas algo a alguien que no usa la app? Apúntalo aquí para tu presupuesto.' },
}
