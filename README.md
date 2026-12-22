# 3D Hydrogen Simulator

An interactive 3D version of a tabletop solar-hydrogen kit, built with three.js. It recreates and extends the [HTK-J101 Simulator](https://htk-j101.netlify.app/).

Version 0.1 covers **Exp 1: production rate and gas ratio**.

## What you can do

- Power the electrolyser from a DC supply (0 to 2.3 V) or from a lamp you drag around the solar module.
- Watch bubbles, water levels, current and the fan respond to the calculated values.
- Open **Inside the cell** to see water split and protons cross the membrane.
- Pull the kit apart with **Explode**, and tap a part to learn what it does.
- Follow a seven-step guide, plot the results and export them as CSV.

If the browser can't start 3D graphics, the controls, readings and plot still work.

## Run it

```bash
npm install
npm run dev      # local server
npm test         # physics tests
npm run build    # one self-contained dist/index.html
```

To deploy on Netlify, use `npm run build` as the build command and `dist` as the publish directory.

## Files

| File | Purpose |
| --- | --- |
| `src/sim.js` | Physics, with no graphics code |
| `src/lab.js` | The 3D kit |
| `src/micro.js` | The view inside the cell |
| `src/main.js` | Camera, controls and readings |
| `src/chart.js` | Plot |
| `src/content.js` | Guide steps and part descriptions |
| `src/colors.js` | One color per idea: water, hydrogen, oxygen, current, membrane, output |

## How the numbers work

- **Gas volume** uses Faraday's law and the ideal gas law, corrected for water vapour.
- **Electrolyser curve** is an estimate fitted to one reading from the original simulator: 1.85 V gives 0.832 A and 6.14 mL/min of hydrogen. That implies a 94% Faraday efficiency. Replace it if you have measured data.
- **Solar curve** is fitted to the kit's published ratings: 2 V open circuit, 350 mA, 500 mW.
- **Fan** draws 10 mW, and the fuel cell is assumed to supply it at 0.85 V.
- **Part layout** is modeled from published dimensions, so positions may differ from the real kit.

## Still to do

- Exp 2 to 5
- Case R11
- Match the 3D layout to the original
