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

## What's in the app

The menu has **Home, Music, Podcasts, Live Radio, Favorites and My Library**. On a phone they sit in the bottom tab bar; on a computer, in the sidebar.

- **Home:** featured song, new episodes from podcasts you follow, the Islamic podcast collections, live radio picks, genre mixes and popular songs.
- **Music:** search songs and artists, browse genres, and see popular songs. Online songs are 30-second previews unless Apple Music is connected (see below).
- **Podcasts:**
  - **Islamic** collections: Islamic Reminders, Quran & Tafsir, Stories of the Prophets, Dua & Dhikr (pictures in `assets/cat-*.jpg`). Also Muslim Central, Quran and Religion.
  - **Ethiopian & Amharic**, **International**, and **Business & Education** podcasts.
  - **Search and discover** any podcast, or add one with its **RSS link** (the RSS button at the top of Podcasts).
  - Each show has an episode list with its own **episode search**, **Play latest**, and a **Follow** button.
  - **Download** episodes (arrow next to each episode) to listen without internet. Many podcast hosts (Anchor/Spotify, Buzzsprout, Muslim Central) don't allow web apps to save their files. For those, the arrow turns orange: tap it again to save the file to your phone with the browser, then add it in My Library with +. Those shows always stream normally.
  - **Continue listening:** episodes pick up where you stopped.
  - The player has 15-second back, 30-second forward and playback speed controls for episodes.
- **New episode updates:** the app checks the shows you follow when it opens, every 30 minutes while open, and when you come back to it. New episodes get a badge on the Podcasts tab and show up on Home and in Favorites. A web app can only check while it's open; it can't send phone notifications when it's closed.
- **Live Radio:** thousands of stations from the free Radio Browser directory: Islamic & Quran, Ethiopia (including Amharic, Oromo and Tigrinya), International, News & Talk, Arabic, plus search. Only stations that can play in a phone browser (secure MP3/AAC streams) are listed.
- **Favorites:** liked songs, followed podcasts (with latest episodes) and saved radio stations.
- **My Library:** continue listening, downloaded episodes, and your own music files (the + button).
- **Background playback:** audio keeps playing with the screen off, with lock-screen controls, when the app is installed to the Home Screen.
- **Lyrics:** from LRCLIB, following along with the song. On 30-second previews the app guesses where the clip starts; tap the line you hear to fix it.
- **Offline:** the app itself, the built-in demo track and downloaded episodes work without internet.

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

Online data comes from the Apple iTunes Search API, podcast RSS feeds, Radio Browser (radio-browser.info), Apple MusicKit (optional) and LRCLIB (lrclib.net).
