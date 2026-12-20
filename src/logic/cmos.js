/**
 * Switch-level CMOS. Each stage consists of one or more paths from its output
 * to an ideal source. The direction of a device here names its diffusion pins,
 * it does not force current direction. All channels are bidirectional.
 */
export const GATES = ['INV', 'NAND', 'NOR', 'AND', 'OR', 'XOR', 'XNOR', 'MUX', 'TG']
export const SIGNALS = Object.freeze({
  INV: ['A'], NAND: ['A', 'B'], NOR: ['A', 'B'], AND: ['A', 'B'], OR: ['A', 'B'],
  XOR: ['A', 'B'], XNOR: ['A', 'B'], MUX: ['A', 'B', 'S'], TG: ['A', 'S']
})
export const EQUATIONS = Object.freeze({
  INV: '¬A', NAND: '¬(A · B)', NOR: '¬(A + B)', AND: 'A · B', OR: 'A + B',
  XOR: 'A ⊕ B', XNOR: '¬(A ⊕ B)', MUX: '¬S · A + S · B', TG: 'S ? A : Z'
})

export const DIGITAL_DEFAULTS = Object.freeze({vdd: 1, load: 12, frequency: 400, activity: 0.25})
export const VTH = .26
const LAMBDA = .08
const P = (...gates) => ({type:'p', start:'VDD', gates})
const N = (...gates) => ({type:'n', start:'GND', gates})
const pair = (start, n, p) => [{type:'p', start, gates:[p]}, {type:'n', start, gates:[n]}]
const inv = (input, out) => ({out, paths:[P(input), N(input)]})
const nand = out => ({out, paths:[P('A'), P('B'), N('B','A')]})
const nor = out => ({out, paths:[P('A','B'), N('A'), N('B')]})

function describe(name) {
  switch (name) {
    case 'INV': return [inv('A','Y')]
    case 'NAND': return [nand('Y')]
    case 'NOR': return [nor('Y')]
    case 'AND': return [nand('X'), inv('X','Y')]
    case 'OR': return [nor('X'), inv('X','Y')]
    case 'XOR': return [inv('A','Ā'), inv('B','B̄'), {out:'Y', paths:[
      P('A','B̄'), P('Ā','B'), N('B','A'), N('B̄','Ā')
    ]}]
    case 'XNOR': return [inv('A','Ā'), inv('B','B̄'), {out:'Y', paths:[
      P('A','B'), P('Ā','B̄'), N('B̄','A'), N('B','Ā')
    ]}]
    case 'MUX': return [inv('S','S̄'), {out:'Y', pass:true, paths:[...pair('A','S̄','S'), ...pair('B','S','S̄')]}]
    case 'TG': return [inv('S','S̄'), {out:'Y', pass:true, paths:pair('A','S','S̄')}]
    default: throw new RangeError('Unknown gate ' + name)
  }
}

// Find all active paths, including parallel paths and partial branches. The
// stages are acyclic, so newly resolved outputs can drive subsequent gates.
function trace(start, devices, sources, seen = []) {
  if (seen.includes(start)) return []
  if (sources.has(start)) return [{source:start, via:[]}]
  const paths = []
  for (const d of devices) {
    if (!d.on || (d.drain !== start && d.source !== start)) continue
    const next = d.drain === start ? d.source : d.drain
    for (const route of trace(next, devices, sources, [...seen, start])) {
      paths.push({source:route.source, via:[d, ...route.via]})
    }
  }
  return paths
}

function resolve(paths, nodes) {
  const levels = new Set(paths.map(p => nodes[p.source]))
  return levels.size === 0 ? 'Z' : levels.size > 1 ? 'X' : [...levels][0]
}

function finite(v, min, max, key) {
  if (!Number.isFinite(v) || v < min || v > max) throw new RangeError(key + ' out of range')
}

function gateInputs(name, values) {
  if (!GATES.includes(name)) throw new RangeError('Unknown gate ' + name)
  const inputs = {}
  for (const key of SIGNALS[name]) {
    const val = Number(values[key] ?? 0)
    if (val !== 0 && val !== 1) throw new RangeError('Expected binary input ' + key)
    inputs[key] = val
  }
  return inputs
}

