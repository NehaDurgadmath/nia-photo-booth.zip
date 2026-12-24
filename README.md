# Nia's Photo Booth

![Nia's Photo Booth](docs/cover.jpg)

A photo booth that runs in your browser. Pick a frame, pose, save. **82 frames and 41 backgrounds**, so 123 styles, plus 126 stickers and 13 filters.

Your photos never leave your device. There is no server, no account and no tracking.

## What it does

- **Frames:** painted-flower music players, social posts, cinema, cute cameras, cats and penguins, comics, classic strips, birthdays, Diwali, Holi, shaadi, polaroids, magazine cover and more
- **Backgrounds without a green screen:** the booth cuts you out and puts you on a beach, on the moon, in Paris, in a neon street. Change the scene before or after the photo, for every photo or only one
- **Add your own theme:** open any picture, and the booth finds the blank photo windows and cuts them out. It stays saved in your browser
- **Stickers and words:** drag, resize, turn, or press "Decorate for me"
- Countdown, retake one photo, switch camera, use old photos, save as PNG, share from your phone

## Put it online

1. Make a new **public** repository on GitHub, for example `nia-photo-booth`
2. Click **uploading an existing file**, drag in everything from this folder, and commit
3. Go to **Settings > Pages**, choose branch **main** and folder **/ (root)**, and save
4. After a minute or two it is live at `https://YOUR-NAME.github.io/nia-photo-booth/`

The camera only works on an `https` link or on `localhost`. To try it on your computer first, run `python -m http.server` in this folder and open `http://localhost:8000`.

## Make it yours

Everything is drawn with code, with no image files.

| File | What is inside |
| --- | --- |
| `js/frames.js` | every frame: size, photo windows, what is painted under and over |
| `js/backgrounds.js` | every scene |
| `js/stickers.js` | every sticker |
| `js/art.js` | drawing tools: painted flowers, patterns, lettering |
| `js/cutout.js` | cuts the person out |
| `js/themes.js` | the "add my own theme" cutter |
| `js/app.js` | camera, countdown, saving |

A new strip takes one line in `js/frames.js`:

```js
strip('Peachy', { bg: c => gingham(c, SW, SH, 50, '#ffb08a'), edge: '#fff', t: 'just peachy', k: '#d9573f', plate: '#fff', st: [['Peach', 60, 80, 160, -8]] });
```

## Credits

- Person cut-out: [MediaPipe Selfie Segmentation](https://github.com/google-ai-edge/mediapipe) by Google, Apache 2.0 (in `vendor/`)
- Fonts: Bagel Fat One, Fredoka, Caveat, Pacifico, Playfair Display, Space Mono and Bangers, SIL Open Font License
- Frames, stickers and scenes: original drawings made for this project
