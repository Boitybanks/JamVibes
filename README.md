# JamVibes

Never listen alone. Press play on a song and a live room opens: a glowing visualizer and lyrics on top, and a chat below with everyone playing that song right now.

**Setup:** see [SETUP.md](SETUP.md).

## What works
- **Log in with Spotify** (or just pick a name). See your liked songs, recently played and playlists.
- **Live rooms** per song: real-time chat, how many people are listening, who is typing, "Just vibing" read-only mode, repeat.
- **Quote a lyric**: tap a line as it passes to quote it in the chat. **Dedicate** it with `@name`; a share link opens a page that plays that exact part, no account needed.
- **Artist corner**: indie artists upload songs with timed lyrics (LRC). Fans give feedback, ask for versions and offer collabs.
- **Music twin**: finds the people whose liked songs overlap most with yours.
- **Rooms buzzing now** on the home screen.

## Spotify rules we follow (important)
- Development mode: max **5 Spotify users**, added by hand in the Spotify dashboard. Opening Spotify login to everyone needs a registered company with 250k monthly users.
- Playing Spotify songs inside JamVibes needs **Spotify Premium** (Web Playback SDK). Others get Spotify's own embedded player plus a **PLAY ON SPOTIFY** link.
- Spotify forbids syncing its recordings with visuals, so **Spotify songs get no synced lyrics** and the visualizer is a calm glow that is not tied to the music. Indie songs get real lyrics and a real audio visualizer.
- Spotify logo next to Spotify content, album art never cropped or covered, our own name and colours.

## Tech
React + TypeScript (Vite), Supabase (database, anonymous auth, Realtime chat and presence, storage), Spotify Web API + Web Playback SDK. Deploys to Netlify or Vercel as a static site.

## Not built yet
Push notifications for dedications, direct messages with your twin, blocking users, artist verification, moderation dashboard for reports.
