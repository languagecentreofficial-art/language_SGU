/* ===== حضور الشهر: احتساب حضور / غياب كل الطلاب حسب جدول كل طالب خلال شهر ===== */
Object.assign(P,{month:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>'});
Object.assign(MAP,{'حضور الشهر':'month'});
Object.assign(DESC,{'حضور الشهر':'حضور وغياب كل الطلاب حسب جدولهم خلال الشهر'});

async function monthAttTab(b){
 const tz=evToday();let R=null,EXC=new Set();
 b.innerHTML=`<div class="card"><h3>حضور وغياب الشهر حسب جدول كل طالب</h3>
 <label>الشهر</label><input type="month" id="mmo" value="${tz.slice(0,7)}" max="${tz.slice(0,7)}">
 <label>الليفل (اختياري)</label><input id="mlv"><label>الكلية (اختياري)</label><input id="mcl">
 <label>بحث بالاسم أو الكود (اختياري)</label><input id="mq">
 <label class="chk"><input type="checkbox" id="mun" checked> احتساب الأيام غير المسجَّلة غياباً (يتوافق مع طريقة نسبة الحضور)</label>
 <label class="chk"><input type="checkbox" id="mab"> عرض من لديهم غياب فقط</label>
 <button class="btn" id="mgo" type="button">احتساب</button></div><div class="card" id="mact" ${me().role=='admin'?'':'hidden'}><h3>تسجيل حضور الشهر لكل الطلاب حسب جداولهم</h3>
 <p class="note">يسجّل «حاضر» لكل طالب في كل يوم من أيام جدوله المتوقعة خلال الشهر المختار (من بداية الشهر أو الترم حتى أمس؛ اليوم الحالي لا يُمس لأن المحاضر قد لم يسجّله بعد). الأيام التي استبعدتها كإجازات لا تُسجَّل. سجلات «حاضر» الموجودة لا تتغير أبداً.</p>
 <label class="chk"><input type="radio" name="mm" value="missing" checked> الأيام غير المسجَّلة فقط (الأكثر أماناً: لا يتغير أي سجل موجود، ولا حتى الغياب المسجَّل)</label><br>
 <label class="chk"><input type="radio" name="mm" value="all"> الأيام غير المسجَّلة + تحويل الغياب المسجَّل إلى حضور</label>
 <button class="btn" id="mapl" type="button">معاينة وتنفيذ تسجيل الحضور</button>
 <button class="btn alt" id="mabx" type="button">تحميل غياب الشهر (Excel)</button><button class="btn alt" id="mabp" type="button">غياب الشهر (PDF / طباعة)</button>
 <div id="mares"></div></div><div id="mro"></div>`;

 const ST={p:['حاضر','ok'],a:['غائب','bad'],u:['لم يُسجَّل',''],w:['لم يُسجَّل بعد (اليوم)','']};
 const mbar=v=>`<div class="pb2"><i style="width:${Math.max(0,Math.min(100,v||0))}%"></i></div>`;
 const pct=r=>r.den>0?Math.round(r.p*1000/r.den)/10:null;

 /* ---------- الحساب ---------- */
 const compute=async()=>{
  const mo=$('#mmo').value||tz.slice(0,7),[y,m]=mo.split('-').map(Number),first=mo+'-01',
   last=mo+'-'+String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,'0');
  const [st,sl,en,at,tm]=await Promise.all([
   all('students?select=code,name,college,level,section&order=name'),
   all('slots?select=id,day,start_time,end_time,place,level'),
   all('enrollments?select=slot_id,student_code'),
   all(`attendance?select=student_code,date,present,slot_id&date=gte.${first}&date=lte.${last}`),
   api('terms?order=start_date.desc').catch(()=>[])]);
  let from=first,to=last<tz?last:tz,note='';
  const term=(tm||[]).find(t=>t.start_date<=last&&(!t.end_date||t.end_date>=first));
  if(term){if(term.start_date>from)from=term.start_date;if(term.end_date&&term.end_date<to)to=term.end_date;note=`${term.name} — ${term.year_label}`}
  const dates=[];for(let d=from;d<=to;d=evAdd(d,1))dates.push(d);
  const SM=Object.fromEntries(sl.map(s=>[s.id,s])),days={},SS={};
  en.forEach(e=>{const s=SM[e.slot_id];if(s)(SS[e.student_code]=SS[e.student_code]||[]).push(s)});
  en.forEach(e=>{const s=SM[e.slot_id];if(s)(days[e.student_code]=days[e.student_code]||new Set()).add(s.day)});
  const rec={};at.forEach(a=>{const r=rec[a.student_code]=rec[a.student_code]||{};r[a.date]=r[a.date]||a.present===true});
  const known=new Set(st.map(s=>s.code));
  /* أيام فيها حصص مجدولة ولم يُسجَّل فيها حضور أي طالب إطلاقاً (قد تكون إجازة أو نسيان تسجيل) */
  const anyRec={};at.forEach(a=>anyRec[a.date]=1);
  const sched=new Set();Object.values(days).forEach(s=>s.forEach(d=>sched.add(d)));
  const empty=dates.filter(d=>d<tz&&sched.has(evDayOf(d))&&!anyRec[d]&&[...Object.values(days)].some(s=>s.has(evDayOf(d))));
  R={mo,first,last,from,to,dates,st,days,SS,rec,known,note,term,empty,at,noSched:st.filter(s=>!days[s.code]).length};
 };

 const build=()=>{
  const cu=$('#mun').checked,rows=R.st.map(s=>{
   const ds=R.days[s.code]||new Set(),rc=R.rec[s.code]||{},o={s,p:0,a:0,u:0,w:0,ex:0,det:[]};
   R.dates.forEach(d=>{if(EXC.has(d)||!ds.has(evDayOf(d)))return;
    const has=Object.prototype.hasOwnProperty.call(rc,d);
    const k=has?(rc[d]?'p':'a'):d==tz?'w':'u';o[k]++;o.det.push([d,k])});
   const sd=new Set(o.det.map(x=>x[0]));
   Object.keys(rc).forEach(d=>{if(rc[d]&&!EXC.has(d)&&!sd.has(d)){o.ex++;o.det.push([d,'x'])}});
   o.det.sort((x,y)=>x[0]<y[0]?-1:1);
   o.exp=o.p+o.a+o.u+o.w;o.den=o.p+o.a+(cu?o.u:0);o.abs=o.a+(cu?o.u:0);o.pct=pct(o);return o});
  /* مطابقة مستقلة: كل سجلات الحضور (present) الفعلية لطلاب النظام في الشهر = حضور محسوب + حضور خارج الجدول */
  const seen=new Set(),dbP=R.at.filter(a=>{if(a.present!==true||!R.known.has(a.student_code)||EXC.has(a.date))return false;const k=a.student_code+'|'+a.date;if(seen.has(k))return false;seen.add(k);return true}).length;
  const calcP=rows.reduce((n,r)=>n+r.p+r.ex,0);
  return{rows,cu,dbP,calcP,ok:dbP==calcP}};

 /* ---------- العرض ---------- */
 const draw=()=>{
  const B=build(),lv=$('#mlv').value.trim().toLowerCase(),cl=$('#mcl').value.trim().toLowerCase(),q=$('#mq').value.trim().toLowerCase(),ab=$('#mab').checked;
  const rows=B.rows.filter(r=>(!lv||String(r.s.level||'').toLowerCase().includes(lv))&&(!cl||String(r.s.college||'').toLowerCase().includes(cl))&&(!q||String(r.s.name||'').toLowerCase().includes(q)||String(r.s.code).toLowerCase().includes(q))&&(!ab||r.abs>0));
  const T=rows.reduce((t,r)=>({e:t.e+r.exp,p:t.p+r.p,a:t.a+r.a,u:t.u+r.u,w:t.w+r.w,x:t.x+r.ex}),{e:0,p:0,a:0,u:0,w:0,x:0}),den=T.p+T.a+(B.cu?T.u:0),rate=den?Math.round(T.p*1000/den)/10:null;
  const tbl=pr=>`<table class="table"><thead><tr><th>الطالب</th><th>الكود</th><th>الكلية</th><th>الليفل</th><th>أيام جدوله</th><th>المتوقع</th><th>حضر</th><th>غاب (مسجَّل)</th><th>لم يُسجَّل</th><th>إجمالي الغياب</th><th>حضور خارج جدوله</th><th>النسبة</th></tr></thead><tbody>${rows.map(r=>`<tr class="${pr?'':'clk'}" data-c="${esc(r.s.code)}"><td>${esc(r.s.name)}</td><td>${esc(r.s.code)}</td><td>${esc(r.s.college)}</td><td>${esc(r.s.level)}</td><td>${esc([...(R.days[r.s.code]||[])].join('، ')||'بلا جدول')}</td><td>${r.exp}</td><td class="ok">${r.p}</td><td class="bad">${r.a}</td><td>${r.u}${r.w?` <small>(+${r.w} اليوم)</small>`:''}</td><td class="bad"><b>${r.abs}</b></td><td>${r.ex}</td><td>${r.pct==null?'—':r.pct+'%'}${pr?'':mbar(r.pct)}</td></tr>`).join('')||'<tr><td colspan="12">لا توجد بيانات</td></tr>'}</tbody></table>`;
  const warn=R.empty.length?`<div class="msg"><b>تنبيه:</b> الأيام التالية فيها حصص مجدولة ولم يُسجَّل فيها حضور أي طالب. إن كانت إجازة فاستبعدها حتى لا تُحسب غياباً:<div>${R.empty.map(d=>`<label class="chk"><input type="checkbox" class="mex" value="${d}" ${EXC.has(d)?'checked':''}> ${d} (${evDayOf(d)})</label>`).join('')}</div></div>`:'';
  $('#mro').innerHTML=`<div class="card"><h3>شهر ${esc(R.mo)} — من ${R.from} إلى ${R.to}</h3>
   <p class="note">${R.note?'الترم: '+esc(R.note)+'. ':'لا يوجد ترم مطابق للشهر. '}يُحتسب لكل طالب كل يوم في الفترة يوافق يوماً من أيام جروباته الحالية. الطالب الذي له أكثر من حصة في اليوم نفسه يُحسب يوماً واحداً. اليوم الحالي دون تسجيل يظهر «لم يُسجَّل بعد» ولا يُحسب غياباً.</p>
   <div class="stats"><div class="stat"><b>${rows.length}</b><span>الطلاب الظاهرون</span></div><div class="stat"><b>${T.e}</b><span>إجمالي الحصص المتوقعة</span></div><div class="stat"><b class="ok">${T.p}</b><span>حضور</span></div><div class="stat"><b class="bad">${T.a}</b><span>غياب مسجَّل</span></div><div class="stat"><b>${T.u}</b><span>لم يُسجَّل</span></div><div class="stat"><b>${rate==null?'—':rate+'%'}</b><span>نسبة الحضور العامة</span></div></div>
   <div class="msg ${B.ok?'okmsg':''}">${B.ok?'✔ مطابقة سليمة: عدد سجلات الحضور في قاعدة البيانات ('+B.dbP+') = الحضور المحسوب مع الحضور خارج الجدول ('+B.calcP+').':'✖ عدم تطابق: سجلات الحضور في القاعدة '+B.dbP+' بينما المحسوب '+B.calcP+'. راجع الطلاب المعلَّمين بحضور خارج الجدول.'}${R.noSched?` — طلاب بلا جدول: <b>${R.noSched}</b>`:''}</div>${warn}
   <button class="btn alt" id="mx" type="button">تحميل Excel</button><button class="btn alt" id="mp" type="button">PDF / طباعة</button></div>
   <div class="card wrap">${tbl(false)}</div>`;
  document.querySelectorAll('.mex').forEach(c=>c.onchange=()=>{c.checked?EXC.add(c.value):EXC.delete(c.value);draw()});
  $('#mro').querySelectorAll('tr.clk').forEach(tr=>tr.onclick=()=>{
   const nx=tr.nextElementSibling;if(nx&&nx.classList.contains('mdet')){nx.remove();tr.classList.remove('on');return}
   const r=rows.find(x=>x.s.code==tr.dataset.c);tr.classList.add('on');
   tr.insertAdjacentHTML('afterend',`<tr class="mdet"><td colspan="12">${r.det.map(([d,k])=>k=='x'?`<span class="pill">${d} ${evDayOf(d)} — حضور خارج جدوله</span>`:`<span class="pill ${ST[k][1]}">${d} ${evDayOf(d)} — ${ST[k][0]}</span>`).join('')||'لا توجد أيام'}</td></tr>`)});
  const sub='من '+R.from+' إلى '+R.to+' | عدد الظاهر '+rows.length+(B.cu?' | غير المسجَّل محسوب غياباً':'');
  $('#mp').onclick=()=>printReport('حضور وغياب الطلاب حسب الجدول — '+R.mo,sub,tbl(true));
  $('#mx').onclick=()=>{if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');
   const wb=XLSX.utils.book_new(),H=['الطالب','الكود','الكلية','الليفل','أيام جدوله','المتوقع','حضر','غاب (مسجَّل)','لم يُسجَّل','إجمالي الغياب','حضور خارج جدوله','النسبة %'];
   XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([H,...rows.map(r=>[r.s.name,r.s.code,r.s.college,r.s.level,[...(R.days[r.s.code]||[])].join('، '),r.exp,r.p,r.a,r.u,r.abs,r.ex,r.pct==null?'':r.pct])]),'Summary');
   const L={p:'حاضر',a:'غائب',u:'لم يُسجَّل',w:'لم يُسجَّل بعد',x:'حضور خارج الجدول'},D=[['الكود','الاسم','التاريخ','اليوم','الحالة']];
   rows.forEach(r=>r.det.forEach(([d,k])=>D.push([r.s.code,r.s.name,d,evDayOf(d),L[k]])));
   XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(D),'Daily');XLSX.writeFile(wb,'month_attendance_'+R.mo+'.xlsx')}};

 const go=async()=>{$('#mro').innerHTML='<div class="msg">جارٍ احتساب حضور الطلاب...</div>';try{EXC=new Set();await compute();draw()}catch(e){$('#mro').innerHTML='<div class="msg">'+esc(e.message)+'</div>'}};

 /* ---------- تسجيل حضور الشهر ---------- */
 const planOf=mode=>{const P=[];R.st.forEach(s=>{const sl=R.SS[s.code]||[],rc=R.rec[s.code]||{};R.dates.forEach(d=>{if(d>=tz||EXC.has(d))return;
   const c=sl.filter(x=>x.day==evDayOf(d));if(!c.length)return;const has=Object.prototype.hasOwnProperty.call(rc,d);
   if(has&&(mode=='missing'||rc[d]))return;c.sort((x,y)=>x.start_time<y.start_time?-1:1);
   P.push({student_code:s.code,slot_id:c[0].id,date:d,present:true,marked_by:u.code,_ov:has})})});return P};
 $('#mapl').onclick=async()=>{
  if(me().role!='admin')return alert('للأدمن فقط');if(!R)return alert('انتظر اكتمال الاحتساب');
  if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل، لن يتم التنفيذ لأن النسخة الاحتياطية مطلوبة');
  const mode=document.querySelector('input[name=mm]:checked').value,P=planOf(mode);
  if(!P.length)return alert('لا توجد أيام تحتاج تسجيلاً في هذا الشهر حسب الاختيار الحالي');
  const n=new Set(P.map(x=>x.student_code)).size,ov=P.filter(x=>x._ov).length;
  if(!confirm(`سيتم تسجيل ${P.length} يوم حضور لعدد ${n} طالب في شهر ${R.mo} (من ${R.from} إلى ${R.dates.filter(d=>d<tz).pop()}).\n${ov?'منها '+ov+' يوم غياب مسجَّل سيتحول إلى حضور.\n':'لن يتغير أي سجل موجود.\n'}ستُنزَّل نسخة احتياطية من سجلات الشهر الحالية قبل الكتابة.\nمتابعة؟`))return;
  const k=$('#mapl');k.disabled=true;$('#mares').innerHTML='<div class="msg">جارٍ التسجيل، لا تغلق الصفحة...</div>';
  try{
   const bk=[['الكود','التاريخ','حاضر','رقم الجروب']].concat(R.at.map(a=>[a.student_code,a.date,a.present?1:0,a.slot_id]));
   XLSX.writeFile((()=>{const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet(bk),'Backup');return w})(),'attendance_backup_'+R.mo+'_'+Date.now()+'.xlsx');
   const rows=P.map(({_ov,...r})=>r);
   for(let i=0;i<rows.length;i+=500){const ch=rows.slice(i,i+500);
    if(mode=='missing'){try{await api('attendance?on_conflict=student_code,date','POST',ch,'resolution=ignore-duplicates,return=minimal')}catch(e){await api('attendance?on_conflict=student_code,date','POST',ch,'resolution=merge-duplicates,return=minimal')}}
    else await api('attendance?on_conflict=student_code,date','POST',ch,'resolution=merge-duplicates,return=minimal')}
   await compute();
   const bad=P.filter(x=>!R.rec[x.student_code]||R.rec[x.student_code][x.date]!==true);
   draw();
   $('#mares').innerHTML=bad.length?`<div class="msg"><b class="bad">✖ تحقق بعد الكتابة: ${bad.length} من ${P.length} لم تُسجَّل.</b> أعد الضغط للمحاولة مرة أخرى، وتم تنزيل نسخة احتياطية.</div>`
    :`<div class="msg okmsg">✔ تم تسجيل ${P.length} يوم حضور لعدد ${n} طالب، وتم التحقق من قاعدة البيانات بعد الكتابة (كلها مسجَّلة). نسخة احتياطية من السجلات السابقة تم تنزيلها.</div>`;
  }catch(e){$('#mares').innerHTML='<div class="msg"><b class="bad">تعذر التنفيذ:</b> '+esc(e.message)+'<br>قد يكون جزء من الدفعات سُجِّل؛ أعد الضغط وسيُكمل الناقص فقط.</div>'}
  k.disabled=false};

 /* ---------- ملفات غياب الشهر ---------- */
 const absData=()=>{const B=build(),cu=B.cu;return B.rows.map(r=>({r,d:r.det.filter(([d,k])=>k=='a'||(cu&&k=='u')).map(x=>x[0])})).filter(x=>x.d.length)};
 $('#mabx').onclick=()=>{if(!R)return;if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const A=absData();if(!A.length)return alert('لا يوجد غياب في هذا الشهر');
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['الطالب','الكود','الكلية','الليفل','أيام جدوله','عدد أيام الغياب','أيام الغياب'],...A.map(({r,d})=>[r.s.name,r.s.code,r.s.college,r.s.level,[...(R.days[r.s.code]||[])].join('، '),d.length,d.join(' | ')])]),'Absence');
  const D=[['الكود','الاسم','الكلية','الليفل','التاريخ','اليوم']];A.forEach(({r,d})=>d.forEach(x=>D.push([r.s.code,r.s.name,r.s.college,r.s.level,x,evDayOf(x)])));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(D),'Daily');XLSX.writeFile(wb,'absence_'+R.mo+'.xlsx')};
 $('#mabp').onclick=()=>{if(!R)return;const A=absData();if(!A.length)return alert('لا يوجد غياب في هذا الشهر');
  printReport('غياب الطلاب — '+R.mo,'من '+R.from+' إلى '+R.to+' | عدد الطلاب '+A.length,printTable(['الطالب','الكود','الكلية','الليفل','عدد أيام الغياب','أيام الغياب'],A.map(({r,d})=>[r.s.name,r.s.code,r.s.college,r.s.level,d.length,d.join(' | ')])))};
 $('#mgo').onclick=go;['mlv','mcl','mq'].forEach(i=>$('#'+i).oninput=()=>R&&draw());$('#mun').onchange=$('#mab').onchange=()=>R&&draw();
 go()}
