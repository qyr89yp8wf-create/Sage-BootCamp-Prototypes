// Local fixtures and sample-level execution for the existing BootCamp preview adapter.
(() => {
  const fixture = [
    {id:'T-01',image:'sample.png',question:'哪个温度点的产率最高？'},
    {id:'T-02',image:'sample.png',question:'80 °C 之后产率如何变化？'}
  ];
  const seed = window.bootcampSeed;
  function dataset(id,name,usage,rows,extra={}) {
    return {...seed.datasets[0],id,name,usage,description:'温度与产率 · 本地评审样例',taskCount:0,
      modalityType:'visual_understanding',sampleCount:rows.length,rows, snapshot:'release-'+id,
      files:[{id:1,name:'samples.jsonl',key:'samples-'+id+'.jsonl',sampleCount:rows.length,status:'success'}],...extra};
  }
  const inferenceSet=dataset(222,'温度与产率 · 图文输入','inference',fixture.map(({id,question},index)=>({
    id,question,images:['images/sample.png'],archiveKey:'demo:temperature',sourceZip:'温度与产率.zip',sourceLine:index+1
  })),{files:[{id:1,key:'demo:temperature',name:'温度与产率.zip',sizeBytes:12559,source:'local',sampleCount:2,status:'success'}]});
  const chartRows=[{"id":"sample-001","messages":[{"role":"user","content":[{"type":"image","image":"images/chart.png"},{"type":"text","text":"图中哪个已测试温度的产率最高？"}]}]},{"id":"sample-002","messages":[{"role":"user","content":[{"type":"image","image":"images/chart-02.png"},{"type":"text","text":"图中从 20°C 升至 60°C，产率变化了多少？"}]}]},{"id":"sample-003","messages":[{"role":"user","content":[{"type":"image","image":"images/chart-03.png"},{"type":"text","text":"图中哪个已测试温度的产率最高？"}]}]}].map(({id,messages},index)=>({
    id,sample_id:id,sourceFields:{id},messages,question:messages[0].content[1].text,
    images:[messages[0].content[0].image],archiveKey:'demo:charts',sourceZip:'图表问答扩展集.zip',sourceLine:index+1
  }));
  const charts=dataset(223,'图表问答扩展集','inference',chartRows,{
    description:'不同温度下的产率对比',files:[{id:1,key:'demo:charts',name:'图表问答扩展集.zip',sizeBytes:50337,source:'local',sampleCount:3,status:'success'}]
  });
  seed.datasets.unshift(charts,inferenceSet);
  const api=seed.api_keys[0], base=api.models[0];
  const models=['科研视觉基座 · 图文','科研视觉 SFT · 图文'].map((name,i)=>({...base,modelId:731+i,modelName:name,displayName:name,vision:true}));
  api.models.push(...models); api.modelsCount=api.modelsOkCount=api.models.length;
  function generationCode(task){
    const raw=task.generationParams??task.runConfig?.generationParams;
    return typeof raw==='string'?raw.trim():raw&&Object.keys(raw).length?JSON.stringify(raw,null,2):'';
  }
  function taskConfig(task,sets=task.datasets||[],model=task.apiKeyModel){
    const code=generationCode(task);
    return {model:model?.modelName||task.modelName,datasetIds:sets.map(s=>s.id),
      generationParams:code?JSON.parse(code):{},executionPolicy:task.executionPolicy};
  }
  function finish(table,task,sets,model) {
    if(!sets.some(s=>s.rows)) return null;
    if(!model?.vision) throw Error('图文输入需要选择带「图文」标识的外部模型');
    const batch=table==='inference-tasks';
    const maxRetries=task.executionPolicy?.maxRetries??3;
    if(batch)task={...task,executionPolicy:{...task.executionPolicy,maxRetries}};
    const samples=sets.flatMap(s=>(s.rows||[]).map((r,i)=>{
      const failure=batch && s.id===222 && i===1;
      const response=failure?null:r.id==='T-01'?'80 °C':r.id==='T-02'?'约 80 °C 达峰，随后逐渐下降。':'已收到图文样本（模拟回答）';
      return {...r,dataset:s.name,snapshot:s.snapshot,key:s.id+'/'+r.id,response,
        // The second chart fixture simulates persistent HTTP 429 responses.
        attempts:Array.from({length:failure?1+maxRetries:1},()=>({
          status:failure?'限流':'成功',code:failure?429:200,ms:320+i*115,
          transports:(r.images||[]).map(()=>'Base64'),
          stop:failure?null:'stop',usage:null,response
        }))};
    }));
    const bad=samples.filter(r=>!r.response).length;
    return {...task,modelId:model.modelId,apiKeyModel:model,modelName:model.modelName,progress:100,status:'success',
      samples,sampleCount:samples.length,totalCount:samples.length,failedCount:bad,
      runCount:1,runConfig:taskConfig(task,sets,model),
      datasets:sets,
      runs:[{id:1,runNo:1,status:'success',runType:'initial',totalSampleCount:samples.length,completedSampleCount:samples.length,successSampleCount:samples.length-bad,failedSampleCount:bad}]};
  }
  seed['inference-tasks'].unshift(finish('inference-tasks',{...seed['inference-tasks'][0],id:921,name:'温度曲线 · 批量解读',datasetIds:[222]},[inferenceSet],models[0]));
  window.visionLab={fixture,dataset,finish,generationCode,taskConfig};
})();
