// Fills the app with demo posts so you can try it out.
//
//   npm run seed          creates the demo posts (the server must be running)
//   npm run seed:clear    deletes the demo posts again
//
// Posts are created through the app's own API, exactly like a real user would,
// so photos are processed and the AI search indexes them. Photos are downloaded
// once from Wikimedia Commons (openly licensed) and cached in .seed-cache/.
// The private manage links of the demo posts are saved to .seed-links.json.
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.SEED_URL || `http://localhost:${process.env.PORT || 3000}`;
const CACHE_DIR = path.join(ROOT, '.seed-cache');
const LINKS_FILE = path.join(ROOT, '.seed-links.json');
const UA = { 'User-Agent': 'izgubeno-najdeno-seed/1.0 (school project demo data)' };

// ---- Demo data -----------------------------------------------------------------
// `photos` are Wikimedia Commons file names. `daysAgo` sets the lost/found date.
// Several lost posts have a matching found post, so "possible matches" has something to show.
// Places must match the names in server/config.js.

const POSTS = [
  // Umbrella: same umbrella photographed closed (lost) and open (found)
  {
    key: 'umbrella-lost',
    kind: 'lost',
    title: 'Мал чадор на преклопување со шарени капки',
    category: 'other',
    description: 'Бел чадор со црвени, сини и жолти капки. Има црна врвка за рака.',
    place: 'Кантина',
    locationDetails: 'Мислам дека го оставив на закачалките до влезот',
    daysAgo: 2,
    contactName: 'Елена, II-4',
    contactEmail: 'elena.demo@example.com',
    photos: ['Folding umbrella 01.jpg'],
  },
  {
    key: 'umbrella-found',
    kind: 'found',
    title: 'Чадор со шара од капки',
    category: 'other',
    description: 'Некој го оставил отворен да се суши до вратата на кантината.',
    place: 'Кантина',
    daysAgo: 1,
    whereabouts: 'На рецепција',
    contactName: 'Г-дин Петровски (рецепција)',
    contactPhone: '02 312 4567',
    photos: ['Folding umbrella 02.jpg'],
  },

  // Earbuds: two different photos of white earbud cases
  {
    key: 'earbuds-lost',
    kind: 'lost',
    title: 'Бели AirPods во кутијата за полнење',
    category: 'electronics',
    description: 'Безжични слушалки AirPods со бела кутија за полнење. На капакот има мала гребнатинка.',
    place: 'Библиотека',
    locationDetails: 'Масите за учење на вториот кат',
    daysAgo: 3,
    contactName: 'Стефан',
    contactOther: 'Instagram: @stefan.demo',
    photos: ['Fifth-generation AirPods in their charging case.jpg'],
  },
  {
    key: 'earbuds-found',
    kind: 'found',
    title: 'Кутија од безжични слушалки',
    category: 'electronics',
    description: 'Бела кутија од слушалки, најдена под клупа после последниот час.',
    place: 'Информатички кабинет',
    room: '12',
    daysAgo: 2,
    whereabouts: 'Кај мене, во III-1 сум',
    contactName: 'Ива',
    verificationQuestion: 'Што има изгребано на кутијата?',
    photos: ['Simsiz quloqchin.jpg'],
  },

  // Keys: lost post has no photo
  {
    key: 'keys-lost',
    kind: 'lost',
    title: 'Клучеви од дома со сина етикета',
    category: 'keys',
    description: 'Три сребрени клучеви на алка, со сина пластична етикета на која пишува „Safe Driving“.',
    place: 'Главна зграда',
    room: '204',
    daysAgo: 1,
    contactName: 'Никола',
    contactPhone: '070 111 222',
  },
  {
    key: 'keys-found',
    kind: 'found',
    title: 'Клучеви со сина етикета',
    category: 'keys',
    description: 'Најдени три клучеви на подот во училница 204, после часот по математика.',
    place: 'Главна зграда',
    room: '204',
    daysAgo: 1,
    whereabouts: 'Кај дежурниот наставник',
    contactName: 'Марија',
    verificationQuestion: 'Што пишува на етикетата?',
    photos: ['Car Keys.jpg'],
  },

  // Calculator: lost post has no photo
  {
    key: 'calc-lost',
    kind: 'lost',
    title: 'Научен калкулатор',
    category: 'electronics',
    description: 'Сив научен калкулатор, одзади е напишано моето име со маркер.',
    place: 'Лабораторија',
    room: '3',
    daysAgo: 4,
    contactName: 'Лука',
    contactEmail: 'luka.demo@example.com',
  },
  {
    key: 'calc-found',
    kind: 'found',
    title: 'Калкулатор оставен во лабораторијата',
    category: 'electronics',
    description: 'Најден на прозорецот во кабинетот по хемија.',
    place: 'Лабораторија',
    room: '3',
    daysAgo: 3,
    whereabouts: 'Кај наставничката по хемија',
    contactName: 'Миа',
    verificationQuestion: 'Кое име пишува одзади?',
    photos: ['Sharp Scientific Calculator.jpg'],
  },

  // Backpack: lost post has no photo
  {
    key: 'backpack-lost',
    kind: 'lost',
    title: 'Сино-црн планинарски ранец',
    category: 'bags',
    description: 'Голем ранец од 50 литри, сино-црн. Внатре ми е облеката за физичко.',
    place: 'Сала за физичко',
    locationDetails: 'Соблекувалните',
    daysAgo: 2,
    contactName: 'Даниел',
    contactEmail: 'daniel.demo@example.com',
  },
  {
    key: 'backpack-found',
    kind: 'found',
    title: 'Син ранец',
    category: 'bags',
    description: 'Голем сино-црн ранец оставен во салата. Внатре има облека за физичко.',
    place: 'Сала за физичко',
    daysAgo: 1,
    whereabouts: 'Во кабинетот на наставникот по физичко',
    contactName: 'Ана',
    verificationQuestion: 'Што има во предниот џеб?',
    photos: ['Plecak Hiker 50 L HiMountain.jpg'],
  },

  // Water bottle
  {
    key: 'bottle-lost',
    kind: 'lost',
    title: 'Сребрено метално шише за вода',
    category: 'bottles',
    description: 'Шише од нерѓосувачки челик со црн капак и мал карабинер.',
    place: 'Сала за физичко',
    daysAgo: 5,
    contactName: 'Петар',
    contactOther: 'Најди ме во I-2',
    photos: ['Metal water bottle.jpg'],
  },
  {
    key: 'bottle-found',
    kind: 'found',
    title: 'Две метални шишиња',
    category: 'bottles',
    description: 'Едно сребрено и едно сино, оставени на клупата после тренингот по кошарка.',
    place: 'Сала за физичко',
    daysAgo: 4,
    whereabouts: 'Во кутијата за изгубени предмети во салата',
    contactName: 'Тренер Трајковски',
    photos: ['Metal Water Bottles.jpeg'],
  },

  // Headphones: this pair is already resolved
  {
    key: 'headphones-lost',
    kind: 'lost',
    title: 'Црни слушалки преку уши',
    category: 'electronics',
    description: 'Црни слушалки со кабел, левата перничка малку се одлепува.',
    place: 'Библиотека',
    daysAgo: 9,
    contactName: 'Сара',
    contactEmail: 'sara.demo@example.com',
    photos: ['Headphones 1.jpg'],
    status: 'resolved',
    note: 'Ги зедов од библиотекарката. Благодарам!',
  },
  {
    key: 'headphones-found',
    kind: 'found',
    title: 'Слушалки',
    category: 'electronics',
    description: 'Црни слушалки оставени кај компјутерите.',
    place: 'Библиотека',
    daysAgo: 8,
    whereabouts: 'Кај библиотекарката',
    contactName: 'Библиотека',
    photos: ['Headphones on white background.jpg'],
    status: 'resolved',
    note: 'Ги зеде Сара од IV-1.',
  },

  // Standalone found items
  {
    key: 'glasses-found',
    kind: 'found',
    title: 'Очила со темна рамка',
    category: 'accessories',
    description: 'Очила за вид со темнокафеава рамка, без футрола.',
    place: 'Главна зграда',
    room: '108',
    daysAgo: 2,
    whereabouts: 'Кај класната во 108',
    contactName: 'Теодора',
    photos: ['2023 Okulary korekcyjne.jpg'],
  },
  {
    key: 'jacket-found',
    kind: 'found',
    title: 'Светлосина џинс јакна',
    category: 'clothing',
    description: 'Џинс јакна закачена на оградата после одморот.',
    place: 'Училишен двор',
    daysAgo: 3,
    whereabouts: 'На рецепција',
    contactName: 'Рецепција',
    verificationQuestion: 'Што има во левиот џеб?',
    photos: ['Jean jacket.jpg'],
  },
  {
    key: 'wallet-found',
    kind: 'found',
    title: 'Црн кожен паричник',
    category: 'wallets',
    description: 'Црн паричник со малку пари и картички внатре. Не барав низ него.',
    place: 'Кантина',
    daysAgo: 1,
    whereabouts: 'Предаден во секретаријатот',
    contactName: 'Бојан',
    verificationQuestion: 'Чие име пишува на картичките внатре?',
    photos: ['Leather wallets 06.JPG'],
  },
  {
    key: 'ball-found',
    kind: 'found',
    title: 'Фудбалска топка',
    category: 'sports',
    description: 'Класична црно-бела топка, некој ја оставил зад голот.',
    place: 'Училишен двор',
    daysAgo: 6,
    whereabouts: 'Во магацинот за спортска опрема',
    contactName: 'Тренер Трајковски',
    photos: ['Football Pallo valmiina-cropped.jpg'],
  },
  {
    key: 'scarf-found',
    kind: 'found',
    title: 'Црвен плетен шал',
    category: 'clothing',
    description: 'Темноцрвен рачно плетен шал со мало помпонче.',
    place: 'Ходник',
    locationDetails: 'Вториот кат, до скалите',
    daysAgo: 7,
    whereabouts: 'На рецепција',
    contactName: 'Рецепција',
    photos: ['Small Homemade Knitted Scarf - DPLA - fcde1f6bb3c41863d0b2f99f6d5379b3 (page 1).jpg'],
  },
  {
    key: 'lunchbox-found',
    kind: 'found',
    title: 'Сина кутија за ужина',
    category: 'bottles',
    description: 'Сина пластична кутија за ужина, внатре уште имаше јаболка.',
    place: 'Кантина',
    daysAgo: 0,
    whereabouts: 'Во фрижидерот во кантината',
    contactName: 'Вработени во кантината',
    photos: ['Box-veggies-and-two-apples.jpg'],
  },
  {
    key: 'id-found',
    kind: 'found',
    title: 'Ученичка легитимација',
    category: 'cards',
    description: 'Легитимација на ученик од прва година. Името не го пишувам тука заради приватност.',
    place: 'Зграда Б',
    daysAgo: 1,
    whereabouts: 'Во секретаријатот',
    contactName: 'Секретаријат',
    verificationQuestion: 'Како се викаш и од која паралелка си?',
  },

  // Standalone lost items
  {
    key: 'hoodie-lost',
    kind: 'lost',
    title: 'Црн дуксер со пламени',
    category: 'clothing',
    description: 'Црн дуксер, големина M, напред има сиви пламени.',
    place: 'Сала за физичко',
    locationDetails: 'Соблекувалните, на клупата до прозорецот',
    daysAgo: 3,
    contactName: 'Филип',
    contactOther: 'Discord: filip_demo',
    photos: ['Hoodie m7agar.jpg'],
  },
  {
    key: 'pencilcase-lost',
    kind: 'lost',
    title: 'Пернарка со шарени точки',
    category: 'supplies',
    description: 'Сива пернарка од филц со шарени точки. Внатре ми е шестарот и боиците.',
    place: 'Главна зграда',
    room: '305',
    daysAgo: 2,
    contactName: 'Мила',
    contactEmail: 'mila.demo@example.com',
    photos: ['Pencil case (9416141198).jpg'],
  },
  {
    key: 'watch-lost',
    kind: 'lost',
    title: 'Дигитален часовник Casio',
    category: 'accessories',
    description: 'Црн дигитален часовник Casio со гумена каишка. Го симнав на часот по физичко.',
    place: 'Сала за физичко',
    daysAgo: 4,
    contactName: 'Марко',
    contactPhone: '071 333 444',
    photos: ['Counterfeit Casio F-91W digital watch.jpg'],
  },
  {
    key: 'notebook-lost',
    kind: 'lost',
    title: 'Жолта тетратка со спирала',
    category: 'books',
    description: 'Мала жолта А7 тетратка со сите зборови за англиски. Ве молам!',
    place: 'Библиотека',
    daysAgo: 5,
    contactName: 'Јована',
    photos: ['Newone - Grand spiral notebook A7.jpg'],
  },
  {
    key: 'phone-lost',
    kind: 'lost',
    title: 'Црн мобилен телефон',
    category: 'electronics',
    description: 'Црн телефон во проѕирна маска, на заклучениот екран има часовник. Го изгубив меѓу часовите.',
    place: 'Ходник',
    locationDetails: 'Меѓу училница 201 и скалите',
    daysAgo: 0,
    contactName: 'Александар',
    contactEmail: 'aleksandar.demo@example.com',
    photos: ['Smartphone display screen.jpg'],
  },
  {
    key: 'keychain-lost',
    kind: 'lost',
    title: 'Привезок Хари Потер',
    category: 'keys',
    description: 'Метален привезок со грбот на Хогвортс. Многу ми значи.',
    place: 'Училишен двор',
    daysAgo: 6,
    contactName: 'Ива',
    photos: ['Hogwarts crest keychain.jpg'],
  },
  {
    key: 'cap-lost',
    kind: 'lost',
    title: 'Сино качкетче',
    category: 'clothing',
    description: 'Обично темносино качкетче.',
    place: 'Училишен двор',
    daysAgo: 12,
    contactName: 'Виктор',
    status: 'closed',
    note: 'Го најдов дома во другата торба.',
  },
];

