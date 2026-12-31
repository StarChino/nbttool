export const WIDTH=200
export const WORLD_HEIGHT=142
export const EDGE_LIMITS=[WIDTH,WORLD_HEIGHT,WIDTH]
export function checkSize(size:number[]){
  const limits=EDGE_LIMITS
  if(size.length!==3 || size.some((n,i)=>!Number.isSafeInteger(n)||n<1||n>limits[i]))
    throw Error('X、Z 各限 1–200 格，Y 限 1–142 格')
}
export function dimensions(kind:number,args:number[],bounds:number[]){
  const [a,b,c]=args
  if(args.some(n=>!Number.isInteger(n)||n<1))throw Error('尺寸应为正整数')
  if(kind===5 && (b>=a||a+b>99))throw Error('主半径须大于管半径，两者之和不超过 99')
  if(kind===6 && bounds.some(v=>!Number.isSafeInteger(v)))throw Error('请填写完整的整数范围')
  const d=2*a+1
  const size=kind===6?[0,2,4].map(i=>bounds[i+1]-bounds[i]+1):[[a,b,c],[d,b,d],[d,b,d],[d,d,d],[d,2*b+1,2*c+1],[d+2*b,2*b+1,d+2*b]][kind]
  if(size.some(n=>n<1))throw Error('下限不能大于上限')
  checkSize(size)
  return size
}
