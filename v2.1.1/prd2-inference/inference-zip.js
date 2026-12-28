// Match the training prototype's archive limits and directory reader.
window.inferenceArchives = (() => {
  const zipGB=1024**3;
  function zipLimitError(files){
    if(files.some(f=>f.size>zipGB))return '单个 ZIP 最大 1 GB，请拆包后添加。';
    if(files.length>5)return '每个数据集最多添加 5 个 ZIP，请先移除文件。';
    if(files.reduce((sum,f)=>sum+f.size,0)>2*zipGB)return 'ZIP 合计超过 2 GB，请调整文件后重试。';
    return '';
  }
  async function zipEntries(file){
    if(file.size>zipGB)throw Error('单个 ZIP 最大 1 GB');
    const tailOffset=Math.max(0,file.size-65557);
    const tail=new DataView(await file.slice(tailOffset).arrayBuffer());
    let end=tail.byteLength-22;
    while(end>=0 && tail.getUint32(end,true)!==0x06054b50)end--;
    if(end<0)throw Error('无法读取 ZIP 目录');
    const count=tail.getUint16(end+10,true),dirSize=tail.getUint32(end+12,true),dirStart=tail.getUint32(end+16,true);
    if(dirSize>32*1024**2||dirStart+dirSize>tailOffset+end)throw Error('ZIP 目录损坏或过大');
    const bytes=new Uint8Array(await file.slice(dirStart,dirStart+dirSize).arrayBuffer());
    const view=new DataView(bytes.buffer),entries=new Map(),decoder=new TextDecoder();
    let offset=0,total=0;
    for(let i=0;i<count;i++){
      if(view.getUint32(offset,true)!==0x02014b50)throw Error('ZIP 目录损坏');
      if(view.getUint16(offset+8,true)&1)throw Error('请移除 ZIP 密码后重试');
      const method=view.getUint16(offset+10,true), packed=view.getUint32(offset+20,true), size=view.getUint32(offset+24,true);
      const len=view.getUint16(offset+28,true), extra=view.getUint16(offset+30,true), comment=view.getUint16(offset+32,true), local=view.getUint32(offset+42,true);
      const name=decoder.decode(bytes.subarray(offset+46,offset+46+len));
      offset+=46+len+extra+comment;
      total+=size;
      if(total>4*zipGB||name.split('/').includes('..')||name.startsWith('/')||name.includes('\\')||entries.has(name))throw Error('ZIP 路径或解压体积不符合要求');
      if(name.endsWith('/'))continue;
      entries.set(name,async()=>{
        if(size>256*1024**2)throw Error('浏览器示例单个解压条目上限为 256 MB');
        const header=new DataView(await file.slice(local,local+30).arrayBuffer());
        if(header.getUint32(0,true)!==0x04034b50)throw Error('ZIP 文件头损坏');
        const start=local+30+header.getUint16(26,true)+header.getUint16(28,true);
        if(start+packed>dirStart)throw Error('ZIP 条目长度异常');
        const data=new Uint8Array(await file.slice(start,start+packed).arrayBuffer());
        if(method===0&&data.length===size)return data;
        if(method!==8)throw Error('不支持该 ZIP 压缩方式');
        const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const result=new Uint8Array(size);let written=0;
        try{while(true){const {done,value}=await reader.read();if(done)break;if(written+value.length>size)throw Error('ZIP 解压大小异常');result.set(value,written);written+=value.length;}}finally{await reader.cancel();}
        if(written!==size)throw Error('ZIP 解压大小异常');
        return result;
      });
    }
    return entries;
  }

  function openStore() {
    return new Promise((resolve,reject)=>{
      const request = indexedDB.open('bootcamp-inference-zip',1);
      request.onupgradeneeded = () => request.result.createObjectStore('archives');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function save(packages) {
    const db = await openStore();
    try {
      await new Promise((resolve,reject)=>{
        const tx = db.transaction('archives','readwrite');
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
        for(const pack of packages) tx.objectStore('archives').put(pack.file,pack.key);
      });
    } finally {
      db.close();
    }
  }

  async function openArchive(key) {
    if(key==='demo:charts'||key==='demo:temperature'){
      const response=await fetch(key==='demo:charts'?'chart-inference.zip':'temperature-inference.zip');
      if(!response.ok)throw Error('图表示例不可用');
      return response.blob();
    }
    const db = await openStore();
    try {
      const file = await new Promise((resolve,reject)=>{
        const request = db.transaction('archives').objectStore('archives').get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if(!file)throw Error("未找到原始 ZIP");
      return file;
    } finally {
      db.close();
    }
  }

  async function readPhoto(key,path) {
    const entries = await zipEntries(await openArchive(key));
    return new Blob([await entries.get(path)()]);
  }

  function validateRow(data,position) {
    if(!data || typeof data!=='object' || Array.isArray(data))
      throw Error(position+'每行须为一个 JSON 对象');
    if(data.body?.messages&&!data.messages)throw Error(position+'请按推理模板将 body.messages 移到顶层，custom_id 可放入 metadata.source_id');
    if(data.metadata!==undefined && (!data.metadata || typeof data.metadata!=='object' || Array.isArray(data.metadata)))
      throw Error(position+'metadata 格式错误，请填写 JSON 对象或移除该字段');
    if(!Array.isArray(data.messages) || !data.messages.length)
      throw Error(position+'messages 须为非空数组');
    for(const [i,message] of data.messages.entries()){
      const label=position+'第 '+(i+1)+' 条消息';
      if(!['user','assistant','system'].includes(message?.role) || (i>0 && message.role==='system'))
        throw Error(label+'的 role 缺失或无效');
      if(!(typeof message.content==='string' && message.content.trim()) &&
          !(Array.isArray(message.content) && message.content.length))
        throw Error(label+'的 content 缺失或无效');
    }
    if(data.messages.at(-1).role!=='user')throw Error(position+'请以用户提问结束');
  }

  function assignSampleId(row,index) {
    const sample_id=String(index+1).padStart(3,'0');
    return {...row,id:sample_id,sample_id};
  }

  async function parse(pack,onProgress) {
    const entries = await zipEntries(pack.file);
    const manifest = entries.get('inference.jsonl');
    if(!manifest) throw Error('ZIP 根目录缺少 inference.jsonl');
    const raw = await manifest();
    let text;
    try { text = new TextDecoder('utf-8',{fatal:true}).decode(raw).trimEnd(); }
    catch { throw Error('inference.jsonl 仅支持 UTF-8 编码'); }
    if(!text) throw Error('inference.jsonl 不能为空');
    const checked = new Set();
    const rows = [];
    const lines=text.split(/\r?\n/);
    let reported=0;
    for(const [index,line] of lines.entries()){
      const progress=Math.floor(index*100/lines.length);
      if(progress>reported){onProgress?.(progress);reported=progress;}
      if(!line.trim()) continue;
      const sourceLine = index+1;
      const position = '第 '+sourceLine+' 行 · ';
      let data;
      try { data = JSON.parse(line); } catch { throw Error(position+'JSON 格式错误'); }
      validateRow(data,position);
      const images = [];
      let question = '';
      for(const message of data.messages) {
        const parts = typeof message?.content==='string'?[{type:'text',text:message.content}]:message?.content;
        if(!Array.isArray(parts)) throw Error(position+'请检查消息内容');
        const words = [];
        for(const part of parts) {
          if(part?.type==='text' && typeof part.text==='string') words.push(part.text);
          else if(part?.type==='image' && typeof part.image==='string') images.push(part.image);
          else throw Error(position+'请按模板填写 text 或 image 项');
        }
        question = words.join(' ').trim();
      }
      if(!question||!images.length) throw Error(position+'请补充图片与末轮问题');
      for(const path of images) {
        if(checked.has(path)) continue;
        if(!/^images\/.+\.(png|jpe?g|webp)$/i.test(path)||!entries.has(path))
          throw Error(position+'请检查包内图片路径和格式：'+path);
        const bytes = await entries.get(path)();
        if(bytes.length>50*1024**2)throw Error(position+path+' 超过单张 50 MB 的上限');
        const format = bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff ? 'jpeg'
          : [137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b) ? 'png'
          : String.fromCharCode(...bytes.subarray(0,4))==='RIFF' &&
            String.fromCharCode(...bytes.subarray(8,12))==='WEBP' ? 'webp' : '';
        if(!format)throw Error(position+'图片损坏或格式不支持：'+path);
        if(path.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg')!==format)
          throw Error(position+path+' 的扩展名与实际格式 '+format.toUpperCase()+' 不符');
        const blob = new Blob([bytes],{type:'image/'+format});
        try {
          const photo = await createImageBitmap(blob);
          photo.close();
        } catch { throw Error(position+'图片无法解码：'+path); }
        checked.add(path);
      }
      const {messages,...sourceFields}=data;
      rows.push({messages,sourceFields,question,images,archiveKey:pack.key,sourceZip:pack.file.name,sourceLine});
    }
    return rows;
  }

  // Supply the same six-column upload table as the text inference form.
  function useUpload(React, ignore, notify, initial) {
    const [packs,setPacks]=React.useState([]);
    const [busy,setBusy]=React.useState(false);
    React.useEffect(()=>{
      if(initial?.usage!=='inference'||initial.modalityType!=='visual_understanding')return;
      setPacks(initial.files.map(file=>({
        key:file.key,file:{name:file.name,size:file.sizeBytes},saved:true,
        rows:initial.rows.filter(row=>row.archiveKey===file.key)
      })));
    },[initial?.id]);
    function add(files){
      const next=new Map(packs.map(pack=>[pack.file.name,pack]));
      const incoming=new Map();
      for(const file of files){
        if(!/\.zip$/i.test(file.name))return notify.error('请选择 ZIP 文件');
        if(incoming.has(file.name))return notify.error('同批文件重名，请重命名：'+file.name);
        const pack={file,key:crypto.randomUUID()};
        next.set(file.name,pack);incoming.set(file.name,pack);
      }
      const all=[...next.values()];
      const error=zipLimitError(all.map(p=>p.file));
      if(error)return notify.error(error);
      setPacks(all);
      for(const pack of incoming.values()){
        const update=patch=>setPacks(items=>items.map(item=>item.key===pack.key?{...item,...patch}:item));
        parse(pack,checkProgress=>update({checkProgress})).then(rows=>update({rows}),error=>update({error:error.message||'文件损坏'}));
      }
    }
    const fileList=packs.map(pack=>({
      uid:pack.key,name:pack.file.name,size:pack.file.size,progress:'success',uploadProgress:100,
      checkProgress:pack.error||pack.rows?100:pack.checkProgress||0,
      validationStatus:pack.error?'failed':pack.rows?'success':'validating',
      checkResult:pack.error?{err:{message:pack.file.name+' · '+pack.error}}:undefined
    }));
    const ready=packs.length>0&&packs.every(p=>p.rows?.length);
    const submit=async(form,editId)=>{
      if(!ready||busy)return;
      const {name,description=''}=await form.validateFields();
      const db=window.bootcampPreview;
      if(db.visible('datasets').some(row=>row.name===name.trim()&&String(row.id)!==String(editId))){
        form.setFields([{name:'name',errors:['名称已存在，请修改名称']}]);return;
      }
      setBusy(true);
      try{
        const fresh=packs.filter(pack=>!pack.saved);
        if(fresh.length)await save(fresh);
        const files=packs.map((p,i)=>({id:i+1,key:p.key,name:p.file.name,sizeBytes:p.file.size,source:'local',sampleCount:p.rows.length,status:'success'}));
        const rows=packs.flatMap(p=>p.rows).map(assignSampleId);
        db.addDataset(name.trim(),'inference',rows,description,{rows,files,sizeBytes:files.reduce((sum,f)=>sum+f.sizeBytes,0)},editId);
        location.hash='/data/datasets';location.reload();
      }catch{
        notify.error('本地保存失败，请检查浏览器存储空间或减小数据集后重试。');
      }finally{setBusy(false)}
    };
    return {fileList,ready,busy,submit,
      removeFile:uid=>setPacks(current=>current.filter(p=>p.key!==uid)),
      uploadProps:{multiple:true,accept:'.zip',disabled:busy,showUploadList:false,
        onDrop:event=>{if([...event.dataTransfer.files].some(f=>!/\.zip$/i.test(f.name)))notify.error('请选择 ZIP 文件')},
        beforeUpload:(file,files)=>{if(file===files[0])add(files);return ignore}
      }};
  }

  function uploadLocale(locale,visual){
    const common={...locale,
      'data.create.inference.templateExampleCode':JSON.stringify({"messages":[{"role":"system","content":"你是旅行规划助手，请根据目的地和天数推荐行程。"},{"role":"user","content":"我准备去云南旅游。"},{"role":"assistant","content":"请问你准备去几天？"},{"role":"user","content":"7 天，主要想去大理和丽江。"}],"metadata":{"source_id":"test-001","source":"测试集A","category":"travel"}}),
      'data.create.inference.draggerTitle':'点击或将文件拖到此处',
      'data.create.inference.templateHelp':'请按模板上传，系统将自动校验文件格式和必填字段。',
      'data.create.inference.templateValidation.tooltip':'逐行检查文件格式和必填字段。校验失败时，可查看错误行号及原因。'};
    if(!visual)return common;
    return {...common,
      'data.create.dragger.hint':'支持 .zip 格式，单个文件 ≤ 1 GB',
      'data.create.dragger.limit':'最多上传 5 个文件，合计 ≤ 2 GB',
      'data.create.inference.templateHelp':'请按模板打包，上传后自动校验样本清单和图片。',
      'data.create.inference.templateValidation.tooltip':'检查 ZIP 结构、样本格式和引用图片。校验失败时可查看文件及原因。',
      'data.create.inference.templateRequirement.conversation':'ZIP 根目录放置 inference.jsonl 和 images/。清单用 UTF-8 编码，每行一个 JSON 对象。',
      'data.create.inference.templateRequirement.encoding':'单包 ≤ 1 GB，最多 5 包，合计 ≤ 2 GB。JPEG、PNG、WebP 单张 ≤ 50 MB。',
      'data.create.inference.templateRequirement.size':'同名 ZIP 将替换原包。校验通过后点击「导入」，在列表中发布后即可用于批量推理。',
      'data.create.inference.templateMessagesContent':'单轮或多轮对话，按发送顺序排列。',
      'data.create.inference.templateMessagesValidation':'非空数组，每条包含 role 和 content。以 user 提问结束，至少引用一张图。',
      'data.create.inference.templateMetadataContent':'自定义的样本信息。',
      'data.create.inference.templateMetadataValidation':'选填，填写时须为 JSON 对象。',
      'data.create.inference.templateExampleCode':JSON.stringify({"messages":[{"role":"system","content":"你是科研图表分析助手，请仅依据图中数据回答。"},{"role":"user","content":[{"type":"image","image":"images/sample.png"},{"type":"text","text":"哪个温度点的产率最高？只输出温度。"}]}],"metadata":{"group":"A"}})
    };
  }
  function downloadTemplate(visual,locale){
    const a=document.createElement('a');
    if(visual){a.href='inference-template.zip';a.download='图文推理模板.zip'}
    else{
      const sample=JSON.parse(locale['data.create.inference.templateExampleCode']);
      a.href=URL.createObjectURL(new Blob([JSON.stringify(sample)+'\n'],{type:'application/x-ndjson;charset=utf-8'}));
      a.download='文本推理模板.jsonl';setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }
    a.click();
  }
  return {useUpload,uploadLocale,downloadTemplate,openArchive,zipEntries,readPhoto,validateRow,assignSampleId};
})();
