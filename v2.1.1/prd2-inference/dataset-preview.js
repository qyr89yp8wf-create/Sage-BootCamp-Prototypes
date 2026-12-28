// Graphical inference datasets share the normal dataset detail drawer.
window.visionLab.DatasetPreview = function DatasetPreview({react, dataset}) {
  const {useState,useMemo,useEffect,useRef,createElement:h}=react;
  const [tab,setTab]=useState(0);
  const [images,setImages]=useState([]);
  const [manifest,setManifest]=useState(null);
  const [error,setError]=useState('');
  const tabs=useRef([]);
  const limit=10;
  const sources=useMemo(()=>{
    const paths=new Set(), packs=new Map(), files=[];
    for(const row of dataset.rows){
      const key=row.archiveKey;
      if(key&&!packs.has(key)){
        let entries;
        packs.set(key,()=>entries??=inferenceArchives.openArchive(key).then(inferenceArchives.zipEntries));
      }
      for(const path of row.images||[row.image].filter(Boolean)){
        const id=JSON.stringify([key,path]);
        if(paths.has(id))continue;
        paths.add(id);
        if(files.length<limit)files.push({key,path,name:row.sourceZip});
      }
    }
    return {packs,files,count:paths.size};
  },[dataset]);
  useEffect(()=>{
    let active=true;
    async function read(){
      if(!sources.packs.size){
        return dataset.rows.map(row=>JSON.stringify({messages:[{role:'user',content:[
          {type:'image',image:'images/'+row.image},{type:'text',text:row.question}
        ]}]}));
      }
      const groups=await Promise.all([...sources.packs.values()].map(async archive=>{
        const entries=await archive();
        const bytes=await entries.get('inference.jsonl')();
        return new TextDecoder().decode(bytes).split(/\r?\n/).filter(line=>line.trim());
      }));
      return groups.flat();
    }
    read().then(lines=>{if(active)setManifest(lines)}).catch(()=>{
      if(active)setError('无法读取样本清单，请重新导入原始 ZIP。');
    });
    return ()=>{active=false};
  },[sources,dataset]);
  useEffect(()=>{
    if(tab!==1)return;
    let active=true;
    const urls=[];
    setImages([]);
    (async()=>{
      for(const {key,path} of sources.files){
        if(!active)return;
        let src;
        try{
          if(key){
            const entries=await sources.packs.get(key)();
            const bytes=await entries.get(path)();
            if(!active)return;
            src=URL.createObjectURL(new Blob([bytes]));urls.push(src);
          }else src=path;
          const img=new Image();img.src=src;await img.decode();
        }catch{src=null}
        if(active)setImages(prev=>[...prev,src]);
      }
    })();
    return ()=>{active=false;urls.forEach(url=>URL.revokeObjectURL(url))};
  },[tab,sources]);
  function exportManifest(){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([manifest.join('\n')+'\n'],{type:'application/x-ndjson;charset=utf-8'}));
    link.download='inference.jsonl';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const labels=['样本清单','图片目录'];
  const total=tab?sources.count:manifest?.length??dataset.rows.length;
  const select=index=>{setTab(index);tabs.current[index].focus()};
  const directory=h('ul',{className:'vd-directory','aria-label':'包内图片路径'},sources.files.map(({path,key,name},i)=>{
    const label=!key?'images/'+path:sources.packs.size>1?name+' / '+path:path;
    const src=images[i],loading=i===images.length;
    return h('li',{key:i},h('code',{title:label},label),
      h('div',{className:'vd-image-frame','aria-busy':src===undefined},src?h('img',{src,alt:label}):
        h('span',{className:'vd-image-status'+(loading?' is-loading':'')},src===null?'图片读取失败':loading?'图片加载中…':'等待加载')));
  }));
  return h('div',{className:'vd-preview'},
    h('div',{className:'vd-tabs',role:'tablist','aria-label':'图文数据预览'},
      labels.map((label,i)=>h('button',{type:'button',role:'tab',key:i,ref:node=>tabs.current[i]=node,
        id:'vd-tab-'+i,'aria-selected':i===tab,tabIndex:i===tab?0:-1,'aria-controls':'vd-panel',
        onClick:()=>setTab(i),onKeyDown:e=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
          e.preventDefault();e.stopPropagation();select(e.key==='Home'?0:e.key==='End'?1:1-i);
        }},label))),
    h('div',{className:'vd-tab-panel',id:'vd-panel',role:'tabpanel','aria-labelledby':'vd-tab-'+tab},
      h('div',{className:'vd-preview-bar'},h('strong',null,labels[tab]+' · 预览 '+Math.min(total,limit)+' / '+total+(tab?' 张':' 条')),
        tab===0&&h('button',{type:'button',className:'vd-action',disabled:!manifest?.length,onClick:exportManifest},'导出样本清单')),
      h('p',{className:'vd-preview-hint'},'仅展示部分内容，完整数据请导出查看'),
      tab?directory:error?h('p',{role:'alert'},error):!manifest?h('p',null,'样本清单加载中…'):
        h('pre',{className:'vd-code',tabIndex:0,'aria-label':'inference.jsonl 样本预览'},
          h('code',null,manifest.slice(0,limit).join('\n')))));
};
