import type { MessageOverrides } from '../../message-types'

/** Spanish as used in Mexico: only the texts that differ from the base dictionary (celular, computadora, playera…). */
export const es_MX: MessageOverrides = {
  landing: { f5: 'Instálala en tu celular o computadora como app' },
  about: { tech2: 'Se instala como app en celulares y computadoras, y funciona sin conexión.' },
  profile: { shirt: 'Playera {size}' },
  settings: { shirt: 'Talla de playera', pants: 'Talla de pantalón', shoes: 'Talla de calzado', phone: 'Celular' },
  extras: { empty: '¿Le regalas algo a alguien fuera de la app? Apúntalo aquí para tu presupuesto.' },
}
