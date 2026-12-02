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
 <div class="card"><h3>احتساب غياب عشوائي لعدد أيام محدد</h3>
  <label>الليفل المطبَّق عليه</label><select id="rlv"><option value="">...</option></select>
  <label>عدد أيام الغياب لكل طالب (من أيام جدوله)</label><input type="number" id="rdy" min="1" value="1">
  <label>عدد الطلاب المختارين عشوائياً: من — إلى</label><div class="evnav"><input type="number" id="rmn" min="1" value="25"><input type="number" id="rmx" min="1" value="30"></div>
  <label>شهر التطبيق</label><input type="month" id="rmo" value="${tz.slice(0,7)}" max="${tz.slice(0,7)}">
  <p class="note">يُختار عدد عشوائي من الطلاب بين الحد الأدنى والأقصى من طلاب الليفل المحدد، ولكل طالب تُحوَّل أيام غياب عشوائية بالعدد المحدد من أيام جدوله خلال الشهر (حتى اليوم) إلى «غائب». لا يُختار إلا طالب لديه عدد كافٍ من الأيام غير الغائب فيها.</p>
  <button class="btn" id="rap" type="button">تطبيق</button><button class="btn alt" id="rxl" type="button" disabled>تقرير الغياب (Excel)</button><button class="btn alt" id="rpd" type="button" disabled>تقرير الغياب (PDF)</button><div id="rres"></div></div>
 <div class="card"><h3>تحميل سجل الشهر (اختياري)</h3>
  <label>المحتوى</label><select id="mdl"><option value="all">الحضور والغياب</option><option value="abs">الغياب فقط</option></select>
  <button class="btn alt" id="mxl" type="button">تحميل Excel</button><button class="btn alt" id="mpd" type="button">PDF / طباعة</button><div id="mdr"></div></div></div>`;

 /* قراءة طازجة من قاعدة البيانات */
 const load=async mArg=>{
  const mo=mArg||$('#mmo').value||tz.slice(0,7),[y,m]=mo.split('-').map(Number),first=mo+'-01',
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

 /* ---------- غياب عشوائي لعدد أيام محدد ---------- */
 const lvn=v=>String(v||'').trim().toUpperCase(),rnd=(a,n)=>{const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]]}return x.slice(0,n)};
 all('students?select=level').then(a=>{const L=[...new Set(a.map(s=>lvn(s.level)).filter(Boolean))].sort();$('#rlv').innerHTML='<option value="">اختر الليفل...</option>'+L.map(l=>`<option>${esc(l)}</option>`).join('')}).catch(()=>{$('#rlv').innerHTML='<option value="">تعذر تحميل الليفلات</option>'});
 let LAST=null;try{LAST=JSON.parse(localStorage.getItem('mabs_last')||'null')}catch(e){}
 const rhd=['الطالب','الكود','الكلية','الليفل','عدد أيام الغياب','أيام الغياب'];
 const rtab=L=>L.list.map(x=>[x.name,x.code,x.college,x.level,x.days.length,x.days.join(' | ')]);
 const showLast=()=>{if(!LAST)return;$('#rxl').disabled=$('#rpd').disabled=false;$('#rres').innerHTML+=`<div class="msg">آخر تطبيق: ليفل ${esc(LAST.lv)} — شهر ${esc(LAST.mo)} — ${LAST.list.length} طالب × ${LAST.n} يوم. التقرير جاهز للتحميل.</div>`};
 $('#rxl').onclick=()=>{if(!LAST)return;if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const wb=XLSX.utils.book_new(),D=[['الكود','الاسم','الكلية','الليفل','التاريخ','اليوم']];
  LAST.list.forEach(x=>x.days.forEach(d=>D.push([x.code,x.name,x.college,x.level,d,evDayOf(d)])));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([rhd,...rtab(LAST)]),'Summary');XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(D),'Daily');XLSX.writeFile(wb,'random_absence_'+LAST.lv+'_'+LAST.mo+'.xlsx')};
 $('#rpd').onclick=()=>{if(!LAST)return;printReport('تقرير الغياب المحتسب — ليفل '+LAST.lv+' — '+LAST.mo,LAST.list.length+' طالب × '+LAST.n+' يوم غياب لكل طالب',printTable(rhd,rtab(LAST)))};
 $('#rap').onclick=async()=>{
  if(me().role!='admin')return alert('للأدمن فقط');
  if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل، ولن يتم التنفيذ لأن النسخة الاحتياطية مطلوبة');
  const lv=$('#rlv').value,n=Math.floor(+$('#rdy').value),mn=Math.floor(+$('#rmn').value),mx=Math.floor(+$('#rmx').value);
  if(!lv)return alert('اختر الليفل');if(!(n>=1))return alert('عدد أيام الغياب يجب أن يكون 1 فأكثر');if(!(mn>=1&&mx>=mn))return alert('حدّد نطاق عدد الطلاب بشكل صحيح (من ≤ إلى)');
  const k=$('#rap');k.disabled=true;$('#rres').innerHTML='<div class="msg">جارٍ قراءة البيانات...</div>';
  try{
   const R=await load($('#rmo').value),elig=[];
   R.st.forEach(s=>{if(lvn(s.level)!=lv)return;const rc=R.rec[s.code]||{},cd=R.dates.filter(d=>slotOn(R,s.code,d)&&!(has(rc,d)&&rc[d]===false));if(cd.length>=n)elig.push({s,cd})});
   if(!elig.length){k.disabled=false;$('#rres').innerHTML='';return alert('لا يوجد طلاب في هذا الليفل لديهم '+n+' يوم أو أكثر من جدولهم في هذا الشهر')}
   const want=mn+Math.floor(Math.random()*(mx-mn+1)),cnt=Math.min(want,elig.length),pick=rnd(elig,cnt),rows=[],list=[];
   pick.forEach(({s,cd})=>{const ds=rnd(cd,n).sort();list.push({name:s.name,code:s.code,college:s.college,level:s.level,days:ds});ds.forEach(d=>rows.push({student_code:s.code,slot_id:slotOn(R,s.code,d).id,date:d,present:false,marked_by:me().code}))});
   if(!confirm(`ليفل ${lv} — شهر ${R.mo} (من ${R.from} إلى ${R.to})\nالمؤهلون: ${elig.length} طالب.\nسيتم اختيار ${cnt} طالب عشوائياً${cnt<mn?' (أقل من الحد الأدنى '+mn+' لعدم توفر مؤهلين كفاية)':''}، وتحويل ${n} يوم لكل منهم إلى غياب حسب جدوله (${rows.length} سجل).\nستُنزَّل نسخة احتياطية قبل التنفيذ.\nمتابعة؟`)){k.disabled=false;$('#rres').innerHTML='';return}
   $('#rres').innerHTML='<div class="msg">جارٍ التنفيذ، لا تغلق الصفحة...</div>';
   const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['الكود','التاريخ','حاضر','رقم الجروب'],...R.at.map(a=>[a.student_code,a.date,a.present?1:0,a.slot_id])]),'Backup');XLSX.writeFile(w,'attendance_backup_'+R.mo+'_'+Date.now()+'.xlsx');
   for(let i=0;i<rows.length;i+=500)await api('attendance?on_conflict=student_code,date','POST',rows.slice(i,i+500),'resolution=merge-duplicates,return=minimal');
   const V=await load($('#rmo').value);let bad=0;rows.forEach(r=>{const rc=V.rec[r.student_code]||{};if(!has(rc,r.date)||rc[r.date]!==false)bad++});
   LAST={lv,mo:R.mo,n,list};try{localStorage.setItem('mabs_last',JSON.stringify(LAST))}catch(e){}
   $('#rres').innerHTML=(bad?`<div class="msg"><b class="bad">✖ ${bad} من ${rows.length} لم تُسجَّل.</b> لا تُعد التطبيق (سيختار طلاباً جدداً)؛ راجع «تعديل الغياب» أو أخبرني.</div>`:`<div class="msg okmsg">✔ تم وتحقق من قاعدة البيانات: ${list.length} طالب × ${n} يوم غياب (${rows.length} سجل). نُزِّلت نسخة احتياطية.</div>`)+`<div class="wrap"><table class="table"><tr>${rhd.map(h=>'<th>'+h+'</th>').join('')}</tr>${rtab(LAST).map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')}</table></div>`;
   $('#rxl').disabled=$('#rpd').disabled=false;
  }catch(e){$('#rres').innerHTML='<div class="msg"><b class="bad">تعذر التنفيذ:</b> '+esc(e.message)+'<br>قد يكون جزء من السجلات كُتب؛ راجع «تعديل الغياب» قبل إعادة المحاولة.</div>'}
  k.disabled=false};
 showLast();
}

