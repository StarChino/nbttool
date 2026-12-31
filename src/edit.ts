import {checkSize} from './limits'
import type { Point } from './view'

export type Scene={points:Point[],size:number[],offset:Point}
export function translate(scene:Scene,selection:Point[],axis:number,amount:number,copy=false){
  const moved=selection.map(p=>{
    const q:Point=[...p]
    q[axis]+=amount
    return q
  })
  const keys=new Set(selection.map(String))
  const rest=copy?scene.points:scene.points.filter(p=>!keys.has(String(p)))
  const occupied=new Set(rest.map(String))
  if(moved.some(p=>occupied.has(String(p))))throw Error('目标位置已有方块')
  const lo:Point=[0,0,0],hi=[...scene.size]
  for(const p of moved)for(let j=0;j<3;j++){
    lo[j]=Math.min(lo[j],p[j])
    hi[j]=Math.max(hi[j],p[j]+1)
  }
  const size=hi.map((n,i)=>n-lo[i])
  checkSize(size)
  const shift=(p:Point):Point=>[p[0]-lo[0],p[1]-lo[1],p[2]-lo[2]]
  return {scene:{points:rest.concat(moved).map(shift),size,offset:shift(scene.offset)},selected:moved.map(shift)}
}
