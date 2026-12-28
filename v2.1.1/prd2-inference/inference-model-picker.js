import {r as React} from './assets/molecule-90bb49fc.js';
import {F as fallbackLogo} from './assets/fallback-logo-7f232e1d.js';

const {createElement:h,useRef,useLayoutEffect,useState}=React;
const authorized=model=>model.authStatus?model.authStatus==='healthy':model.authorized!==false;

export default function InferenceModelPicker({models,vendors,selectedModelId,onSelect,onClose,loading,failed,empty}){
  const dialog=useRef(null),search=useRef(null),results=useRef(null);
  const [keyword,setKeyword]=useState(''),[vendor,setVendor]=useState('ALL'),[status,setStatus]=useState('ALL');
  useLayoutEffect(()=>{
    const node=dialog.current,previous=document.body.style.overflow;
    node.showModal();search.current.focus();document.body.style.overflow='hidden';
    return ()=>{node.close();document.body.style.overflow=previous};
  },[]);
  useLayoutEffect(()=>{results.current.scrollTop=0},[keyword,vendor,status]);
  const term=keyword.trim().toLowerCase();
  const groups=new Map([['ALL','全部厂商']]);
  for(const item of vendors){
    if(models.some(model=>model.vendor===item.value))groups.set(item.value,item.label);
  }
  for(const model of models)if(model.vendor&&!groups.has(model.vendor))groups.set(model.vendor,model.vendor);
  const matches=models.filter(model=>model.name.toLowerCase().includes(term)&&
    (status==='ALL'||authorized(model)===(status==='healthy')));
  const rows=matches.filter(model=>vendor==='ALL'||model.vendor===vendor);
  const reset=()=>{setVendor('ALL');setStatus('ALL');setKeyword('');search.current.focus()};
  const closeOutside=event=>{
    event.stopPropagation();
    if(event.target!==dialog.current)return;
    const box=dialog.current.getBoundingClientRect();
    if(event.clientX<box.left||event.clientX>=box.right||event.clientY<box.top||event.clientY>=box.bottom)onClose();
  };
  const tabs=Array.from(groups,([value,label])=>{
    const count=value==='ALL'?matches.length:matches.filter(model=>model.vendor===value).length;
    return h('button',{type:'button',key:value,'aria-pressed':vendor===value,
      onClick:()=>setVendor(value)},label+' '+count);
  });
  const list=rows.map(model=>{
    const selected=selectedModelId!=null&&String(selectedModelId)===String(model.id),ok=authorized(model);
    return h('button',{type:'button',key:String(model.id),className:'prd-picker-row',
      'aria-pressed':selected,onClick:()=>onSelect(model)},
      h('img',{src:model.logo_url||fallbackLogo,alt:''}),
      h('span',{className:'inference-model-name',title:model.name},model.name),
      h('span',{className:'inference-auth-badge','data-ok':ok},ok?'已授权':'授权失败'));
  });
  let content=list;
  if(loading||failed)content=h('p',{className:'prd-picker-empty',role:'status'},loading?'正在加载模型…':'模型加载失败，请关闭后重试。');
  else if(!models.length)content=empty();
  else if(!rows.length)content=h('div',{className:'prd-picker-empty',role:'status'},'没有匹配的模型',h('button',{type:'button',onClick:reset},'重置筛选'));
  return h('dialog',{ref:dialog,'aria-label':'选择模型',className:'inference-picker inference-model-picker prd-model-dialog',
    onClick:closeOutside,onCancel:event=>{event.preventDefault();onClose()}},
    h('header',null,h('strong',null,'选择模型'),h('button',{type:'button','aria-label':'关闭选择',onClick:onClose},'×')),
    h('div',{className:'prd-picker-toolbar'},
      h('div',{className:'prd-picker-tabs'},
        h('div',{className:'inference-vendors',role:'group','aria-label':'厂商'},tabs),
        h('select',{'aria-label':'授权状态',value:status,onChange:event=>setStatus(event.target.value)},
          h('option',{value:'ALL'},'授权状态'),h('option',{value:'healthy'},'已授权'),h('option',{value:'unhealthy'},'授权失败'))),
      h('input',{type:'search',ref:search,'aria-label':'搜索模型名称',placeholder:'搜索模型名称',value:keyword,
        onChange:event=>setKeyword(event.target.value),onKeyDown:event=>{if(event.key==='Enter')event.preventDefault()}})),
    h('div',{className:'prd-picker-results',ref:results},content));
}
