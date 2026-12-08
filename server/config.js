// Default school-specific lists. Once they are saved from the admin panel (/admin),
// the copy in the `settings` table is used instead (see settings.js).
// The ids are stored in the database, the labels are what people see.
export const CATEGORIES = [
  { id: 'electronics', label: 'Електроника', hint: 'телефон, слушалки, полнач, калкулатор' },
  { id: 'bags', label: 'Торби и ранци' },
  { id: 'clothing', label: 'Облека', hint: 'јакна, дуксер, шал, капа' },
  { id: 'bottles', label: 'Шишиња и кутии за ужина' },
  { id: 'books', label: 'Книги и тетратки' },
  { id: 'supplies', label: 'Училишен прибор', hint: 'пернарка, линијар, пенкала' },
  { id: 'keys', label: 'Клучеви' },
  { id: 'cards', label: 'Лични карти и картички', hint: 'ученичка легитимација, картичка за автобус, банкарска картичка' },
  { id: 'wallets', label: 'Паричници и пари' },
  { id: 'accessories', label: 'Накит и додатоци', hint: 'очила, часовник, обетки' },
  { id: 'sports', label: 'Спортска опрема' },
  { id: 'other', label: 'Друго' },
];

// Places are stored in the database as written here. If you rename one,
// also rename it in existing posts (see the UPDATE at the end of schema.sql).
export const OTHER_PLACE = 'Друго';
export const PLACES = [
  'Машински факултет',
  'Технолошко-металуршки факултет',
  'Педагошки факултет',
  'Библиотека',
  'Кантина',
  'Информатички кабинет',
  'Лабораторија',
  'Ходник',
  'Тоалети',
  'Факултетски двор',
  'Паркинг',
  OTHER_PLACE,
];

export const MAX_IMAGES_PER_POST = 4;
export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
