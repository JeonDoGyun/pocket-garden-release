/* Offline presentation localization. Save fields, IDs and form values stay unchanged. */
(function(root){
 'use strict';
 const supported=['ko','en','ja','zh-Hans'],labels={ko:'한국어',en:'English',ja:'日本語','zh-Hans':'简体中文'},key='pocket-garden-language';
 const catalog=root.GardenMessages||{},index={en:0,ja:1,'zh-Hans':2};
 const normalize=s=>String(s).replace(/\s+/g,' ').trim();
 const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 function resolve(value){const tag=String(value||'').toLowerCase().replaceAll('_','-');return tag==='ko'||tag.startsWith('ko-')?'ko':tag==='ja'||tag.startsWith('ja-')?'ja':tag==='zh'||tag.startsWith('zh-')?'zh-Hans':tag==='en'||tag.startsWith('en-')?'en':null}
 function detect(languages){for(const tag of languages||[]){const result=resolve(tag);if(result)return result}return 'en'}
 let preference='auto';try{preference=root.localStorage?.getItem(key)||root.gardenLanguagePreference||'auto'}catch{preference=root.gardenLanguagePreference||'auto'}
 if(!supported.includes(preference))preference='auto';
 const system=()=>detect(root.gardenPreferredLanguages||root.navigator?.languages||[root.navigator?.language]);
 let language=preference==='auto'?system():preference;
 const patterns=Object.keys(catalog).filter(k=>/\{\d+\}/.test(k)).map(source=>{
  const slots=[];let last=0,pattern='^';
  for(const m of source.matchAll(/\{(\d+)\}/g)){pattern+=escape(source.slice(last,m.index))+'(.*?)';slots.push(m[1]);last=m.index+m[0].length}
  pattern+=escape(source.slice(last))+'$';
  return {source,slots,regex:new RegExp(pattern),weight:source.replace(/\{\d+\}/g,'').length};
 }).filter(p=>p.weight>=1).sort((a,b)=>b.weight-a.weight);
 const cache=new Map();
 function text(value,depth=0){
  if(value==null)return '';const raw=String(value);if(language==='ko'||!/[가-힣]/.test(raw))return raw;
  const source=normalize(raw),cacheKey=language+'|'+source;
  if(cache.has(cacheKey))return raw.replace(/\S(?:[\s\S]*\S)?/,cache.get(cacheKey));
  let translated=catalog[source]?.[index[language]];
  if(!translated&&depth<4){
   for(const p of patterns){const m=p.regex.exec(source);if(!m)continue;const target=catalog[p.source]?.[index[language]];if(!target)continue;
    const slots={};p.slots.forEach((id,i)=>{slots[id]=p.source.includes('님의 작은 정원')?m[i+1]:text(m[i+1],depth+1)});
    translated=target.replace(/\{(\d+)\}/g,(_,i)=>slots[i]??'');break;
   }
  }
  if(!translated&&depth<4){
   const parts=source.split(/( · | → | \+ | — |: |\n)/);
   if(parts.length>1)translated=parts.map(p=>text(p,depth+1)).join('');
   else {const m=source.match(/^([●✦◓↻✓★☆▶♥◆?+\s]*)(.*?)([✓↗→…!\s]*)$/);if(m&&(m[1]||m[3])&&m[2])translated=m[1]+text(m[2],depth+1)+m[3]}
  }
  translated=translated||source;
  if(cache.size>8000)cache.clear();cache.set(cacheKey,translated);
  return raw.replace(/\S(?:[\s\S]*\S)?/,translated);
 }
 function matches(source,query){const q=String(query).trim().toLocaleLowerCase();return !q||String(source).toLocaleLowerCase().includes(q)||text(source).toLocaleLowerCase().includes(q)}
 const api={text,resolve,detect,matches,labels,get language(){return language},get preference(){return preference},get locale(){return {ko:'ko-KR',en:'en-US',ja:'ja-JP','zh-Hans':'zh-CN'}[language]}};
 root.GardenLocale=api;
 if(typeof module!=='undefined')module.exports=api;
 if(!root.document)return;
 const document=root.document,originals=new WeakMap(),attrs=new WeakMap(),skip='script,style,textarea,code,pre,[translate="no"],[data-no-localize]';
 function translateText(node){if(!node.parentElement||node.parentElement.closest(skip))return;const prior=originals.get(node),source=prior&&node.data===prior.output?prior.source:node.data;const output=text(source);originals.set(node,{source,output});if(node.data!==output)node.data=output}
 function translateAttributes(el){if(el.closest(skip))return;let records=attrs.get(el);if(!records){records={};attrs.set(el,records)}
  for(const attr of ['aria-label','title','alt','placeholder','label']){if(!el.hasAttribute(attr))continue;const value=el.getAttribute(attr),old=records[attr],source=old&&value===old.output?old.source:value,output=text(source);records[attr]={source,output};if(output!==value)el.setAttribute(attr,output)}
 }
 function apply(node=document.body){if(!node)return;if(node.nodeType===3){translateText(node);return}if(node.nodeType!==1&&node.nodeType!==9)return;
  if(node.nodeType===1)translateAttributes(node);
  const walker=document.createTreeWalker(node,5);let child;while((child=walker.nextNode())){if(child.nodeType===3)translateText(child);else translateAttributes(child)}
 }
 function selectors(){document.querySelectorAll('[data-garden-language]').forEach(s=>{s.value=preference});root.GardenControls?.refresh()}
 function updateDocument(){document.documentElement.lang=language;document.title=text(document.documentElement.dataset.originalTitle||document.title);const m=document.querySelector('meta[name="description"]');if(m){m.dataset.originalContent??=m.content;m.content=text(m.dataset.originalContent)}}
 api.setPreference=value=>{if(value!=='auto'&&!supported.includes(value))return false;preference=value;language=value==='auto'?system():value;cache.clear();try{root.localStorage.setItem(key,value)}catch{}
  root.webkit?.messageHandlers?.garden?.postMessage({action:'languageSettings',language:value});updateDocument();apply();selectors();root.dispatchEvent(new CustomEvent('gardenlanguagechange',{detail:{language,preference}}));return true;
 };
 api.apply=apply;
 api.selector=()=>`<label class="language-field"><span>언어</span><select data-garden-language aria-label="언어"><option value="auto">기기 설정에 맞춤</option>${supported.map(l=>`<option translate="no" value="${l}">${labels[l]}</option>`).join('')}</select></label>`;
 const supportURL=root.GardenConfig?.supportURL||'';
 function validSupportURL(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname}catch{return false}}
 api.validSupportURL=validSupportURL;
 api.supportMarkup=()=>validSupportURL(supportURL)?`<section class="settings-section developer-support"><h3>개발자 응원</h3><a class="btn quiet" href="${supportURL.replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]))}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">☕</span> 개발자에게 커피 한 잔</a><p class="setting-hint">후원은 선택 사항이며 게임 내 혜택은 없어요.</p></section>`:'';
 function start(){document.documentElement.dataset.originalTitle=document.title;updateDocument();document.querySelectorAll('[data-language-slot]').forEach(el=>{el.innerHTML=api.selector()});document.querySelectorAll('[data-support-slot]').forEach(el=>{el.innerHTML=api.supportMarkup();el.hidden=!validSupportURL(supportURL)});apply();selectors();
  new MutationObserver(records=>{const added=new Set();for(const r of records){if(r.type==='characterData')translateText(r.target);else if(r.type==='attributes')translateAttributes(r.target);else for(const n of r.addedNodes)added.add(n)}for(const n of added)apply(n)}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','alt','placeholder','label']});
  document.addEventListener('change',e=>{if(e.target.matches('[data-garden-language]'))api.setPreference(e.target.value)});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof window!=='undefined'?window:globalThis);
