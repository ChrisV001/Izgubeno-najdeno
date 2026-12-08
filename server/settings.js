// Settings the admin panel can change while the site is running.
// They live in the `settings` table. Anything not saved there yet uses the defaults in config.js.

import { query } from './db.js';
import { CATEGORIES, PLACES, OTHER_PLACE } from './config.js';
import { HttpError, text } from './http.js';

const current = {
    categories: CATEGORIES,
    places: PLACES,
    announcement: '',
};

export const getSettings = () => current;
export const categoryIds = () => current.categories.map((c) => c.id);
export const categoryLabel = (id) => current.categories.find((c) => c.id === id)?.label ?? 'Друго';

/** Reads saved settings from the database. Call once at startup, after initDb(). */
export async function loadSettings() {
    const { rows } = await query('SELECT key, value FROM settings');
    for (const { key, value } of rows) {
        if (Object.hasOwn(current, key))
            current[key] = value;
    }
}

// Each validator gets what the admin sent and returns the cleaned value, or throws a 400.
const validators = {
    categories(list) {
        if (!Array.isArray(list) || !list.length)
            throw new HttpError(400, 'Мора да има барем една категорија.');

        const seen = new Set();
        const cleaned = list.map((c) => {
            const id = text(c?.id, 'Код', 30, { required: true }).toLowerCase();
            if (!/^[a-z0-9-]+$/.test(id))
                throw new HttpError(400, `Кодот „${id}“ може да има само мали латински букви, бројки и цртичка.`);

            if (seen.has(id))
                throw new HttpError(400, `Кодот „${id}“ се повторува.`);

            seen.add(id);

            const label = text(c.label, 'Име', 60, { required: true });
            const hint = text(c.hint, 'Примери', 120);
            return hint ? { id, label, hint } : { id, label };
        });
        if (!seen.has('other'))
            throw new HttpError(400, 'Категоријата „other“ (Друго) мора да остане.');
        return cleaned;
    },

    places(list) {
        if (!Array.isArray(list))
            throw new HttpError(400, 'Неважечка листа на места.');

        const names = [...new Set(list.map((p) => text(p, 'Место', 80)).filter(Boolean))];
        // "Друго" is always there, and always last.
        return [...names.filter((p) => p !== OTHER_PLACE), OTHER_PLACE];
    },

    announcement(value) {
        return text(value, 'Известување', 300);
    },
};

/** Validates, saves and applies one setting. Returns the saved value. */
export async function saveSetting(key, raw) {
    if (!Object.hasOwn(validators, key))
        throw new HttpError(404, 'Непозната поставка.');

    const value = validators[key](raw);
    await query(
        `INSERT INTO settings (key, value) VALUES ($1, $2)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [key, JSON.stringify(value)], // stringify, or pg sends JS arrays as Postgres arrays
    );
    current[key] = value;
    return value;
}