import data from './blocks.json'

export const names:Record<string,string> = data
export const sources:Record<string,string> = {
  minecraft:'Minecraft 原版', create:'机械动力', aeronautics:'机械动力：航空学'
}
export const groups = Object.keys(sources).map(key=>({
  key, title:sources[key], ids:Object.keys(names).filter(id=>id.startsWith(key+':'))
}))
export const displayName = (id:string) => Object.hasOwn(names,id) ? names[id] : '目录外方块'
export const matches = (id:string,term:string) =>
  (term.trim()==='气囊' && id.endsWith('_envelope')) || id.includes(term.trim().toLowerCase()) || displayName(id).includes(term.trim())

// Approximate materials only. The preview never loads or embeds game textures.
const colors:Record<string,string> = {
  white:'#ebe9df',orange:'#e88a34',magenta:'#c353c1',light_blue:'#73c4e9',
  yellow:'#f2c33b',lime:'#8cc63e',pink:'#ee9abe',gray:'#596268',
  light_gray:'#a1a4a0',cyan:'#248c96',purple:'#8441b3',blue:'#4555ba',
  brown:'#895934',green:'#618034',red:'#bb4337',black:'#323237',
  oxidized:'#60ae98',weathered:'#88a479',copper:'#cd7c55',brass:'#d5ab54',
  gold:'#f3c239',iron:'#d1d5d6',diamond:'#64e0df',emerald:'#44c07f',
  oak:'#bb925e',spruce:'#805835',birch:'#e2cb90',cherry:'#efbcbe',
  stone_bricks:'#868686',smooth_stone:'#b9b9b9',stone:'#939496',
  andesite:'#93968e',deepslate:'#505059',levitite:'#99badd',glass:'#adcede'
}
export function color(id:string){
  const key=id.split(':')[1]
  for(const [name,value] of Object.entries(colors)){
    if(key===name || key.startsWith(name+'_')) return value
  }
  let hash=0
  for(const letter of key) hash=(hash*31+letter.charCodeAt(0))>>>0
  return 'hsl('+hash%360+' 18% 57%)'
}
