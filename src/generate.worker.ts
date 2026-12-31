import {generate} from './geometry'
self.onmessage=(e:MessageEvent<Parameters<typeof generate>>)=>{
  const result=generate(...e.data)
  self.postMessage(result,{transfer:result.bits?[result.bits.buffer]:[]})
}
