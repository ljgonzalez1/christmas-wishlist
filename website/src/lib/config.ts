/**
 * Configuración de contraseñas válidas para el acceso a la aplicación
 * Case insensitive - cualquier contraseña sirve para cualquier usuario
 */
export const VALID_PASSWORDS = [
  "passwd01",
  "passwd02",
  "passwd03",
  "passwd04",
  "passwd05",
  "passwd06"
];

/**
 * Configuración de la API
 */
export const API_CONFIG = {
  BASE_URL: "https://navidad.familita.cl/api/v1",
  ENDPOINTS: {
    USERS: "/users",
    BUDGET: "/budget",
    MY_WISHES: "/my-wishes",
    REQUESTED_GIFTS: "/requested-gifts",
    ADDITIONAL_GIFTS: "/additional-gifts",
    CLAIM_GIFT: "/claim-gift",
    UNCLAIM_GIFT: "/unclaim-gift",
  }
};

/**
 * Configuración de seguridad
 */
export const SECURITY_CONFIG = {
  MAX_ATTEMPTS: 5,
  LOCKOUT_DURATION_SECONDS: 300, // 5 minutos en segundos
  LOCKOUT_DURATION_MS: 300 * 1000, // 5 minutos en milisegundos
};

/**
 * Configuración de formatos de imagen permitidos
 */
export const IMAGE_CONFIG = {
  ALLOWED_FORMATS: ["image/jpeg", "image/jpg", "image/png", "image/webp"],
  MAX_WIDTH: 2048,
  MAX_HEIGHT: 2048,
};

/**
 * Configuración de las estrellas mágicas
 */
export const STAR_CONFIG = {
  // Rango de número de puntas por estrella
  MIN_POINTS: 6,
  MAX_POINTS: 10,

  // Tamaños de estrellas
  SMALL_MIN_SIZE: 8,
  SMALL_MAX_SIZE: 16,
  LARGE_SIZE: 40, // Estrella junto al regalo en landing

  // Radios para generar la forma de la estrella
  OUTER_RADIUS: 45,
  INNER_RADIUS: 20,

  // Opacidad del gradiente
  CENTER_OPACITY: 1.0,
  TIP_OPACITY: 0.5,

  // Animación de visibilidad
  VISIBILITY_MIN_MS: 2000,
  VISIBILITY_MAX_MS: 5000,
  VISIBILITY_TRANSITION_DURATION: "1s",

  // Densidad de estrellas en pantallas
  LANDING_STAR_COUNT: 50,
  AUTH_STAR_COUNT: 30,
};
