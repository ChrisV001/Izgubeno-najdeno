# Izgubeno-Najdeno

A lost and found web app for a school. Students post things they lost or found in a classroom, with photos, a location and a description. Anyone can search the posts with words, a photo, a location, or all three at once. An AI model finds the most similar posts.

The whole interface is in Macedonian (Cyrillic), including server error messages, categories and places. Searches work in Macedonian and in English.

## Features

- **Lost and found posts** with up to 4 photos, a category, the place and classroom, the date, and a description.
- **Found items** can say where the item is now (for example "at the reception desk"). They can also have an **ownership question** that only the real owner can answer, such as "what sticker is on it?".
- **Contact options.** The poster chooses which details to show publicly: email, phone, or something else like Instagram or "find me in class 3-2". Anyone can also send a **message through the site**, which only the poster can read.
- **Status.** Posts are *open*, *resolved* (the item got back to its owner) or *closed* (the poster gave up or found it elsewhere). Resolved posts are hidden from search by default, and the home page counts how many items were returned.
- **No accounts.** Creating a post gives a secret **manage link**. With it the poster can read messages, edit the post, change photos, mark it resolved, or delete it. The browser remembers the link under "My posts".
- **Multi-modal search** (see below).
- **Automatic matching.** Every post page shows the open posts of the opposite kind that look most similar. A lost bottle shows found bottles, and the reverse.
- **Match alerts by email.** When a new post looks like an open post of the opposite kind, the poster of that older post gets an email with a link to the new one. Only strong matches count (score 0.55 or more), at most 5 posters are emailed per post, and nobody hears about the same post twice. Changing a post's text or photos checks for matches again. Posters can switch alerts off in the post form or with the link in every email.

## How the multi-modal search works

The search uses **CLIP**, an open AI model that turns pictures and text into vectors called *embeddings* in the same space. A photo of a blue backpack and the words "син ранец" end up close together. Two models work together:

- **Photos:** the CLIP image model `Xenova/clip-vit-base-patch32`.
- **Text:** the multilingual CLIP text model `aurantium/clip-ViT-B-32-multilingual-v1`. It understands more than 50 languages, including Macedonian and English, and was trained to land in the same space as the image model.

That makes these comparisons possible:

| Query | Compared with | Example |
| --- | --- | --- |
| Photo | Photos of posts | Upload a photo of your headphones and find posts with similar photos |
| Text | Photos of posts | "бели слушалки" finds a post whose photo shows white earbuds |
| Photo | Post descriptions | A photo of a calculator finds a text-only post "Научен калкулатор" |
| Text | Post descriptions | "шише за вода" finds "Сребрено метално шише за вода" |

These AI scores are combined with two simpler signals:

- **Keywords.** These catch names, brands and exact words. Matching tolerates Macedonian word endings, so "ранец" matches "ранецот" and "клуч" matches "клучеви".
- **Location.** Same place and same room count as a match. "Училница 204", "соба 204" and "204" count as equal.

Every result gets a match percentage and the reasons it matched, such as "Фотографиите се слични" or "Иста училница (204)".

The models run **locally inside the Node server**, so there is no API key and no cost. On the first start they download about 900 MB into `.model-cache/`. After that they load in a few seconds, and each photo takes about 0.1 seconds to process. While the models load, the site still works with keyword and location search. If you change the text model, the server re-indexes all posts on its next start.

The ranking code is in `server/ai/ranking.js`. The similarity ranges in it were measured on real photos.

## Running it

You need Node 22.18+ or 24.12+ and PostgreSQL.

1. Copy `.env.example` to `.env` and put your Postgres password in `DATABASE_URL`.
2. Install the dependencies:

   ```sh
   npm install
   npm --prefix client install
   ```

3. Start the dev servers. The API runs on port 3000 and Vite runs on port 5173.

   ```sh
   npm run dev
   ```

   On start, the server creates the database if it doesn't exist, creates the tables, and starts loading the AI model in the background.

For production, run `npm run build` and then `npm start`. Express then serves the built Vue app.

## Demo data

While the app is running, open a second terminal and run:

```sh
npm run seed
```

This creates 28 demo posts with photos, 4 messages, 2 returned items and 1 closed post. Several lost posts have a matching found post, so the "possible matches" lists have something to show. Some posts are in Macedonian, and some have no photo, to show keyword and text-to-photo search. The photos are downloaded once from Wikimedia Commons into `.seed-cache/`.

The private manage links of all demo posts are saved in `.seed-links.json`. If a photo failed to download, run `npm run seed` again to add it. To delete all demo posts, run:

```sh
npm run seed:clear
```

## Settings

Set these in `.env`. All of them are optional.

| Variable | Default | What it does |
| --- | --- | --- |
| `CLIP_MODEL` | `Xenova/clip-vit-base-patch32` | Which CLIP image model to use |
| `CLIP_TEXT_MODEL` | `aurantium/clip-ViT-B-32-multilingual-v1` | Which text model to use. It must match the image model |
| `CLIP_DTYPE` | `fp32` | Use `q8` for models about 4 times smaller and slightly less accurate |
| `MODEL_CACHE_DIR` | `.model-cache` | Where the model is stored |
| `DISABLE_AI` | unset | Set to `1` to use only keyword and location search |
| `UPLOAD_DIR` | `uploads` | Where photos are stored |
| `PUBLIC_URL` | `http://localhost:3000` | The site's address, used for links in emails |
| `SMTP_URL` | unset | SMTP server for match alert emails, e.g. `smtps://USER:PASSWORD@smtp-relay.brevo.com:465`. Without it, emails are only printed in the server console |
| `MAIL_FROM` | `Изгубено-Најдено <no-reply@localhost>` | Sender of the emails. Use an address your SMTP provider has verified |

The categories and the list of places (buildings, gym, library and so on) are in `server/config.js`. Change them to match your school. Place names are stored in each post, so if you rename a place, also rename it in existing posts.

## Project layout

```
server/
  index.js          Express app, startup
  db.js, schema.sql Postgres connection and tables (created automatically)
  config.js         categories and places
  images.js         photo upload: resized, converted to WebP, location metadata removed
  posts.js          database queries for posts
  alerts.js         match alert emails
  mail.js           sends email over SMTP (or logs it)
  routes/posts.js   create, read, edit, messages, status, matches
  routes/alerts.js  "stop these emails" link
  routes/search.js  multi-modal search endpoint
  ai/clip.js        loads CLIP and creates embeddings
  ai/indexer.js     stores embeddings for posts and photos
  ai/ranking.js     combines all signals into one score
client/src/
  views/            Home (browse and search), New post, Post, Manage, My posts
  components/       SearchPanel, PostForm, PhotoPicker, PostCard, MatchList
```

## Privacy and safety notes

- Uploaded photos are re-encoded, which removes EXIF data such as the GPS position where the photo was taken.
- Manage tokens are stored hashed, so the database alone can't be used to edit posts.
- There is no moderation or rate limiting yet. Add both before opening the site to the whole school.
