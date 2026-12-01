// The Garage, in play order (milestone 09): introduce → develop → twist → master. Each id is a
// src/levels/<id>.level.json file. Level n unlocks once level n − 1 is solved.
export const GARAGE_ORDER: readonly string[] = [
  'bridge-the-gap', // introduce planks
  'first-bell', // develop: planks over a wall ("Ring the bell")
  'domino-effect', // introduce dominoes
  'into-the-cup', // introduce the cup and funnel
  'spring-board', // twist: the bumper
  'chain-reaction', // master: chute, felt, funnel, two goals
];
