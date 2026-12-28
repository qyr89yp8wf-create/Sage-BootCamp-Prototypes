(() => {
  const tasks=()=>bootcampPreview.visible('model-testings');
  const elem=(tag,txt)=>Object.assign(document.createElement(tag),{textContent:txt||''});
  function mount(){
    if(!location.hash.startsWith('#/model/testing/compare/result'))return;
    const main=document.querySelector('main'),query=new URLSearchParams(location.hash.split('?')[1]);
    const ids=[query.get('baseTaskId'),...(query.get('compareTaskIds')||'').split(',')];
    const runs=ids.map(id=>tasks().find(t=>String(t.id)===id));
    if(!main?.querySelector('table')||main.querySelector('#vision-comparison')||!runs.every(t=>t?.samples))return;
    const section=elem('section'),table=elem('table');section.id='vision-comparison';section.className='vision-entry';
    section.append(elem('h3','同题回答与评分'));
    const signature=t=>JSON.stringify([t.evalMethod,t.judgeModelId||null,t.judgePrompt||null,t.evalMetrics]);
    if(runs.some(t=>signature(t)!==signature(runs[0]))){section.append(elem('p','任务评分配置不同。请核对各任务报告后比较。'));main.append(section);return}
    const header=table.createTHead().insertRow();['样本 / 题目',...runs.map(t=>t.modelName)].forEach(n=>header.append(elem('th',n)));
    const rows=table.createTBody(),keys=new Set(runs.flatMap(t=>t.samples.map(r=>r.key)));
    const picker=elem('select');
    picker.setAttribute('aria-label','对比对象');
    runs.slice(1).forEach((run,i)=>picker.add(new Option(run.modelName,String(i+1))));
    const filter=elem('select');
    filter.setAttribute('aria-label','按评分变化筛选');
    function renderRows() {
      const selected=filter.value||'全部';
      const data=Array.from(keys,key=>{
        const matches=runs.map(run=>run.samples.find(s=>s.key===key));
        const base=matches[0]?.score, candidate=matches[Number(picker.value)]?.score;
        const group=base==null||candidate==null?'缺测':candidate>base?'提升':candidate<base?'退化':'持平';
        return {matches,group};
      });
      filter.replaceChildren();
      ['全部','提升','退化','持平','缺测'].forEach(g=>filter.add(new Option(g+' · '+data.filter(x=>g==='全部'||x.group===g).length,g)));
      filter.value=selected;
      rows.replaceChildren();
      data.filter(x=>selected==='全部'||x.group===selected).forEach(({matches,group})=>{
        const row=matches.find(Boolean),tr=rows.insertRow(),detail=elem('details');
        detail.append(elem('summary',row.id+' · '+row.question),elem('p','参考答案　'+(row.answer||'—')),elem('p','评分依据　'+(row.rubric||'与参考答案比对')));
        if(row.image){const image=elem('img');image.src=row.image;image.width=180;image.alt='题目原图';detail.append(image)}
        tr.insertCell().append(detail);
        matches.forEach(s=>{tr.insertCell().textContent=s?.response?s.response+'　('+ (s.score??'缺测') +' 分)':(s?.attempts?.at(-1)?.status||'缺测')});
      });
      if(!rows.rows.length)rows.insertRow().insertCell().textContent='当前条件下没有样本';
    }
    section.append('与基线比较　',picker,'　评分变化　',filter);
    picker.onchange=filter.onchange=renderRows;
    renderRows();
    table.style.cssText='width:100%;text-align:left;border-spacing:12px';section.append(table);main.append(section);
  }
  let scheduled=false;new MutationObserver(()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;mount()})}}).observe(document.querySelector('#root'),{subtree:true,childList:true});
})();
