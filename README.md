# 3D Hydrogen Simulator

A realistic, interactive 3D solar-hydrogen lab built with three.js. It recreates and extends the [HTK-J101 Simulator](https://htk-j101.netlify.app/), with parts modeled on the H-TEC Junior Basic J101 teaching kit. The base and the layout follow the original simulator, with a little more space around the solar module so no lead passes through it.

## Experiments

| | Experiment | What you find |
| --- | --- | --- |
| 1 | Gas ratio | Hydrogen rate and the 2:1 ratio of hydrogen to oxygen |
| 2 | Solar module | Current-voltage curve, maximum power point and fill factor |
| 3 | Electrolyser | Current-voltage curve, decomposition voltage and overvoltage |
| 4 | Efficiency | Faraday and energy efficiency of timed runs |
| 5 | Fuel cell | Voltage-current curve, maximum power and efficiency |

Each experiment has a short guide, live readings, a plot, a results table and CSV export. You can link straight to one with `#exp-1` to `#exp-5`.

The original site also has a **Case R11** tab. It isn't included, because its contents weren't available when this was written.

## In the 3D view

- Drag to look around, scroll or pinch to zoom, and tap a part to learn about it.
- Drag the lamp along its rail to change the light on the solar module.
- **Explode** takes the whole kit apart. **Base parts** separates the tiles, rails, clips, side pads and feet, and **Cell parts** opens one cell.
- **Ribs** looks at the base from underneath. **Inside the cell** shows the molecules.
- W, A, S, D, Q and E move the camera.

- **Full screen** enlarges the 3D view or the tour. The button in the page header does the same for the whole website. Browsers that don't allow full screen, such as Safari on iPhone, enlarge the 3D view within the page and hide the header button.

## Faults

Mistakes have consequences, and a message explains what happened and how to avoid it. **Repair the kit** or **Reset** puts everything right.

| What you do | What happens |
| --- | --- |
| Run the electrolyser above 2.0 V | The membrane wears out, burns through and trips the supply. The higher the voltage, the sooner. |
| Short-circuit the supply | Sparks, 3 A at almost no voltage, hot leads, and the supply switches off after 8 seconds |
| Short-circuit the fuel cell | It overheats, dries out and fails |
| Short-circuit the solar module | Nothing breaks, because it can't give more than about 0.35 A |
| Swap the leads | The current reverses, and hydrogen and oxygen mix in the tanks. A spark then blows them up. |
| Loosen the hydrogen hose | Gas builds up around the kit. Above 4% in air a spark ignites it, and a larger pocket breaks the tank. |

## Guided 3D tour

**Play 3D tour** is a narrated tour of about three and a half minutes with 12 stops. At each stop the camera zooms in, a voice explains the part, callouts point at what it mentions, and the matching control in the panel lights up. You can pause, scrub, jump to a stop, turn **Voice** and **Sound** on or off, or leave at any time.

The tour is written in `src/tour.js` as a script that can draw any exact second. The site plays it live on its own 3D model. [HyperFrames](https://github.com/heygen-com/hyperframes) uses the same script and sound to make a video:

```bash
npm run tour:preview   # open it in HyperFrames Studio
npm run tour:render    # write tour/tour.mp4 (1280 × 720, 30 fps)
```

Rendering needs FFmpeg and Chrome. It can take over an hour without a graphics card. HyperFrames sends anonymous usage data unless you run `npx hyperframes telemetry disable`.

If the browser can't start 3D graphics, the controls, readings and plots still work. On slow devices the view lowers its sharpness, then turns off shadows.

### Changing the narration

The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), a free text-to-speech model that runs offline. The sound effects are synthesised in code. After changing a sentence or its timing in `src/tour.js`, run `scripts/tour_audio.py`; the setup steps are at the top of that file. It writes the two MP3s and the timing in `src/narration.js`, and the tour adjusts to the new length. The website itself only plays the MP3s.

## Run it

```bash
npm install
npm run dev      # local server
npm test         # physics, fault, tour and lead clearance tests
npm run build    # dist/index.html and dist/audio
```

On Vercel, import the repo and keep the detected Vite settings (`npm run build`, output `dist`). No environment variables are needed.

## Files

| File | Purpose |
| --- | --- |
| `src/sim.js` | Physics for all five experiments, with no graphics code |
| `src/lab.js` | The 3D kit and instruments |
| `src/studio.js` | Studio lighting, clear acrylic and textures, all generated in code |
| `src/effects.js` | Sparks, smoke, flame, the explosion and broken parts |
| `src/micro.js` | The view inside the cell |
| `src/main.js` | Camera, controls, measurements and results |
| `src/chart.js` | Plots |
| `src/content.js` | Guide steps and part descriptions |
| `src/tour.js` | The guided 3D tour: stops, narration text, camera moves and callouts |
| `src/sound.js` | Plays the narration in step with the picture, and makes the fault sounds |
| `src/narration.js` | Length of each narrated sentence (generated) |
| `scripts/tour_audio.py` | Makes the narration and sound effects |
| `scripts/build-tour.mjs` | Turns the build into a HyperFrames composition |

## Where the numbers come from

These are models, not measurements. Replace the constants in `src/sim.js` if you have real data.

- **Gas volume:** Faraday's law and the ideal gas law, corrected for water vapour.
- **Electrolyser curve:** fitted to one reading from the original simulator, 1.85 V giving 0.832 A. The 1.55 V decomposition voltage follows from that fit.
- **Gas loss:** 0.05 A of current is assumed to be lost, mainly to gas leaking through the membrane. It is fitted to the original's 6.14 mL/min at the same point.
- **Solar curve:** fitted to the published ratings of 2 V, 350 mA and 500 mW.
- **Fuel cell curve:** fitted to the manual's rating of about 0.6 W at 1.5 A. The 0.93 V open-circuit voltage and 97 mV/decade slope are close to published tests of this kit. It is assumed to turn 95% of the hydrogen into current.
- **Base:** measured from screenshots of the original simulator, taking the platform as 40 × 30 cm. The exploded positions are measured from two more screenshots: tiles move 5.5 cm sideways and 4.7 cm front to back, equipment lifts 2.1 cm, and clips drop 2.2 cm.
- **Faults:** the 4% ignition limit for hydrogen in air is a real figure. The 2.0 V and 1.5 A ratings come from the manual. The supply's 3 A limit, how fast parts heat and wear out, how quickly gas leaks and collects, and the size of the explosion are chosen for illustration, and run faster than on a real bench.
- **Efficiencies:** based on hydrogen's higher heating value, equivalent to 1.481 V.

## Licenses

Everything it uses is free and open source: three.js and Vite (MIT), the Archivo fonts (SIL Open Font License), and Kokoro (Apache 2.0) for the narration, and HyperFrames (Apache 2.0) for the optional video. There are no paid services, API keys or downloaded 3D models.
