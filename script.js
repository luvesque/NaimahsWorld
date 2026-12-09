const devMode=new URLSearchParams(location.search).get('dev')==='1';
const categoriesEl=document.querySelector('#categories');
const itemsEl=document.querySelector('#items');
const backLayersEl=document.querySelector('#back-layers');
const frontLayersEl=document.querySelector('#front-layers');
const selected={};
let catalog=null;
let category='Dresses';
const positionStorageKey='naimahs-closet-position-editor-v2';
let positionOverrides={};
try { if(devMode) positionOverrides=JSON.parse(localStorage.getItem(positionStorageKey)||'{}')||{}; } catch (_) { positionOverrides={}; }
const editor=document.querySelector('#position-editor');
const editorName=document.querySelector('#editor-item-name');
const editorValues={x:document.querySelector('#position-x'),y:document.querySelector('#position-y'),scale:document.querySelector('#position-scale')};
const editorOutputs={x:document.querySelector('#value-x'),y:document.querySelector('#value-y'),scale:document.querySelector('#value-scale')};
function activeItem(){if(!catalog)return null;const id=selected.hair||selected.top||selected.dress||selected.bottom||Object.values(selected)[0];return catalog.items.find(i=>i.id===id)||null;}
function itemPosition(item){const p={...(item.position||{}),...(positionOverrides[item.id]||{})};return {x:Number(p.x)||0,y:Number(p.y)||0,scale:Number(p.scale)||100};}
function savePosition(item,values){positionOverrides[item.id]=values;try{localStorage.setItem(positionStorageKey,JSON.stringify(positionOverrides))}catch(_){}renderLayers();refreshEditor();}
function refreshEditor(){if(!devMode){editor.hidden=true;return;}const item=activeItem();editor.hidden=!item;if(!item)return;editorName.textContent=item.name;const p=itemPosition(item);for(const key of ['x','y','scale']){editorValues[key].value=p[key];editorOutputs[key].textContent=key==='scale'?p[key]+'%':p[key]+' px';}renderBulk();}
for(const key of ['x','y','scale'])editorValues[key].addEventListener('input',()=>{const item=activeItem();if(!item)return;const p=itemPosition(item);p[key]=Number(editorValues[key].value);savePosition(item,p);});
document.querySelector('#editor-reset').onclick=()=>{const item=activeItem();if(!item)return;delete positionOverrides[item.id];try{localStorage.setItem(positionStorageKey,JSON.stringify(positionOverrides))}catch(_){}renderLayers();refreshEditor();};
document.querySelector('#editor-export').onclick=()=>{if(!catalog)return;const updated={...catalog,items:catalog.items.map(item=>positionOverrides[item.id]?{...item,position:itemPosition(item)}:item)};const blob=new Blob([JSON.stringify(updated,null,2)+'\n'],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='wardrobe.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
// Batch position editor: explicit multi-selection, no change to garment artwork.
const bulkSelected=new Set();
let copiedPosition=null;
const bulkList=document.querySelector('#bulk-list');
const bulkStatus=document.querySelector('#bulk-status');
const bulkCategory=document.querySelector('#bulk-category');
const bulkSearch=document.querySelector('#bulk-search');
function bulkCandidates(){
  const source=activeItem();if(!source||!catalog)return [];
  const term=bulkSearch.value.trim().toLocaleLowerCase();
  return catalog.items.filter(item=>item.id!==source.id &&
    (bulkCategory.value==='all'||item.category===source.category) &&
    (!term||item.name.toLocaleLowerCase().includes(term)));
}
function renderBulk(){
  const source=activeItem();bulkList.replaceChildren();
  if(!source||!catalog){bulkStatus.textContent='';return;}
  const candidates=bulkCandidates();
  for(const item of candidates){
    const label=document.createElement('label');label.className='bulk-item';
    const check=document.createElement('input');check.type='checkbox';check.checked=bulkSelected.has(item.id);
    check.addEventListener('change',()=>{if(check.checked)bulkSelected.add(item.id);else bulkSelected.delete(item.id);updateBulkCount();});
    const name=document.createElement('span');name.textContent=item.name;
    label.append(check,name);bulkList.append(label);
  }
  if(!candidates.length){const p=document.createElement('p');p.textContent='No matching items.';bulkList.append(p);}
  updateBulkCount();
}
function updateBulkCount(){document.querySelector('#bulk-count').textContent=bulkSelected.size+' selected';}
bulkCategory.addEventListener('change',renderBulk);
bulkSearch.addEventListener('input',renderBulk);
document.querySelector('#bulk-select-visible').onclick=()=>{for(const item of bulkCandidates())bulkSelected.add(item.id);renderBulk();};
document.querySelector('#bulk-clear').onclick=()=>{bulkSelected.clear();renderBulk();bulkStatus.textContent='Selection cleared.';};
document.querySelector('#bulk-copy').onclick=()=>{const source=activeItem();if(!source)return;copiedPosition={...itemPosition(source)};bulkStatus.textContent='Copied '+source.name+': X '+copiedPosition.x+', Y '+copiedPosition.y+', Size '+copiedPosition.scale+'%.';};
document.querySelector('#bulk-apply').onclick=()=>{
  const source=activeItem();if(!source||!catalog)return;
  const valid=catalog.items.filter(item=>bulkSelected.has(item.id)&&item.id!==source.id);
  if(!valid.length){bulkStatus.textContent='Select at least one target item first.';return;}
  const position={...(copiedPosition||itemPosition(source))};
  for(const item of valid)positionOverrides[item.id]={...position};
  try{localStorage.setItem(positionStorageKey,JSON.stringify(positionOverrides));}catch(_){}
  renderLayers();refreshEditor();
  bulkStatus.textContent='Applied X '+position.x+', Y '+position.y+', Size '+position.scale+'% to '+valid.length+' items. Download wardrobe.json to make these changes permanent.';
};
document.addEventListener('keydown',event=>{if(!editor||editor.hidden||!event.altKey)return;const delta={ArrowLeft:['x',-1],ArrowRight:['x',1],ArrowUp:['y',-1],ArrowDown:['y',1]}[event.key];if(!delta)return;event.preventDefault();const item=activeItem();if(!item)return;const p=itemPosition(item);p[delta[0]]+=event.shiftKey?delta[1]*5:delta[1];savePosition(item,p);});
const slots=['shoes','bottom','top','dress','accessory','jewelry','bag','hat','hair'];
function equip(item){
  if(selected[item.slot]===item.id) delete selected[item.slot];
  else {
    selected[item.slot]=item.id;
    if(item.slot==='dress'){delete selected.top;delete selected.bottom;}
    if(item.slot==='top'||item.slot==='bottom')delete selected.dress;
  }
  renderLayers();renderItems();refreshEditor();
}
function addLayer(path,role,item){
  if(!path)return;
  const img=document.createElement('img');
  img.src=path;img.alt='';img.draggable=false;
  img.className='garment-layer '+role;
  if(item){const p=itemPosition(item);img.style.setProperty('transform',`translate(${p.x/1024*100}%, ${p.y/1536*100}%) scale(${p.scale/100})`,'important');}
  img.onerror=()=>{img.style.display='none';console.warn('Missing clothing asset:',path)};
  (role==='back-layer'?backLayersEl:frontLayersEl).append(img);
}
function renderLayers(){
  backLayersEl.replaceChildren();
  frontLayersEl.replaceChildren();
  const equipped=Object.values(selected).map(id=>catalog.items.find(i=>i.id===id)).filter(Boolean);

  // The back layer is drawn behind the original avatar, so long hair can sit behind the shoulders.
  for(const item of equipped) addLayer(item.backImage,'back-layer',item);
  for(const slot of slots){
    const item=equipped.find(i=>i.slot===slot);
    if(item&&!item.avatarImage)addLayer(item.image,'front-layer',item);
  }
}
function renderCategories(){
  categoriesEl.replaceChildren();
  for(const name of catalog.categories){
    const button=document.createElement('button');
    button.className='category'+(name===category?' active':'');
    button.textContent=name;
    button.onclick=()=>{category=name;renderCategories();renderItems()};
    categoriesEl.append(button);
  }
}
function renderItems(){
  itemsEl.replaceChildren();
  const matches=catalog.items.filter(item=>item.category===category);
  if(!matches.length){
    const p=document.createElement('p');p.className='empty';
    p.textContent='New '+category.toLowerCase()+' coming soon!';itemsEl.append(p);
  }
  for(const item of matches){
    const button=document.createElement('button');
    button.className='item'+(selected[item.slot]===item.id?' selected':'');
    button.setAttribute('aria-pressed',String(selected[item.slot]===item.id));
    const img=document.createElement('img');img.src=item.thumbnail||item.image;img.loading='lazy';img.alt='';
    const span=document.createElement('span');span.textContent=item.name;
    button.append(img,span);button.onclick=()=>equip(item);itemsEl.append(button);
  }
}
document.querySelector('#reset').onclick=()=>{
  for(const slot of Object.keys(selected))delete selected[slot];
  renderLayers();renderItems();refreshEditor();
};
fetch('wardrobe.json').then(r=>{if(!r.ok)throw Error('Missing wardrobe.json');return r.json()})
.then(data=>{catalog=data;renderCategories();renderItems();document.querySelector('#count').textContent=catalog.items.length+' items in your wardrobe';refreshEditor();})
.catch(e=>{itemsEl.textContent='Could not load wardrobe: '+e.message});
