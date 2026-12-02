// The seal briefly sticks, then slips at the same places on every resumed pull.
const stops = [0, .065, .19, .34, .48, .65, .81, .93, 1];
export function seamMotion(progress) {
 const travel = Math.max(0, Math.min(1, (progress - .035) / .965));
 let i = 1;
 while (i < stops.length - 1 && travel > stops[i]) i++;
 const width = stops[i] - stops[i-1];
 const u = (travel - stops[i-1]) / width;
 const phase = u * Math.PI * 2;
 return {
  position: stops[i-1] + width * (u - .76 * Math.sin(phase) / (2*Math.PI)),
  speed: (progress < .035 ? 0 : 1 - .76*Math.cos(phase)),
  strain: .5 + .5*Math.cos(phase)
 };
}
