/**
 * Custom dictionaries for the @zxcvbn-ts/core engine (5.1): words a Chilean / Spanish-speaking family is likely to
 * put in a password, on top of the official language packs (common, en, es-es, pt-br, fr).
 * Lowercase, without accents (the rules only accept A-Z/a-z), most frequent first: zxcvbn ranks by position.
 */

export const regionalNames: string[] = [
  'maria', 'jose', 'juan', 'luis', 'carlos', 'jorge', 'francisco', 'pedro', 'diego', 'sebastian', 'matias', 'benjamin',
  'vicente', 'martin', 'tomas', 'agustin', 'joaquin', 'cristobal', 'nicolas', 'felipe', 'ignacio', 'gabriel', 'lucas',
  'mateo', 'santiago', 'alonso', 'maximiliano', 'bastian', 'gaspar', 'emilio', 'facundo', 'renato', 'rodrigo', 'pablo',
  'manuel', 'miguel', 'andres', 'alejandro', 'fernando', 'ricardo', 'claudio', 'patricio', 'hernan', 'sergio', 'raul',
  'victor', 'hector', 'oscar', 'mauricio', 'cristian', 'gonzalo', 'eduardo', 'roberto', 'marcelo', 'daniel', 'david',
  'javier', 'alvaro', 'esteban', 'leonardo', 'ana', 'carolina', 'camila', 'catalina', 'constanza', 'javiera', 'valentina',
  'francisca', 'fernanda', 'daniela', 'antonia', 'isidora', 'florencia', 'josefa', 'agustina', 'martina', 'emilia',
  'sofia', 'isabella', 'trinidad', 'amanda', 'maite', 'renata', 'colomba', 'julieta', 'emma', 'mia', 'olivia', 'laura',
  'paula', 'andrea', 'claudia', 'patricia', 'veronica', 'gabriela', 'macarena', 'pamela', 'paola', 'carla', 'lorena',
  'marcela', 'alejandra', 'natalia', 'barbara', 'karina', 'karen', 'susana', 'rosa', 'carmen', 'teresa', 'gloria',
  'margarita', 'isabel', 'elena', 'cecilia', 'monica', 'silvia', 'ximena', 'pilar', 'soledad', 'consuelo', 'angelica',
  'luz', 'paz', 'fe', 'mercedes', 'dolores', 'loreto', 'rocio', 'belen', 'ines', 'luisa', 'juana', 'beatriz', 'eliana',
  'gonzalez', 'munoz', 'rojas', 'diaz', 'perez', 'soto', 'contreras', 'silva', 'martinez', 'sepulveda', 'morales',
  'rodriguez', 'lopez', 'fuentes', 'hernandez', 'torres', 'araya', 'flores', 'espinoza', 'valenzuela', 'castillo',
  'tapia', 'reyes', 'gutierrez', 'castro', 'pizarro', 'alvarez', 'vasquez', 'sanchez', 'fernandez', 'ramirez',
  'carrasco', 'gomez', 'cortes', 'herrera', 'nunez', 'jara', 'vergara', 'rivera', 'figueroa', 'riquelme', 'garcia',
  'miranda', 'bravo', 'vera', 'molina', 'vega', 'campos', 'sandoval', 'orellana', 'zuniga', 'olivares', 'alarcon',
]

export const regionalPetNames: string[] = [
  'luna', 'max', 'rocky', 'toby', 'coco', 'kiara', 'lola', 'nala', 'simba', 'bobby', 'canela', 'chispa', 'pelusa',
  'manchas', 'negro', 'negrita', 'cholito', 'chocolate', 'bruno', 'zeus', 'thor', 'tobias', 'pancho', 'firulais',
  'chester', 'milo', 'oliver', 'bella', 'daisy', 'charlie', 'jack', 'lucky', 'princesa', 'reina', 'maya', 'mora',
  'mia', 'kira', 'sasha', 'tom', 'garfield', 'michi', 'mishi', 'pelusita', 'copito', 'nieve', 'osito', 'peluchin',
  'campeon', 'duque', 'conde', 'rex', 'lassie', 'pluto', 'scooby', 'benji', 'tango', 'cachupin', 'galleta', 'pipo',
  'pepe', 'pepa', 'kika', 'tita', 'chiquita', 'flaco', 'gordo', 'gordita', 'chico', 'chica', 'bigote', 'colita',
  'tigre', 'leon', 'lobo', 'oso', 'pantera', 'canelita', 'mango', 'kiwi', 'chirimoya', 'lucuma', 'mani', 'poroto',
]

