// The five experiments. A step can move the camera (view), change the setup (set)
// and start a measurement (act: 'sweep' or 'run').
export const EXPERIMENTS = {
  1: { tab: 'Gas ratio', steps: [
    { title: 'Production rate and gas ratio', view: 'iso', set: { source: 'dc', dcVolts: 1.85, fan: false },
      text: 'The DC supply drives the electrolyser, which splits water into hydrogen and oxygen. Find out how fast each gas forms.' },
    { title: 'Too little voltage', view: 'electrolyser', set: { source: 'dc', dcVolts: 1.3 },
      text: 'At 1.30 V almost no current flows and no bubbles form. Splitting water takes at least 1.23 V in theory, and a real cell needs more.' },
    { title: 'Gas starts to form', view: 'tanks', set: { source: 'dc', dcVolts: 1.85 },
      text: 'At 1.85 V gas bubbles into both tanks. It pushes water up into the open chamber above, so you can read the volume on the scale.' },
    { title: 'Look inside the cell', view: 'inside', set: { source: 'dc', dcVolts: 1.85 },
      text: 'Water splits at the anode. Protons cross the membrane while electrons take the outside wire, and they form hydrogen at the cathode.' },
    { title: 'Compare the tanks', view: 'tanks', set: { speed: 15 },
      text: 'Time now runs at 15×. Water holds two hydrogen atoms for each oxygen atom, so the hydrogen tank fills twice as fast.' },
    { title: 'Close the loop', view: 'fan', set: { speed: 1, fan: true },
      text: 'The fuel cell joins the stored gases back into water. The electricity it makes turns the fan.' },
  ] },
  2: { tab: 'Solar module', steps: [
    { title: 'Solar module curve', view: 'iso', set: { brightness: 1, angle: 0, load: 1 },
      text: 'The solar module now feeds a load box. With no load connected you read its highest voltage, the open-circuit voltage.' },
    { title: 'Measure the curve', view: 'loadbox', act: 'sweep',
      text: 'The load box steps from open circuit down to 0.5 Ω and records a point at each step.' },
    { title: 'Find the best load', view: 'solar', set: { load: 0.396 },
      text: 'Switch the plot to Power. The peak is the maximum power point: a higher or lower resistance gets less from the same light.' },
    { title: 'Tilt the lamp', view: 'solar', set: { angle: 50 }, act: 'sweep',
      text: 'At 50° the module catches less light. The current drops sharply, but the voltage hardly changes. Drag the lamp to try other angles.' },
  ] },
  3: { tab: 'Electrolyser', steps: [
    { title: 'Electrolyser curve', view: 'iso', set: { dcVolts: 0 },
      text: 'Raise the voltage slowly and watch when current starts to flow. That shows how much voltage it takes to split water.' },
    { title: 'Measure the curve', view: 'electrolyser', act: 'sweep',
      text: 'The supply steps up to the 2.0 V limit and records the current at each step.' },
    { title: 'Read the decomposition voltage', view: 'electrolyser', set: { dcVolts: 1.85 },
      text: 'Extend the steep part of the curve down to zero current. Where that dashed line lands is the decomposition voltage.' },
    { title: 'See the layers', view: 'cell',
      text: 'The extra voltage above 1.23 V is lost in these layers: at the electrodes, in the membrane and in the metal contacts.' },
  ] },
  4: { tab: 'Efficiency', steps: [
    { title: 'Electrolyser efficiency', view: 'iso', set: { dcVolts: 1.85, duration: 120 },
      text: 'Run the electrolyser for a set time. Then compare the hydrogen you collected with the amount Faraday’s law predicts.' },
    { title: 'Run at 1.85 V', view: 'tanks', set: { dcVolts: 1.85, duration: 120 }, act: 'run',
      text: 'The tanks start empty and the run lasts two minutes, shown at 15× speed.' },
    { title: 'Run at 1.65 V', view: 'tanks', set: { dcVolts: 1.65, duration: 120 }, act: 'run',
      text: 'A lower voltage wastes less energy as heat, but it makes gas more slowly. Leakage then takes a bigger share of it.' },
    { title: 'Compare the runs', view: 'electrolyser',
      text: 'Check both efficiencies in the table. Try other voltages to find where the energy efficiency is highest.' },
  ] },
  5: { tab: 'Fuel cell', steps: [
    { title: 'Fuel cell curve', view: 'iso', set: { fcLoad: 'box', load: 1 },
      text: 'The tanks are full and the fuel cell feeds the load box. With no load connected it gives its highest voltage.' },
    { title: 'Measure the curve', view: 'loadbox', set: { fcLoad: 'box' }, act: 'sweep',
      text: 'The load resistance steps down and draws more current each time. The voltage falls as the losses grow.' },
    { title: 'Look inside the cell', view: 'inside', set: { fcLoad: 'box', load: 0.4 },
      text: 'This is electrolysis in reverse. Hydrogen splits, protons cross the membrane, and oxygen joins them to make water.' },
    { title: 'Run the fan', view: 'fan', set: { fcLoad: 'fan' },
      text: 'The fan needs only about 10 mW, so the cell works near its highest voltage and uses very little hydrogen.' },
  ] },
};

