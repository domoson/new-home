// Finished dimensions and fitting positions in metres, relative to the west/north
// edge of the shower. The same layout drives plan symbols and three-dimensional fittings.
export const crossShower = {
  x:3.948, z:2.101, width:1.70, depth:1.08,
  screen: {length:1.50, thickness:.115, height:2.12},
  seat: {depth:.42, height:.47},
  drain: {x:.57, length:.82, width:.046},
  rain: {x:.852, projection:.45, height:2.10, radius:.117},
  mixer: {x:.552, height:.98},
  hand: {x:.36, lower:.86, upper:1.42, holder:1.05},
  grab: {start:.14, end:.58, height:.77, projection:.065},
} as const
