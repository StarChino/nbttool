<script lang="ts">
  import { onMount } from 'svelte'
  import { draw, home, mesh, displacement, pick, type Point } from './view'
  import Picker from './Picker.svelte'
  let canvas:HTMLCanvasElement, icon:HTMLCanvasElement, about:HTMLDialogElement
  import WorkerFactory from './generate.worker?worker&inline'
  import {generate,shapes,type Model} from './geometry'
  import {EDGE_LIMITS,dimensions} from './limits'
  import Formula from './Formula.svelte'
  let kind=$state(0), values=$state([7,4,5]), hollow=$state(false), thickness=$state(1)
  let source=$state('x^2+y^2+z^2 ≤ 49')
  let notices=$state('')
  let bounds=$state([-8,8,-8,8,-8,8])
  let model=$state.raw<Model>(generate(0,[7,4,5],0,''))
  let pending=$state(false)
  $effect(()=>{
    const params:Parameters<typeof generate>=[kind,[...values],hollow?thickness:0,source,[...bounds]]
    let volume=0
    try{volume=dimensions(kind,values,bounds).reduce((a,b)=>a*b,1)}catch{}
    if(volume<180000 || (kind===0&&!hollow)){
      pending=false;model=generate(...params);return
    }
    pending=true
    const worker=new WorkerFactory()
    const timer=setTimeout(()=>worker.postMessage(params),140)
    worker.onmessage=e=>{model=e.data;pending=false;worker.terminate()}
    worker.onerror=()=>{model={size:[1,1,1],points:[],warning:'',error:'计算失败，请调整范围'};pending=false;worker.terminate()}
    return ()=>{clearTimeout(timer);worker.terminate()}
  })
  import {translate,type Scene} from './edit'
  let editing=$state(false),axis=$state(1),step=$state(1)
  let selection=$state.raw<Point[]>([]),clip=$state.raw<Point[]>([])
  let history=$state.raw<Scene[]>([])
  let edited=$derived(history.at(-1))
  let scene=$derived<Scene>(edited??{size:model.size,points:model.points,
    offset:kind===6 && !model.error?[.5-bounds[0],.5-bounds[2],.5-bounds[4]]:[0,0,0]})
  let size=$derived(scene.size)
  let points=$derived(scene.points)
  let sliding=$state(false),delta=$state(0)
  const occupied=$derived(new Set(points.map(String)))
  const ghost=$derived.by(()=>{
    if(!sliding||!delta)return []
    return selection.map(p=>{
      const q:Point=[...p];q[axis]+=delta;return q
    })
  })
  const blocked=$derived.by(()=>{
    if(!ghost.length)return false
    const selected=new Set(selection.map(String))
    let min=0,max=size[axis]-1
    for(const p of ghost){
      min=Math.min(p[axis],min);max=Math.max(p[axis],max)
      if(max-min>=EDGE_LIMITS[axis] || (occupied.has(String(p))&&!selected.has(String(p))))return true
    }
    return false
  })
  function shift(n:number,copy=false){
    const group=copy?clip:selection
    if(!group.length)return message(copy?'请先复制方块':'请先选中方块')
    if(!Number.isInteger(n)||n===0)return message('偏移量应为非零整数')
    try{
      const result=translate(scene,group,axis,n,copy)
      if(copy)clip=result.selected
      else if(clip.length){
        const d=result.scene.offset[axis]-scene.offset[axis]
        if(d)clip=clip.map(p=>{const q:Point=[...p];q[axis]+=d;return q})
      }
      history=[...history.slice(-9),result.scene];selection=result.selected
    }catch(e){message((e as Error).message)}
  }
  function copySelection(){
    if(!selection.length)return message('请先选中方块')
    clip=selection;message('已复制 '+clip.length+' 块，粘贴沿所选轴偏移')
  }
  function undo(){history=history.slice(0,-1);selection=[];clip=[]}
  function key(e:KeyboardEvent){
    if(!editing||document.querySelector('dialog[open]')||e.target instanceof HTMLInputElement||
       e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return
    if(e.key==='Escape')selection=[]
    if(!e.ctrlKey)return
    const k=e.key.toLowerCase()
    if(k==='c')copySelection()
    else if(k==='v')shift(step,true)
    else if(k==='z')undo()
    else return
    e.preventDefault()
  }
  function toggleEdit(){
    if(editing && edited && !confirm('重新建模会舍弃手动调整。建议先导出蓝图，继续吗？'))return
    editing=!editing;selection=[];history=[];clip=[]
  }
  let count=$derived(edited?points.length:model.count??points.length)
  let previewSize=$derived(model.preview??size)
  let surface=$derived(count===size[0]*size[1]*size[2]?null:mesh(points))
  let previewOffset=$derived(scene.offset.map((v,i)=>v*previewSize[i]/size[i]) as Point)
  let labels=$derived(shapes[kind].labels)
  function limit(i:number){
    if(kind===0)return EDGE_LIMITS[i]
    if(kind===1||kind===2)return i===1?142:99
    if(kind===3)return 70
    if(kind===4)return i===1?70:99
    return i===0?98:49
  }
  function shape(n:number){
    kind=n;values=[...shapes[n].defaults];camera=home()
  }
  let axes = $state(false)
  let camera = $state(home())
  let drag = $state<{pan:boolean,id:number,x:number,y:number} | null>(null)
  let busy=$state(false), notice=$state(""), timer:number
  type Api = {
    export_design:(size:number[],block:string,properties:Record<string,string>,points:Point[]|string|null)=>Promise<string>
    open_repo:()=>void
    notices:()=>Promise<string>
  }
  let block=$state('aeronautics:white_envelope')
  const api = () => (window as Window & {pywebview?:{api:Api}}).pywebview?.api
  const paths = {
    cube:'M12 2 2 7.5v9L12 22l10-5.5v-9L12 2ZM2 7.5 12 13l10-5.5M12 13v9',
    down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    axes:'M4 3v17h17M4 20 19 5M1 6l3-3 3 3m10 11 4 3-4 3M13 5h6v6',
    reset:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6M8 12h8m-4-4v8',
    minus:'M5 12h14',plus:'M5 12h14M12 5v14',
    sliders:'M3 6h5m4 0h9M3 18h10m4 0h4M8 3v6h4V3zM13 15v6h4v-6z',
    mouse:'M6 8a6 6 0 0 1 12 0v8a6 6 0 0 1-12 0ZM12 6v4',
    back:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
    info:'M12 22a10 10 0 1 1 .01 0M12 11v5m0-9v.2'
  }
  function zoom(factor:number, x=0,y=0){
    const next=Math.min(5,Math.max(.25,camera.zoom*factor))
    const ratio=next/camera.zoom
    camera={...camera,x:x+(camera.x-x)*ratio,y:y+(camera.y-y)*ratio,zoom:next}
  }
  function wheel(e:WheelEvent){
    e.preventDefault()
    zoom(e.deltaY>0 ? 1/1.1 : 1.1,e.offsetX-canvas.clientWidth/2,e.offsetY-canvas.clientHeight/2)
  }
  function start(e:PointerEvent){
    if(drag) return
    canvas.setPointerCapture(e.pointerId)
    if(editing && e.button===0 && !e.shiftKey){
      const hit=pick(canvas,points,e.offsetX,e.offsetY)
      if(hit){
        const exists=selection.some(p=>String(p)===String(hit))
        if(e.ctrlKey)selection=exists?selection.filter(p=>String(p)!==String(hit)):[...selection,hit]
        else if(!exists)selection=[hit]
        sliding=true;delta=0
      }else if(!e.ctrlKey)selection=[]
    }
    drag={pan:e.button!==0||e.shiftKey,id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  function move(e:PointerEvent){
    if(!drag || drag.id!==e.pointerId) return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(sliding){delta=displacement(canvas,axis,dx,dy);return}
    drag.x=e.clientX;drag.y=e.clientY
    if(drag.pan){camera.x+=dx;camera.y+=dy}
    else {camera.yaw-=dx*.009;camera.pitch=Math.max(-1.56,Math.min(1.56,camera.pitch+dy*.009))}
  }
  function update(i:number,n:number){
    values[i]=n
  }
  function message(text:string){
    notice=text;clearTimeout(timer);timer=window.setTimeout(()=>notice='',4000)
  }
  function base64(bytes:Uint8Array){
    let raw=''
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return btoa(raw)
  }
  async function save(){
    if(pending||!count)return
    const bridge=api()
    if(!bridge) return message('请在 NBTTool 桌面窗口中导出')
    busy=true
    try{
      const name=await bridge.export_design([...size],block,{},model.bits?base64(model.bits):surface===null?null:points)
      if(name) message('已导出 '+name)
    }catch(e){message('导出失败，请检查保存路径和 .nbt 扩展名')}
    finally{busy=false}
  }
  let frame=0
  function paint(el:HTMLCanvasElement,s:number[],cam:typeof camera,show:boolean,id:string,model:typeof surface){
    cancelAnimationFrame(frame)
    const chosen=selection,offset=previewOffset,target=ghost,invalid=blocked
    frame=requestAnimationFrame(()=>draw(el,s,cam,show,id,model,false,chosen,offset,target,invalid))
  }
  $effect(()=>paint(canvas,[...previewSize],{...camera},axes,block,surface))
  $effect(()=>draw(icon,[1,1,1],home(),false,block,null,true))
  onMount(()=>{
    const observer=new ResizeObserver(()=>{
      paint(canvas,previewSize,camera,axes,block,surface)
      draw(icon,[1,1,1],home(),false,block,null,true)
    })
    observer.observe(canvas);observer.observe(icon)
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);clearTimeout(timer)}
  })
</script>

{#snippet glyph(key:keyof typeof paths)}
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d={paths[key]}/></svg>
{/snippet}

<svelte:window onkeydown={key}/>
<aside class="left">
  <button class="brand" onclick={()=>about.showModal()}>
    <svg width="32" height="34" viewBox="0 0 32 34" aria-hidden="true"><path fill="#63cca1" d="M16 0 31 8 16 16 1 8Z"/><path fill="#13866c" d="M1 10 15 18 15 34 1 26Z"/><path fill="#124940" d="M31 10 17 18 17 34 31 26Z"/></svg>
    NBTTool <span>{@render glyph('info')}</span>
  </button>
  <section>
    <h3>{@render glyph('cube')}建筑方块</h3>
    <div class="tile"><canvas bind:this={icon}></canvas></div>
    <Picker {block} choose={id=>block=id}/>
  </section>
  <section class="help"><h3>{@render glyph('mouse')}视图操作</h3>
    <p>旋转视角 <kbd>左键拖动</kbd></p><p>平移视图 <kbd>右键拖动</kbd></p>
    <p>缩放视图 <kbd>滚轮</kbd></p><p>重置视角 <kbd>双击</kbd></p>
  </section>
</aside>

<main>
  <header>
    <div class="switch">
      <button class={{active:!axes}} aria-pressed={!axes} onclick={()=>axes=false}>{@render glyph('cube')}纯预览</button>
      <button class={{active:axes}} aria-pressed={axes} onclick={()=>axes=true}>{@render glyph('axes')}坐标轴</button>
    </div>
    <div class="files">
      <button class={{active:editing}} disabled={pending||!count||!!model.preview} title={model.preview?'超过 15 万块时只支持预览和导出':'编辑方块'} onclick={toggleEdit}>{editing?'建模':'编辑'}</button>
      <button disabled={editing} class={{active:kind===6}} onclick={()=>shape(kind===6?0:6)}>{kind===6?'图形':'公式'}</button>
      <button class="primary" disabled={busy||pending||!count} onclick={save}>{@render glyph('down')}{busy?'处理中':'导出 NBT'}</button>
    </div>
  </header>
  <div class="viewport">
    <canvas bind:this={canvas} aria-label="三维结构预览" class={{dragging:drag!==null}}
      onpointerdown={start} onpointermove={move} onpointerup={()=>{if(sliding&&delta)shift(delta);sliding=false;delta=0}}
      onlostpointercapture={()=>{drag=null;sliding=false;delta=0}}
      onwheel={wheel} oncontextmenu={e=>e.preventDefault()} ondblclick={()=>camera=home()}></canvas>
    <div class="viewlabel"><span class="dot"></span>正交视图</div>
    {#if pending}<div role="status">正在计算新模型…</div>
    {:else if model.error}<div role="status">{model.error}</div>
    {:else if ghost.length}<div role="status">{blocked?'目标已占用或越界':'松开移动'} · {'XYZ'[axis]} {delta} 格</div>
    {:else if notice}<div role="status">{notice}</div>{/if}
    <div class="tools">
      <button aria-label="缩小" onclick={()=>zoom(1/1.2)}>{@render glyph('minus')}</button>
      <button title="还原缩放" onclick={()=>zoom(1/camera.zoom)}>{Math.round(camera.zoom*100)}%</button>
      <button aria-label="放大" onclick={()=>zoom(1.2)}>{@render glyph('plus')}</button>
      <button aria-label="重置视角" title="重置视角" onclick={()=>camera=home()}>{@render glyph('reset')}</button>
    </div>
  </div>
</main>

<aside class="right">
  <div class="title">{@render glyph('sliders')}模型参数</div>
  <section>
    {#if editing}
    <h3>编辑方块 <small>选中 {selection.length} 块</small></h3>
    <p>单击选中，Ctrl 多选。拖动选区沿所选轴移动，拖动空白处旋转。</p>
    <div class="switch">
      {#each ['X','Y','Z'] as label,i}
        <button class={{active:axis===i}} onclick={()=>axis=i}>{label}</button>
      {/each}
    </div>
    <p>{sliding?'拖动偏移 '+delta+' 格':'移动与粘贴偏移（格）'}</p>
    <div class="step">
      <button onclick={()=>shift(-step)}>−</button>
      <input type="number" min={-EDGE_LIMITS[axis]} max={EDGE_LIMITS[axis]} bind:value={step} aria-label="偏移"/>
      <button onclick={()=>shift(step)}>+</button>
    </div>
    <div class="files">
      <button onclick={copySelection}>复制</button>
      <button onclick={()=>shift(step,true)}>粘贴</button>
      <button onclick={undo} disabled={!edited}>撤销</button>
    </div>
    <p>Ctrl+C 复制 · Ctrl+V 粘贴 · Ctrl+Z 撤销</p>
    {:else}
    <h3>建模方式</h3>
    <select class="shape" aria-label="几何图形" value={kind} onchange={e=>shape(+e.currentTarget.value)}>
      {#each shapes as item,i}<option value={i}>{item.name}</option>{/each}
    </select>
    {#if kind===6}
    <Formula bind:source/>
    <h3>取值范围 <small>整数，含两端</small></h3>
    {#each ['X','Y','Z'] as axis,i}
      <div class="limits">
        <b>{axis}</b>
        <input type="number" aria-label={axis+' 下限'} bind:value={bounds[i*2]}/> 至
        <input type="number" aria-label={axis+' 上限'} bind:value={bounds[i*2+1]}/>
      </div>
    {/each}
    <div class={['closure',{caution:!model.closure?.includes('显示闭合')}]} title="根据格点和六面边界采样估计，不是数学证明">闭曲面检测 · {model.closure??'无法判断'}</div>
    {:else}
    <h3>尺寸 <small>上限 200 × 142 × 200</small></h3>
    {#each values as n,i}
      <div class="row">
        <label for={'dim'+i}>{#if kind===0}<b>{'XYZ'[i]}</b>{/if}{labels[i]}</label>
        <div class="step">
          <button aria-label={'减小'+labels[i]} disabled={n<=1} onclick={()=>update(i,n-1)}>{@render glyph('minus')}</button>
          <input id={'dim'+i} type="number" min="1" max={limit(i)} value={n}
            oninput={e=>update(i,e.currentTarget.valueAsNumber)}
            onblur={()=>values[i]=Math.min(limit(i),Math.max(1,Math.round(values[i])||1))}
            onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
          <button aria-label={'增加'+labels[i]} disabled={n>=limit(i)} onclick={()=>update(i,n+1)}>{@render glyph('plus')}</button>
        </div>
      </div>
    {/each}
    {/if}
    <label class="hollow"><input type="checkbox" bind:checked={hollow}/>中空</label>
    {#if hollow}
      <label class="wall">壁厚 <input type="range" min="1" max="24" bind:value={thickness}/>{thickness} 格</label>
    {/if}
    {#if model.error||model.warning}<p class="warn">{model.error||model.warning}</p>{/if}
    <button class="restore" onclick={()=>{shape(kind);if(kind===6)bounds=[-8,8,-8,8,-8,8]}}>{@render glyph('back')}恢复默认尺寸</button>
    {/if}
  </section>
  <section class="stats">
    <h3>结构信息</h3>
    {#if model.preview}<p class="warn">超过 15 万块，暂停逐块编辑。{model.bits?'预览已简化，导出保留完整坐标。':''}游戏端可能限制大型蓝图。</p>{/if}
    <p>方块总数 <strong>{count} 块</strong></p>
    <p>尺寸 <strong>{size.join(' × ')}</strong></p>
    <p>目标版本 <strong>Java 1.21.1</strong></p>
  </section>
</aside>
<dialog bind:this={about}>
  <h2>NBTTool</h2><p>机械动力蓝图工具 · 1.0</p>
  <p>支持几何体、公式建模与单材质导出。方块形状和颜色为示意，游戏内效果待验证。</p>
  <p>使用许可尚未指定。GitHub 私有仓库需要访问权限。</p>
  <details ontoggle={async e=>{
    if(e.currentTarget.open && !notices)notices=await api()?.notices()??'请在桌面程序中查看'
  }}>
    <summary>第三方许可</summary>
    <pre>{notices}</pre>
  </details>
  <div><button onclick={()=>api()?.open_repo()}>GitHub 仓库 ↗</button><button class="primary" onclick={()=>about.close()}>关闭</button></div>
</dialog>
