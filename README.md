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

The look is dark charcoal with emerald accents and gold highlights, with large album covers and smooth animations. The menu has **Home, Music, Podcasts, Live Radio, Favorites and My Library**; on a phone they're in the bottom bar, on a computer in the sidebar along with **Islamic** and **Now playing**.

- **Home:** your **Daily Mix**, recently played, continue listening, new episodes from shows you follow, the Islamic section, music categories, live radio, genre mixes, featured and popular songs.
- **Daily Mix:** a new mix every day, built from the artists you like and play most. With no history yet, it starts from popular music and nasheeds.
- **Music:** categories (Popular Music, Islamic Nasheeds, Quran Recitation, Podcasts), the Daily Mix, your playlists, and **Discover**: Trance, Hip-Hop, Chill, Jazz, Recitations, Nasheeds, Amharic, Arabic, Afrobeats, Classical, Focus and Oromo. Online songs are 30-second previews unless Apple Music is connected.
- **Search** (magnifying glass on Home): songs, Quran recitations, podcasts and radio stations at once.
- **Islamic section:**
  - **Quran by surah and reciter:** all 114 surahs from 240+ reciters (mp3quran.net), with the Arabic text and English translation (Sahih International) on screen while it plays.
  - **Morning and evening adhkar** from Hisn al-Muslim, with a tap counter that resets each day.
  - **Islamic lectures**, **Stories of the Prophets**, **Daily duas** and the **Ramadan collection** (podcasts).
  - **Friday reminders:** Surah Al-Kahf in one tap, a salawat counter, the sunnahs of Jumu'ah, and khutbah podcasts. A banner appears on Fridays.
- **Player:** big cover, previous/next, shuffle, repeat, **play queue** (reorder or remove), **sleep timer** (15 minutes to 2 hours, or end of track; it fades out gently), **add to playlist**, lyrics or surah text on screen, and 15-second back, 30-second forward and speed for podcasts.
- **My Playlists:** create, rename and delete playlists of songs, surahs, episodes or stations. Tap ⋯ next to anything for "Play next" and "Add to playlist".
- **Podcasts:**
  - **Islamic** collections: Islamic Reminders, Quran & Tafsir, Stories of the Prophets, Dua & Dhikr. Also Ethiopian & Amharic, International, Business & Education, Muslim Central, Quran and Religion.
  - Search, add a show by its **RSS link**, episode search, **Follow**, and **Download**.
  - Many hosts (Anchor/Spotify, Buzzsprout, Muslim Central) block in-app downloads. For those, the arrow turns orange: tap again to save the file with the browser, then add it in My Library with +.
- **New episode updates:** the app checks followed shows when it opens, every 30 minutes while open, and when you come back to it. New episodes get a gold badge. A web app can't send notifications while it's closed.
- **Live Radio:** Islamic & Quran, Ethiopia, International, News & Talk and Arabic stations from Radio Browser, plus search.
- **Favorites:** liked songs and surahs, followed podcasts, saved stations.
- **My Library:** playlists, recently played, continue listening, downloads, and your own music files.
- **Background playback** with lock-screen controls when installed to the Home Screen. **Offline:** the app, the demo track and downloads.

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

Online data comes from the Apple iTunes Search API, podcast RSS feeds, Radio Browser (radio-browser.info), mp3quran.net (Quran audio), alquran.cloud (Quran text and translation), Apple MusicKit (optional) and LRCLIB (lrclib.net).
