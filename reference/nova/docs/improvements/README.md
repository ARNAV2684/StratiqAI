# Things to improve

A backlog of improvements, most valuable first. Nothing here is built yet; each item says what changes, why it matters, and where.
**Constraint:** the 3D orb (`src/nova/NovaOrb.tsx`) stays as it is. Everything below works around it.

_Added 2 Nov 2026, after the orb, the Atlas Pro voice clips and the colour change to blue._

---

## 1. The orb pulses to the real voice

- **Now:** while a clip plays, `src/nova/voice.ts` sets `novaPulse.value = 1` every 140 ms, so the orb pulses on a steady fake beat.
- **Change:** run the clip through a Web Audio `AnalyserNode` and feed its loudness into `novaPulse` each frame. The orb then swells on stressed words and goes still in pauses, in time with the Atlas Pro voice.
- **Where:** `voice.ts` only. The orb already reads `novaPulse`.

## 2. No robotic voice switches

- **Now:** anything that isn't one of the 40 recorded lines (Lab verdicts, a different hire count, a new question) falls back to the browser voice, which sounds nothing like Atlas Pro.
- **For the demo:** pre-record the likely variants: "can we hire 1–5 engineers", and the common Lab results. That's a few hundred ElevenLabs credits.
- **For the product:** a small server endpoint that asks ElevenLabs to say new lines on the fly and caches them by text. The API key stays on the server and never reaches the browser.
- **Where:** `public/voice/manifest.json` and `voice.ts` (the demo route); a backend route (the product route).

## 3. Nova is heard on the first visit

- **Autoplay:** browsers block sound until the user clicks once. Coming in through Wake works ("Open today's briefing" is the click), but opening `/command` directly means the first briefing falls back or stays silent. Add a small "Tap to hear Nova" prompt that appears only when `play()` is refused.
- **Mute:** remember the mute choice. `voiceOn` in `src/nova/store.ts` resets on every reload.
- **Preload:** when a page opens, preload that page's clips so there's no gap before the first word.

## 4. Nova has her own colour again

- **Now:** the theme's rule was "one colour means Nova, another means data". Since the move to blue, Nova (`--color-nova*`, `--color-accent`) and the data (`--color-cool`) are both blue, so a highlighted panel and a chart look alike.
- **Change:** move charts and figures to a neutral or second colour, such as slate or teal, so blue always means "Nova is talking about this".
- **Where:** `src/styles/tokens.css`, plus any chart colours in `RunwayChart`, `MiniProjection`, `Sparkline` and `RunwayWaterfall`.

## 5. Around the orb: loading, fallback, quiet mode

- **Separate bundle:** `NovaCompanion` imports `NovaOrb` directly, so Three.js (several hundred KB) loads before the first page appears. Lazy-load the orb and show the flat `NovaMascot` until it's ready.
- **WebGL fallback:** if WebGL is unavailable or the context is lost, show `NovaMascot` instead of an empty box.
- **Quiet mode:** when Nova has nothing to say, render the companion orb smaller and dimmer. This is a layout change in `NovaCompanion`; the orb itself doesn't change.
- **Fewer canvases:** every `<NovaOrb>` creates its own WebGL context. The companion and the console together make two, and browsers cap the total, so keep at most one or two on screen at a time.

## 6. Subtitles like Netflix

- **Now:** some lines run to about 180 characters and fill 3–4 subtitle lines.
- **Change:** split each line into one- or two-line chunks, shown in time with the audio. ElevenLabs can return word timings for a clip; save them in the manifest next to each file.
- **Where:** `src/nova/NovaCompanion.tsx` (subtitle block) and `public/voice/manifest.json`.

## 7. Tidy-up

- **Design doc:** `docs/01-DESIGN-SYSTEM.md` still describes Holo Tally in gold. Update it for the blue orb.
- **Stale comment:** the header comment in `src/nova/NovaMascot.tsx` says it is Nova everywhere; it is now only the 20px notification icon.
- **Human options:** `docs/mascot-options/human.html` is all gold. Recolour it blue, or archive it if the orb is final.
- **Phone layout:** check the 375px layout now that the orb is the companion (placement, the subtitles, the console header).

---

### Order of work, if doing them

1. Items **1 + 3**: the voice and the orb feel like one thing. Small, contained in `voice.ts` and `store.ts`.
2. Item **4**: colour tokens only, big clarity gain.
3. Item **2**: the demo route first, the backend route when there's a backend.
4. Items **5, 6, 7**.
