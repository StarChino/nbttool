<script lang="ts">
  import { onMount } from 'svelte'
  import { draw, home, mesh, type Point } from './view'
  import Picker from './Picker.svelte'
  let canvas:HTMLCanvasElement, icon:HTMLCanvasElement, about:HTMLDialogElement
  let size = $state([7,4,5])
  let axes = $state(false)
  let camera = $state(home())
  let drag = $state<{pan:boolean,id:number,x:number,y:number} | null>(null)
  let busy=$state(false), notice=$state(""), timer:number
  type Design={size:number[],block:string,properties:Record<string,string>,points:Point[]}
  type Api = {
    export_design:(size:number[],block:string,properties:Design['properties'],points:Point[]|null)=>Promise<string>
    import_design:()=>Promise<Design|{error:string}|null>
    open_repo:()=>void
  }
  let block=$state('minecraft:oxidized_cut_copper')
  let original=$state.raw<Design|null>(null)
  let surface=$derived(original && original.points.length!==size[0]*size[1]*size[2] ? mesh(original.points) : null)
  const props=$derived(original?.block===block ? original.properties : {})
  async function load(){
    const bridge=api()
    if(!bridge) return message('请在 NBTTool 桌面窗口中导入')
    busy=true
    try{
      const data=await bridge.import_design()
      if(!data)return
      if('error' in data)return message(data.error)
      original=data;size=[...data.size];block=data.block;camera=home()
      message('已导入 '+data.points.length+' 个方块')
    }catch{message('读取失败，已保留当前设计')}
    finally{busy=false}
  }
  const api = () => (window as Window & {pywebview?:{api:Api}}).pywebview?.api
  const labels=['长度','高度','宽度']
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
    drag={pan:e.button!==0||e.shiftKey,id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  function move(e:PointerEvent){
    if(!drag || drag.id!==e.pointerId) return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag.x=e.clientX;drag.y=e.clientY
    if(drag.pan){camera.x+=dx;camera.y+=dy}
    else {camera.yaw-=dx*.009;camera.pitch=Math.max(-1.56,Math.min(1.56,camera.pitch+dy*.009))}
  }
  function update(i:number,n:number){
    if(Number.isInteger(n)&&n>=1&&n<=48) size[i]=n
  }
  function message(text:string){
    notice=text;clearTimeout(timer);timer=window.setTimeout(()=>notice='',4000)
  }
  async function save(){
    const bridge=api()
    if(!bridge) return message('请在 NBTTool 桌面窗口中导出')
    busy=true
    try{
      const name=await bridge.export_design([...size],block,props,original?.points??null)
      if(name) message('已导出 '+name)
    }catch(e){message('导出失败，请检查保存路径和 .nbt 扩展名')}
    finally{busy=false}
  }
  let frame=0
  function paint(el:HTMLCanvasElement,s:number[],cam:typeof camera,show:boolean,id:string,model:typeof surface){
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>draw(el,s,cam,show,id,model))
  }
  $effect(()=>paint(canvas,[...size],{...camera},axes,block,surface))
  $effect(()=>draw(icon,[1,1,1],home(),false,block,null,true))
  onMount(()=>{
    const observer=new ResizeObserver(()=>{
      paint(canvas,size,camera,axes,block,surface)
      draw(icon,[1,1,1],home(),false,block,null,true)
    })
    observer.observe(canvas);observer.observe(icon)
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);clearTimeout(timer)}
  })
</script>

{#snippet glyph(key:keyof typeof paths)}
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d={paths[key]}/></svg>
{/snippet}

<aside class="left">
  <button class="brand" onclick={()=>about.showModal()}>
    <svg width="32" height="34" viewBox="0 0 32 34" aria-hidden="true"><path fill="#63cca1" d="M16 0 31 8 16 16 1 8Z"/><path fill="#13866c" d="M1 10 15 18 15 34 1 26Z"/><path fill="#124940" d="M31 10 17 18 17 34 31 26Z"/></svg>
    NBTTool <span>{@render glyph('info')}</span>
  </button>
  <section>
    <h3>{@render glyph('cube')}建筑方块</h3>
    <div class="tile"><canvas bind:this={icon}></canvas></div>
    {#key original}
      <Picker {block} choose={id=>block=id}/>
    {/key}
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
      <button disabled={busy} onclick={load}>导入</button>
      <button class="primary" disabled={busy} onclick={save}>{@render glyph('down')}导出 NBT</button>
    </div>
  </header>
  <div class="viewport">
    <canvas bind:this={canvas} aria-label="三维结构预览" class={{dragging:drag!==null}}
      onpointerdown={start} onpointermove={move} onlostpointercapture={()=>drag=null}
      onwheel={wheel} oncontextmenu={e=>e.preventDefault()} ondblclick={()=>camera=home()}></canvas>
    <div class="viewlabel"><span class="dot"></span>正交视图</div>
    {#if notice}<div role="status">{notice}</div>{/if}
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
    {#if original}
    <h3>已导入蓝图</h3>
    <div class="shape">{@render glyph('cube')}单材质结构</div>
    <p>保留原始尺寸和空洞。换材将作用于全部方块。</p>
    {#each Object.entries(props) as [key,value]}
      <p>{key}<strong>{value}</strong></p>
    {/each}
    <button class="restore" onclick={()=>{
      if(confirm('返回长方体将关闭导入的结构，确定继续？')){
        original=null;size=[7,4,5];camera=home()
      }
    }}>返回长方体</button>
    {:else}
    <h3>几何图形</h3>
    <div class="shape">{@render glyph('cube')}长方体 <small>实心</small></div>
    <h3>尺寸 <small>单位 · 格</small></h3>
    {#each size as n,i}
      <div class="row">
        <label for={'dim'+i}><b>{'XYZ'[i]}</b>{labels[i]}</label>
        <div class="step">
          <button aria-label={'减小'+labels[i]} disabled={n<=1} onclick={()=>update(i,n-1)}>{@render glyph('minus')}</button>
          <input id={'dim'+i} type="number" min="1" max="48" value={n}
            oninput={e=>update(i,e.currentTarget.valueAsNumber)}
            onblur={e=>e.currentTarget.value=String(size[i])}
            onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
          <button aria-label={'增加'+labels[i]} disabled={n>=48} onclick={()=>update(i,n+1)}>{@render glyph('plus')}</button>
        </div>
      </div>
    {/each}
    <button class="restore" onclick={()=>size=[7,4,5]}>{@render glyph('back')}恢复默认尺寸</button>
    {/if}
  </section>
  <section class="stats">
    <h3>结构信息</h3>
    <p>方块总数 <strong>{original?.points.length??size[0]*size[1]*size[2]} 块</strong></p>
    <p>尺寸 <strong>{size.join(' × ')}</strong></p>
    <p>目标版本 <strong>Java 1.21.1</strong></p>
  </section>
</aside>
<dialog bind:this={about}>
  <h2>NBTTool</h2><p>机械动力蓝图工具 · 桌面原型 P03</p>
  <p>支持单材质蓝图导入与换材。方块形状和颜色为示意，游戏内效果待验证。</p>
  <p>使用许可尚未指定。GitHub 私有仓库需要访问权限。</p>
  <div><button onclick={()=>api()?.open_repo()}>GitHub 仓库 ↗</button><button class="primary" onclick={()=>about.close()}>关闭</button></div>
</dialog>
