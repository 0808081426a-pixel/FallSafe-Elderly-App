/* FallGuard+ Thai read-aloud, shared by the new prototype pages. */
(() => {
  'use strict';
  const page = document.body.dataset.fallguardVoice;
  if (!['posture','coach','home','fall','plan'].includes(page) || document.getElementById('fgVoiceButton')) return;
  const id = name => document.getElementById(name);
  const val = name => id(name)?.textContent?.trim() || '';
  const visible = el => Boolean(el && !el.hidden && getComputedStyle(el).display !== 'none');
  const synth = window.speechSynthesis;
  const supported = Boolean(synth && typeof window.SpeechSynthesisUtterance === 'function');
  const style = document.createElement('style');
  style.textContent = `
    #fgVoiceButton{position:fixed!important;right:max(14px,env(safe-area-inset-right,14px));bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:1900;width:auto!important;min-width:144px;max-width:calc(100vw - 28px);min-height:56px;padding:13px 20px!important;border:0!important;border-radius:999px!important;background:#0c78b8!important;color:#fff!important;box-shadow:0 5px 16px #135d8640;font:600 17px/1.5 Prompt,system-ui,sans-serif!important;cursor:pointer;text-align:center;opacity:1!important}
    #fgVoiceButton[data-speaking="true"]{background:#12699e!important}
    #fgVoiceButton:focus-visible{outline:4px solid #edbd50;outline-offset:3px}
    #fgVoiceStatus{position:fixed;right:14px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:1900;background:#fff;color:#23495a;max-width:min(300px,calc(100vw - 28px));padding:10px 14px;border:1px solid #bfd6e0;border-radius:14px;box-shadow:0 4px 15px #123c5a24;font:14px/1.5 Prompt,system-ui,sans-serif}
    body[data-fallguard-voice]{padding-bottom:calc(88px + env(safe-area-inset-bottom,0px))!important}
    #fgVoiceStatus[hidden]{display:none!important}
  `;
  document.head.append(style);
  const btn = document.createElement('button');
  btn.id='fgVoiceButton';btn.type='button';btn.textContent='🔊 ฟังข้อความ';btn.setAttribute('aria-pressed','false');btn.title='ฟังวิธีใช้งานหรือผลล่าสุดเป็นภาษาไทย';
  const status = document.createElement('div');
  status.id='fgVoiceStatus';status.hidden=true;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  document.body.append(status,btn);
  let serial=0,playing=false,queue=[],startWatch=null,noticeTimer=null;
  function notice(text,auto=true) {
    clearTimeout(noticeTimer);
    status.textContent=text;status.hidden=!text;
    if(text&&auto)noticeTimer=setTimeout(()=>{status.hidden=true;},6500);
  }
  function setPlaying(on){
    playing=on;btn.dataset.speaking=String(on);btn.textContent=on?'⏹ หยุดอ่าน':'🔊 ฟังข้อความ';btn.setAttribute('aria-pressed',String(on));
  }
  function stop(text=''){
    serial++;clearTimeout(startWatch);startWatch=null;queue=[];
    if(supported&&playing){try{synth.cancel();}catch{}}
    setPlaying(false);notice(text,Boolean(text));
  }
  function readable(s) {
    return String(s||'')
      .replace(/https?:\/\/[^\s]+/g,'')
      .replace(/\*\*|__|[`#*]/g,'')
      .replace(/(\d(?:\.\d+)?)\s*°/g,'$1 องศา')
      .replace(/(\d(?:\.\d+)?)\s*g\b/gi,'$1 จี')
      .replace(/\bAI\b/g,'เอ ไอ').replace(/Gemini/g,'เจมิไน')
      .replace(/→/g,' แล้ว ').replace(/—/g,'ยังไม่มีข้อมูล')
      .replace(/[⏹🔊📷🎥🛡🏠🏡✨]/gu,'')
      .replace(/\uFE0F/g,'')
      .replace(/\n+/g,'\n').replace(/[\t ]+/g,' ').trim();
  }
  const combine=arr=>arr.filter(Boolean).join('\n');
  function postureText(){
    const completed=val('photoStatus')==='วิเคราะห์เรียบร้อยแล้ว' && visible(id('aiPhotoResult'));
    if(completed)return combine(['ผลการสังเกตท่าทางจากเอ ไอ',val('aiPhotoMessage'),'หากต้องการฟังซ้ำ ให้กดปุ่มฟังข้อความอีกครั้ง']);
    return combine(['หน้าประเมินท่าทางด้วยเอ ไอ','เลือกภาพนิ่งหรือวิดีโอ แล้วเลือกท่าทางที่ต้องการประเมิน','ถ่ายภาพหรือเลือกภาพจากเครื่อง ให้เห็นลำตัวและเท้า ใช้เฉพาะสื่อสาธิตที่ไม่มีข้อมูลส่วนตัว','ทำเครื่องหมายยืนยัน แล้วกดวิเคราะห์ด้วยเอ ไอ',val('photoStatus'),
      visible(id('aiPhotoResult'))?val('aiPhotoMessage'):'','เมื่อมีผลแล้ว กลับมากดฟังข้อความเพื่อฟังผล']);
  }
  function coachText(){
    const q=val('quality'),count=val('count'),phase=val('phase'),statusText=val('status'),detail=val('detail');
    const elapsed=val('elapsed').match(/^(\d+):(\d+)$/);
    const duration=elapsed?Number(elapsed[1])+' นาที '+Number(elapsed[2])+' วินาที':'';
    if(phase==='รอเริ่ม'&&count==='0')return combine(['หน้าโค้ชการเคลื่อนไหว','ตั้งกล้องนิ่งด้านข้าง ให้เห็นไหล่ สะโพก เข่าและข้อเท้า','ให้ใช้เก้าอี้ที่มั่นคง และมีผู้ดูแลอยู่ใกล้เมื่อจำเป็น','ยืนยันว่าพร้อมสาธิตอย่างปลอดภัย แล้วกดเปิดกล้องและเริ่ม','หากต้องการสิ้นสุด ให้กดหยุดกล้อง',statusText,detail]);
    return combine(['ผลสังเกตล่าสุดจากโค้ชการเคลื่อนไหว',statusText,detail,'นับรอบลุกนั่งที่ตรวจพบ '+(count||'0')+' รอบ',
      duration?'เวลาติดตาม '+duration:'',phase,
      q==='เห็นครบ'&&val('knee')!=='—'?'มุมเข่าโดยประมาณ '+val('knee'):'',
      q==='เห็นครบ'&&val('trunk')!=='—'?'มุมเอียงลำตัวโดยประมาณ '+val('trunk'):'',
      q==='ไม่พอ'?'ยังมองเห็นข้อต่อไม่ครบ จึงไม่สรุปมุมท่าทาง':'',
      'จำนวนรอบและมุมที่สังเกตได้ ไม่ใช่คะแนนว่าท่าถูกหรือผิด']);
  }
  function homeText(){
    const rows=Array.from(id('checklist')?.children||[]);
    const hasDraft=rows.some(row=>Boolean(row.querySelector('select')?.value));
    const intro=['หน้าประเมินบ้านแยกตามห้อง','ผลภาพรวม บันทึกแล้ว '+val('roomCount').replace('/',' จาก ')+' บริเวณ',val('overviewNote'),'บริเวณที่เลือก '+val('roomTitle')];
    if(hasDraft){
      const values=rows.map((row,i)=>{
        const sel=row.querySelector('select');
        const label=row.querySelector('label')?.textContent||'';
        const option=sel?.selectedOptions?.[0]?.textContent||'ยังไม่ตรวจ';
        const reason=row.querySelector('.ai-evidence')?.textContent||'';
        return combine(['ข้อ '+(i+1)+' '+label,option,reason]);
      });
      return combine([...intro,'สรุปคำตอบรอบปัจจุบัน',...values,val('answered'),
        visible(id('reviewBox'))?'กรุณาตรวจทานคำตอบจากเอ ไอ และทำเครื่องหมายยืนยันก่อนกดบันทึกผล':'เมื่อระบุสถานะครบแล้ว กดบันทึกผล','ข้อที่ต้องตรวจสอบเพิ่มเติม ไม่ได้หมายความว่าปลอดภัย']);
    }
    if(visible(id('followPanel')))return combine([...intro,'ผลที่บันทึกไว้',val('baselineDate'),val('comparison'),'รายการที่ยังพบในการตรวจล่าสุด',val('tasks'),
      visible(id('unknownPanel'))?'รายการที่ต้องตรวจสอบเพิ่มเติม '+val('unknownTasks'):'',val('taskNote'),'เลือกถ่ายภาพหรือเลือกรูปเพื่อประเมินซ้ำ หรือเลือกคำตอบด้วยตนเอง']);
    return combine([...intro,'เลือกบริเวณที่ต้องการตรวจ แล้วกดถ่ายภาพหรือเลือกรูปภาพ','ยืนยันการส่งภาพสาธิตที่ไม่มีบุคคลหรือข้อมูลส่วนตัว','เอ ไอจะช่วยกรอกคำตอบตามสิ่งที่เห็น ข้อที่ไม่ชัดเจนต้องตรวจสอบเพิ่มเติม','ตรวจทานคำตอบ แล้วกดบันทึกผล']);
  }
  function fallText(){
    const mode=val('modeLabel')||'เซนเซอร์จริง';
    if(visible(id('alert')))return combine([val('alertTitle'),val('alertDetail'),val('alertMessage'),
      'กด ฉันไม่เป็นไร หรือ ขอความช่วยเหลือ ตามสถานการณ์จริง',
      visible(id('helpPanel'))?val('helpInfo'):'',
      'ระบบนี้ไม่มีการโทรหรือส่งข้อความอัตโนมัติ']);
    const g=val('current'),peak=val('peak');
    if(g!=='—'&&g!=='')return combine(['ผลสังเกตสัญญาณการเคลื่อนไหว โหมด '+mode,
      val('statusText'),'ค่าความเร่งล่าสุด '+g+' จี','ค่าสูงสุดรอบนี้ '+peak+' จี',val('analysis'),'นี่เป็นต้นแบบวิเคราะห์สัญญาณ ไม่ยืนยันว่าบุคคลล้มหรือปลอดภัย']);
    return combine(['หน้าตรวจสัญญาณที่อาจสัมพันธ์กับการล้ม',mode,val('statusText'),
      mode==='ข้อมูลจำลอง'?'เลือกเดินปกติ นั่งลงเร็ว หรือจำลองสัญญาณการล้ม เพื่อดูการสาธิต':'กดเริ่มอ่านเซนเซอร์และอนุญาตบนมือถือ ทดสอบเพียงขยับมือถือเบา ๆ ขณะนั่งอย่างปลอดภัย',
      'ห้ามทดสอบด้วยการล้มจริง ต้องเปิดหน้านี้ไว้ ไม่มีการแจ้งเตือนหรือโทรอัตโนมัติ']);
  }
  function planText(){
    const taskRows=Array.from(id('taskList')?.querySelectorAll('.roomgroup')||[]);
    const tasks=taskRows.flatMap(group=>[group.querySelector('h3')?.textContent||'',...Array.from(group.querySelectorAll('.task')).map(row=>combine([row.querySelector('label')?.textContent,row.querySelector('.detail')?.textContent,row.querySelector('.state')?.textContent]))]);
    return combine(['แผนป้องกันการหกล้มรายบุคคล',val('riskBadge'),val('riskNote'),
      'บริเวณที่บันทึกผล '+val('roomCount').replace('/',' จาก '),val('progressNote'),
      visible(id('missingRooms'))?val('missingRooms'):'',
      tasks.length?'รายการที่ต้องจัดการ':'',...tasks,
      !tasks.length?val('taskList'):'',val('taskHint'),
      val('activityStatus'),val('activitySummary'),val('followSummary'),
      'กดไปตรวจบ้านหรือประเมินซ้ำ เพื่อบันทึกผลล่าสุด แผนนี้ไม่ใช่คะแนนความเสี่ยงหรือแผนการรักษา']);
  }
  const getText=()=>readable(({posture:postureText,coach:coachText,home:homeText,fall:fallText,plan:planText})[page]());
  function splitText(text){
    const parts=[];
    const seg=typeof Intl.Segmenter==='function'?new Intl.Segmenter('th',{granularity:'word'}):null;
    for(const line of text.split('\n')){
      const pieces=seg?Array.from(seg.segment(line),s=>s.segment):line.split(/(\s+)/);
      let current='';
      for(let piece of pieces){
        if(piece.length>180){
          const glyphs=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('th',{granularity:'grapheme'}).segment(piece),s=>s.segment):Array.from(piece);
          for(const glyph of glyphs){if(current.length+glyph.length>180){if(current.trim())parts.push(current.trim());current='';}current+=glyph;}
        }else{if(current.length+piece.length>180){if(current.trim())parts.push(current.trim());current='';}current+=piece;}
      }
      if(current.trim())parts.push(current.trim());
    }
    return parts;
  }
  function getThaiVoice(){
    let voices=[];
    try{voices=synth.getVoices()||[];}catch{}
    const thai=voices.filter(v=>/^th(?:[-_]|$)/i.test(v.lang||''));
    return {voice:thai.find(v=>v.localService)||thai[0]||null,available:voices.length};
  }
  function speak(){
    if(playing){stop('หยุดอ่านแล้ว');return;}
    if(!supported){notice('เบราว์เซอร์นี้ไม่รองรับเสียงอ่าน ลองเปิดใน Safari หรือ Chrome');return;}
    const text=getText();
    if(!text){notice('ยังไม่มีข้อความให้อ่าน');return;}
    const chosen=getThaiVoice();
    if(!chosen.voice&&chosen.available){notice('ไม่พบเสียงภาษาไทยในเครื่อง กรุณาเปิดหรือดาวน์โหลดเสียงภาษาไทยในการตั้งค่าอุปกรณ์',false);return;}
    const parts=splitText(text);
    if(!parts.length)return;
    const run=++serial;let started=false,ended=0;
    try{
      synth.cancel();if(synth.paused)synth.resume();
      setPlaying(true);notice('กำลังเตรียมเสียงอ่านภาษาไทย…',false);
      queue=parts.map(part=>{
        const utterance=new window.SpeechSynthesisUtterance(part);
        utterance.lang='th-TH';if(chosen.voice)utterance.voice=chosen.voice;
        utterance.rate=0.86;utterance.pitch=1;utterance.volume=1;
        utterance.onstart=()=>{if(run!==serial)return;started=true;clearTimeout(startWatch);notice('',false);};
        utterance.onend=()=>{if(run!==serial)return;if(++ended===parts.length){serial++;clearTimeout(startWatch);queue=[];setPlaying(false);notice('อ่านจบแล้ว');}};
        utterance.onerror=event=>{if(run!==serial)return;stop('ไม่สามารถอ่านเสียงภาษาไทยได้ กรุณาตรวจสอบเสียงและการตั้งค่าเสียงอ่านของเครื่อง');};
        return utterance;
      });
      startWatch=setTimeout(()=>{if(run===serial&&!started)stop('ยังไม่ได้ยินเสียง กรุณาลองใหม่หรือตรวจสอบเสียงอ่านภาษาไทย');},10000);
      for(const utterance of queue){if(run!==serial)break;synth.speak(utterance);}
    }catch{stop('เปิดเสียงอ่านไม่สำเร็จ กรุณาลองใหม่');}
  }
  btn.addEventListener('click',speak);
  // Stop stale narration when the user changes media, room, mode, answers,
  // resets results, or requests another analysis. Continuous sensor values do
  // not restart the voice; the text is a snapshot taken on button press.
  const stopOnClick=new Set(['photoMode','videoMode','analyzePhotoBtn','start','stop','reset','takePhoto','choosePhoto','analyzePhoto','save','resetRoom','liveMode','demoMode','stopDemo','okay','help','closeAlert','clearHistory','logToday','undoToday','resetPlan']);
  document.addEventListener('click',event=>{
    if(!playing)return;
    const target=event.target.closest?.('button');
    if(target&&(stopOnClick.has(target.id)||target.matches('.room,[data-demo]')))stop();
  },true);
  document.addEventListener('change',event=>{
    if(playing&&event.target.matches('input,select'))stop();
  },true);
  // A new AI result or fall alert supersedes instructions being read.
  const resultId=page==='posture'?'photoStatus':page==='home'?'aiStatus':page==='fall'?'alertTitle':null;
  if(resultId&&id(resultId)&&typeof MutationObserver==='function'){
    const observer=new MutationObserver(()=>{if(!playing)return;const value=val(resultId);if(page==='posture'&&value==='วิเคราะห์เรียบร้อยแล้ว'||page==='home'&&value.includes('กรอกคำตอบจาก AI แล้ว')||page==='fall'&&visible(id('alert')))stop('มีผลใหม่ กดฟังข้อความเพื่อฟังผล');});
    observer.observe(id(resultId),{childList:true,characterData:true,subtree:true});
  }
  if(supported){try{synth.getVoices();}catch{}}
  window.addEventListener('pagehide',()=>{if(playing)stop();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stop();});
})();
