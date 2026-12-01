/* ===== حضور الشهر: تحديد حالة كل الطلاب في أيام جداولهم خلال شهر + تحميل السجل ===== */
Object.assign(P,{month:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>'});
Object.assign(MAP,{'حضور الشهر':'month'});
Object.assign(DESC,{'حضور الشهر':'تحويل حضور كل الطلاب لشهر كامل حسب جداولهم'});

async function monthAttTab(b){
 const tz=evToday(),has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 b.innerHTML=`<div>
 <div class="card"><h3>تحديد حالة كل الطلاب خلال الشهر</h3>
  <label>الشهر</label><input type="month" id="mmo" value="${tz.slice(0,7)}" max="${tz.slice(0,7)}">
  <label>الحالة</label><select id="mst"><option value="p">حضور</option><option value="a">غياب</option></select>
  <p class="note">حضور: يصبح كل طالب حاضراً في كل يوم من أيام جدوله خلال الشهر (حتى اليوم إن كان الشهر الحالي)، وتُحذف كل الغيابات المسجَّلة على الطلاب في هذا الشهر.<br>غياب: يصبح كل طالب غائباً في أيام جدوله خلال الشهر.</p>
  <button class="btn" id="mapl" type="button">تطبيق</button><div id="mres"></div></div>
 <div class="card"><h3>تحميل سجل الشهر (اختياري)</h3>
  <label>المحتوى</label><select id="mdl"><option value="all">الحضور والغياب</option><option value="abs">الغياب فقط</option></select>
  <button class="btn alt" id="mxl" type="button">تحميل Excel</button><button class="btn alt" id="mpd" type="button">PDF / طباعة</button><div id="mdr"></div></div></div>`;

 /* قراءة طازجة من قاعدة البيانات */
 const load=async()=>{
  const mo=$('#mmo').value||tz.slice(0,7),[y,m]=mo.split('-').map(Number),first=mo+'-01',
   last=mo+'-'+String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,'0');
  const [st,sl,en,at,tm]=await Promise.all([
   all('students?select=code,name,college,level&order=name'),
   all('slots?select=id,day,start_time'),
   all('enrollments?select=slot_id,student_code'),
   all(`attendance?select=student_code,date,present,slot_id&date=gte.${first}&date=lte.${last}`),
   api('terms?order=start_date.desc').catch(()=>[])]);
  let from=first,to=last<tz?last:tz;
  const term=(tm||[]).find(t=>t.start_date<=last&&(!t.end_date||t.end_date>=first));
  if(term){if(term.start_date>from)from=term.start_date;if(term.end_date&&term.end_date<to)to=term.end_date}
  const dates=[];for(let d=from;d<=to;d=evAdd(d,1))dates.push(d);
  const SM=Object.fromEntries(sl.map(s=>[s.id,s])),SS={};
  en.forEach(e=>{const s=SM[e.slot_id];if(s)(SS[e.student_code]=SS[e.student_code]||[]).push(s)});
  Object.values(SS).forEach(a=>a.sort((x,y)=>x.start_time<y.start_time?-1:1));
  const rec={};at.forEach(a=>{const r=rec[a.student_code]=rec[a.student_code]||{};r[a.date]=has(r,a.date)?(r[a.date]||a.present===true):a.present===true});
  return{mo,first,last,from,to,dates,st,SS,at,rec,term}};
 const slotOn=(R,c,d)=>(R.SS[c]||[]).find(x=>x.day==evDayOf(d));

 /* ---------- التطبيق ---------- */
 $('#mapl').onclick=async()=>{
  if(me().role!='admin')return alert('للأدمن فقط');
  if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل، ولن يتم التنفيذ لأن النسخة الاحتياطية مطلوبة');
  const k=$('#mapl');k.disabled=true;$('#mres').innerHTML='<div class="msg">جارٍ قراءة البيانات...</div>';
  try{
   const R=await load(),want=$('#mst').value=='p',rows=[];
   R.st.forEach(s=>{const rc=R.rec[s.code]||{};R.dates.forEach(d=>{const c=slotOn(R,s.code,d);if(!c)return;if(has(rc,d)&&rc[d]===want)return;
     rows.push({student_code:s.code,slot_id:c.id,date:d,present:want,marked_by:me().code})})});
   const absRec=R.at.filter(a=>a.present===false).length,delAbs=want&&absRec>0;
   if(!R.dates.length){k.disabled=false;$('#mres').innerHTML='';return alert('لا توجد أيام في هذا الشهر ضمن الترم حتى اليوم')}
   if(!rows.length&&!delAbs){k.disabled=false;$('#mres').innerHTML='';return alert('كل الطلاب بالحالة المطلوبة بالفعل، لا يوجد ما يُغيَّر')}
   const ns=new Set(rows.map(x=>x.student_code)).size;
   if(!confirm(`شهر ${R.mo} (من ${R.from} إلى ${R.to})\nالحالة: ${want?'حضور':'غياب'}\nسيتم تسجيل/تعديل ${rows.length} يوم لعدد ${ns} طالب حسب جداولهم.${want?`\nوسيتم حذف كل الغيابات المسجَّلة في الشهر (${absRec} سجل غياب موجود حالياً).`:''}\nستُنزَّل نسخة احتياطية من سجلات الشهر الحالية قبل التنفيذ.\nمتابعة؟`)){k.disabled=false;$('#mres').innerHTML='';return}
   $('#mres').innerHTML='<div class="msg">جارٍ التنفيذ، لا تغلق الصفحة...</div>';
   const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['الكود','التاريخ','حاضر','رقم الجروب'],...R.at.map(a=>[a.student_code,a.date,a.present?1:0,a.slot_id])]),'Backup');
   XLSX.writeFile(w,'attendance_backup_'+R.mo+'_'+Date.now()+'.xlsx');
   for(let i=0;i<rows.length;i+=500)await api('attendance?on_conflict=student_code,date','POST',rows.slice(i,i+500),'resolution=merge-duplicates,return=minimal');
   if(delAbs)await api(`attendance?present=eq.false&date=gte.${R.first}&date=lte.${R.last}`,'DELETE');
   /* تحقق من قاعدة البيانات بعد الكتابة */
   const V=await load();let bad=0,tot=0;
   V.st.forEach(s=>{const rc=V.rec[s.code]||{};V.dates.forEach(d=>{if(!slotOn(V,s.code,d))return;tot++;if(!has(rc,d)||rc[d]!==want)bad++})});
   const left=want?V.at.filter(a=>a.present===false).length:0;
   $('#mres').innerHTML=bad||left?`<div class="msg"><b class="bad">✖ لم يكتمل التحقق:</b> ${bad} يوم من ${tot} ليس بالحالة المطلوبة${left?'، وبقي '+left+' سجل غياب':''}. أعد الضغط على «تطبيق» لاستكمال الناقص.</div>`
    :`<div class="msg okmsg">✔ تم وتحقق من قاعدة البيانات: ${tot} يوم متوقع كلها ${want?'حضور':'غياب'}${want?'، ولا توجد أي غيابات مسجَّلة في الشهر':''}. نُزِّلت نسخة احتياطية بالسجلات السابقة.</div>`;
  }catch(e){$('#mres').innerHTML='<div class="msg"><b class="bad">تعذر التنفيذ:</b> '+esc(e.message)+'<br>أعد الضغط على «تطبيق» وسيُكمل الناقص فقط.</div>'}
  k.disabled=false};

 /* ---------- التحميل ---------- */
 const report=async()=>{const R=await load(),only=$('#mdl').value=='abs',S=[],D=[];
  R.st.forEach(s=>{const rc=R.rec[s.code]||{};let p=0,a=0,u=0,e=0;const dd=[];
   R.dates.forEach(d=>{if(!slotOn(R,s.code,d))return;e++;const k=has(rc,d)?(rc[d]?'p':'a'):'u';k=='p'?p++:k=='a'?a++:u++;
    if(!only||k!='p')dd.push([s.code,s.name,s.college,s.level,d,evDayOf(d),k=='p'?'حاضر':k=='a'?'غائب':'غير مسجَّل'])});
   if(!only||a||u){S.push([s.name,s.code,s.college,s.level,e,p,a,u]);D.push(...dd)}});
  return{R,S,D,only}};
 const hd=['الطالب','الكود','الكلية','الليفل','المتوقع','حضر','غاب','غير مسجَّل'];
 $('#mxl').onclick=async()=>{try{if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const {R,S,D,only}=await report();if(!S.length)return alert('لا توجد بيانات');
   const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([hd,...S]),'Summary');
   XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['الكود','الاسم','الكلية','الليفل','التاريخ','اليوم','الحالة'],...D]),'Daily');
   XLSX.writeFile(wb,(only?'absence_':'attendance_')+R.mo+'.xlsx')}catch(e){alert(e.message)}};
 $('#mpd').onclick=async()=>{try{const {R,S,only}=await report();if(!S.length)return alert('لا توجد بيانات');
   printReport((only?'غياب الطلاب — ':'حضور وغياب الطلاب — ')+R.mo,'من '+R.from+' إلى '+R.to+' | عدد الطلاب '+S.length,printTable(hd,S))}catch(e){alert(e.message)}};
}
