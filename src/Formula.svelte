<script lang="ts">
  import katex from 'katex'
  import {tick} from 'svelte'
  let {source=$bindable()}:{source:string}=$props()
  let field:HTMLTextAreaElement
  const keys=[
    ['x','x'],['y','y'],['z','z'],['²','^2'],['^','^'],
    ['+','+'],['−','-'],['×','*'],['÷','/'],['⌫','del'],
    ['(','('],[')',')'],['≤','≤'],['≥','≥'],['=','=']
  ]
  async function insert(key:string){
    const start=field.selectionStart,end=field.selectionEnd
    const a=key==='del'&&start===end?Math.max(0,start-1):start
    const text=key==='del'?'':key
    const pos=text.search(/[{(]/)
    source=source.slice(0,a)+text+source.slice(end)
    await tick()
    field.focus()
    const i=a+(pos<0?text.length:pos+1)
    field.setSelectionRange(i,i)
  }
  function render(input:string){
    if(input.length>240)return ''
    if(input.replace(/\\(?:leq?|geq?|times|cdot|left|right)/g,'').includes('\\'))return ''
    const math=input.replaceAll('<=','≤').replaceAll('>=','≥').replaceAll('*','\\cdot ')
      .replaceAll('²','^2').replaceAll('³','^3')
    try{return katex.renderToString(math,{output:'mathml',trust:false,maxExpand:60,maxSize:4})}
    catch{return ''}
  }
</script>
<textarea aria-label="LaTeX 公式" maxlength="240" bind:this={field} bind:value={source}></textarea>
<div class="math" style:font-size={source.length>18?'15px':'18px'}>{@html render(source)}</div>
<div class="keys">
  {#each keys as key}
    <button title={key[1]} onclick={()=>insert(key[1])}>{key[0]}</button>
  {/each}
</div>
<p>等号生成表面，使用 ≤ 或 ≥ 生成实体</p>
<style>
  textarea{width:100%;font:14px Consolas;resize:vertical;min-height:54px;border:1px solid #bacac6;border-radius:6px;padding:8px}
  .math{font-size:18px;text-align:center;padding:8px;overflow:auto;min-height:40px}
  .keys{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
  button{background:#f2f6f4;padding:6px 0}
  button:hover{background:#d9eee6}
  p{font-size:12px}
</style>
