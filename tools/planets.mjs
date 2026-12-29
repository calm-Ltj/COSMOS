// Offline texture build only. Use node tools/planets.mjs --fetch to download the sources.
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,statSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'
const sources = {
  earth:'world.200407.3x5400x2700.jpg',
  moon:'lroc_color_2k.jpg',
  elevation:'ldem_4_uint.tif',
  clouds:'2k_earth_clouds.jpg',
  night:'2k_earth_nightmap.jpg',
  normal:'2k_earth_normal_map.tif',
  ocean:'2k_earth_specular_map.tif',
  mercury:'2k_mercury.jpg',
  venus:'2k_venus_atmosphere.jpg',
  mars:'2k_mars.jpg',
  jupiter:'2k_jupiter.jpg',
  saturn:'2k_saturn.jpg',
  rings:'2k_saturn_ring_alpha.png',
  uranus:'2k_uranus.jpg',
  neptune:'2k_neptune.jpg',
  sun:'2k_sun.jpg'
}
const sss='https://www.solarsystemscope.com/textures/download/'
const nasa='https://assets.science.nasa.gov/content/dam/science/'
const url=(name)=> (name.startsWith('world.')?nasa+'esd/eo/images/bmng/bmng-base/july/':name.startsWith('l')?nasa+'cds/svs/a000000/a004700/a004720/':sss)+name
const input=fileURLToPath(new URL('planet-downloads/',import.meta.url))
const output=fileURLToPath(new URL('../public/assets/planets/',import.meta.url))
mkdirSync(input,{recursive:true})
mkdirSync(output,{recursive:true})
const credits=[]
for(const [key,small] of Object.entries(sources)){
  let large=small.replace(/^2k_/,key==='venus'?'4k_':'8k_')
  if(key==='elevation')large='ldem_16_uint.tif'
  if(key==='moon')large='lroc_color_poles_4k.tif'
  if(['normal','rings','ocean','uranus','neptune'].includes(key))large=small
  for (const f of new Set([small,large])){
    if(process.argv.includes('--fetch')&&!existsSync(input+f)){
      try{execFileSync('curl.exe',['--fail','--silent','--show-error','--location','--retry','2','-o',input+f,url(f)])}
      catch(e){if(f===small)throw e}
    }
  }
  const sizes=key==='rings'?[2048]:[512,1024,2048,...(large!==small||key==='earth'?[4096]:[])]
  const used=new Set()
  for(const width of sizes){
    const file=width>=4096||(width===2048&&key==='elevation')?large:small
    const dest=output+key+'-'+width+'.webp'
    if(!existsSync(input+file)||!statSync(input+file).size)continue
    try{
      const source=sharp(input+file)
      if(key==='elevation')source.greyscale()
      source.resize({width,withoutEnlargement:true})
      const info=await source.webp({quality:width<=512?82:width<=2048?90:89,lossless:key==='rings'}).toFile(dest)
      used.add(url(file))
      console.log(key,width,info.width,Math.round(info.size/1024)+'KB')
    }catch(e){if(file===small)throw e;console.warn('Optional texture unavailable',file,e.message)}
  }
  credits.push('- '+key+' — '+[...used].map(u=>'['+u.split('/').pop()+']('+u+')').join(' · '))
}
writeFileSync(output+'sources.md',`# COSMOS 3.0 · 行星贴图来源

地球昼面采用 [NASA Earth Observatory · Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/) 的 2004 年 7 月全球合成影像。Credit: NASA Earth Observatory (Reto Stöckli)。

月面色彩与地形来源为 [NASA’s Scientific Visualization Studio · CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/)，采用 Lunar Reconnaissance Orbiter 的 LROC、LOLA 数据。参见 [NASA 媒体使用指南](https://www.nasa.gov/nasa-brand-center/images-and-media/)。

地球云层、夜景、法线、太阳和其他行星、土星环素材来自 [Solar System Scope](https://www.solarsystemscope.com/textures/)，由作者按 [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) 授权。

在 COSMOS 中，这些素材按设备画质重新采样、转为 WebP，并通过实时着色器计算光照、光晕和色调。云层、城市灯光、天体自转速度和相位均为演示效果，与实时观测无关。项目独立制作，未获上述机构背书。

## 地形、光照与颜色

- 火星使用 [NASA 行星数据系统 MGS MOLA MEGDR](https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/) 的全球测高网格 [megt90n000eb.img](https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/megt90n000eb.img)（每度 16 个采样点）。Credit: NASA / GSFC / MOLA Science Team。
- 水星使用 [USGS Astrogeology · Mercury MESSENGER Global DEM 665m](https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m) 的 [Mercury_Messenger_USGS_DEM_Global_665m_v2.tif](https://planetarymaps.usgs.gov/mosaic/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif)。Credit: USGS / NASA / Johns Hopkins University Applied Physics Laboratory / Carnegie Institution of Washington。
- 将以上两份原始数据放在 tools/planet-downloads 下，运行 node tools/relief.mjs mars mercury 可重建三档高程纹理。处理包括单位转换、经度对齐、重采样与灰度压缩。月球、水星、火星的坡度和近距离遮蔽由高程计算。为便于看到坑缘和谷壁，画面放大了地形起伏，光照角度为演示设定。请勿从阴影反推实际高度。
- 金星、天王星和海王星默认增强色差并叠加模拟云丝。「近似自然色」降低反差，近似可见光外观。两种模式均未经光谱定标。参考 [NASA 金星云纹](https://science.nasa.gov/photojournal/venus-colorized-clouds/)、[哈勃冰巨行星观测](https://science.nasa.gov/asset/hubble/uranus-and-neptune/) 和 [牛津大学冰巨行星颜色研究](https://www.ox.ac.uk/news/2024-01-05-new-images-reveal-what-neptune-and-uranus-really-look-0)。海王星的暗斑与伴生亮云沿用原贴图，描述历史风暴形态。
- 土星的[北极六边形急流](https://science.nasa.gov/mission/cassini/science/saturn/hexagon-in-motion/)与[卡西尼环缝](https://science.nasa.gov/photojournal/the-great-divide/)按形态模拟。土星和天王星的环系均有简化，细环宽度和亮度经调整。
- 太阳表面叠加了程序生成的米粒组织、黑子群与日珥。「白光光球」是色调和结构示意。其余恒星表面、磁活动和双星间距为艺术重建。运行 node tools/granules.mjs 可重新生成对流纹理。木星近景使用 [哈勃 OPAL 观测拼图](./jupiter-opal.md)。

## 原始下载地址

`+credits.join('\n')+'\n')
