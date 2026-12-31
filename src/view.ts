// Orthographic projection with the origin at the NBT minimum corner.
import {color} from './catalog'
export type Point = [number,number,number]
export function mesh(points:Point[]){
  // A one-cell border keeps the six lookups valid at both ends of the bounded grid.
  const cells=new Set<number>()
  const index=([x,y,z]:Point)=>(x+1)*1024*1024+(y+1)*1024+z+1
  for(const p of points)cells.add(index(p))
  const result:{p:Point,mask:number}[]=[]
  const offsets=[-1048576,1048576,-1024,1024,-1,1]
  for(const p of points){
    const id=index(p)
    let mask=0
    for(let i=0;i<6;i++)if(!cells.has(id+offsets[i]))mask|=1<<i
    if(mask)result.push({p,mask})
  }
  return result
}
export type Camera = {yaw:number, pitch:number, zoom:number, x:number, y:number}
export const home = (): Camera => ({yaw:.64, pitch:.49, zoom:1, x:0, y:0})
type Vec = [number, number]
type Projection={point:(x:number,y:number,z:number)=>Vec, axes:Vec[],depth:number[]}
const views=new WeakMap<HTMLCanvasElement,Projection>()

export function displacement(canvas:HTMLCanvasElement,axis:number,dx:number,dy:number){
  const [x,y]=views.get(canvas)!.axes[axis]
  if(x*x+y*y<1)return 0
  return Math.round((dx*x+dy*y)/(x*x+y*y))
}

export function pick(canvas:HTMLCanvasElement,points:Point[],x:number,y:number){
  const {point,axes,depth}=views.get(canvas)!
  let best=-Infinity,hit:Point|undefined
  for(const p of points){
    const [cx,cy]=point(p[0]+.5,p[1]+.5,p[2]+.5)
    // The projected cube is the intersection of strips parallel to its three edges.
    const inside=axes.every(([a,b])=>Math.abs((x-cx)*b-(y-cy)*a)<=
      axes.reduce((sum,[u,v])=>sum+Math.abs(u*b-v*a),0)/2+1e-8)
    if(!inside)continue
    const d=depth[0]*p[0]+depth[1]*p[1]+depth[2]*p[2]
    if(d>best){best=d;hit=p}
  }
  return hit
}

function texture(base: string,light:string,small:boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = base
  ctx.fillRect(0,0,32,32)
  ctx.fillStyle=light
  ctx.fillRect(0,0,32,32)
  let seed = 421
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for(let i=0;!small&&i<105;i++) {
    ctx.fillStyle = random()>.5 ? '#c8ffd820' : '#033d4620'
    ctx.fillRect(2*Math.floor(random()*16),2*Math.floor(random()*16),2,2)
  }
  for(const p of small?[]:[0,16]){
    ctx.fillStyle='#1b453952'
    ctx.fillRect(p,0,1,32); ctx.fillRect(0,p,32,1)
    ctx.fillStyle='#eeffdb55'
    ctx.fillRect(p+1,1,1,31); ctx.fillRect(1,p+1,31,1)
  }
  ctx.strokeStyle=small?'#143e4126':'#153f41a8'
  ctx.strokeRect(.5,.5,31,31)
  return canvas
}
let last='',tiles:HTMLCanvasElement[]=[],smallTiles:HTMLCanvasElement[]=[]
export function draw(canvas:HTMLCanvasElement, size:number[], cam:Camera, axes:boolean,
                     block:string, surface:ReturnType<typeof mesh>|null, icon=false,
                     selected:Point[]=[],offset:Point=[0,0,0],ghost:Point[]=[],blocked=false){
  if(last!==block){
    const shades=['#0c27394a','#fffed745','#00000000']
    tiles=shades.map(light=>texture(color(block),light,false))
    smallTiles=shades.map(light=>texture(color(block),light,true))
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
  views.set(canvas,{point,depth,axes:u.map(([x,y])=>[x*scale,y*scale])})
  const patterns=(scale<23?smallTiles:tiles).map(t=>c.createPattern(t,'repeat')!)
  function side(face:number,v:number[],dims:number[]){
    if(abs(depth[face])<.00001) return
    const i=(face+1)%3,j=(face+2)%3
    if(depth[face]>0) v[face]+=dims[face]
    const origin=point(v[0],v[1],v[2])
    c.save()
    c.translate(...origin)
    c.transform(u[i][0]*scale,u[i][1]*scale,u[j][0]*scale,u[j][1]*scale,0,0)
    c.scale(1/32,1/32)
    c.imageSmoothingEnabled=scale<23
    c.fillStyle=patterns[face]
    c.fillRect(0,0,32*dims[i],32*dims[j])
    if(face===1 && b<0){c.fillStyle='#15363855';c.fillRect(0,0,32*dims[i],32*dims[j])}
    c.restore()
  }
  if(surface){
    const distance=({p}:{p:Point})=>p[0]*depth[0]+p[1]*depth[1]+p[2]*depth[2]
    for(const {p,mask} of [...surface].sort((l,r)=>distance(l)-distance(r))){
      for(let f=0;f<3;f++) if(mask & (1<<(2*f+(depth[f]>0?1:0)))) side(f,[...p],[1,1,1])
    }
  }else{
    for(let f=0;f<3;f++) side(f,[0,0,0],size)
  }
  for(const p of ghost){
    for(let f=0;f<3;f++)side(f,[...p],[1,1,1])
  }
  for(const p of [...selected,...ghost]){
    const stroke=selected.includes(p)?'#f39712':blocked?'#e33d45':'#098650'
    for(let i=0;i<3;i++)for(let a=0;a<2;a++)for(let b=0;b<2;b++){
      const q:Point=[...p]
      q[(i+1)%3]+=a;q[(i+2)%3]+=b
      const from=point(...q)
      q[i]++
      line(from,point(...q),stroke,2)
    }
  }
  if(axes){
    const origin=point(...offset)
    c.font='bold 13px Segoe UI'
    c.textAlign='center';c.textBaseline='middle'
    for(const [i,color] of ['#ce5140','#28884b','#3572ce'].entries()){
      const length=Math.max(0,size[i]-offset[i])*scale+32
      const end:Vec=[origin[0]+u[i][0]*length,origin[1]+u[i][1]*length]
      c.setLineDash([5,3]);line(origin,end,color,1.8);c.setLineDash([])
      c.beginPath();c.arc(...end,11,0,Math.PI*2);c.fillStyle=color;c.fill()
      c.fillStyle='white';c.fillText('XYZ'[i],...end)
    }
    c.fillStyle='#182f36';c.beginPath();c.arc(...origin,4,0,Math.PI*2);c.fill()
  }
}
