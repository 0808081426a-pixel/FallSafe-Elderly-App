/* Selected demo record only. Legacy unassigned data is deliberately not migrated. */
(() => {
 const selection='fallguard-selected-person-v1';
 function current(){try{const p=JSON.parse(sessionStorage.getItem(selection)||'null');return p&&typeof p.id==='string'&&p.id&&typeof p.owner==='string'&&p.owner?p:null;}catch{return null;}}
 function key(name,p=current()){if(!p)throw Error('เลือกผู้รับการประเมินก่อน');return 'fallguard-person-v1:'+encodeURIComponent(p.owner)+':'+encodeURIComponent(p.id)+':'+name;}
 function read(name,fallback=null,p=current()){try{return JSON.parse(localStorage.getItem(key(name,p))||'null')??fallback;}catch{return fallback;}}
 function write(name,value,p=current()){localStorage.setItem(key(name,p),JSON.stringify(value));}
 function clear(){sessionStorage.removeItem(selection);for(const k of ['currentElderId','currentElderName','currentElderPhone','currentElderRelation','currentAssessmentId'])localStorage.removeItem(k);}
 function select(p){clear();sessionStorage.setItem(selection,JSON.stringify(p));}
 function requirePerson(){if(current())return true;location.replace('elderly.html?choose=1');return false;}
 function banner(){const p=current(), node=document.getElementById('fgPerson');if(!node)return;const label=document.createElement('span');label.textContent=p?'ผู้รับการประเมิน: '+p.name:'ยังไม่ได้เลือกผู้รับการประเมิน';const a=document.createElement('a');a.href='elderly.html';a.textContent=p?'เปลี่ยนผู้รับการประเมิน':'เลือกรายชื่อ';a.style.cssText='color:#176b95;display:inline-block;margin-left:10px;font-weight:600';node.replaceChildren(label,a);}
 window.FG={current,key,read,write,clear,select,requirePerson,banner};
 document.addEventListener('DOMContentLoaded',banner);
})();
