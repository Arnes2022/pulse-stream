# Pulse Stream

A music player web app that plays songs, shows synced lyrics, and lets you browse an online library and podcasts. It has a phone layout (tab bar and mini player) and a desktop layout (sidebar and bottom player bar).

## How to open it

**Quickest:** unzip the folder and double-click `index.html`. It opens in your browser.

**Best (also lets you install it as an app):** run a small local server from inside the folder:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000. In Chrome or Edge you can choose "Install app" from the address bar. On a phone, use "Add to Home Screen".

To put it online, upload the whole folder to any static host, such as Netlify, GitHub Pages or Vercel.

## What works

- **Home:** a featured song, genre cards (Trance, Hip-Hop, Chill, Jazz) and popular songs, all pulled live from the online catalog.
- **Now Playing:** play/pause, previous/next, seek, shuffle and repeat (all / one), plus Like. Lock-screen controls work on phones.
- **Lyrics:** pulled automatically from LRCLIB, highlighting the current line and scrolling along.
  - Full songs (Apple Music, your own files, the demo): exact timing. Tap a line to jump to it.
  - 30-second previews: the app guesses where the clip starts (usually the chorus). If it's off, tap the line you're hearing. The app lines up the rest and remembers your fix for that song.
- **Library:** search the online catalog, browse genres, see your Liked songs, and add your own music with the + button. Your music is saved on this device, so it's still there next time. Remove a song with the bin icon.
- **Settings** (gear icon on Home, or in the sidebar): connect Apple Music, manage saved music, reset lyric fixes.
- **Podcasts:** categories and search, open any show to see its episodes, and play full episodes. The app remembers where you stopped, under "Continue listening".
- **Offline:** the built-in demo track "Midnight Pulse" (with synced lyrics) plays without internet.

## Full songs with Apple Music

Without Apple Music, online songs are **30-second previews**; podcasts always play in full. To play every song in full:

**What it costs:**
- You, as the app owner, need the Apple Developer Program: US $99 a year.
- Each listener needs their own Apple Music subscription.

**Steps (one time, about 15 minutes):**
1. Join the Apple Developer Program at https://developer.apple.com/programs/
2. Go to developer.apple.com/account, then Certificates, Identifiers & Profiles, then **Identifiers**. Click +, choose **Media IDs**, and create one (any name, e.g. "Pulse Stream").
3. Go to **Keys**, click +, name it, tick **Media Services (MusicKit, ShazamKit, Apple Music Feed)**, and pick your Media ID. Download the `AuthKey_XXXXXXXXXX.p8` file. You can only download it once, so keep it safe and private.
4. Note your **Key ID** (shown with the key) and **Team ID** (on the Membership page).
5. Install Node.js from https://nodejs.org, then run this in the `tools` folder:
   ```
   node make-apple-music-token.mjs AuthKey_XXXXXXXXXX.p8 YOUR_KEY_ID YOUR_TEAM_ID
   ```
   It prints a long token that's valid for about 6 months (Apple's limit). Make a new one before it runs out.
6. Open the app **from a web address** (http://localhost:8000 or your website, not by double-clicking the file). Go to **Settings**, paste the token, and press **Connect Apple Music**. Sign in with your Apple ID.

To switch full songs on for **everyone** who uses your app, paste the token into `APPLE_MUSIC_TOKEN` at the top of `app.js` instead. Each listener then just presses Connect and signs in with their own Apple Music account.

## Good to know

- Your own files get the best lyrics match when they're named `Artist - Title.mp3`.
- Liked songs, saved music, lyric fixes and podcast progress are stored in the browser on this device. Clearing the browser's site data removes them.
- Only share music you have the rights to. Playing your own files for yourself is fine; hosting songs for other people to stream needs permission from whoever owns them.

## Files

- `index.html`: page structure
- `styles.css`: the look (colors are defined at the top)
- `app.js`: everything the app does (change `APP_NAME` at the top to rename it)
- `sw.js`, `manifest.json`: offline support and installing as an app
- `assets/`: the demo track and app icon
- `tools/make-apple-music-token.mjs`: makes the Apple Music developer token

Online data comes from the Apple iTunes Search API, Apple MusicKit (optional) and LRCLIB (lrclib.net).
