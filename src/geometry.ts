import {dimensions} from './limits'
import {formula} from './formula'
import type {Point} from './view'

export const shapes=[
  {name:'长方体',labels:['长度','高度','宽度'],defaults:[7,4,5]},
  {name:'圆柱体',labels:['半径','高度'],defaults:[6,10]},
  {name:'圆锥体',labels:['底面半径','高度'],defaults:[7,12]},
  {name:'球体',labels:['半径'],defaults:[7]},
  {name:'椭球体',labels:['X 半轴','Y 半轴','Z 半轴'],defaults:[9,5,6]},
  {name:'圆环体',labels:['主半径','管半径'],defaults:[8,3]},
  {name:'自定义公式',labels:[],defaults:[]}
]
export type Model={size:number[],points:Point[],warning:string,error:string,closure?:string,count?:number,preview?:number[],bits?:Uint8Array}
export function generate(kind:number,args:number[],wall:number,source:string,bounds=[-8,8,-8,8,-8,8]):Model{
  try{
    const [a,b,c]=args
    const size=dimensions(kind,args,bounds)
    const [w,h,l]=size
    const test=kind===6?formula(source):null
    const volume=w*h*l
    if(kind===0&&!wall&&volume>150000)
      return {size,points:[],count:volume,preview:size,warning:'',error:''}
    let neg=false,pos=false,bNeg=false,bPos=false,bZero=false
    const cells=new Uint8Array(w*h*l)
    const index=(x:number,y:number,z:number)=>(x*h+y)*l+z
    let points:Point[]=[]
    for(let i=0;i<w;i++)for(let j=0;j<h;j++)for(let k=0;k<l;k++){
      const x=i-(w-1)/2,y=j-(h-1)/2,z=k-(l-1)/2
      const r=x*x+z*z
      if(test){
        const v=test.sample(i+bounds[0],j+bounds[2],k+bounds[4])
        if(!Number.isFinite(v))throw Error('请缩小公式数值')
        cells[index(i,j,k)]=v<0?1:v>0?2:3
        neg ||= v<0; pos ||= v>0
        if(!i||!j||!k||i===w-1||j===h-1||k===l-1){
          bNeg ||= v<0;bPos ||= v>0;bZero ||= v===0
        }
        continue
      }
      const inside=kind===0?true:kind===1?r<=a*a:
        kind===2?r<=(a*(1-j/Math.max(1,b-1)))**2+1e-9:
        kind===3?r+y*y<=a*a:kind===4?(x/a)**2+(y/b)**2+(z/c)**2<=1+1e-10:
        (Math.sqrt(r)-a)**2+y*y<=b*b
      if(inside)cells[index(i,j,k)]=255
    }
    let closure:string|undefined
    if(test){
      // Half-step probes on the six faces catch narrow crossings between samples.
      if(!(bNeg&&bPos)){
        for(let axis=0;axis<3;axis++){
          const u=(axis+1)%3,v=(axis+2)%3
          const xyz:Point=[0,0,0]
          for(const edge of [0,1]){
            xyz[axis]=bounds[2*axis+edge]
            for(let a=0;a<=2*(size[u]-1);a++)for(let b=0;b<=2*(size[v]-1);b++){
              if(!(a%2||b%2))continue
              xyz[u]=bounds[2*u]+a/2;xyz[v]=bounds[2*v]+b/2
              const value=test.sample(...xyz)
              bNeg ||= value<0;bPos ||= value>0;bZero ||= value===0
            }
          }
        }
      }
      if(!neg&&!pos)throw Error('等式两侧在全部格点相等，无法确定曲面')
      closure=size.some(n=>n<3)?'无法判断，请扩展三轴范围':
        bNeg&&bPos?'未闭合或被范围截断':bZero?'接触边界，请扩大范围':
        neg&&pos?'采样显示闭合':'无法判断，未检测到内外区域'
      const strict=test.op==='<'||test.op==='>'
      const flip=test.op==='=' && bNeg && !bPos
      for(let id=0;id<volume;id++){
        const sign=cells[id]
        cells[id]=sign===3?(strict?0:test.op==='='?1:255):sign===(flip?2:1)?255:0
      }
    }
    const equation=test?.op==='='
    const layers=equation?wall||1:wall
    let removed=false
    if(layers){
      // Two sweeps compute Manhattan distance without keeping a queue of voxels.
      const outside=equation?254:0
      const plane=h*l
      for(let i=0;i<w;i++)for(let j=0;j<h;j++)for(let k=0;k<l;k++){
        const id=index(i,j,k)
        if(cells[id]>1)cells[id]=Math.min(254,i?cells[id-plane]:outside,
          j?cells[id-l]:outside,k?cells[id-1]:outside)+1
      }
      for(let i=w-1;i>=0;i--)for(let j=h-1;j>=0;j--)for(let k=l-1;k>=0;k--){
        const id=index(i,j,k)
        if(cells[id]>1)cells[id]=Math.min(cells[id],1+Math.min(
          i<w-1?cells[id+plane]:outside,j<h-1?cells[id+l]:outside,k<l-1?cells[id+1]:outside))
      }
    }
    let count=0
    for(let i=0;i<volume;i++){
      if(!cells[i])continue
      if(layers&&cells[i]>layers){removed=true;cells[i]=0}
      else count++
    }
    if(!count)throw Error('当前范围内没有可生成的方块')
    const warning=!removed&&wall?'当前壁厚未形成空腔':''
    if(count>150000){
      if(count===volume)return {size,points:[],count,preview:size,warning,error:'',closure}
      const factor=Math.ceil(Math.max(...size)/60)
      const preview=size.map(n=>Math.ceil(n/factor))
      const bits=new Uint8Array(Math.ceil(volume/8))
      const reduced=new Uint8Array(preview[0]*preview[1]*preview[2])
      for(let i=0;i<w;i++)for(let j=0;j<h;j++)for(let k=0;k<l;k++){
        const id=index(i,j,k)
        if(!cells[id])continue
        bits[id>>3]|=1<<(id&7)
        const x=Math.floor(i/factor),y=Math.floor(j/factor),z=Math.floor(k/factor)
        const key=(x*preview[1]+y)*preview[2]+z
        if(!reduced[key]){reduced[key]=1;points.push([x,y,z])}
      }
      return {size,points,count,preview,bits,warning,error:'',closure}
    }
    for(let i=0;i<w;i++)for(let j=0;j<h;j++)for(let k=0;k<l;k++){
      if(cells[index(i,j,k)])points.push([i,j,k])
    }
    return {size,points,warning,error:'',closure}
  }catch(e){return {size:[1,1,1],points:[],warning:'',error:(e as Error).message}}
}
