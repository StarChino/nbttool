// Orthographic projection with the origin at the NBT minimum corner.
import {color} from './catalog'
export type Point = [number,number,number]
export function mesh(points:Point[]){
  const cells=new Set(points.map(p=>p.join(',')))
  return points.map(p=>{
    const open = [0,1,2].map(axis=>[-1,1].map(direction=>{
      const q=[...p];q[axis]+=direction
      return !cells.has(q.join(','))
    }))
    return {p,open}
  }).filter(cell=>cell.open.some(pair=>pair[0]||pair[1]))
}
export type Camera = {yaw:number, pitch:number, zoom:number, x:number, y:number}
export const home = (): Camera => ({yaw:.64, pitch:.49, zoom:1, x:0, y:0})
type Vec = [number, number]

function texture(base: string,light:string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = base
  ctx.fillRect(0,0,32,32)
  ctx.fillStyle=light
  ctx.fillRect(0,0,32,32)
  let seed = 421
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for(let i=0;i<105;i++) {
    ctx.fillStyle = random()>.5 ? '#c8ffd820' : '#033d4620'
    ctx.fillRect(2*Math.floor(random()*16),2*Math.floor(random()*16),2,2)
  }
  for(const p of [0,16]){
    ctx.fillStyle='#1b453952'
    ctx.fillRect(p,0,1,32); ctx.fillRect(0,p,32,1)
    ctx.fillStyle='#eeffdb55'
    ctx.fillRect(p+1,1,1,31); ctx.fillRect(1,p+1,31,1)
  }
  ctx.strokeStyle='#153f41a8'
  ctx.strokeRect(.5,.5,31,31)
  return canvas
}
let last='',tiles:HTMLCanvasElement[]=[]
export function draw(canvas:HTMLCanvasElement, size:number[], cam:Camera, axes:boolean,
                     block:string, surface:ReturnType<typeof mesh>|null, icon=false){
  if(last!==block){
    tiles=['#0c27394a','#fffed745','#00000000'].map(light=>texture(color(block),light))
    last=block
  }
  const {clientWidth:w,clientHeight:h} = canvas
  if(!w || !h) return
  const dpr = Math.min(devicePixelRatio,2)
  canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr)
  const c = canvas.getContext('2d')!
  c.setTransform(dpr,0,0,dpr,0,0)
  const {sin,cos,abs} = Math
  const a=cam.yaw,b=cam.pitch
  const [x,y,z]=size
  const span=Math.hypot(x,z)
  const scale=Math.min(w/span,h/Math.hypot(span,y))*(icon ? .86 : .72)*cam.zoom
  const u:Vec[]=[[cos(a),sin(a)*sin(b)],[0,-cos(b)],[-sin(a),cos(a)*sin(b)]]
  function point(i:number,j:number,k:number):Vec {
    return [w/2+cam.x+scale*((i-x/2)*cos(a)-(k-z/2)*sin(a)),
      h/2+cam.y+scale*(((i-x/2)*sin(a)+(k-z/2)*cos(a))*sin(b)-(j-y/2)*cos(b))]
  }
  function line(from:Vec,to:Vec,color:string,width=1){
    c.beginPath();c.moveTo(...from);c.lineTo(...to)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  if(axes){
    const n = Math.max(x,z)+3
    for(let i=-3;i<=n;i++){
      line(point(i,0,-3),point(i,0,n),'#bdc7c978')
      line(point(-3,0,i),point(n,0,i),'#bdc7c978')
    }
  }
  if(!icon && b>0 && !surface){
    c.save()
    c.beginPath()
    for(const [i,k] of [[0,0],[x,0],[x,z],[0,z]]) c.lineTo(...point(i,0,k))
    c.closePath(); c.shadowColor='#193e3940'; c.shadowBlur=26*dpr
    c.shadowOffsetY=12*dpr;c.fillStyle='#325b51';c.fill();c.restore()
  }
  const depth=[sin(a)*cos(b),sin(b),cos(a)*cos(b)]
  const patterns=tiles.map(t=>c.createPattern(t,'repeat')!)
  function side(face:number,v:number[],dims:number[]){
    if(abs(depth[face])<.00001) return
    const i=(face+1)%3,j=(face+2)%3
    if(depth[face]>0) v[face]+=dims[face]
    const origin=point(v[0],v[1],v[2])
    c.save()
    c.translate(...origin)
    c.transform(u[i][0]*scale,u[i][1]*scale,u[j][0]*scale,u[j][1]*scale,0,0)
    c.scale(1/32,1/32)
    c.imageSmoothingEnabled=false
    c.fillStyle=patterns[face]
    c.fillRect(0,0,32*dims[i],32*dims[j])
    if(face===1 && b<0){c.fillStyle='#15363855';c.fillRect(0,0,32*dims[i],32*dims[j])}
    c.restore()
  }
  if(surface){
    const distance=({p}:{p:Point})=>p[0]*depth[0]+p[1]*depth[1]+p[2]*depth[2]
    for(const {p,open} of [...surface].sort((l,r)=>distance(l)-distance(r))){
      for(let f=0;f<3;f++) if(open[f][depth[f]>0?1:0]) side(f,[...p],[1,1,1])
    }
  }else{
    for(let f=0;f<3;f++) side(f,[0,0,0],size)
  }
  if(axes){
    const origin=point(0,0,0)
    c.font='bold 13px Segoe UI'
    c.textAlign='center';c.textBaseline='middle'
    for(const [i,color] of ['#ce5140','#28884b','#3572ce'].entries()){
      const length=size[i]*scale+32
      const end:Vec=[origin[0]+u[i][0]*length,origin[1]+u[i][1]*length]
      c.setLineDash([5,3]);line(origin,end,color,1.8);c.setLineDash([])
      c.beginPath();c.arc(...end,11,0,Math.PI*2);c.fillStyle=color;c.fill()
      c.fillStyle='white';c.fillText('XYZ'[i],...end)
    }
    c.fillStyle='#182f36';c.beginPath();c.arc(...origin,4,0,Math.PI*2);c.fill()
  }
}
