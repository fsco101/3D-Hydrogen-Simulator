// Written by scripts/tour_audio.py: every narrated sentence and how many seconds it takes.
export const SPEECH = {
  kit: [
    ["Welcome to the hydrogen simulator.", 2.18],
    ["This kit uses electricity or light to make hydrogen, stores the gas, and then turns it back into power.", 6.541],
    ["Let’s look at each part and see what it does.", 2.387],
  ],
  base: [
    ["Everything stands on the base. It is made of four tiles, laid out two by two.", 4.666],
    ["Take it apart, and you can see the clips that lock the tiles together from below.", 4.459],
    ["Underneath, ribs keep each tile stiff.", 2.229],
    ["On top, pockets hold the cells and tanks in place, and two rails run across the right side.", 5.483],
  ],
  supply: [
    ["The DC supply powers the electrolyser, and this knob sets the voltage.", 4.672],
    ["As the voltage rises, almost no current flows at first.", 3.474],
    ["Above about one point five five volts, water starts to split, and the current climbs quickly.", 5.615],
    ["Stay below two volts, because more can damage the cell.", 3.133],
  ],
  electrolyser: [
    ["This is the electrolyser, where water becomes gas.", 3.182],
    ["Current comes in through the red lead and goes back through the black one.", 3.689],
    ["Oxygen leaves on the left, and hydrogen leaves on the right.", 3.451],
    ["The lower hoses bring water back from the tanks.", 2.586],
  ],
  layers: [
    ["Opened up, the cell is a stack of layers between two clear end plates.", 3.883],
    ["Metal collectors carry the current, and their ribs leave channels for water and gas.", 4.772],
    ["Soft gaskets seal the edges.", 1.846],
    ["In the middle is the membrane. It lets protons through, but keeps the two gases apart.", 5.12],
  ],
  inside: [
    ["Now we are inside. On the left, water splits into oxygen, protons and electrons.", 5.635],
    ["The protons cross the membrane, while the electrons take the long way around, through the wire.", 5.385],
    ["On the right they meet again and form hydrogen.", 2.595],
  ],
  tanks: [
    ["The gas collects in these two tanks. As it builds up, it pushes water into the chamber above.", 5.466],
    ["You read the volume on the scale. Time is sped up here.", 3.148],
    ["Hydrogen fills twice as fast as oxygen, because every water molecule holds two hydrogen atoms and one oxygen atom.", 8.068],
  ],
  solar: [
    ["Light can do the same job. Here the lamp and solar module take the place of the DC supply.", 6.102],
    ["With the lamp pointing straight at the cells, the module gives its highest current.", 4.377],
    ["Swing the lamp to the side, and the current drops.", 2.783],
  ],
  fuelcell: [
    ["The fuel cell does the reverse. It joins hydrogen and oxygen to make electricity and water.", 6.165],
    ["Its layers match the electrolyser: end plates, collectors, gaskets and a membrane.", 5.202],
    ["Hydrogen feeds the right side, and oxygen feeds the left. The membrane keeps them apart, so the electrons have to travel through the wires.", 8.613],
  ],
  load: [
    ["The load box measures what the fuel cell can deliver.", 3.207],
    ["Turn the knob to lower the resistance. The current rises, and the voltage falls.", 4.793],
    ["Note both readings at every step, and you can plot the fuel cell’s curve.", 4.06],
  ],
  fan: [
    ["You can also connect the fan, and see the stored hydrogen do some work.", 3.961],
    ["It needs only about ten milliwatts, so a little gas keeps it turning for a long time.", 4.856],
  ],
  end: [
    ["That is the whole cycle: from electricity to hydrogen, and back again.", 4.157],
    ["Now it’s your turn. Pick an experiment, change the settings, and measure your own results.", 5.021],
  ],
};