// Messages people sent to posters. `to` is a post key.
const RESPONSES = [
  {
    to: 'umbrella-found',
    name: 'Елена',
    contact: 'elena.demo@example.com',
    message: 'Мислам дека ова е мојот чадор! Го изгубив во кантината во понеделник.',
  },
  {
    to: 'earbuds-found',
    name: 'Стефан',
    contact: 'Instagram @stefan.demo',
    message: 'Ова личи на моите AirPods, тој ден бев во библиотеката и во информатичкиот кабинет.',
    verificationAnswer: 'Мала гребнатинка на капакот, до шарката',
  },
  {
    to: 'wallet-found',
    name: 'Кристијан',
    contact: '075 555 666',
    message: 'Го изгубив црниот паричник за време на ужината, може ли да дојдам во секретаријатот да проверам?',
    verificationAnswer: 'Кристијан Стојановски, картичката за автобус и легитимацијата',
  },
  {
    to: 'notebook-lost',
    name: 'Наставничката Ристова',
    contact: 'Во кабинетот по англиски, училница 110',
    message: 'Ми донесоа жолта тетратка после часот. Дојди да видиш дали е твоја.',
  },
];

// ---- Helpers -------------------------------------------------------------------

async function api(method, url, { json, form, token } = {}) {
  const headers = {};
  if (token) headers['x-manage-token'] = token;
  let body = form;
  if (json) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(json);
  }
  const res = await fetch(BASE + url, { method, headers, body });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${url} failed (${res.status}): ${data?.error ?? 'unknown error'}`);
  return data;
}

const daysAgo = (n) => {
  const d = new Date(Date.now() - n * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const cacheName = (title) => title.replace(/[^\w.-]+/g, '_').replace(/\.(jpe?g|png)$/i, '') + '.jpg';

/** Downloads every photo once (1024px wide) into .seed-cache/. */
async function downloadPhotos() {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const titles = [...new Set(POSTS.flatMap((p) => p.photos ?? []))];
  const missing = [];
  for (const t of titles) {
    try {
      await fs.access(path.join(CACHE_DIR, cacheName(t)));
    } catch {
      missing.push(t);
    }
  }
  if (!missing.length) return;
  console.log(`Downloading ${missing.length} demo photos from Wikimedia Commons...`);
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url&iiurlwidth=1024&format=json&titles=' +
    encodeURIComponent(missing.map((t) => `File:${t}`).join('|'));
  const json = await (await fetch(url, { headers: UA })).json();
  const pages = Object.values(json.query?.pages ?? {});
  // The API normalizes titles (e.g. underscores), so map them back.
  const normalized = Object.fromEntries((json.query?.normalized ?? []).map((n) => [n.to, n.from]));
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const original = (normalized[page.title] ?? page.title).replace(/^File:/, '');
    if (!info) {
      console.warn(`  ! photo not found on Commons: ${original}`);
      continue;
    }
    // Wikimedia sometimes refuses quick repeated downloads, so wait and retry.
    let res;
    for (let attempt = 1; attempt <= 4; attempt++) {
      res = await fetch(info.thumburl ?? info.url, { headers: UA }).catch(() => null);
      if (res?.ok) break;
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
    if (!res?.ok) {
      console.warn(`  ! could not download ${original} (${res?.status ?? 'network error'}). Run "npm run seed" again later to add it.`);
      continue;
    }
    await fs.writeFile(path.join(CACHE_DIR, cacheName(original)), Buffer.from(await res.arrayBuffer()));
    console.log(`  ✓ ${original}`);
    await new Promise((r) => setTimeout(r, 300));
  }
}

async function readPhotos(post) {
  const blobs = [];
  for (const photo of post.photos ?? []) {
    try {
      const buf = await fs.readFile(path.join(CACHE_DIR, cacheName(photo)));
      blobs.push([new Blob([buf], { type: 'image/jpeg' }), cacheName(photo)]);
    } catch {
      // not downloaded
    }
  }
  return blobs;
}

/** Second run: adds photos that failed to download the first time. */
async function addMissingPhotos(links) {
  await downloadPhotos();
  let fixed = 0;
  for (const p of POSTS) {
    if (!p.photos?.length) continue;
    const saved = links.posts.find((s) => s.key === p.key) ?? links.posts.find((s) => s.title === p.title);
    if (!saved) continue;
    let current;
    try {
      current = (await api('GET', `/api/posts/${saved.id}`)).post;
    } catch {
      continue; // deleted
    }
    if (current.images.length) continue;
    const blobs = await readPhotos(p);
    if (!blobs.length) continue;
    const form = new FormData();
    for (const [blob, name] of blobs) form.append('images', blob, name);
    await api('POST', `/api/posts/${saved.id}/images`, { token: saved.token, form });
    console.log(`  ✓ added photo to #${saved.id} ${current.title}`);
    fixed++;
  }
  console.log(fixed ? `Added missing photos to ${fixed} post(s).` : 'Demo posts already exist and have all their photos. Run "npm run seed:clear" to start over.');
}

