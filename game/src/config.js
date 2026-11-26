// SKYLINE RUN — shared tuning constants for the flight game.
// One place for every number the other modules read: world size, course
// layout, flight model, fuel and scoring. Nothing here touches the DOM.
const SKY = {
  name: 'SKYLINE RUN',
  worldSize: 5200, // playable ground, metres across (x and z, centred on 0)
  groundY: 0,
  runway: { x: 0, z: 240, heading: 0, length: 620, width: 46 },
  // Ring course: eight gates from the runway out over the river, the town
  // and the mountain pass, then back home. [x, y, z, radius]
  rings: [
    [0, 150, -320, 42],
    [420, 190, -780, 40],
    [900, 240, -420, 38],
    [1150, 300, 240, 38],
    [760, 260, 900, 40],
    [80, 200, 1180, 42],
    [-620, 260, 760, 38],
    [-900, 220, -80, 40],
  ],
  flight: {
    minSpeed: 26, // m/s — below this the wing stalls
    maxSpeed: 118,
    cruiseSpeed: 62,
    climbRate: 26,
    turnRate: 0.62, // rad/s at full bank
    pitchRate: 0.55,
    rollRate: 1.9,
    maxBank: 1.05,
    maxPitch: 0.62,
    throttleStep: 0.55, // per second held
    fuelBurn: 0.55, // percent per second at full throttle
    fuelStart: 100,
    timeLimit: 360, // seconds for the whole course
  },
  score: { ring: 100, ringTimeBonus: 25, winBonus: 500, nearMiss: 15 },
  camera: { chaseDistance: 26, chaseHeight: 7, cockpitOffset: [0, 2.1, 1.4] },
};
