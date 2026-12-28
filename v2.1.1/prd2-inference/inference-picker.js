import {r as React} from './assets/molecule-90bb49fc.js';
const {createElement:h, useLayoutEffect, useRef, useState}=React;
const usageLabels={inference:'推理数据集', train:'SFT/RL训练',training_group:'任务环境',model_testing_custom:'评测数据集',model_testing_general:'评测数据集'};
const eligible=row=>row.usage==='inference'&&row.status==='published';
const columns=['','名称 / ID','模态类型','用途','条数','版本','更新时间'];
const widths=[48,0,88,100,80,64,128];
const pageSize=6;
function shortTime(value){
  const date=new Date(value);
  if(!value||isNaN(date.getTime()))return '—';
  const pair=n=>String(n).padStart(2,'0');
  return pair(date.getMonth()+1)+'-'+pair(date.getDate())+' '+pair(date.getHours())+':'+pair(date.getMinutes());
}

// Mounted only while open. Changes stay local until the user confirms.
export default function InferenceDatasetPicker({selectedIds,onClose,onConfirm}){
  const dialog=useRef(null),search=useRef(null),results=useRef(null);
  const [keyword,setKeyword]=useState(''), [page,setPage]=useState(1);
  const [datasets]=useState(()=>window.bootcampPreview.visible('datasets')
    .filter(row=>row.status==='published')
    .sort((a,b)=>Number(eligible(b))-Number(eligible(a))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))));
  const [pending,setPending]=useState(()=>{
    const ids=new Set(selectedIds.map(String));
    return new Map(datasets.filter(row=>eligible(row)&&ids.has(String(row.id))).map(row=>[String(row.id),row]));
  });
  useLayoutEffect(()=>{
    const node=dialog.current;
    node.showModal();
    search.current.focus();
    const prev=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{node.close();document.body.style.overflow=prev};
  },[]);
  useLayoutEffect(()=>{results.current.scrollTop=0},[keyword,page]);
  const term=keyword.trim().toLowerCase();
  const shown=datasets.filter(row=>[row.name,row.id].some(value=>String(value).toLowerCase().includes(term)));
  const pages=Math.max(1,Math.ceil(shown.length/pageSize));
  const selected=Array.from(pending.values());
  const select=row=>{
    if(!eligible(row))return;
    setPending(current=>{
      const copy=new Map(current),key=String(row.id);
      if(copy.has(key))copy.delete(key);else copy.set(key,row);
      return copy;
    });
  };
  const rows=shown.slice((page-1)*pageSize,page*pageSize).map(row=>{
    const key=String(row.id),enabled=eligible(row);
    return h('tr',{key,className:enabled?'':'is-unavailable',title:enabled?undefined:'仅可选择已发布的推理数据集',
      onClick:event=>{if(event.target.tagName!=='INPUT')select(row)}},
      h('td',null,h('input',{type:'checkbox','aria-label':row.name,disabled:!enabled,checked:pending.has(key),onChange:()=>select(row)})),
      h('td',null,h('strong',{title:row.name},row.name),h('small',null,'ID '+key)),
      h('td',null,row.modalityType==='visual_understanding'?'图文理解':'文本'),
      h('td',null,usageLabels[row.usage]||'—'),
      h('td',null,Number(row.sampleCount??0).toLocaleString('en-US')),
      h('td',null,row.versionName||row.version||'—'),
      h('td',null,shortTime(row.updatedAt)));
  });
  const pager=(label,text,delta)=>h('button',{type:'button','aria-label':label,disabled:!delta||page+delta<1||page+delta>pages,onClick:()=>setPage(page+delta)},text);
  const closeOutside=event=>{
    event.stopPropagation();
    if(event.target!==dialog.current)return;
    const box=dialog.current.getBoundingClientRect();
    if(event.clientX<box.left||event.clientX>=box.right||event.clientY<box.top||event.clientY>=box.bottom)onClose();
  };
  return h('dialog',{className:'inference-picker prd-model-dialog prd-data-picker',ref:dialog,'aria-label':'选择推理数据集',
    onClick:closeOutside,onCancel:event=>{event.preventDefault();onClose()}},
    h('header',null,h('strong',null,'选择推理数据集'),h('button',{type:'button','aria-label':'关闭选择',onClick:onClose},'×')),
    h('div',{className:'prd-picker-toolbar'},
      h('div',{className:'prd-picker-tabs'},
        h('button',{type:'button','aria-pressed':true},'我的数据集 '+datasets.length),
        h('button',{type:'button','aria-pressed':false,'aria-disabled':true,'data-tip':'建设中，敬请期待。'},'平台精选 0')),
      h('input',{type:'search',ref:search,placeholder:'搜索数据集名称 / ID','aria-label':'搜索数据集名称 / ID',value:keyword,
        onChange:event=>{setKeyword(event.target.value);setPage(1)},onKeyDown:event=>{if(event.key==='Enter')event.preventDefault()}})),
    h('div',{ref:results,className:'prd-picker-results'},
      h('table',{'aria-label':'推理数据集'},
        h('colgroup',null,widths.map((width,i)=>h('col',{key:i,style:width?{width}:undefined}))),
        h('thead',null,h('tr',null,columns.map((name,i)=>h('th',{key:i,scope:'col'},name)))),
        h('tbody',null,rows.length?rows:h('tr',null,h('td',{colSpan:7,className:'prd-picker-empty'},term?'没有匹配的数据集':'暂无已发布的数据集')))),
      h('div',{className:'prd-picker-total'},'共 '+shown.length+' 条',h('span',null,pager('上一页','‹',-1),pager('当前页',page,0),pager('下一页','›',1)))),
    h('footer',null,
      h('span',{className:'prd-picked-summary'},h('span',{'aria-live':'polite'},'已选 '+selected.length),
        selected.map(row=>h('span',{className:'prd-picked-chip',key:row.id,title:row.name},'数据集  '+row.name))),
      !datasets.some(eligible)&&h('a',{href:'#/data/datasets/create?usage=inference',target:'_blank',rel:'noopener noreferrer'},'去上传'),
      h('button',{type:'button',className:'bc-btn bc-btn--secondary',onClick:onClose},'取消'),
      h('button',{type:'button',className:'bc-btn bc-btn--primary',disabled:!selected.length,onClick:()=>onConfirm(selected)},'确定')));
}
