// Guided steps for Exp 1. `set` changes the simulation, `view` moves the camera.
export const STEPS = [
  { title: 'Meet the kit', view: 'iso', set: { source: 'dc', dcVolts: 1.85, fan: false },
    text: 'Electricity drives the electrolyser, which splits water into hydrogen and oxygen. The tanks store both gases until the fuel cell needs them.' },
  { title: 'Too little voltage', view: 'electrolyser', set: { source: 'dc', dcVolts: 1.3 },
    text: 'At 1.30 V almost no current flows, so no bubbles form. Water needs at least 1.23 V to split in theory, and a real cell needs more.' },
  { title: 'Water starts to split', view: 'tanks', set: { source: 'dc', dcVolts: 1.85, speed: 1 },
    text: 'At 1.85 V the current jumps and gas bubbles into both tanks. Each gas pushes water up into the chamber above it.' },
  { title: 'Look inside the cell', view: 'inside', set: { source: 'dc', dcVolts: 1.85, speed: 1 },
    text: 'Water splits at the anode. Protons cross the violet membrane while electrons take the outside wire. They meet at the cathode and form hydrogen.' },
  { title: 'Compare the tanks', view: 'tanks', set: { speed: 15 },
    text: 'Time now runs at 15×. Water, H₂O, holds two hydrogen atoms for each oxygen atom, so the hydrogen tank fills twice as fast.' },
  { title: 'Switch to sunlight', view: 'solar', set: { source: 'solar', brightness: 1, angle: 0, speed: 1 },
    text: 'Drag the lamp around the solar module. The more directly it shines, the more current flows and the faster gas forms.' },
  { title: 'Use the hydrogen', view: 'fan', set: { fan: true },
    text: 'The fuel cell joins the gases back into water and makes electricity. That power turns the fan until the tanks run empty.' },
];

// Ratings come from the supplier's page for the H-TEC Junior Basic J101.
export const PARTS = {
  solar: ['Solar module', 'Turns light into electricity. It has 90 cm² of cells and gives up to 2 V, 350 mA and about 500 mW.'],
  electrolyser: ['Electrolyser', 'Splits water with electricity. It is rated for up to 2 V and 1.5 A. Use Explode to separate its layers.'],
  h2tank: ['Hydrogen tank', 'Holds 30 mL of hydrogen. Read the volume where the gas meets the water.'],
  o2tank: ['Oxygen tank', 'Holds 30 mL of oxygen. It fills at half the speed of the hydrogen tank.'],
  fuelcell: ['Fuel cell', 'Runs the reaction backwards: hydrogen and oxygen join to make water and electricity.'],
  fan: ['Fan', 'A 10 mW load that shows the fuel cell is working. Turn it on in the controls below.'],
  supply: ['DC supply', 'Sets the voltage across the electrolyser. Stay at or below 2.0 V to protect a real cell.'],
  base: ['Base plate', 'Holds the whole kit. The real one is 30 cm wide and 15 cm deep.'],
};