export const regionalVocabulary: string[] = [
  // family and affection
  'mama', 'papa', 'mami', 'papi', 'abuela', 'abuelo', 'tata', 'tita', 'nana', 'tio', 'tia', 'primo', 'prima',
  'hermano', 'hermana', 'hijo', 'hija', 'familia', 'amor', 'amorcito', 'mivida', 'corazon', 'carino',
  'bebe', 'guagua', 'regalona', 'regalon', 'gordi', 'flaca', 'pololo', 'polola', 'esposa', 'esposo', 'casa', 'hogar',
  // Christmas and the site itself
  'navidad', 'feliz', 'feliznavidad', 'pascua', 'viejito', 'viejitopascuero', 'pascuero', 'regalo', 'regalos', 'arbol',
  'pesebre', 'estrella', 'reno', 'renos', 'trineo', 'nieve', 'campana', 'villancico', 'pandulce', 'colademono',
  'lista', 'listanavidena', 'deseo', 'deseos', 'nochebuena', 'anonuevo', 'diciembre', 'enero',
  // Chilean words
  'chile', 'chileno', 'chilena', 'cachai', 'weon', 'weona', 'huevon', 'po', 'bacan', 'fome', 'pega', 'luca', 'lucas',
  'carrete', 'pololeo', 'once', 'completo', 'empanada', 'empanadas', 'sopaipilla', 'cazuela', 'pastel', 'choclo',
  'humitas', 'asado', 'terremoto', 'pisco', 'piscola', 'mote', 'huesillo', 'manjar', 'kuchen', 'chorrillana',
  'palta', 'marraqueta', 'hallulla', 'cueca', 'huaso', 'rodeo', 'dieciocho', 'fonda', 'ramada', 'copihue', 'condor',
  'cordillera', 'mar', 'playa', 'sur', 'norte', 'campo', 'volcan', 'lago', 'rio', 'bosque', 'desierto', 'pampa',
  // places
  'santiago', 'valparaiso', 'vina', 'vinadelmar', 'concepcion', 'temuco', 'valdivia', 'osorno', 'puertomontt',
  'chiloe', 'castro', 'puntaarenas', 'antofagasta', 'iquique', 'arica', 'calama', 'copiapo', 'laserena', 'coquimbo',
  'rancagua', 'talca', 'chillan', 'curico', 'linares', 'losangeles', 'maipu', 'puentealto', 'nunoa', 'providencia',
  'lascondes', 'vitacura', 'lareina', 'penalolen', 'florida', 'pudahuel', 'quilicura', 'renca', 'recoleta',
  'madrid', 'barcelona', 'buenosaires', 'lima', 'mexico', 'bogota', 'quito', 'caracas', 'montevideo', 'lapaz',
  // football
  'colocolo', 'colo', 'albo', 'cacique', 'universidad', 'lau', 'udechile', 'chuncho', 'bulla', 'catolica', 'cruzados',
  'wanderers', 'everton', 'cobreloa', 'palestino', 'huachipato', 'ohiggins', 'audax', 'union', 'nublense', 'laroja',
  'alexis', 'vidal', 'bravo', 'zamorano', 'salas', 'elias', 'figueroa', 'messi', 'cristiano', 'ronaldo', 'neymar',
  'realmadrid', 'barca', 'boca', 'river', 'futbol', 'gol', 'campeon', 'campeones', 'mundial', 'copa', 'copaamerica',
  // common Spanish words
  'hola', 'chao', 'gracias', 'clave', 'contrasena', 'secreto', 'secreta', 'segura', 'seguro', 'acceso', 'entrar',
  'usuario', 'admin', 'administrador', 'sesion', 'correo', 'cuenta', 'nueva', 'nuevo', 'cambiar', 'prueba', 'test',
  'sol', 'luna', 'cielo', 'tierra', 'fuego', 'agua', 'viento', 'nube', 'lluvia', 'flor', 'rosa', 'gato', 'perro',
  'pato', 'raton', 'caballo', 'pajaro', 'paloma', 'aguila', 'tigre', 'dragon', 'angel', 'diablo', 'dios', 'jesus',
  'cristo', 'virgen', 'iglesia', 'fe', 'paz', 'vida', 'muerte', 'suerte', 'libertad', 'verdad', 'feliz', 'alegria',
  'rojo', 'azul', 'verde', 'negro', 'blanco', 'amarillo', 'morado', 'rosado', 'naranja', 'dorado', 'plateado',
  'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'cien', 'mil',
  'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'febrero', 'marzo', 'abril', 'mayo',
  'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'verano', 'invierno', 'otono', 'primavera',
  'chocolate', 'cafe', 'te', 'pan', 'queso', 'leche', 'manzana', 'platano', 'frutilla', 'cereza', 'limon', 'miel',
  'pizza', 'sushi', 'pollo', 'carne', 'pescado', 'arroz', 'fideos', 'tallarines', 'helado', 'torta', 'galleta',
]
