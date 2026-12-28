// Local preview: write stored ZIP entries so PNG, WebP and JPEG stay byte-identical.
window.inferenceExport = (() => {
  const crcTable = Uint32Array.from({length:256}, (_,n) => {
    for(let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0);
    return n;
  });

  async function zip(files) {
    const encoder=new TextEncoder(), body=[], directory=[];
    let offset=0, dirSize=0;
    const tooLarge=()=>new Error('此结果超过本地原型的 ZIP 容量，请缩小导出范围');
    if(files.size>65535) throw tooLarge();
    for(const [name,blob] of files){
      const path=encoder.encode(name);
      if(offset+30+path.length+blob.size>0xffffffff)throw tooLarge();
      let crc=0xffffffff;
      const reader=blob.stream().getReader();
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        for(let i=0;i<value.length;i++)crc=(crc>>>8)^crcTable[(crc^value[i])&255];
      }
      const local=new DataView(new ArrayBuffer(30));
      local.setUint32(0,0x04034b50,true);
      local.setUint16(4,20,true);
      local.setUint16(6,0x800,true);
      local.setUint16(12,33,true);
      local.setUint32(14,~crc,true);
      local.setUint32(18,blob.size,true);
      local.setUint32(22,blob.size,true);
      local.setUint16(26,path.length,true);
      const central=new DataView(new ArrayBuffer(46));
      central.setUint32(0,0x02014b50,true);
      central.setUint16(4,20,true);
      new Uint8Array(central.buffer,6,26).set(new Uint8Array(local.buffer,4));
      central.setUint32(42,offset,true);
      body.push(local.buffer,path,blob);
      directory.push(central.buffer,path);
      offset+=30+path.length+blob.size;
      dirSize+=46+path.length;
    }
    if(offset+dirSize+22>0xffffffff)throw tooLarge();
    const end=new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true);
    end.setUint16(8,files.size,true);
    end.setUint16(10,files.size,true);
    end.setUint32(12,dirSize,true);
    end.setUint32(16,offset,true);
    return new Blob([...body,...directory,end.buffer],{type:'application/zip'});
  }

  function inputOf(row){
    if(row.sourceFields)return {messages:row.messages,...row.sourceFields};
    if(!row.messages){
      const content=(row.images||[row.image]).filter(Boolean).map(image=>({type:'image',image}));
      content.push({type:'text',text:row.question});
      return {messages:[{role:'user',content}]};
    }
    // Older imported rows stored manifest fields and preview state together.
    const {id,sample_id,question,images,archiveKey,sourceZip,sourceLine,dataset,snapshot,key,
      response,score,attempts,...input}=row;
    return input;
  }

  function serialize(task,row,input) {
    const last=row.attempts?.at(-1);
    const status=last?.status==='已取消'?'cancelled':row.response?'success':'failed';
    const response=typeof row.response==='string'
      ? {model:task.modelName,choices:[{message:{role:'assistant',content:row.response},finish_reason:last?.stop??null}],usage:null}
      : row.response??null;
    return {task_id:String(task.id),dataset_version:row.snapshot,sample_id:row.sample_id??row.id,
      attempt:row.attempts?.length??0,status,input,response,
      error:status==='failed'?{code:last?.code===429?'RATE_LIMITED':String(last?.code??'CALL_FAILED'),
        message:last?.status||'调用失败',retryable:last?.code===429}:null};
  }

  async function readImage(row,path){
    if(row.archiveKey)return inferenceArchives.readPhoto(row.archiveKey,path);
    if(path!=='sample.png')throw Error('找不到图片');
    const response=await fetch('sample.png');
    if(!response.ok)throw Error('无法读取示例图');
    return response.blob();
  }

  async function build(task,scope){
    const files=new Map(), paths=new Map(), records=[];
    const bad=scope==='badcase';
    // Assign names from the whole snapshot, then read only the selected images.
    for(const row of structuredClone(task.samples)){
      const input=inputOf(row), record=serialize(task,row,input);
      const include=!bad||record.status==='failed';
      for(const msg of input.messages){
        if(!Array.isArray(msg.content))continue;
        for(const part of msg.content){
          if(part.type!=='image')continue;
          const src=part.image;
          const key=JSON.stringify([row.archiveKey||'demo',src]);
          const ext=/\.(png|jpe?g|webp)$/i.exec(src)?.[1]?.toLowerCase();
          if(!ext)throw Error('样本 '+row.id+' 的图片路径无效');
          if(!paths.has(key))paths.set(key,'images/'+String(paths.size+1).padStart(3,'0')+'.'+ext);
          const target=paths.get(key);
          if(include&&!files.has(target)){
            try{
              const image=await readImage(row,src);
              if(!image.size)throw Error('图片为空');
              files.set(target,image);
            }catch{throw Error('样本 '+row.id+' 的图片 '+src+' 无法读取，请检查图片后重新下载');}
          }
          part.image=target;
        }
      }
      if(include)records.push(JSON.stringify(record)+'\n');
    }
    const name=bad?'badcase':'result';
    files.set(name+'.jsonl',new Blob(records,{type:'application/x-ndjson'}));
    const blob=await zip(files), url=URL.createObjectURL(blob);
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    return {fileKey:name+'.zip',filename:name+'.zip',presignUrl:url,
      presignedUrlExpiry:Math.floor(Date.now()/1000)+60};
  }
  return {build};
})();
