# 3D Hydrogen Simulator

A realistic, interactive 3D solar-hydrogen lab built with three.js. It recreates and extends the [HTK-J101 Simulator](https://htk-j101.netlify.app/), modeled on the H-TEC Junior Basic J101 teaching kit.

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
- **Explode** and **Ribs** take the cell apart. **Inside the cell** shows the molecules.
- W, A, S, D, Q and E move the camera.

If the browser can't start 3D graphics, the controls, readings and plots still work. On slow devices the view lowers its sharpness, then turns off the base reflection.

## Run it

```bash
npm install
npm run dev      # local server
npm test         # physics tests
npm run build    # one self-contained dist/index.html
```

On Vercel, import the repo and keep the detected Vite settings (`npm run build`, output `dist`). No environment variables are needed.

## Files

| File | Purpose |
| --- | --- |
| `src/sim.js` | Physics for all five experiments, with no graphics code |
| `src/lab.js` | The 3D kit and instruments |
| `src/studio.js` | Studio lighting, clear acrylic and textures, all generated in code |
| `src/micro.js` | The view inside the cell |
| `src/main.js` | Camera, controls, measurements and results |
| `src/chart.js` | Plots |
| `src/content.js` | Guide steps and part descriptions |

## Where the numbers come from

These are models, not measurements. Replace the constants in `src/sim.js` if you have real data.

- **Gas volume:** Faraday's law and the ideal gas law, corrected for water vapour.
- **Electrolyser curve:** fitted to one reading from the original simulator, 1.85 V giving 0.832 A. The 1.55 V decomposition voltage follows from that fit.
- **Gas loss:** 0.05 A of current is assumed to be lost, mainly to gas leaking through the membrane. It is fitted to the original's 6.14 mL/min at the same point.
- **Solar curve:** fitted to the published ratings of 2 V, 350 mA and 500 mW.
- **Fuel cell curve:** fitted to the manual's rating of about 0.6 W at 1.5 A. The 0.93 V open-circuit voltage and 97 mV/decade slope are close to published tests of this kit. It is assumed to turn 95% of the hydrogen into current.
- **Efficiencies:** based on hydrogen's higher heating value, equivalent to 1.481 V.

## Licenses

Everything it uses is free and open source: three.js and Vite (MIT), and the Archivo fonts (SIL Open Font License). There are no paid services, API keys or downloaded 3D models.
