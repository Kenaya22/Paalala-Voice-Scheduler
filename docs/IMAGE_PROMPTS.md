# Image prompts: K&A Studios × Paalala

Three images in one consistent style. All use the Paalala "Gabi Calm" palette:
violet `#7C3AED`, soft violet `#8B5CF6`, lavender `#F5F3FF`, deep indigo night `#1E1B4B`,
warm amber `#F59E0B` (the reminder color), with small teal `#0D9488` accents.

How to use them in the app:
1. Generate each image, export as `.webp` or `.jpg`, and put them in `public/art/`
   (`creator.webp`, `splash.webp`). Icons go in `public/` (see section 3).
2. In `src/config.ts`, set `ART.creator = 'art/creator.webp'` and `ART.splash = 'art/splash.webp'`.
3. Push. Without images the app keeps its drawn SVG/CSS look, so nothing breaks.

---

## 1. Creator page: "K&A Studios" (vertical 9:16)

Vertical 9:16 phone wallpaper, friendly creator portrait for "K & A Studios", the studio behind the "Paalala" voice reminder app, same art style and colors as the splash screen:

• Clean modern flat illustration with soft rounded shapes, gentle gradients, and a violet (#7C3AED), soft lavender (#F5F3FF), deep indigo (#1E1B4B), white and warm amber (#F59E0B) color palette, with tiny teal (#0D9488) accents.
• Top third: a calm twilight sky fading from lavender to soft violet, with floating icons: code brackets </>, a glowing microphone with sound waves, a small calendar page, an alarm bell, a checklist with a checkmark, and a few peso coins.
• Middle: two friendly young Filipino creators side by side, smiling and giving a high-five. One wears a violet hoodie with headphones around the neck and holds a smartphone showing a simple scheduler app with a big round microphone button and a timeline. The other wears a lavender shirt and holds a tablet with a stylus showing app designs and color swatches. A little round amber bell mascot with a happy face and tiny sound-wave "arms" floats between them, cheering.
• Behind them: a cozy shared studio desk with a laptop showing colorful code lines, two cups of coffee, a small potted plant, and a wall calendar with a few colored dots, with a window showing the Manila skyline at dusk, soft violet sky and the first warm city lights.
• Lower third: calmer and lighter (soft lavender gradient desk surface) so the studio name, profile info and buttons can fit on top.
• Keep both creators' faces in the upper-middle area.
• No text, no logo, no signature, no watermark.

---

## 2. Loading page: splash screen (vertical 9:16)

Vertical 9:16 phone splash screen background for "Paalala", a calm voice reminder app, same flat illustration style as the K & A Studios creator portrait:

• Clean modern flat illustration with soft rounded shapes and gentle gradients in deep indigo (#1E1B4B), violet (#7C3AED), soft violet (#8B5CF6) and lavender (#F5F3FF), with small warm amber (#F59E0B) highlights.
• A peaceful Filipino night ("gabi") scene: a deep indigo sky with soft scattered stars and a crescent moon, gently fading to violet near the horizon.
• Upper-middle (center, about 35% from the top): a large empty glowing circle of soft violet light with two faint concentric rings around it, like a pulsing microphone halo. Leave the very center plain and empty so the app can place its own microphone logo there.
• Bottom third: a calm silhouette of the Manila skyline and a few low rooftops with tiny warm amber windows, plus a few small floating icons drifting upward like fireflies: a tiny bell, a tiny calendar, a tiny checkmark, a tiny sound wave.
• Very calm and uncluttered, lots of empty sky, soft vignette at the edges.
• Leave clear space in the center and lower-middle for the app name, tagline and a loading bar.
• No text, no logo, no signature, no watermark.

---

## 3. App icon (square 1:1, 1024 × 1024)

Square 1:1 mobile app icon for "Paalala", a voice reminder and scheduler app, same flat illustration style and colors as the splash screen:

• A single bold, centered symbol: a rounded white microphone whose stand curves into a small clock face, with two soft sound-wave arcs on one side and a tiny warm amber (#F59E0B) bell dot in the upper-right, like a notification.
• Background: a smooth diagonal gradient from soft violet (#8B5CF6) at the top-left to deep violet (#6D28D9) at the bottom-right, with a subtle inner glow behind the microphone.
• Clean flat shapes, thick rounded strokes, high contrast, readable at 48 px.
• Keep the symbol inside the central 70% (safe zone) so it still works when the phone crops the icon into a circle or rounded square.
• Full-bleed square background (no rounded corners, no border, no drop shadow outside the square).
• No text, no letters, no logo wordmark, no watermark.

Export sizes for the app: `icon-512.png` (512×512), `icon-192.png` (192×192) and `apple-touch-icon.png` (180×180).
Put them in `public/` and tell Claude to switch the manifest to the PNG icons.