// Ratings come from the J101 manual and the supplier's product page.
export const PARTS = {
  solar: ['Solar module', 'Turns light into electricity. It is rated at about 2 V open circuit, 350 mA and 500 mW.'],
  electrolyser: ['Electrolyser', 'Splits water with electricity. It is rated for up to 2.0 V and 1.5 A, and makes up to 10 mL of hydrogen a minute.'],
  h2tank: ['Hydrogen tank', 'Stores 30 mL of hydrogen. Read the volume where the gas meets the water.'],
  o2tank: ['Oxygen tank', 'Stores 30 mL of oxygen. It fills at half the speed of the hydrogen tank.'],
  fuelcell: ['Fuel cell', 'Joins hydrogen and oxygen into water and makes electricity. It is rated at about 0.6 W at 1.5 A.'],
  fan: ['Fan', 'A load of about 10 mW that shows the fuel cell is working.'],
  supply: ['DC supply', 'Sets the voltage across the electrolyser. Keep it at or below 2.0 V to protect a real cell.'],
  loadbox: ['Load box', 'A variable resistor with a meter. It shows the voltage, current and resistance.'],
  base: ['Base', 'Four ribbed tiles, 20 × 15 cm each, clipped together from below. Recessed pockets hold the cells and tanks, and two rails run across the right side.'],
};

// What the page says after something fails: title, what happened, how to avoid it
export const INCIDENTS = {
  volts: ['The membrane burned through', 'Above 2.0 V the electrolyser wears out fast. The membrane failed, so current now passes straight through and no gas forms.', 'Keep the supply at or below 2.0 V.'],
  swap: ['The electrolyser failed', 'Running it backwards ruined the catalyst and the membrane.', 'Check the leads before you switch on: red to red, black to black.'],
  heat: ['The fuel cell dried out', 'The short circuit drew far more than its 1.5 A rating. The heat dried the membrane, and it cracked.', 'Never bridge the sockets of a fuel cell while it has gas.'],
  short: ['The DC supply switched off', 'With a wire across the leads, only the supply’s limit held the current back. After a few seconds at 3 A it shut down to protect itself.', 'Remove the wire, and the supply works again.'],
  burned: ['The DC supply switched off', 'The burned-through cell acts like a short circuit, so the supply reached its 3 A limit and shut down.', 'Repair the kit before you use it again.'],
  leak: ['The loose hydrogen exploded', 'Enough hydrogen had gathered around the kit for one spark to set it off. The blast broke the tank.', 'Hydrogen can ignite from about 4% in air. Keep hoses tight, air the room, and keep sparks away.'],
  pop: ['The loose hydrogen ignited', 'A spark set off a small pocket of hydrogen with a loud pop. Gas from the loose hose may keep burning.', 'Hydrogen can ignite from about 4% in air. Tighten the hose first, and never bring a spark near it.'],
  mix: ['The tanks exploded', 'The reversed leads had filled the tanks with hydrogen and oxygen together. That mixture needs only a tiny spark.', 'Check the leads before you switch on. If the gases may have mixed, let them out safely.'],
};
