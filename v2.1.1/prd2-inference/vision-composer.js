// Keep the browser's selection while React owns the draft and the send action.
(() => {
  const lab = window.visionLab;
  const tip = '可拖入或粘贴多张图片。支持 JPEG、PNG、WebP，单张 ≤ 50 MB。';
  const picturePath='M4 1.5h8a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5H4A2.5 2.5 0 0 1 1.5 12V4A2.5 2.5 0 0 1 4 1.5ZM6.5 5.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM2 12l3.5-3.5L8 11l2.8-3 3.5 3.5';
  const isImage = part => part.type === 'image_url';
  lab.messageParts = message => {
    if (Array.isArray(message.content)) return message.content;
    // Previous demo sessions stored a separate attachment list.
    const images = message.images || (message.image ? [{src:message.image,name:message.imageName}] : []);
    return [...images.map(p=>({type:'image_url',name:p.name,image_url:{url:p.src}})),{type:'text',text:message.content}];
  };
  // A single floating preview outside the scrolling editor and chat panels.
  let preview;
  function closePreview() {
    if (!preview) return;
    clearTimeout(preview.timer);
    preview.events.abort();
    preview.observer.disconnect();
    preview.panel.remove();
    preview=null;
  }
  function leavePreview() {
    if(preview) preview.timer=setTimeout(closePreview,140);
  }
  function showPreview(anchor,part,replace) {
    if(preview?.anchor===anchor) {clearTimeout(preview.timer);return;}
    closePreview();
    const panel=document.createElement('div'), img=new Image();
    panel.className='vision-popover';
    panel.setAttribute('role','group');panel.setAttribute('aria-label','图片预览');
    img.alt=part.name||'预览图片';img.src=part.image_url.url;
    panel.append(img);
    if(replace) {
      const action=document.createElement('button');
      action.type='button';action.textContent='替换图片';
      action.onmousedown=e=>e.preventDefault();
      action.onclick=()=>{closePreview();replace()};
      panel.append(action);
    }
    const events=new AbortController(), options={signal:events.signal,capture:true};
    function position() {
      const rect=anchor.getBoundingClientRect(), gap=7, edge=12;
      const above=rect.top-gap-edge, below=innerHeight-rect.bottom-gap-edge;
      img.style.maxHeight=Math.max(1,Math.min(300,Math.max(above,below)-22))+'px';
      const w=panel.offsetWidth, h=panel.offsetHeight;
      const left=Math.max(edge,Math.min(rect.left+(rect.width-w)/2,innerWidth-w-edge));
      const placeAbove=replace ? h<=above||above>=below : h>below&&above>below;
      const top=placeAbove ? rect.top-gap-h : rect.bottom+gap;
      panel.style.left=Math.round(left)+'px';panel.style.top=Math.round(top)+'px';
    }
    const observer=new ResizeObserver(position);
    preview={anchor,panel,events,observer};
    panel.onmouseenter=()=>clearTimeout(preview.timer);
    panel.onmouseleave=leavePreview;
    panel.onmousedown=e=>e.preventDefault();
    document.body.append(panel);position();observer.observe(panel);
    window.addEventListener('resize',closePreview,options);
    document.addEventListener('scroll',closePreview,options);
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'||!anchor.contains(e.target))closePreview();
    },options);
    document.addEventListener('pointerdown',e=>{
      if(!anchor.contains(e.target)&&!panel.contains(e.target))closePreview();
    },options);
  }
  lab.renderMessage = (h, message) => h('div',{className:'vision-message',children:
    lab.messageParts(message).map((part,i)=>{
      if(!isImage(part))return part.text;
      const name=part.name||'图片';
      const show=e=>showPreview(e.currentTarget,part);
      return h('button',{type:'button',className:'vision-sent-image','aria-label':'预览图片 '+name,
        onMouseEnter:show,onMouseLeave:leavePreview,onFocus:e=>{if(e.currentTarget.matches(':focus-visible'))show(e)},
        onBlur:leavePreview,children:[
          h('svg',{viewBox:'0 0 16 16',fill:'none',stroke:'currentColor',strokeWidth:1.4,
            strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,children:h('path',{d:picturePath})},'icon'),
          h('span',{children:name},'name')
        ]},i);
    })
  });
  lab.canSend = (draft, branches) => {
    if (document.querySelector('#vision-chat[data-loading]')) return false;
    if (!Array.isArray(draft)) return !!draft.trim();
    const models = window.bootcampPreview.visible('api_keys').flatMap(provider=>provider.models);
    const invalid = branches.filter(b=>!models.some(m=>String(m.modelId)===String(b.apiKeyModelId)&&m.vision));
    if (invalid.length) {
      document.querySelector('#vision-chat [role=status]').textContent =
        '请更换为图文模型：'+invalid.map(b=>b.apiKeyModelName||b.apiKeyModelId).join('、');
      return false;
    }
    return true;
  };
  lab.request = (sessionId,draft) => Array.isArray(draft)
    ? {sessionId,content:draft.map(({name,...part})=>part),imageNames:draft.filter(isImage).map(p=>p.name)}
    : {sessionId,content:draft};

  function mount(root, change) {
    const editor = root.querySelector('.vision-editor'), picker = root.querySelector('input');
    const plus = root.querySelector('.vision-add'), status = root.querySelector('[role=status]');
    const parts = new WeakMap();
    let saved, replacing, last, revision=0;
    const selection = () => {
      const s = window.getSelection();
      if (s.rangeCount && editor.contains(s.getRangeAt(0).commonAncestorContainer)) return s.getRangeAt(0).cloneRange();
    };
    const remember = () => { if (selection()) saved=selection(); };
    function caret() {
      const r = selection() || saved;
      if (r && editor.contains(r.commonAncestorContainer)) return r.cloneRange();
      const end = document.createRange(); end.selectNodeContents(editor); end.collapse(false); return end;
    }
    function select(r) {
      editor.focus({preventScroll:true});
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); saved=r.cloneRange();
    }
    function insert(nodes, range=caret()) {
      range.deleteContents();
      const frag=document.createDocumentFragment(); frag.append(...nodes); range.insertNode(frag);
      range.setStartAfter(nodes.at(-1)); range.collapse(true); select(range);
      const box=range.getBoundingClientRect(), frame=editor.getBoundingClientRect();
      if(box.bottom>frame.bottom) editor.scrollTop+=box.bottom-frame.bottom;
    }
    function chip(part) {
      const tag=document.createElement('span');
      tag.className='vision-chip';tag.contentEditable='false';
      tag.innerHTML='<button type="button" class="vision-chip-remove"><svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><g><path d="'+picturePath+'"/></g><path class="vision-cross" d="m4 4 8 8m0-8-8 8"/></svg></button><button type="button" class="vision-chip-name"></button>';
      const [remove,label]=tag.children;
      label.textContent=part.name;
      label.setAttribute('aria-label','预览图片 '+part.name);
      remove.setAttribute('aria-label','删除图片 '+part.name);
      parts.set(tag,part);
      const show=()=>showPreview(tag,part,()=>choose(tag));
      tag.onmouseenter=show;tag.onmouseleave=leavePreview;
      tag.onfocusin=show;tag.onfocusout=leavePreview;
      tag.onmousedown=e=>e.preventDefault();
      label.onclick=show;
      remove.onclick=e=>{
        e.stopPropagation();
        if(root.dataset.loading)return;
        closePreview();
        const r=document.createRange();r.setStartBefore(tag);r.collapse(true);
        tag.remove();select(r);update();
      };
      tag.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' ') e.stopPropagation();
        if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();remove.click()}
        if(e.key==='F2'){e.preventDefault();closePreview();choose(tag)}
      };
      return tag;
    }
    function update() {
      closePreview();
      const content=[];
      function text(value) {
        if (!value) return;
        if(content.at(-1)?.type==='text') content.at(-1).text+=value;
        else content.push({type:'text',text:value});
      }
      function walk(node) {
        if(parts.has(node)) content.push(parts.get(node));
        else if(node.nodeType===3) text(node.data);
        else if(node.nodeName==='BR') text('\n');
        else {
          if(node!==editor && node.nodeName==='DIV' && content.length) text('\n');
          node.childNodes.forEach(walk);
        }
      }
      walk(editor);
      const mixed=content.some(isImage);
      last=mixed?content:content[0]?.text||'';
      if(!mixed && (last==='' || editor.innerHTML==='<br>')) {
        editor.replaceChildren();saved=null;last='';
      }
      status.textContent='';change(last);
    }
    function choose(tag=null) {
      remember();replacing=tag;picker.multiple=!tag;picker.value='';picker.click();
    }
    async function load(files, range, target=null) {
      if(!files.length || root.dataset.loading) return;
      const ticket=revision; root.dataset.loading='true';status.textContent='正在读取图片…';

      try {
        const loaded=[];
        for(const file of files) {
          if(file.size>50*1024**2) throw Error(file.name+' 超过单张 50 MB 的上限，请压缩后重试。');
          if(!['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error(file.name+' 格式不支持，请选择 JPEG、PNG 或 WebP 图片。');
          const url=await new Promise((resolve,reject)=>{
            const reader=new FileReader();reader.onload=()=>resolve(reader.result);
            reader.onerror=()=>reject(Error(file.name+' 读取失败，请重试。'));reader.readAsDataURL(file);
          });
          const img=new Image();img.src=url;
          await img.decode().catch(()=>{throw Error(file.name+' 无法读取，请更换图片。')});
          loaded.push(chip({type:'image_url',image_url:{url},name:file.name}));
        }
        if(ticket!==revision||!root.isConnected) return;
        if(target && editor.contains(target))range.selectNode(target);
        insert(loaded,range);update();
      } catch(error) {
        if(ticket===revision){update();status.textContent=error.message;}
      } finally {if(ticket===revision) delete root.dataset.loading;}
    }
    picker.onchange=()=>load([...picker.files],caret(),replacing);
    plus.onmousedown=e=>e.preventDefault();
    plus.onclick=()=>choose();
    editor.onblur=remember;
    editor.oninput=update;
    // Delete an adjacent file as a single unit, including between two chips.
    editor.onkeydown=e=>{
      if(e.isComposing || !['Backspace','Delete'].includes(e.key) || root.dataset.loading) return;
      const r=selection();
      if(!r?.collapsed)return;
      const back=e.key==='Backspace', node=r.startContainer, offset=r.startOffset;
      let neighbor;
      if(node===editor)neighbor=node.childNodes[offset-(back?1:0)];
      else if(node.nodeType===3 && offset===(back?0:node.length))
        neighbor=back?node.previousSibling:node.nextSibling;
      while(neighbor?.nodeType===3 && !neighbor.length)
        neighbor=back?neighbor.previousSibling:neighbor.nextSibling;
      if(!parts.has(neighbor))return;
      e.preventDefault();r.setStartBefore(neighbor);r.collapse(true);
      neighbor.remove();select(r);update();
    };
    editor.onbeforeinput=e=>{
      if(root.dataset.loading || e.inputType.startsWith('format'))e.preventDefault();
    };
    editor.onpaste=e=>{
      e.preventDefault();
      if(root.dataset.loading)return;
      const files=[...e.clipboardData.files];
      if(files.length) return load(files,caret());
      const value=e.clipboardData.getData('text/plain');
      if(value){insert([document.createTextNode(value)]);update();}
    };
    const area=root.parentElement;
    area.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect=e.dataTransfer.types.includes('Files')?'copy':'none';};
    area.ondrop=e=>{
      e.preventDefault();
      if(!e.dataTransfer.files.length||plus.disabled)return;
      const r=document.caretRangeFromPoint(e.clientX,e.clientY);
      const inside=r&&editor.contains(r.startContainer);
      const tag=e.target.closest('.vision-chip');
      if(tag&&r){r.setStartAfter(tag);r.collapse(true)}
      load([...e.dataTransfer.files],inside?r:caret());
    };
    return {
      sync(value) {
        if(value===last)return;
        closePreview();
        revision++; delete root.dataset.loading;
        saved=null;last=value;status.textContent='';
        const items=Array.isArray(value)?value:[{type:'text',text:value}];
        editor.replaceChildren(...items.map(p=>isImage(p)?chip(p):document.createTextNode(p.text)));
        if(!value)editor.replaceChildren();
      },
      destroy(){closePreview();revision++;area.ondragover=area.ondrop=null;}
    };
  }

  lab.Composer = function Composer({react, value, onChange, send, disabled, placeholder}) {
    const h=react.createElement, ref=react.useRef(null), state=react.useRef(null);
    react.useLayoutEffect(()=>{
      state.current=mount(ref.current,onChange);
      return ()=>state.current.destroy();
    },[]);
    react.useLayoutEffect(()=>state.current.sync(value),[value]);
    return h('div',{id:'vision-chat',ref},
      h('div',{className:'vision-editor',contentEditable:!disabled,role:'textbox','aria-multiline':true,
        'aria-label':'输入消息','aria-disabled':disabled,'data-placeholder':placeholder,
        onKeyDown:e=>{
          if(e.nativeEvent.isComposing || e.keyCode===229 || e.key!=='Enter')return;
          e.preventDefault();
          if(disabled||ref.current.dataset.loading)return;
          if(e.shiftKey)document.execCommand('insertLineBreak');
          else send();
        }}),
      h('div',{className:'vision-tools-row'},
        h('span',{className:'vision-add-wrap'},
          h('button',{className:'vision-add',type:'button','aria-label':'添加图片','aria-describedby':'vision-add-tip',disabled},
            h('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
              h('path',{d:'M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-7M3 17l5-5 4 4 4-4 5 5M18 2v6m-3-3h6'}),
              h('circle',{cx:8,cy:8.5,r:1.1}))),
          h('span',{id:'vision-add-tip',role:'tooltip'},tip)),
        h('span',{role:'status',className:'vision-feedback'}),
        h('input',{hidden:true,type:'file',multiple:true,accept:'image/png,image/jpeg,image/webp'})));
  };
})();
