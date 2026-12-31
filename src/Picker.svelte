<script lang="ts">
  import {color,groups,displayName,matches,names,sources} from './catalog'
  let {block,choose}:{block:string,choose:(id:string)=>void}=$props()
  let dialog:HTMLDialogElement
  let active=$state(''), search=$state(''), draft=$state(''), warning=$state('')
  let list=$derived((active==='*' ? Object.keys(names) :
    groups.find(group=>group.key===active)?.ids??[]).filter(id=>matches(id,search)))
  $effect(()=>{draft=block;warning=''})
  function select(id:string){
    choose(id);draft=id;warning='';dialog.close()
  }
  function show(group='',term=''){
    active=group;search=term
    if(!dialog.open) dialog.showModal()
  }
  function submit(){
    const key=draft.trim()==='气囊'?'aeronautics:white_envelope':draft.trim().toLowerCase()
    const found=Object.keys(names).filter(id=>id===key || names[id]===key)
    if(found.length===1) select(found[0])
    else if(found.length>1) show('*',key)
    else if(key===block) warning=''
    else warning='未找到该方块，已保留原用材'
  }
</script>
<strong>{displayName(block)}</strong>
<form onsubmit={e=>{e.preventDefault();submit()}}>
  <input class="id" aria-label="方块 ID" title="输入中文名称或完整 ID，回车确认" bind:value={draft}
    oninput={()=>warning=''} onkeydown={e=>{if(e.key==='Escape'){draft=block;warning=''}}}/>
  {#if draft!==block}
    <div class="pending"><span>{warning||'回车确认 · Esc 取消'}</span><button type="submit">确认</button></div>
  {/if}
</form>
<div class="source"><span class="dot"></span>{sources[block.split(':')[0]]??block.split(':')[0]}</div>
<button class="restore select" onclick={()=>show()}>选择方块 <span aria-hidden="true">⌄</span></button>
<dialog bind:this={dialog} aria-label="选择方块" class="picker">
  <div class="heading">
    {#if active}<button aria-label="返回模组列表" onclick={()=>show()}>←</button>{/if}
    <strong>{active ? sources[active]??'选择匹配项' : '选择方块来源'}</strong>
    <button aria-label="关闭选择菜单" onclick={()=>dialog.close()}>×</button>
  </div>
  {#if !active}
    {#each groups as group}
      <button class="group" onclick={()=>show(group.key)}>{group.title}<small>{group.ids.length} 个方块　›</small></button>
    {/each}
  {:else}
    <input type="search" placeholder="搜索中文名称或方块 ID" aria-label="搜索方块" bind:value={search}/>
    {#key active+search}
      <div class="list">
        {#each list as id}
          <button class={['item',{selected:id===block}]} onclick={()=>select(id)}>
            <i style:background={color(id)}></i><span>{displayName(id)}<code>{id}</code></span>
          </button>
        {:else}<p>未找到匹配方块</p>{/each}
      </div>
    {/key}
    <p>仅预览方块占位。特殊机械的外形和功能未验证。</p>
  {/if}
</dialog>
<style>
  .select{margin-top:14px;justify-content:space-between}
  .picker{width:420px;max-width:90vw;padding:20px}
  .heading,.pending{display:flex;align-items:center;justify-content:space-between}
  .heading strong{flex:1}
  .heading{margin-bottom:10px}.heading button{font-size:21px;padding:3px 10px}
  .heading button:last-child{margin-left:auto}
  .pending{font-size:11px;color:#865618;margin-bottom:6px}.pending button{padding:4px;color:#16725e}
  .group,.item{width:100%;justify-content:flex-start;text-align:left}
  .group{padding:17px 12px;border-top:1px solid var(--line)}
  .list{height:min(50vh,425px);overflow:auto;margin-top:10px}
  input[type=search]{width:100%;padding:11px;border-radius:8px;background:#f2f6f5}
  i{width:23px;height:23px;flex:none;border-radius:5px;box-shadow:inset 0 -5px #0001}
  code{display:block;font:12px Consolas;color:#657671;margin-top:3px;overflow-wrap:anywhere}
  .selected{background:#dcf4eb;color:#12654f}p{margin-bottom:0;font-size:12px}
</style>