export function solveGate(name, values = {}, options = {}) {
  const inputs = gateInputs(name, values)
  const {vdd, load, frequency, activity} = {...DIGITAL_DEFAULTS, ...options}
  finite(vdd, .6, 2, 'VDD (V)')
  finite(load, 0, 1e5, 'Load (fF)')
  finite(frequency, 0, 1e6, 'Frequency (MHz)')
  finite(activity, 0, 1, 'Activity')
  const nodes = {VDD:1, GND:0, ...inputs}
  const arrival = {}
  const counts = {p:0,n:0}
  const devices = []
  const stages = []
  const netlist = describe(name)
  for (const [s, stage] of netlist.entries()) {
    const {out, paths, pass=false} = stage
    const stageDevices = []
    const branches = []
    const sources = new Set(paths.map(p => p.start))
    const internal = []
    for (const {type,start,gates} of paths) {
      let source = start
      const chain = []
      for (const [i,gate] of gates.entries()) {
        const id = type.toUpperCase() + (++counts[type])
        const on = nodes[gate] === (type === 'p' ? 0 : 1)
        const drain = i === gates.length - 1 ? out : 'd' + id
        if (drain !== out) internal.push(drain)
        // Nominal kΩ at VDD=1 V, fixed representative sizing.
        const ron = (type === 'p' ? 3.7 : 2.8) * (1 - VTH) / (vdd - VTH)
        const device = {id, type, gate, source, drain, on, active:false, stage:s, ron}
        chain.push(device)
        stageDevices.push(device)
        source = drain
      }
      branches.push({type, start, chain})
    }
    const routes = trace(out, stageDevices, sources)
    for (const path of routes) for (const d of path.via) d.active = true
    nodes[out] = resolve(routes, nodes)
    for (const diff of internal) nodes[diff] = resolve(trace(diff, stageDevices, sources), nodes)
    const conductance = routes.reduce((g,p) => g + 1/p.via.reduce((r,d) => r + d.ron,0),0)
    const resistance = conductance ? 1 / conductance : null
    const drivers = stageDevices.map(d => d.gate)
    const before = Math.max(0, ...drivers.map(k => arrival[k] ?? 0))
    // Internal fanout estimated at 0.8 fF per driven gate pin, all stages
    // charge 0.45 fF per output diffusion plus external C at the final stage.
    const fanout = netlist.slice(s+1).flatMap(x=>x.paths).flatMap(x=>x.gates).filter(k=>k===out).length
    const cap = .45 * branches.length + (out === 'Y' ? load : .8 * fanout)
    const delay = resistance == null ? null : Math.LN2 * resistance * cap
    arrival[out] = delay == null ? null : delay + before
    stages.push({out, pass, devices:stageDevices, branches, routes, resistance, delay, cap, arrival:arrival[out]})
    devices.push(...stageDevices)
  }
  const final = stages.at(-1)
  const up = final.routes.some(p => p.source === 'VDD')
  const down = final.routes.some(p => p.source === 'GND')
  const pass = final.routes.find(p => p.source in inputs)?.source ?? null
  const output = nodes.Y
  // The isolated TG has no driven transitions through the channel. This
  // estimate covers the external load only, excluding internal switching.
  const power = output === 'Z' ? 0 : activity * load * vdd ** 2 * frequency * .001
  return {name, inputs, output, devices, nodes, stages, up, down, pass,
    paths:final.routes, resistance:final.resistance, delay:arrival.Y, power, vdd, load, frequency, activity}
}

export function truthTable(name, options = {}) {
  if (!GATES.includes(name)) throw new RangeError('Unknown gate ' + name)
  const keys = SIGNALS[name]
  return Array.from({length:2 ** keys.length}, (_, i) =>
    solveGate(name, Object.fromEntries(keys.map((key,j)=>[key,(i >> (keys.length-1-j)) & 1])), options))
}

function ids(vgs, vds, beta) {
  const u = vgs - VTH
  if (u <= 0 || vds <= 0) return 0
  const v = Math.min(u, vds)
  return beta * (u*v - v*v/2) * (1 + LAMBDA*vds)
}

function zero(fn, lo, hi) {
  const atLo = fn(lo)
  if (atLo === 0) return lo
  const atHi = fn(hi)
  if (atHi === 0) return hi
  if (Math.sign(atLo) === Math.sign(atHi)) throw new RangeError('Root not bracketed')
  for (let i=0; i<46; i++) {
    const mid = (lo + hi) / 2
    const f = fn(mid)
    if (f === 0) return mid
    if (Math.sign(f) === Math.sign(atLo)) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** Static long-channel DC, units V. Values for beta are normalized to betaN. */
export function inverterDC(vin, vdd=1, betaRatio=1) {
  finite(vdd,.6,2,'VDD (V)')
  finite(vin,0,vdd,'Vin (V)')
  finite(betaRatio,.2,5,'βp / βn')
  if (vin <= VTH) return vdd
  if (vin >= vdd - VTH) return 0
  return zero(vout=>ids(vin,vout,1)-ids(vdd-vin,vdd-vout,betaRatio),0,vdd)
}

/** VIL and VIH at slope -1, with worst-case VOH and VOL. */
export function transferCurve(vdd=1, betaRatio=1, samples=256) {
  if (!Number.isInteger(samples) || samples<8 || samples>4096) throw new RangeError('Invalid sample count')
  const dc = v => inverterDC(v,vdd,betaRatio)
  const vm = zero(v=>dc(v)-v,0,vdd)
  const dv = vdd*1e-6
  const slopePlusOne = v => (dc(v+dv)-dc(v-dv))/(2*dv) + 1
  const vil = zero(slopePlusOne, VTH, vm)
  const vih = zero(slopePlusOne, vm, vdd-VTH)
  const voh = dc(vil)
  const vol = dc(vih)
  const data = Array.from({length:samples+1},(_,i)=>{
    const vin = i/samples*vdd
    return [vin,dc(vin)]
  })
  return {data, vdd, betaRatio, vm, vil, vih, voh, vol, nml:vil-vol, nmh:voh-vih}
}

