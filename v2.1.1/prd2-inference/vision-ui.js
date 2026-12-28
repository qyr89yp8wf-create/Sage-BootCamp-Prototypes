(() => {
  const db=window.bootcampPreview;
  const route=()=>location.hash.split('?')[0];
  const params=()=>new URLSearchParams(location.hash.split('?')[1]);
  const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
  const button=(label,fn)=>{let b=el('button',label,'vision-link');b.type='button';b.onclick=fn;return b};
  function dialog(title) {
    let d=el('dialog','','vision-sheet'), head=el('header'),body=el('section');
    head.append(el('h2',title),button('关闭',()=>d.close()));d.append(head,body);document.body.append(d);d.onclose=()=>d.remove();d.showModal();return body;
  }
  function attach(){
    const main=document.querySelector('main');if(!main)return;
    const path=route();
    if(path==='#/data/datasets/create'&&params().get('usage')==='inference'){
      const f=main.querySelector('form');
      if(f){
        for(const item of f.querySelectorAll('[class*="_uploadFormItem_"]')){
          if(item.querySelector('.prd-file-label'))continue;
          const title=el('div','数据文件','prd-file-label');
          item.prepend(title);
          const icon=item.querySelector('[class*="_uploadDraggerIcon_"]');
          if(icon)icon.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>';
          item.querySelector('[class*="_uploadDraggerTitle_"]').textContent='点击或将文件拖到此处';
        }
      }
    }
    if(path==='#/model/apikeys') {
      for(const tr of main.querySelectorAll('tr[data-row-key]')) {
        const provider=db.visible('api_keys').find(r=>String(r.id)===tr.dataset.rowKey);
        if(!provider||tr.querySelector('.vision-capabilities'))continue;
        const b=button('模型能力',()=>{const body=dialog('模型能力 · '+provider.seriesName);
          for(const m of provider.models){const card=el('article');card.append(el('h3',m.displayName||m.modelName),
            el('p',m.vision?'图文 · 本地演示配置':'文本'),el('p',m.vision?'输入方式　文件引用经服务端转换；批量任务由平台排队，逐条调用此模型。':'可用于纯文本对话。'));body.append(card)}
        });b.classList.add('vision-capabilities');tr.lastElementChild.append(b)
      }
    }
  }
  let queued=false;
  new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;attach()})}}).observe(document.querySelector('#root'),{childList:true,subtree:true});
  document.addEventListener('change',()=>setTimeout(attach,0));window.addEventListener('hashchange',()=>{setTimeout(attach,50)});attach();
})();
