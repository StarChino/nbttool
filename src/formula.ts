// Closed grammar: compile arithmetic into closures, never execute input as JS.
type Term=(x:number,y:number,z:number)=>number
export function formula(input:string){
  if(input.length>240) throw Error('公式过长')
  const s=input.replace(/×/g,'*').replace(/÷/g,'/').replace(/²/g,'^2').replace(/³/g,'^3').replace(/−/g,'-').replace(/\\left|\\right|\s/g,'').replace(/\\(?:cdot|times)/g,'*')
    .replace(/\\leq?|≤/g,'<=').replace(/\\geq?|≥/g,'>=')
  const tokens=s.match(/\\[a-z]+|\d+(?:\.\d+)?|[<>]=?|./g)??[]
  let i=0
  const peek=()=>tokens[i]??''
  function take(t:string){if(peek()===t){i++;return true}return false}
  function group():Term{
    const close=take('{')?'}':take('(')?')':''
    if(!close)throw Error('请用花括号或圆括号包围参数')
    const value=sum()
    if(!take(close))throw Error('缺少 '+close)
    return value
  }
  function atom():Term{
    if(peek()==='('||peek()==='{')return group()
    if(take('x'))return x=>x
    if(take('y'))return (_,y)=>y
    if(take('z'))return (_,__,z)=>z
    if(/^\d/.test(peek())){const n=Number(tokens[i++]);return ()=>n}
    throw Error('无法识别 '+(peek()||'空表达式'))
  }
  function power():Term{
    if(take('-')){const a=power();return (...v)=>-a(...v)}
    const a=atom()
    if(!take('^'))return a
    const b=power()
    return (...v)=>a(...v)**b(...v)
  }
  function product():Term{
    let value=power()
    while(peek()==='*'||peek()==='/'||/^[xyz({\\]/.test(peek())){
      const divide=take('/')
      if(!divide)take('*')
      const a=value,b=power()
      value=divide?(...v)=>a(...v)/b(...v):(...v)=>a(...v)*b(...v)
    }
    return value
  }
  function sum():Term{
    let value=product()
    while(peek()==='+'||peek()==='-'){
      const sign=tokens[i++]==='+'?1:-1
      const a=value,b=product()
      value=(...v)=>a(...v)+sign*b(...v)
    }
    return value
  }
  const left=sum(),op=tokens[i++]
  if(!['<=','>=','<','>','='].includes(op))throw Error('请使用 ≤、≥、<、> 或 =')
  const right=sum()
  if(peek())throw Error('请检查 '+peek()+' 附近的表达式')
  return {op, sample:(x:number,y:number,z:number)=>{
    const a=left(x,y,z),b=right(x,y,z)
    if(!Number.isFinite(a)||!Number.isFinite(b))throw Error('范围内存在未定义值')
    return op==='>'||op==='>='?b-a:a-b
  }}
}