/* ===== الحجب من الامتحانات: من تغيب أكثر من عدد أيام محدد خلال فترة ===== */
Object.assign(MAP,{'الحجب من الامتحانات':'warn'});
Object.assign(DESC,{'الحجب من الامتحانات':'تقرير المحرومين من الامتحانات حسب الغياب وإحصائية كل ليفل'});
async function examBanTab(b){
 const tz=evToday(),has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),lvn=v=>String(v||'').trim().toUpperCase()||'بدون ليفل';
 let REP=null;
 b.innerHTML=`<div><div class="card"><h3>الحجب من الامتحانات حسب الغياب</h3>
  <label>من تاريخ</label><input type="date" id="bf" value="${tz.slice(0,8)}01" max="${tz}">
  <label>إلى تاريخ</label><input type="date" id="bt" value="${tz}" max="${tz}">
  <label>يُحجب من تغيب أكثر من (عدد أيام)</label><input type="number" id="bn" min="0" value="3">
  <p class="note">«أكثر من 3» تعني 4 أيام غياب فأكثر. الغياب المحتسب هو الغياب المسجَّل في الفترة. اختيار الخيار التالي يحسب أيضاً أيام الجدول التي لم يُسجَّل فيها شيء، ويستثني الأيام التي لم يُسجَّل فيها حضور أي طالب (إجازة أو نسيان تسجيل) واليوم الحالي.</p>
  <label class="chk"><input type="checkbox" id="bu"> احتساب أيام الجدول غير المسجَّلة غياباً</label><br>
  <button class="btn" id="bgo" type="button">إنشاء التقرير</button><button class="btn alt" id="bxl" type="button" disabled>تحميل Excel</button><button class="btn alt" id="bpd" type="button" disabled>تحميل PDF</button></div><div id="bres"></div></div>`;

 const build=async()=>{
  const f=$('#bf').value,t=$('#bt').value,N=Math.floor(+$('#bn').value),cu=$('#bu').checked;
  if(!f||!t||f>t)throw new Error('حدّد الفترة بشكل صحيح (من ≤ إلى)');if(!(N>=0))throw new Error('أدخل عدداً صحيحاً صفر أو أكثر');
  const [st,sl,en,at]=await Promise.all([all('students?select=code,name,college,level&order=name'),all('slots?select=id,day'),all('enrollments?select=slot_id,student_code'),all(`attendance?select=student_code,date,present&date=gte.${f}&date=lte.${t}`)]);
  const SM=Object.fromEntries(sl.map(s=>[s.id,s.day])),DY={};en.forEach(e=>{if(SM[e.slot_id])(DY[e.student_code]=DY[e.student_code]||new Set()).add(SM[e.slot_id])});
  const rec={},any={};at.forEach(a=>{const r=rec[a.student_code]=rec[a.student_code]||{};r[a.date]=has(r,a.date)?(r[a.date]||a.present===true):a.present===true;any[a.date]=1});
  const dates=[];for(let d=f;d<=t;d=evAdd(d,1))dates.push(d);
  const L={};
  st.forEach(s=>{const k=lvn(s.level),rc=rec[s.code]||{},ab=Object.keys(rc).filter(d=>rc[d]===false).sort(),ds=DY[s.code]||new Set();
   const un=dates.filter(d=>d<tz&&any[d]&&ds.has(evDayOf(d))&&!has(rc,d)),cnt=ab.length+(cu?un.length:0);
   const g=L[k]=L[k]||{lv:k,total:0,rows:[]};g.total++;
   if(cnt>N)g.rows.push({s,ab,un,cnt})});
  const levels=Object.values(L).sort((x,y)=>x.lv.localeCompare(y.lv,'en',{numeric:true}));
  levels.forEach(g=>g.rows.sort((x,y)=>y.cnt-x.cnt||String(x.s.name).localeCompare(String(y.s.name),'ar')));
  return{f,t,N,cu,levels,tot:levels.reduce((n,g)=>n+g.total,0),ban:levels.reduce((n,g)=>n+g.rows.length,0)}};

 const pc=(a,b)=>b?Math.round(a*1000/b)/10+'%':'—';
 const statsHtml=R=>`<table class="table"><tr><th>الليفل</th><th>عدد الطلاب</th><th>المحرومون</th><th>النسبة</th></tr>${R.levels.map(g=>`<tr><td><b>${esc(g.lv)}</b></td><td>${g.total}</td><td class="bad"><b>${g.rows.length}</b></td><td>${pc(g.rows.length,g.total)}</td></tr>`).join('')}<tr><th>الإجمالي</th><th>${R.tot}</th><th>${R.ban}</th><th>${pc(R.ban,R.tot)}</th></tr></table>`;
 const detHtml=R=>`<table class="table"><tr><th>م</th><th>الطالب</th><th>الكود</th><th>الكلية</th><th>الليفل</th><th>غياب مسجَّل</th><th>غير مسجَّل</th><th>الغياب المحتسب</th><th>تواريخ الغياب المسجَّل</th></tr>${R.levels.filter(g=>g.rows.length).map(g=>`<tr><td colspan="9" style="background:#fbf1d3;font-weight:800;color:#7a5a00">الليفل ${esc(g.lv)} — المحرومون ${g.rows.length} من ${g.total} طالب</td></tr>`+g.rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.s.name)}</td><td>${esc(r.s.code)}</td><td>${esc(r.s.college)}</td><td>${esc(g.lv)}</td><td>${r.ab.length}</td><td>${r.un.length}</td><td class="bad"><b>${r.cnt}</b></td><td>${esc(r.ab.join(' | '))}</td></tr>`).join('')).join('')||'<tr><td colspan="9">لا يوجد طلاب محرومون</td></tr>'}</table>`;
 const sub=R=>`الفترة من ${R.f} إلى ${R.t} | الحجب لمن تغيب أكثر من ${R.N} يوم${R.cu?' (مع غير المسجَّل)':''}`;

 $('#bgo').onclick=async()=>{const k=$('#bgo');k.disabled=true;$('#bres').innerHTML='<div class="msg">جارٍ إعداد التقرير...</div>';
  try{REP=await build();$('#bres').innerHTML=`<div class="card wrap"><h3>إحصائية الليفلات — ${esc(sub(REP))}</h3>${statsHtml(REP)}</div><div class="card wrap"><h3>سجل المحرومين من الامتحانات</h3>${detHtml(REP)}</div>`;$('#bxl').disabled=$('#bpd').disabled=false}
  catch(e){REP=null;$('#bres').innerHTML='<div class="msg">'+esc(e.message)+'</div>'}k.disabled=false};
 $('#bpd').onclick=()=>{if(REP)printReport('تقرير الحجب من الامتحانات',sub(REP),'<h3>إحصائية الليفلات</h3>'+statsHtml(REP)+'<h3>سجل المحرومين</h3>'+detHtml(REP))};
 $('#bxl').onclick=()=>{if(!REP)return;if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const R=REP,A=[['تقرير الحجب من الامتحانات'],[sub(R)],[],['الليفل','عدد الطلاب','المحرومون','النسبة']];
  R.levels.forEach(g=>A.push([g.lv,g.total,g.rows.length,pc(g.rows.length,g.total)]));A.push(['الإجمالي',R.tot,R.ban,pc(R.ban,R.tot)],[],['م','الطالب','الكود','الكلية','الليفل','غياب مسجَّل','غير مسجَّل','الغياب المحتسب','تواريخ الغياب المسجَّل']);
  const D=[['الكود','الاسم','الليفل','التاريخ','اليوم']];
  R.levels.filter(g=>g.rows.length).forEach(g=>{A.push(['الليفل '+g.lv+' — المحرومون '+g.rows.length+' من '+g.total]);g.rows.forEach((r,i)=>{A.push([i+1,r.s.name,r.s.code,r.s.college,g.lv,r.ab.length,r.un.length,r.cnt,r.ab.join(' | ')]);r.ab.forEach(d=>D.push([r.s.code,r.s.name,g.lv,d,evDayOf(d)]))})});
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(A),'Report');XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(D),'Absence days');XLSX.writeFile(wb,'exam_ban_'+R.f+'_'+R.t+'.xlsx')};
}
