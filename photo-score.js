/* App-derived, non-clinical six-category environmental photo score. */
(() => {
 const categories=Object.freeze([
  ['floor','พื้นเปียกหรือไม่เรียบ / จุดที่อาจลื่น'],
  ['clutter','สิ่งกีดขวางทางเดิน'],
  ['light','แสงสว่าง'],
  ['level','พื้นต่างระดับหรือขั้นบันได'],
  ['rail','ราวจับบริเวณที่จำเป็น'],
  ['mat','พรมหรือวัสดุปูพื้นไม่มั่นคง']
 ]);
 const version='fg-photo-six-v1';
 function normalize(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  return Object.fromEntries(categories.map(([id])=>{
   const x=raw[id];return [id,x&&['risk','clear','unknown'].includes(x.status)&&typeof x.evidence==='string'&&x.evidence.trim()?{status:x.status,evidence:x.evidence.trim().slice(0,300)}:{status:'unknown',evidence:'ยังมีข้อมูลไม่เพียงพอ'}];
  }));
 }
 function score(record){
  if(record?.scoreVersion!==version)return null;
  const checks=normalize(record.checks);if(!checks)return null;
  const known=categories.filter(([id])=>checks[id].status!=='unknown');
  return {checks,total:known.filter(([id])=>checks[id].status==='risk').length,known:known.length,unknown:6-known.length};
 }
 function label(s){
  if(!s||!s.known)return 'ยังสรุปคะแนนไม่ได้';
  return s.total+' / '+s.known+' คะแนน'+(s.unknown?' (ยังประเมินไม่ได้ '+s.unknown+' ด้าน จาก 6 ด้าน)':' (ครบ 6 ด้าน)');
 }
 function compare(pair){
  const a=score(pair?.before),b=score(pair?.after);
  if(!a||!b)return {text:'ยังไม่มีคะแนนตามเกณฑ์เดียวกันทั้งสองครั้ง กรุณาประเมินภาพเดิมใหม่หากต้องการเปรียบเทียบ'};
  if(!pair.comparable)return {text:'ยังไม่ยืนยันว่าภาพถ่ายบริเวณเดียวกันและครอบคลุมใกล้เคียงกัน'};
  const common=categories.filter(([id])=>a.checks[id].status!=='unknown'&&b.checks[id].status!=='unknown');
  if(!common.length)return {text:'ยังไม่มีด้านที่ประเมินได้ทั้งสองครั้ง จึงยังเปรียบเทียบคะแนนไม่ได้'};
  const before=common.filter(([id])=>a.checks[id].status==='risk').length,after=common.filter(([id])=>b.checks[id].status==='risk').length,n=common.length,diff=before-after;
  return {before,after,n,diff,text:'เปรียบเทียบเฉพาะ '+n+' ด้านที่ประเมินได้ทั้งสองครั้ง: '+before+'/'+n+' → '+after+'/'+n+' คะแนน • '+(diff>0?'ลดลง '+diff+' คะแนน':diff<0?'เพิ่มขึ้น '+(-diff)+' คะแนน':'คะแนนเท่าเดิม')};
 }
 const prompt=' เพิ่มฟิลด์ checks ใน JSON เดิมเป็น object ที่มีคีย์ '+categories.map(([id,name])=>id+'='+name).join('; ')+' แต่ละคีย์มี {"status":"risk|clear|unknown","evidence":"หลักฐานที่เห็นหรือข้อจำกัด"} โดย status ต้องเป็นหนึ่งใน risk, clear, unknown. risk เฉพาะพบหลักฐานที่เห็นได้จริงในด้านนั้น; clear เฉพาะภาพครอบคลุมบริเวณที่เกี่ยวข้องเพียงพอและไม่พบข้อสังเกตเสี่ยงในด้านนั้น โดยไม่รับรองความปลอดภัย; ถ้าไม่เห็นครบ ไม่ทราบว่าด้านนั้นเกี่ยวข้องหรือประเมินจากภาพไม่ได้ ให้ unknown ไม่ใช่ clear. ห้ามสรุปความลื่น ความแข็งแรงของราวจับ หรือความเหมาะสมของแสงจริงจากภาพเพียงอย่างเดียว. ถ้าไม่สามารถประเมินความเสี่ยงด้านนั้นได้ให้ unknown. ให้คง hazards และ box รูปแบบเดิมและไม่รวมคะแนนทางคลินิกหรือจัดระดับความเสี่ยง';
 // Bedroom observations are deliberately separate from the six-category score.
 const bedPrompt=' สำหรับห้องนอน ให้ตรวจเตียงและที่นอนเพิ่มเติมเสมอ และส่งฟิลด์ bedCheck {"status":"review|unknown","evidence":"สิ่งที่เห็นจริงหรือสิ่งที่มองไม่เห็น"} โดย status เป็น review เมื่อเห็นเตียงหรือที่นอนและควรตรวจสอบความสูง/การลุกนั่งจริง, unknown เมื่อไม่เห็นเตียงหรือภาพไม่พอ. สังเกตเตียงที่ดูสูงหรือต่ำ ที่นอนบนพื้น และขอบเตียง แต่ห้ามเดาความสูงเป็นเซนติเมตร ห้ามสรุปว่าเตียงต่ำหรือสูงเกินไปจากภาพถ้าไม่มีมาตราส่วนหรือข้อมูลผู้ใช้. ถ้าเห็นหลักฐานเฉพาะที่ควรตรวจเรื่องความสูงเตียง ให้เพิ่มข้อสังเกตใน hazards ชื่อ ความสูงเตียงที่ควรตรวจสอบ พร้อมพิกัด box ตามรูปแบบเดิมถ้าระบุได้จริง; ไม่สร้างกรอบหรือจุดเสี่ยงจากการคาดเดา. คะแนน checks 6 ด้านยังคงเดิม ไม่รวมความสูงเตียงเพิ่มเข้าไป';
 function normalizeBed(value){
  if(value&&['review','unknown'].includes(value.status)&&typeof value.evidence==='string'&&value.evidence.trim())return {status:value.status,evidence:value.evidence.trim().slice(0,300)};
  return null;
 }
 function bedText(value){
  const x=normalizeBed(value);
  return 'ความสูงเตียง: '+(x?x.evidence:'ยังไม่มีข้อมูลการตรวจเตียงจาก AI')+' • ควรวัดความสูงจริงจากพื้นถึงผิวที่นอนและตรวจว่าพอดีกับการลุกนั่งของผู้สูงอายุ ไม่สามารถยืนยันจากภาพเพียงอย่างเดียว (ไม่รวมในคะแนน 6 ด้าน)';
 }
 window.FGPhotoScore={categories,version,normalize,score,label,compare,prompt,bedPrompt,normalizeBed,bedText};
})();
