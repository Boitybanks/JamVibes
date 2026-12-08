# Set up JamVibes (about 15 minutes)

You need 3 things: a Spotify developer app, a Supabase project, and the app running.

## 1. Spotify developer app (you must do this yourself)
1. Go to https://developer.spotify.com/dashboard and log in with **your Spotify Premium account**.
2. Click **Create app**.
   - App name: `JamVibes` (never put "Spotify" in the name)
   - Redirect URIs: add `http://127.0.0.1:5173/callback` (for testing on your computer).
     Later also add your live address, for example `https://jamvibes.netlify.app/callback`.
   - Tick **Web API** and **Web Playback SDK**.
3. Open the app's **Settings** and copy the **Client ID**. (You never need the Client Secret.)
4. Go to **User Management** and add up to 5 people (name + the email of their Spotify account).
   Only these 5 can log in with Spotify while the app is in development mode. Everyone else can still use JamVibes with a name and listen to indie artists.

## 2. Supabase project (already done)
The `jamvibes` Supabase project exists and the database is set up (`supabase/schema.sql`).
One switch left for you: open [Auth providers](https://supabase.com/dashboard/project/hgumgkmxkhkdogezvske/auth/providers)
and turn on **Allow anonymous sign-ins**, then Save. (This lets people chat without making an account.)

## 3. Spotify logo files
Spotify's rules say we must show their official logo next to Spotify songs.
Download it from https://developer.spotify.com/documentation/design (white version) and save as:
- `public/brand/spotify-logo-white.png` (full logo)
- `public/brand/spotify-icon-white.png` (round icon only)

## 4. Run it
```bash
cp .env.example .env.local   # then paste your Spotify Client ID into .env.local
npm install
npm run dev -- --host 127.0.0.1
```
Open http://127.0.0.1:5173 (Spotify does not allow `localhost`, use `127.0.0.1`).

## 5. Put it online (Netlify or Vercel)
- Build command `npm run build`, publish folder `dist`.
- Add the 4 `VITE_...` values from `.env.local` as environment variables, with
  `VITE_SPOTIFY_REDIRECT_URI=https://YOUR-SITE/callback`.
- Add that same address to the Redirect URIs in the Spotify dashboard.