async function readLinks() {
  try {
    return JSON.parse(await fs.readFile(LINKS_FILE, 'utf8'));
  } catch {
    return null;
  }
}

// ---- Commands ------------------------------------------------------------------

async function clear() {
  const links = await readLinks();
  if (!links) {
    console.log('No demo posts to delete (.seed-links.json not found).');
    return;
  }
  let deleted = 0;
  for (const p of links.posts) {
    try {
      await api('DELETE', `/api/posts/${p.id}`, { token: p.token });
      deleted++;
    } catch (err) {
      if (!String(err.message).includes('(404)')) console.warn(`  ! post ${p.id}: ${err.message}`);
    }
  }
  await fs.rm(LINKS_FILE, { force: true });
  console.log(`Deleted ${deleted} demo post(s).`);
}

async function seed() {
  const existing = await readLinks();
  if (existing) {
    await addMissingPhotos(existing);
    return;
  }

  await downloadPhotos();

  console.log(`\nCreating ${POSTS.length} demo posts on ${BASE} ...`);
  const created = {};
  for (const p of POSTS) {
    const form = new FormData();
    const fields = {
      kind: p.kind,
      title: p.title,
      description: p.description ?? '',
      category: p.category,
      place: p.place ?? '',
      room: p.room ?? '',
      locationDetails: p.locationDetails ?? '',
      happenedOn: daysAgo(p.daysAgo ?? 0),
      whereabouts: p.whereabouts ?? '',
      contactName: p.contactName,
      contactEmail: p.contactEmail ?? '',
      contactPhone: p.contactPhone ?? '',
      contactOther: p.contactOther ?? '',
      verificationQuestion: p.verificationQuestion ?? '',
    };
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    const blobs = await readPhotos(p);
    for (const [blob, name] of blobs) form.append('images', blob, name);
    if (blobs.length < (p.photos?.length ?? 0)) console.warn(`  ! photo missing for "${p.title}", creating it without one`);
    const { post, manageToken } = await api('POST', '/api/posts', { form });
    if (p.status) await api('POST', `/api/posts/${post.id}/status`, { token: manageToken, json: { status: p.status, note: p.note ?? '' } });
    created[p.key] = { key: p.key, id: post.id, token: manageToken, title: post.title, kind: post.kind };
    console.log(`  ✓ #${post.id} ${p.kind.padEnd(5)} ${post.title}${p.status ? ` (${p.status})` : ''}`);
  }

  for (const r of RESPONSES) {
    const { to, ...body } = r;
    await api('POST', `/api/posts/${created[to].id}/responses`, { json: { verificationAnswer: '', ...body } });
  }
  console.log(`  ✓ ${RESPONSES.length} messages`);

  const posts = Object.values(created).map((c) => ({
    ...c,
    manageLink: `${BASE.replace(':3000', ':5173')}/posts/${c.id}/manage?token=${c.token}`,
  }));
  await fs.writeFile(LINKS_FILE, JSON.stringify({ createdAt: new Date().toISOString(), posts }, null, 2));

  const sample = posts.find((p) => p.key === 'umbrella-found');
  console.log(`
Done! Open http://localhost:5173 to see the posts.

Private manage links for every demo post are in .seed-links.json.
Try this one, it already has a message waiting:
  ${sample?.manageLink}

Things to try in the search:
  - type "бели слушалки" or "клучеви со сина етикета"
  - type "black backpack" (English works too)
  - upload a photo of a backpack, bottle or umbrella
  - pick "Главна зграда" and room "204"
`);
}

try {
  await fetch(`${BASE}/api/meta`);
} catch {
  console.error(`Can't reach the app at ${BASE}. Start it first with "npm run dev", then run this again.`);
  process.exit(1);
}

if (process.argv.includes('--clear')) await clear();
else await seed();
