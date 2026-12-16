/* ============================================================================
   CONTENIDO: cómo se hace cada letra y qué palabras salen en el juego.
   Las descripciones siguen el abecedario manual de la Lengua de Señas Mexicana
   (Manos con voz, Libre Acceso / CONAPRED; Glosario universitario de LSM, UdeG).
   ========================================================================== */
const ALPHABET = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'Ñ', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];

const LETTER_INFO = {
  A: { how: 'Puño cerrado con las uñas a la vista y el pulgar estirado hacia un lado.', palm: 'Palma al frente' },
  B: { how: 'Los cuatro dedos estirados y juntos; el pulgar doblado sobre la palma.', palm: 'Palma al frente' },
  C: { how: 'Dedos juntos y curvos; el pulgar también curvo, formando una C.', palm: 'Palma hacia un lado' },
  D: { how: 'Índice estirado hacia arriba; los otros tres dedos se curvan hasta tocar la punta del pulgar.', palm: 'Palma al frente' },
  E: { how: 'Todos los dedos doblados, mostrando las uñas; el pulgar queda recogido.', palm: 'Palma al frente' },
  F: { how: 'Mano abierta con los dedos juntos; dobla el índice hasta que toque la yema del pulgar.', palm: 'Palma hacia un lado' },
  G: { how: 'Puño con el índice y el pulgar estirados; el índice apunta hacia un lado.', palm: 'La palma mira hacia ti' },
  H: { how: 'Índice y medio estirados y juntos apuntando hacia un lado; el pulgar hacia arriba.', palm: 'La palma mira hacia ti' },
  I: { how: 'Puño cerrado con el meñique estirado hacia arriba.', palm: 'Palma hacia un lado' },
  J: { how: 'Haz la I y dibuja una J en el aire con el meñique.', palm: 'Palma hacia un lado', move: 'Dibuja una J' },
  K: { how: 'Índice arriba, medio al frente y la yema del pulgar entre los dos.', palm: '', move: 'Sube la muñeca' },
  L: { how: 'Índice hacia arriba y pulgar hacia un lado, formando una L.', palm: 'Palma al frente' },
  M: { how: 'Índice, medio y anular estirados y juntos apuntando hacia abajo, sobre el pulgar.', palm: 'Palma hacia abajo' },
  N: { how: 'Índice y medio estirados y juntos apuntando hacia abajo, sobre el pulgar.', palm: 'Palma hacia abajo' },
  'Ñ': { how: 'Haz la N y mueve la muñeca de un lado a otro.', palm: 'Palma hacia abajo', move: 'De lado a lado' },
  O: { how: 'Todos los dedos se curvan y se tocan por las puntas con el pulgar, formando una O.', palm: 'Palma hacia un lado' },
  P: { how: 'Índice arriba, medio al frente y la yema del pulgar entre los dos. Sin moverla.', palm: '' },
  Q: { how: 'Índice y pulgar en forma de garra, apuntando hacia abajo.', palm: 'Palma hacia abajo', move: 'De lado a lado' },
  R: { how: 'Índice y medio estirados y cruzados.', palm: 'Palma al frente' },
  S: { how: 'Puño cerrado con el pulgar por delante de los dedos.', palm: 'Palma al frente' },
  T: { how: 'Puño cerrado con el pulgar metido entre el índice y el medio.', palm: 'Palma al frente' },
  U: { how: 'Índice y medio estirados y juntos hacia arriba.', palm: 'Palma al frente' },
  V: { how: 'Índice y medio estirados y separados.', palm: 'Palma al frente' },
  W: { how: 'Índice, medio y anular estirados y separados.', palm: 'Palma al frente' },
  X: { how: 'Índice y pulgar en forma de garra.', palm: 'Palma hacia un lado', move: 'Adelante y atrás' },
  Y: { how: 'Puño con el meñique y el pulgar estirados.', palm: 'La palma mira hacia ti' },
  Z: { how: 'Con el índice estirado, dibuja una Z en el aire.', palm: 'Palma al frente', move: 'Dibuja una Z' },
};
const REPEAT_TIP = 'Letra repetida: desliza la mano hacia un lado.';

/* Fácil: palabras cortas, solo letras sin movimiento y sin letras repetidas seguidas. */
const WORDS_EASY = ('SOL MAR PAN SAL MES DOS UNO TRES AMOR HOLA CASA MESA GATO PATO LUNA FLOR AGUA MANO PIE OSO AVE RÍO ' +
  'MIEL CAFÉ PERA UVA HOY AYER MAMÁ PAPÁ BEBÉ ROSA ROPA VIDA TREN AUTO MOTO BICI FOCA LOBO RANA SAPO VACA TORO NIDO ' +
  'PISO SOPA TACO MOLE ATÚN LIMA NUBE FRÍO DÍA SOFÁ CAMA VASO COPA OLA ISLA LAGO RAMA PELO CARA BOCA DEDO CODO SEIS ' +
  'OCHO ONCE DOCE MIL VER OÍR AMAR REÍR TÍA TÍO PRIMO HILO PATA COLA PICO ALA HUEVO FOCO RADIO BOTE LATA PILA').split(' ');

