-- Runs on every server start. Every statement must be safe to repeat.

CREATE TABLE IF NOT EXISTS posts (
  id                    SERIAL PRIMARY KEY,
  kind                  TEXT NOT NULL CHECK (kind IN ('lost', 'found')),
  title                 TEXT NOT NULL,
  description           TEXT NOT NULL DEFAULT '',
  category              TEXT NOT NULL DEFAULT 'other',
  place                 TEXT NOT NULL DEFAULT '',
  room                  TEXT NOT NULL DEFAULT '',
  location_details      TEXT NOT NULL DEFAULT '',
  happened_on           DATE,
  -- Found items: where the item is now (e.g. "with me", "at the reception desk")
  whereabouts           TEXT NOT NULL DEFAULT '',
  contact_name          TEXT NOT NULL,
  contact_email         TEXT NOT NULL DEFAULT '',
  contact_phone         TEXT NOT NULL DEFAULT '',
  contact_other         TEXT NOT NULL DEFAULT '',
  -- Found items: a question only the real owner can answer
  verification_question TEXT NOT NULL DEFAULT '',
  -- open: still looking. resolved: item got back to its owner. closed: gave up / no longer relevant
  status                TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'closed')),
  resolution_note       TEXT NOT NULL DEFAULT '',
  resolved_at           TIMESTAMPTZ,
  -- sha256 of the secret link the poster uses to manage the post (no accounts needed)
  manage_token_hash     TEXT NOT NULL,
  -- CLIP embedding of "title. category. description"
  text_embedding        REAL[],
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS posts_listing_idx ON posts (status, kind, created_at DESC);

-- Which text model produced text_embedding. When the model changes, posts are re-indexed.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS text_model TEXT;

-- Places used to be stored in English. Rename them to the Macedonian names in config.js.
UPDATE posts SET place = m.mk
FROM (VALUES
  ('Main building', 'Главна зграда'),
  ('Building B', 'Зграда Б'),
  ('Gym', 'Сала за физичко'),
  ('Library', 'Библиотека'),
  ('Cafeteria', 'Кантина'),
  ('Computer lab', 'Информатички кабинет'),
  ('Science lab', 'Лабораторија'),
  ('Hallway', 'Ходник'),
  ('Restrooms', 'Тоалети'),
  ('Schoolyard', 'Училишен двор'),
  ('Parking lot', 'Паркинг'),
  ('Other', 'Друго')
) AS m(en, mk)
WHERE posts.place = m.en;

CREATE TABLE IF NOT EXISTS post_images (
  id         SERIAL PRIMARY KEY,
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  filename   TEXT NOT NULL,
  position   INTEGER NOT NULL DEFAULT 0,
  -- CLIP embedding of the photo
  embedding  REAL[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS post_images_post_idx ON post_images (post_id, position);

-- Messages people send to the poster ("I think this is mine", "I found it")
CREATE TABLE IF NOT EXISTS responses (
  id                  SERIAL PRIMARY KEY,
  post_id             INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  contact             TEXT NOT NULL,
  message             TEXT NOT NULL,
  verification_answer TEXT NOT NULL DEFAULT '',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS responses_post_idx ON responses (post_id, created_at DESC);

-- Match alerts: the poster gets an email when a new post looks like theirs.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS alerts_enabled BOOLEAN NOT NULL DEFAULT true;
-- Secret for the "stop these emails" link. The manage token can't be used, it is only stored hashed.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS alerts_token UUID NOT NULL DEFAULT gen_random_uuid();

-- Alerts already sent, so nobody hears about the same post twice
CREATE TABLE IF NOT EXISTS match_alerts (
  post_id  INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE, -- the post whose poster was emailed
  match_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE, -- the post they were told about
  score    REAL NOT NULL,
  sent_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, match_id)
);

-- Settings changed from the admin panel (categories, places, announcement).
-- A missing key means "use the default from config.js".
CREATE TABLE IF NOT EXISTS settings (
    key                  TEXT PRIMARY KEY,
    value                JSONB NOT NULL,
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
