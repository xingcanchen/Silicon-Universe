/** Return a pure React updater with a fixed interval. A queued update may run
 * after other clocks have already ticked. Never read the mutable origin there. */
export function tourClock(origin) {
 let last=origin;
 return now=>{
  const dt=Math.min(1.25,Math.max(0,(now-last)/1000));
  last=now;
  return elapsed=>elapsed+dt;
 }
}