/* Normal: palabras de 4 a 8 letras con todo el abecedario. */
const WORDS_NORMAL = ('GRACIAS AMIGO AMIGA FAMILIA ESCUELA MÉXICO SEÑAS NIÑO NIÑA MAÑANA JUGAR JUEGO FELIZ QUESO LLAVE PERRO ' +
  'CARRO LIBRO PLAYA TIEMPO CIELO VERDE BLANCO NEGRO ROJO AZUL COMIDA TRABAJO CIUDAD MÚSICA BAILAR CANTAR DORMIR COMER ' +
  'HABLAR PENSAR SENTIR QUERER SABER MUJER HOMBRE ABUELO ABUELA HERMANO MAESTRA DOCTOR TIENDA CALLE PUEBLO MUNDO SUEÑO ' +
  'CORAZÓN SONRISA ABRAZO AYUDA RESPETO LENGUA MANOS SORDO OYENTE VOZ LUZ PAZ ZAPATO KILO TAXI EXAMEN KARATE YOGA KIWI ' +
  'JIRAFA ZORRO QUINCE PEQUEÑO PIÑATA FIESTA REGALO TAMAL POZOLE ELOTE CHILE FRIJOL TORTA SALSA LIMÓN MANGO PAPAYA NOPAL ' +
  'JAMAICA VIAJE CAMINO PUERTA VENTANA COCINA JARDÍN ÁRBOL FRUTA DULCE LECHE HUEVO ARROZ POLLO PESCADO NARANJA MANZANA ' +
  'PLÁTANO FRESA SANDÍA VIERNES SÁBADO DOMINGO LUNES MARTES JUEVES ENERO MARZO ABRIL JUNIO JULIO AGOSTO OTOÑO VERANO ' +
  'LLUVIA VIENTO NIEVE ESTRELLA BOSQUE DESIERTO VOLCÁN ÁGUILA CONEJO CABALLO TORTUGA BALLENA QUETZAL OAXACA AJOLOTE').split(' ');

/* Frases: dos o tres palabras. */
const PHRASES = ['BUENOS DÍAS', 'BUENAS TARDES', 'BUENAS NOCHES', 'MUCHAS GRACIAS', 'POR FAVOR', 'DE NADA', 'HASTA LUEGO',
  'TE QUIERO', 'TE AMO', 'MUCHO GUSTO', 'LO SIENTO', 'CON PERMISO', 'BUEN PROVECHO', 'FELIZ CUMPLE', 'QUÉ TAL',
  'CÓMO ESTÁS', 'ME GUSTA', 'TODO BIEN', 'HOLA AMIGO', 'NOS VEMOS', 'HASTA MAÑANA', 'BUEN DÍA', 'BIEN HECHO',
  'TÚ PUEDES', 'SÍ SE PUEDE', 'VIVA MÉXICO', 'BUENA SUERTE', 'FELIZ DÍA', 'MI FAMILIA', 'MI CASA', 'TE EXTRAÑO',
  'QUÉ PADRE', 'YA CASI', 'UNA MÁS', 'OTRA VEZ', 'MANOS ARRIBA', 'MI NOMBRE ES', 'QUÉ GUSTO', 'CON CALMA', 'A JUGAR'];

const LEVELS = {
  facil: { name: 'Fácil', hint: 'Palabras cortas, solo letras sin movimiento' },
  normal: { name: 'Normal', hint: 'Palabras con todo el abecedario' },
  frases: { name: 'Frases', hint: 'Dos o tres palabras seguidas' },
};

const ACCENTS = { 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U', 'Ü': 'U' };
const baseLetter = (ch) => ACCENTS[ch] || ch;

/* Bolsa de palabras sin repetir hasta agotarla. En Normal, las primeras son más cortas. */
function createWordBag(level, rng) {
  const rand = rng || Math.random;
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const source = level === 'facil' ? WORDS_EASY : level === 'frases' ? PHRASES : WORDS_NORMAL;
  let bag = [], served = 0;
  return {
    next() {
      if (!bag.length) bag = shuffle(source);
      let pick = bag.length - 1;
      if (level === 'normal' && served < 3) {
        const short = bag.findIndex((w) => w.length <= 5);
        if (short >= 0) pick = short;
      }
      served++;
      return bag.splice(pick, 1)[0];
    },
  };
}
