// Shared stick diagram and 3D placement. All dimensions are arbitrary units.
// Two rows, isolated diffusion islands, distinct M1 tracks for every pin.
// Continuous M2 buses span M1 contacts through explicit vias.
export function physicalCell(r) {
  const rows=['p','n'].map(type=>r.devices.filter(d=>d.type===type))
  const pinNames=['source','gate','drain']
  const nets=[...new Set(r.devices.flatMap(d=>pinNames.map(pin=>d[pin])))]
  const internal=nets.filter(n=>!['GND','VDD','Y'].includes(n)&&!(n in r.inputs))
  const signals=[...Object.keys(r.inputs),...internal,'Y']
  const rowZ=1.79+(signals.length-1)*.226
  const railZ=rowZ+1.57
  const columns=Math.max(...rows.map(row=>row.length))
  const width=Math.max(8.36,columns*3.04+1.36)
  const depth=railZ*2+1.24
  const devices=[]
  const contacts=[]
  for (const [row,list] of rows.entries()) {
    const side=row?1:-1
    for (const [i,d] of list.entries()) {
      const x=(i-(list.length-1)/2)*3.04+side*.18
      const z=side*rowZ
      devices.push({id:d.id,type:d.type,x,z,side})
      for (const [j,pin] of pinNames.entries()) {
        contacts.push({id:d.id,pin,net:d[pin],x:x+(j-1)*.72,z:z-(j===1?.60*side:0)})
      }
    }
  }
  const tracks=['VDD',...signals,'GND'].map(net=>{
    const isRail=net==='VDD'||net==='GND'
    const z=isRail?(net==='VDD'?-railZ:railZ):(signals.indexOf(net)-(signals.length-1)/2)*.452
    const pins=contacts.filter(c=>c.net===net)
    const x0=net in r.inputs || isRail ? -width/2+.36:Math.min(...pins.map(c=>c.x))-.20
    const x1=net==='Y' || isRail ? width/2-.36:Math.max(...pins.map(c=>c.x))+.20
    for(const pin of pins) pin.toZ=z
    return {net,z,pins,x0,x1,isRail}
  })
  return {width,depth,rowZ,railZ,contacts,tracks,devices}
}

export function netColor(net,r) {
  if(net==='VDD')return '#f4b67f'
  if(net==='GND')return '#6ba6da'
  if(r.nodes[net]==='Z')return '#a08bb6'
  if(r.nodes[net]===1)return '#65d8c8'
  return '#71869e'
}

export function connected(r,id) {
  const d=r.devices.find(d=>d.id===id)
  return d?[d.gate,d.source,d.drain]:[]
}

