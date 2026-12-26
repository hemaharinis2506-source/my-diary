# My Diary

A private, handwritten-style diary for phone and laptop: a book lying on a desk that opens when tapped, curling page turns, a ribbon to the latest page, "tear out" to remove a page, Google sign-in, moods, photos, voice typing, calendar, search, PDF/print, backdated pages, lock code and backups.

- Live site: https://hemaharinis2506-source.github.io/my-diary/
- Try it without signing in (saved only in that browser): add `?demo` to the address.

## How it works

- Plain HTML, CSS and JavaScript. No build step. GitHub Pages serves the files on `main`.
- Firebase does sign-in (Google) and storage (Firestore). Each person's diary is stored under `users/{their id}` and `firestore.rules` lets only that person read or write it.
- Firestore keeps a copy on the device, so writing works offline and syncs later. Unsent writing is also kept in the browser until it's saved.
- Photos are shrunk to under ~500 KB and stored as Firestore documents, so the free Firebase plan is enough.
- "More > Download my copy" saves the whole diary, photos included, as a file. "Bring back a copy" restores it.

## Connecting Firebase (one time)

1. Go to https://console.firebase.google.com, sign in with Google, and add a project (Analytics not needed).
2. Build > Authentication > Get started > Google > Enable > Save.
3. Authentication > Settings > Authorized domains > Add `hemaharinis2506-source.github.io`.
4. Build > Firestore Database > Create database (production mode, a nearby location).
5. Firestore > Rules: paste `firestore.rules` and Publish.
6. Project settings (gear) > Your apps > Web (`</>`) > register. Copy the `firebaseConfig` values into `config.js`.
