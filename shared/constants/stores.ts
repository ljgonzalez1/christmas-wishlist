import type { CountryCode } from '../i18n/locale-codes'

/** Stores suggested in the gift form, by the country of the person's regional format. */
export const KNOWN_STORES: Record<CountryCode, readonly string[]> = {
  CL: ['Mercado Libre', 'Falabella', 'Ripley', 'Paris', 'Lider', 'Jumbo', 'Hites', 'La Polar', 'Sodimac', 'Easy', 'PC Factory', 'Buscalibre', 'Librería Antártica', 'Zmart', 'Weplay', 'Decathlon', 'H&M', 'Zara', 'AliExpress', 'Amazon', 'Temu', 'Apple Store', 'Samsung'],
  ES: ['Amazon', 'El Corte Inglés', 'MediaMarkt', 'FNAC', 'PcComponentes', 'Decathlon', 'Zara', 'IKEA', 'Leroy Merlin', 'Carrefour', 'Casa del Libro', 'Game', 'Primor', 'Druni', 'AliExpress'],
  MX: ['Mercado Libre', 'Amazon', 'Liverpool', 'Palacio de Hierro', 'Coppel', 'Walmart', 'Soriana', 'Sanborns', 'Gandhi', 'Sears', 'Home Depot', 'Best Buy', 'Elektra', 'Suburbia', 'Shein'],
  US: ['Amazon', 'Target', 'Walmart', 'Best Buy', 'Costco', 'Macy’s', 'Nordstrom', 'Barnes & Noble', 'Apple Store', 'Etsy', 'IKEA', 'Home Depot', 'Sephora', 'GameStop'],
  GB: ['Amazon', 'John Lewis', 'Argos', 'Currys', 'Marks & Spencer', 'Boots', 'Waterstones', 'Next', 'IKEA', 'Selfridges', 'Etsy', 'Game', 'Lush', 'Hobbycraft'],
}
