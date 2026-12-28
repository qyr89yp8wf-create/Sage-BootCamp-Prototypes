(() => {
  document.addEventListener('click',e=>{if(e.target.closest('aside a[aria-disabled=true],a[href^="#/model/testing"],a[href^="#/model/eval"]')){e.preventDefault();e.stopImmediatePropagation()}},true);
  const root = document.querySelector('#root');
  const iconNames = {'首页':'home','我的数据集':'database','我的任务环境':'box','函数管理':'braces','选型评估':'grid','模型训练':'cpu','我的模型':'layers','模型评测':'chart','批量推理':'rows','在线推理':'message','我的镜像库':'server','接入模型管理':'plug','API Keys 管理':'key','帮助文档':'book'};
  const svgNS = 'http://www.w3.org/2000/svg';
  function icon(name) {
    const svg = document.createElementNS(svgNS,'svg');
    svg.setAttribute('class','shell-icon'); svg.setAttribute('aria-hidden','true');
    const use = document.createElementNS(svgNS,'use');
    use.setAttribute('href','theme/assets/navigation.svg#'+name); svg.append(use); return svg;
  }
  function syncSidebar(side) {
    const brand = side.querySelector('[class*="_logoSection_"]');
    if (!brand) return;
    let toggle = brand.querySelector('.shell-toggle');
    if (!toggle) {
      brand.querySelector('img').src = 'theme/assets/prd-brand.png';
      toggle = document.createElement('button'); toggle.type='button'; toggle.className='shell-toggle'; toggle.append(icon('panel-left')); brand.append(toggle);
      const collapse = value => {
        side.dataset.collapsed = String(value);
        document.documentElement.dataset.navSize = value?'small':'full';
        toggle.setAttribute('aria-expanded',String(!value));
        toggle.setAttribute('aria-label',value?'展开导航':'收起导航');
        sessionStorage.setItem('prd2-nav-size',value?'small':'full');
      };
      collapse(sessionStorage.getItem('prd2-nav-size')==='small');
      toggle.onclick=()=>collapse(side.dataset.collapsed!=='true');
    }
    for (const a of side.querySelectorAll('nav a')) {
      const name = a.textContent.trim();
      if (!a.querySelector('.shell-icon') && iconNames[name]) {
        a.prepend(icon(iconNames[name])); a.setAttribute('aria-label',name);
      }
      if(['选型评估','模型评测'].includes(name)){a.setAttribute('aria-disabled','true');a.removeAttribute('href');a.removeAttribute('aria-current');continue}
      if(a.className.includes('menuItemActive')) a.setAttribute('aria-current','page');
      else if(a.hasAttribute('aria-current')) a.removeAttribute('aria-current');
    }
  }
  function syncContents(form) {
    const scroller=form.closest('[class*="_body_"]');
    if(!scroller)return;
    const datasetForm=location.hash.split('?')[0]==='#/data/datasets/create';
    scroller.classList.toggle('dataset-form-body',datasetForm);
    const scrollTarget=scroller;
    const host=scroller.parentElement;
    const headings=[...form.querySelectorAll('h2')].filter(h=>h.offsetHeight);
    let contents=host.querySelector('.prd-contents');
    if(!headings.length){contents?.remove();return}
    if(!contents){
      contents=document.createElement('nav');contents.className='prd-contents';contents.setAttribute('aria-label','表单目录');host.append(contents);
    }
    if(contents._headings?.length===headings.length&&headings.every((h,i)=>contents._headings[i]===h))return;
    contents._headings=headings;contents.replaceChildren();
    const title=document.createElement('strong');title.textContent='本页内容';contents.append(title);
    headings.forEach((heading,i)=>{
      const item=document.createElement('button');item.type='button';item.textContent=heading.textContent;
      item.onclick=()=>scrollTarget.scrollBy({top:heading.getBoundingClientRect().top-scrollTarget.getBoundingClientRect().top-12});contents.append(item);
      heading.dataset.sectionNo=String(i+1).padStart(2,'0');
    });
    function track(){
      const top=scrollTarget.getBoundingClientRect().top+24;
      let current=0;headings.forEach((h,i)=>{if(h.getBoundingClientRect().top<=top)current=i});
      if(scrollTarget.scrollTop>1&&scrollTarget.scrollTop+scrollTarget.clientHeight>=scrollTarget.scrollHeight-2)current=headings.length-1;
      [...contents.querySelectorAll('button')].forEach((item,i)=>item.setAttribute('aria-current',i===current?'location':'false'));
    }
    if(scrollTarget._trackContents)scrollTarget.removeEventListener('scroll',scrollTarget._trackContents);
    scrollTarget._trackContents=track;scrollTarget.addEventListener('scroll',track,{passive:true});track();
  }
  function sync() {
    const side = root.querySelector('aside'), main=root.querySelector('main');
    if (!side || !main) return;
    syncSidebar(side);
    const mode=document.documentElement.dataset.bcLayout;
    const header=main.querySelector('header:has(h1)');
    if(mode==='inference')main.querySelector('.prd-crumb')?.remove();
    if(header && ['form','list'].includes(mode)){
      const layout=header.parentElement;
      let crumb=layout.querySelector(':scope > .prd-crumb');
      if(!crumb){crumb=document.createElement('nav');crumb.className='prd-crumb';crumb.setAttribute('aria-label','面包屑');header.before(crumb)}
      const active=side.querySelector('a[aria-current="page"]');
      const group=active?.parentElement.querySelector('[class*="_sectionTitle_"]')?.textContent;
      const title=header.querySelector('h1').textContent.trim();
      const segments=[mode==='form'&&group==='数据'?null:group,mode==='form'?active?.textContent.trim():null,title].filter(Boolean);
      const key=segments.join('/');
      if(crumb.dataset.key!==key){
        crumb.dataset.key=key;crumb.replaceChildren();
        segments.forEach((name,index)=>{
          if(index){const arrow=document.createElementNS(svgNS,'svg'),mark=document.createElementNS(svgNS,'path');arrow.setAttribute('viewBox','0 0 24 24');mark.setAttribute('d','m9 18 6-6-6-6');arrow.append(mark);crumb.append(arrow)}
          const back=mode==='form'&&index===segments.length-2;
          const label=document.createElement(back?'a':'span');
          if(back)label.href=active.getAttribute('href');
          if(index===segments.length-1)label.setAttribute('aria-current','page');
          label.textContent=name;crumb.append(label);
        });
      }
    }
    if(mode==='form'&&main.querySelector('form'))syncContents(main.querySelector('form'));
    for(const drawer of document.querySelectorAll('.ant-drawer-content-wrapper')){
      const dialog=drawer.querySelector('[role=dialog]');
      const title=document.getElementById(dialog?.getAttribute('aria-labelledby'))?.textContent.trim() || drawer.querySelector('.ant-drawer-title,h2,h3')?.textContent.trim();
      drawer.classList.toggle('prd-picker',!!drawer.querySelector('[class*="_datasetDrawer_"],[class*="_modelDrawer_"]') || (!!title && /^(选择|添加)(输入)?(模型|数据集)/.test(title)));
    }
  }
  let queued=false;const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;sync()})}};
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true});
  window.addEventListener('hashchange',schedule);schedule();
})();
