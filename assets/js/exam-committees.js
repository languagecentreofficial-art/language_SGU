/* ===== لجان الامتحان: نسخة مستقلة من الجداول + مراقب ثانٍ + ضبط القاعات + كشوف ===== */
Object.assign(MAP,{'لجان الامتحان':'table'});
Object.assign(DESC,{'لجان الامتحان':'توزيع الطلاب على لجان الامتحان وطباعة كشوف اللجان'});

async function examCommTab(b){
 if(!document.getElementById('sp-css'))document.head.insertAdjacentHTML('beforeend','<style id="sp-css">.perh2{display:flex;align-items:center;gap:8px;font-weight:700;color:#12307a;margin:16px 4px 8px;font-size:.92rem}.perh2 i{width:10px;height:10px;border-radius:50%;display:inline-block}.perh2 small{color:#5d6b8f;font-weight:600}.tm{padding:3px 10px;border-radius:8px;font-weight:700;color:#0a1a44}</style>');
 const adm=me().role=='admin',cap=s=>s.capacity||35,lv=x=>String(x||'').trim().toUpperCase(),tk=s=>fmt(s.start_time)+' – '+fmt(s.end_time),
  slb=s=>`${s.day} ${fmt(s.start_time)}-${fmt(s.end_time)} | ${esc(s.place)}${s.level?' | '+esc(s.level):''}`,
  chunk=(a,n)=>{const r=[];for(let i=0;i<a.length;i+=n)r.push(a.slice(i,i+n));return r},
  inList=a=>'in.('+a.map(encodeURIComponent).join(',')+')',
  cmpName=(x,y)=>String(ST[x]?.name||'').localeCompare(String(ST[y]?.name||''),'ar'),
  PC=['#3b82f6','#14b8a6','#8b5cf6','#ec4899','#f97316','#22c55e','#06b6d4','#eab308'];
 let sl=[],EN={},ST={},LEC=[],LN={};const sel=new Set(),openSet=new Set();
 const load=async()=>{
  const [s,e,st,lc]=await Promise.all([all('exam_slots?select=*&order=start_time'),all('exam_enrollments?select=slot_id,student_code'),all('students?select=code,name,college,level,study_level'),api('staff?select=code,name&order=name')]);
  sl=s;ST=Object.fromEntries(st.map(x=>[x.code,x]));LEC=lc;LN=Object.fromEntries(lc.map(x=>[x.code,x.name]));EN={};
  e.forEach(x=>(EN[x.slot_id]=EN[x.slot_id]||[]).push(x.student_code));Object.values(EN).forEach(a=>a.sort(cmpName))};
 const needSetup=e=>{b.innerHTML=`<div class="card"><h3>لجان الامتحان</h3><div class="msg"><b>جداول لجان الامتحان غير موجودة في قاعدة البيانات.</b><br>افتح Supabase ← SQL Editor وشغّل الملف <b>exam_committees.sql</b>، ثم أعد تحميل الصفحة (Ctrl+F5). إن استمر الخطأ فقد تحتاج دالة البوابة (gw) إلى السماح بالجدولين <b>exam_slots</b> و<b>exam_enrollments</b>.<br><small>${esc(e.message||'')}</small></div></div>`};
 try{await load()}catch(e){return needSetup(e)}

 /* ---------- إنشاء اللجان من الجداول الحالية ---------- */
 const seed=async()=>{
  if(sl.length&&!confirm('سيتم حذف كل لجان الامتحان الحالية (بما فيها التعديلات والكلاسات التجريبية) وإعادة إنشائها من جداول المحاضرات الحالية. متابعة؟'))return;
  if(!sl.length&&!confirm('سيتم إنشاء نسخة من جداول المحاضرات الحالية (الجروبات والطلاب) كلجان امتحان مستقلة، ولا يتأثر جدول الطلاب الحقيقي. متابعة؟'))return;
  const [S,E]=await Promise.all([all('slots?select=id,day,start_time,end_time,place,level,lecturer_code,capacity&order=id'),all('enrollments?select=slot_id,student_code')]);
  if(sl.length)await api('exam_slots?id=gt.0','DELETE');
  const map={};
  for(const c of chunk(S,200)){const r=await api('exam_slots','POST',c.map(s=>({day:s.day,start_time:s.start_time,end_time:s.end_time,place:s.place,level:s.level,lecturer_code:s.lecturer_code,capacity:s.capacity,src_slot_id:s.id})),'return=representation');r.forEach(x=>map[x.src_slot_id]=x.id)}
  const rows=E.filter(e=>map[e.slot_id]).map(e=>({student_code:e.student_code,slot_id:map[e.slot_id]}));
  for(const c of chunk(rows,500))await api('exam_enrollments?on_conflict=student_code,slot_id','POST',c,'resolution=merge-duplicates,return=minimal');
  await load();
  const n=(await all('exam_enrollments?select=slot_id')).length;
  alert(`تم إنشاء ${S.length} لجنة و${n} تسكين${n==rows.length?' (مطابق لعدد التسكين في الجداول)':' — تنبيه: العدد المتوقع '+rows.length}`);build()};

 /* ---------- الخوارزمية: ضبط عدد الطلاب في القاعات ---------- */
 const planBal=(cls,selIds,tol,trialCap)=>{
  const L={},T={},C={},before={};
  cls.forEach(s=>{L[s.id]=(EN[s.id]||[]).slice();before[s.id]=L[s.id].length;C[s.id]=cap(s);T[s.id]=C[s.id]});
  const S=selIds.length>1?cls.filter(s=>selIds.includes(s.id)):[];
  if(S.length){const tot=S.reduce((n,s)=>n+L[s.id].length,0),cs=S.reduce((n,s)=>n+C[s.id],0);
   if(tot<=cs){const a=S.map(s=>Math.floor(tot*C[s.id]/cs));let r=tot-a.reduce((x,y)=>x+y,0);
    const ord=S.map((s,i)=>i).sort((i,j)=>(C[S[j].id]-a[j])-(C[S[i].id]-a[i]));let k=0;
    while(r>0&&k<100000){const i=ord[k%ord.length];if(a[i]<C[S[i].id]){a[i]++;r--}k++}
    S.forEach((s,i)=>T[s.id]=a[i])}
   else if(tot-cs<=tol){let r=tot-cs;const ord=S.slice().sort((x,y)=>C[y.id]-C[x.id]);let k=0;while(r>0){T[ord[k%ord.length].id]++;r--;k++}}}
  const surplus=[],moves=[],news=[],lvOf=c=>lv(ST[c]?.level),isS=id=>S.some(s=>s.id==id);
  cls.forEach(s=>{const x=L[s.id];while(x.length>T[s.id])surplus.push({code:x.pop(),from:s.id})});
  const trials=sl.filter(x=>x.trial).length;
  const lvl={};cls.forEach(s=>lvl[s.id]=lv(s.level));
  surplus.forEach(({code,from})=>{
   let pool=cls.filter(s=>s.id!=from&&L[s.id].length<T[s.id]).map(s=>({id:s.id,lvl:lvl[s.id],s}));
   news.forEach(n=>{if(L[n.id].length<T[n.id])pool.push({id:n.id,lvl:'',s:n})});
   if(S.length){const p1=pool.filter(x=>isS(x.id));if(p1.length)pool=p1}
   if(!pool.length){const n={id:'n'+(news.length+1),tmp:true,place:'كلاس تجريبي '+(trials+news.length+1),cap:trialCap};news.push(n);L[n.id]=[];T[n.id]=trialCap;C[n.id]=trialCap;pool=[{id:n.id,lvl:'',s:n}]}
   pool.sort((x,y)=>((lvl[y.id]==lvOf(code)&&lvOf(code))-(lvl[x.id]==lvOf(code)&&lvOf(code)))||((T[y.id]-L[y.id].length)-(T[x.id]-L[x.id].length)));
   const to=pool[0].id;L[to].push(code);moves.push({code,from,to})});
  news.forEach(n=>{const F={};L[n.id].forEach(c=>{const l=lvOf(c);if(l)F[l]=(F[l]||0)+1});n.level=Object.keys(F).sort((x,y)=>F[y]-F[x])[0]||null});
  return{cls,L,T,C,before,moves,news}};

 const periodOf=(day,key)=>sl.filter(s=>s.day==day&&tk(s)==key);
 const planFromUI=()=>{const day=$('#bd').value,key=$('#bp').value;if(!day||!key)throw new Error('اختر اليوم والفترة');const cls=periodOf(day,key);if(!cls.length)throw new Error('لا توجد لجان في هذه الفترة');
  const ids=[...document.querySelectorAll('.bk:checked')].map(c=>+c.value),tol=Math.max(0,Math.floor(+$('#btl').value||0)),tc=Math.max(1,Math.floor(+$('#btc').value||35));return{cls,ids,tol,tc,day,key}};
 const previewHtml=(P,x)=>`<div class="card wrap"><h3>معاينة الضبط — ${esc(x.day)} ${esc(x.key)}</h3><p class="note">${P.moves.length?`سيتم نقل ${P.moves.length} طالب${P.news.length?' وإنشاء '+P.news.length+' كلاس تجريبي':''}.`:'لا توجد حاجة لأي نقل: كل القاعات ضمن المطلوب.'}</p><table class="table"><tr><th>الكلاس</th><th>الحد</th><th>قبل</th><th>بعد</th></tr>${P.cls.concat(P.news).map(s=>{const a=P.L[s.id].length;return`<tr><td>${esc(s.place)}${s.tmp?' <span class="pill">جديد</span>':''}</td><td>${P.C[s.id]}</td><td>${P.before[s.id]??0}</td><td class="${a>P.C[s.id]?'bad':''}"><b>${a}</b></td></tr>`}).join('')}</table>${P.moves.length?'<button class="btn" id="bgo2" type="button">تنفيذ</button>':''}</div>`;
 const runPlan=async(x,P)=>{
  const t=x.cls[0],idm={};
  for(const n of P.news){const r=await api('exam_slots','POST',{day:t.day,start_time:t.start_time,end_time:t.end_time,place:n.place,level:n.level,capacity:n.cap,trial:true},'return=representation');idm[n.id]=r[0].id}
  const rid=i=>idm[i]||i,byTo={},byFrom={};P.moves.forEach(m=>{(byTo[rid(m.to)]=byTo[rid(m.to)]||[]).push(m.code);(byFrom[m.from]=byFrom[m.from]||[]).push(m.code)});
  for(const [to,cs] of Object.entries(byTo))for(const c of chunk(cs,300))await api('exam_enrollments?on_conflict=student_code,slot_id','POST',c.map(k=>({student_code:k,slot_id:+to})),'resolution=merge-duplicates,return=minimal');
  for(const [from,cs] of Object.entries(byFrom))for(const c of chunk(cs,100))await api(`exam_enrollments?slot_id=eq.${from}&student_code=${inList(c)}`,'DELETE');
  await load();
  let bad=0;P.moves.forEach(m=>{const to=rid(m.to);if(!(EN[to]||[]).includes(m.code)||(EN[m.from]||[]).includes(m.code))bad++});
  return bad};

 /* ---------- كشوف اللجان (PDF / Excel) ---------- */
 const exDate=()=>$('#xd').value.trim();
 const kashf=s=>{const A=EN[s.id]||[];return`<div style="page-break-after:always"><h3 style="text-align:center">كشف لجنة امتحان — ${esc(s.place)}</h3><table class="table"><tr><th>اليوم</th><td>${esc(s.day)}${exDate()?' — '+esc(exDate()):''}</td><th>الفترة</th><td><bdi dir="ltr">${tk(s)}</bdi></td></tr><tr><th>المراقب الأول</th><td>${esc(LN[s.lecturer_code]||'')}</td><th>المراقب الثاني</th><td>${esc(LN[s.proctor2_code]||'')}</td></tr><tr><th>عدد الطلاب</th><td>${A.length}</td><th>الليفل</th><td>${esc(s.level||'')}</td></tr></table><table class="table"><thead><tr><th>م</th><th>اسم الطالب</th><th>الكود</th><th>الكلية</th><th>الليفل</th><th style="width:22%">التوقيع</th></tr></thead><tbody>${A.map((c,i)=>`<tr><td>${i+1}</td><td>${esc(ST[c]?.name)}</td><td>${esc(c)}</td><td>${esc(ST[c]?.college)}</td><td>${esc(ST[c]?.level)}</td><td></td></tr>`).join('')||'<tr><td colspan="6">لا يوجد طلاب</td></tr>'}</tbody></table></div>`};
 const scope=()=>{const d=$('#xday').value,k=$('#xper').value;if(!d)throw new Error('اختر اليوم');return sl.filter(s=>s.day==d&&(!k||tk(s)==k)&&(EN[s.id]||[]).length).sort((x,y)=>fmt(x.start_time).localeCompare(fmt(y.start_time))||String(x.place).localeCompare(String(y.place),undefined,{numeric:true}))};
 const kashfPdf=L=>printReport('كشوف لجان الامتحان',L[0].day+(exDate()?' — '+exDate():'')+' | '+L.length+' لجنة',L.map(kashf).join(''));
 const kashfXls=L=>{if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const wb=XLSX.utils.book_new(),used=new Set();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['اليوم','الفترة','اللجنة','الليفل','المراقب الأول','المراقب الثاني','عدد الطلاب','الحد'],...L.map(s=>[s.day,tk(s),s.place,s.level||'',LN[s.lecturer_code]||'',LN[s.proctor2_code]||'',(EN[s.id]||[]).length,cap(s)])]),'ملخص');
  L.forEach(s=>{let n=(fmt(s.start_time).replace(':','')+' '+s.place).replace(/[\[\]:*?\/\\]/g,'_').slice(0,28),i=1,nm=n;while(used.has(nm))nm=n.slice(0,26)+'_'+(++i);used.add(nm);
   const A=EN[s.id]||[],rows=[['كشف لجنة امتحان — '+s.place],['اليوم',s.day+(exDate()?' — '+exDate():''),'الفترة',tk(s)],['المراقب الأول',LN[s.lecturer_code]||'','المراقب الثاني',LN[s.proctor2_code]||''],['عدد الطلاب',A.length,'الليفل',s.level||''],[],['م','اسم الطالب','الكود','الكلية','الليفل','التوقيع'],...A.map((c,k)=>[k+1,ST[c]?.name||'',c,ST[c]?.college||'',ST[c]?.level||'',''])];
   const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:6},{wch:34},{wch:12},{wch:22},{wch:10},{wch:22}];XLSX.utils.book_append_sheet(wb,ws,nm)});
  wb.Workbook={Views:[{RTL:true}]};XLSX.writeFile(wb,'exam_committees_'+L[0].day+'.xlsx')};

 /* ---------- الواجهة ---------- */
 const days=()=>DAYS.filter(d=>sl.some(s=>s.day==d)),keys=d=>[...new Set(sl.filter(s=>s.day==d).sort((x,y)=>fmt(x.start_time).localeCompare(fmt(y.start_time))).map(tk))];
 const pill=s=>{const n=(EN[s.id]||[]).length,o=n>cap(s);return`<span class="pill" ${o?'style="background:#fde2e6;color:#b3263f"':''}>${n}/${cap(s)}${o?' • فوق الحد':''}</span>`};
 const lecSel=(attr,id,v)=>`<select ${attr}="${id}"><option value="">بدون</option>${LEC.map(x=>`<option value="${esc(x.code)}" ${x.code==v?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`;
 const build=()=>{
  if(!sl.length){b.innerHTML=`<div class="card"><h3>لجان الامتحان</h3><div class="msg">لا توجد لجان بعد. أنشئ اللجان كنسخة من جداول المحاضرات الحالية؛ وبعدها كل تعديل هنا مستقل ولا يمس جداول الطلاب.</div>${adm?'<button class="btn" id="seed" type="button">إنشاء اللجان من الجداول الحالية</button>':''}</div>`;if($('#seed'))$('#seed').onclick=()=>seed().catch(e=>alert(e.message));return}
  const D=days();
  b.innerHTML=`<div class="card"><h3>فلاتر العرض</h3><label>الأيام (بدون تحديد = كل الأيام)</label><div id="dc">${DAYS.map(d=>`<button type="button" class="chip ${sel.has(d)?'on':''}" data-d="${d}">${d}</button>`).join('')}</div><label>بحث (اسم طالب / كود / كلاس / ليفل / مراقب)</label><input id="q" placeholder="اختياري"><label>المراقب (الأول أو الثاني)</label><select id="lc"><option value="">الكل</option>${LEC.map(l=>`<option value="${esc(l.code)}">${esc(l.name)}</option>`).join('')}</select><label>حالة اللجنة</label><select id="fs"><option value="">الكل</option><option value="1">التي بها طلاب فقط</option><option value="0">الفارغة فقط</option><option value="2">فوق الحد الأقصى</option><option value="3">المراقب الثاني غير محدد</option></select><button class="btn" id="go" type="button">عرض اللجان</button>${adm?'<button class="btn alt" id="seed" type="button">إعادة إنشاء اللجان من الجداول الحالية</button>':''}</div>
  <div class="card"><h3>ضبط عدد الطلاب في القاعات</h3><label>اليوم</label><select id="bd">${D.map(d=>`<option>${d}</option>`).join('')}</select><label>الفترة</label><select id="bp"></select>
   <label>اختيار كلاسات معينة للتوزيع بينها (اختياري — بدون تحديد: ضبط كل قاعات الفترة على حدودها)</label><div id="bcl"></div>
   <div class="grid2"><div><label>الزيادة المسموحة عن الحد عند التوزيع على المحددة</label><input type="number" id="btl" min="0" value="3"></div><div><label>سعة الكلاس التجريبي</label><input type="number" id="btc" min="1" value="35"></div></div>
   <button class="btn" id="bpv" type="button">معاينة الضبط</button><div id="bres"></div><p class="note">الزيادة تُنقل أولاً إلى قاعات الفترة نفسها التي بها مكان (ويُفضَّل الليفل المطابق)، وعند امتلاء الكل تُنشأ كلاسات «كلاس تجريبي» يمكن إعادة تسميتها. التعديلات هنا لا تغيّر جداول الطلاب الحقيقية.</p></div>
  <div class="card"><h3>تحميل كشوف اللجان</h3><label>اليوم</label><select id="xday">${D.map(d=>`<option>${d}</option>`).join('')}</select><label>الفترة</label><select id="xper"></select><label>تاريخ الامتحان (يظهر في الكشوف، اختياري)</label><input id="xd" placeholder="مثال: 15/1/2027"><button class="btn" id="xpdf" type="button">PDF</button><button class="btn alt" id="xxls" type="button">Excel</button></div><div id="nv"></div><div id="g"></div>`;
  const fillP=(dayId,perId,all0)=>{const d=$(dayId).value;$(perId).innerHTML=(all0?'<option value="">اليوم كامل (كل الفترات)</option>':'')+keys(d).map(k=>`<option>${k}</option>`).join('')};
  const fillC=()=>{const c=periodOf($('#bd').value,$('#bp').value);$('#bcl').innerHTML=c.map(s=>`<label class="chk"><input type="checkbox" class="bk" value="${s.id}"> ${esc(s.place)} (${(EN[s.id]||[]).length}/${cap(s)})</label>`).join('')||'-';const m=Math.max(0,...c.map(cap));if(m)$('#btc').value=m};
  fillP('#bd','#bp',false);fillC();fillP('#xday','#xper',true);
  $('#bd').onchange=()=>{fillP('#bd','#bp',false);fillC()};$('#bp').onchange=fillC;$('#xday').onchange=()=>fillP('#xday','#xper',true);
  document.querySelectorAll('#dc .chip').forEach(c=>c.onclick=()=>{c.classList.toggle('on');c.classList.contains('on')?sel.add(c.dataset.d):sel.delete(c.dataset.d)});
  if($('#seed'))$('#seed').onclick=()=>seed().catch(e=>alert(e.message));
  $('#go').onclick=render;
  $('#xpdf').onclick=()=>{try{const L=scope();if(!L.length)return alert('لا توجد لجان بها طلاب في هذا النطاق');kashfPdf(L)}catch(e){alert(e.message)}};
  $('#xxls').onclick=()=>{try{const L=scope();if(!L.length)return alert('لا توجد لجان بها طلاب في هذا النطاق');kashfXls(L)}catch(e){alert(e.message)}};
  $('#bpv').onclick=()=>{try{const x=planFromUI(),P=planBal(x.cls,x.ids,x.tol,x.tc);$('#bres').innerHTML=previewHtml(P,x);const g=$('#bgo2');if(g)g.onclick=async()=>{g.disabled=true;try{
     await load();const x2=planFromUI(),P2=planBal(x2.cls,x2.ids,x2.tol,x2.tc);
     if(P2.moves.length!=P.moves.length||P2.news.length!=P.news.length){$('#bres').innerHTML='<div class="msg">تغيرت البيانات منذ المعاينة، راجع المعاينة الجديدة.</div>'+previewHtml(P2,x2);return}
     const bad=await runPlan(x2,P2);build();$('#bres').innerHTML=bad?`<div class="msg"><b class="bad">✖ ${bad} طالب لم يُنقل كما ينبغي.</b> أعد المعاينة والتنفيذ.</div>`:`<div class="msg okmsg">✔ تم نقل ${P2.moves.length} طالب${P2.news.length?' وإنشاء '+P2.news.length+' كلاس تجريبي':''}، وتم التحقق من قاعدة البيانات.</div>`;render()}catch(e){alert(e.message);g.disabled=false}}}catch(e){alert(e.message)}};
  render()};

 const view=()=>{const t=$('#q').value.trim().toLowerCase(),lc=$('#lc').value,fs=$('#fs').value,dd=sel.size?DAYS.filter(d=>sel.has(d)):DAYS;
  const by=new Set();if(t)Object.entries(EN).forEach(([id,cs])=>{if(cs.some(c=>String(c).toLowerCase()==t||String(ST[c]?.name||'').toLowerCase().includes(t)))by.add(+id)});
  return sl.filter(s=>dd.includes(s.day)&&(!lc||s.lecturer_code==lc||s.proctor2_code==lc)&&(!fs||(fs=='1'&&(EN[s.id]||[]).length)||(fs=='0'&&!(EN[s.id]||[]).length)||(fs=='2'&&(EN[s.id]||[]).length>cap(s))||(fs=='3'&&!s.proctor2_code))&&(!t||by.has(s.id)||[s.place,s.level,LN[s.lecturer_code],LN[s.proctor2_code]].join(' ').toLowerCase().includes(t)))};
 const dayHtml=(d,L)=>{const A=L.filter(s=>s.day==d).sort((x,y)=>fmt(x.start_time).localeCompare(fmt(y.start_time))||fmt(x.end_time).localeCompare(fmt(y.end_time))||String(x.place).localeCompare(String(y.place),undefined,{numeric:true})),P=[];
  A.forEach(s=>{const k=tk(s);let g=P.find(x=>x.k==k);if(!g)P.push(g={k,a:[]});g.a.push(s)});
  return`<div class="dayh" id="day-${DAYS.indexOf(d)}">${d}<small> — ${A.length} لجنة</small></div>`+P.map((g,i)=>{const c=PC[i%PC.length];return`<div class="perh2"><i style="background:${c}"></i>الفترة <bdi dir="ltr">${g.k}</bdi><small>${g.a.length} لجنة</small></div>`+g.a.map(s=>`<div class="srow" data-id="${s.id}" style="border-inline-start:6px solid ${c};background:${c}10"><b>كلاس ${esc(s.place)}</b>${s.trial?'<span class="pill">تجريبي</span>':''}<span class="tm" style="background:${c}26"><bdi dir="ltr">${tk(s)}</bdi></span><span class="pill">${esc(s.level)}</span>${pill(s)}<span>المراقب الأول: ${esc(LN[s.lecturer_code]||'بدون')}</span><span>المراقب الثاني: ${esc(LN[s.proctor2_code]||'بدون')}</span></div><div class="sbody" id="sb${s.id}" hidden></div>`).join('')}).join('')};
 const render=()=>{const L=view(),D=DAYS.filter(d=>L.some(s=>s.day==d));
  $('#nv').innerHTML=D.length>1?`<div class="card"><h3>انتقال سريع</h3>${D.map(d=>`<a class="chip" href="#day-${DAYS.indexOf(d)}">${d}</a>`).join('')}</div>`:'';
  $('#g').innerHTML=D.map(d=>dayHtml(d,L)).join('')||'<div class="msg">لا توجد لجان مطابقة</div>';
  document.querySelectorAll('#g .srow').forEach(r=>r.onclick=()=>{const id=+r.dataset.id,x=$('#sb'+id);x.hidden=!x.hidden;x.hidden?openSet.delete(id):(openSet.add(id),openC(id))});
  openSet.forEach(id=>{const x=$('#sb'+id);if(x){x.hidden=false;openC(id)}else openSet.delete(id)})};
 const openC=id=>{const s=sl.find(x=>x.id==id),box=$('#sb'+id);if(!s||!box)return;const A=EN[id]||[],same=sl.filter(x=>x.id!=id&&x.day==s.day&&tk(x)==tk(s));
  box.innerHTML=`<div class="grid2"><div><label>المراقب الأول</label>${lecSel('data-p1',id,s.lecturer_code)}</div><div><label>المراقب الثاني</label>${lecSel('data-p2',id,s.proctor2_code)}</div>${adm?`<div><label>الحد الأقصى للطلاب</label><input type="number" min="1" data-cap="${id}" value="${cap(s)}"></div>`:''}<div><label>عدد الطلاب</label><b ${A.length>cap(s)?'class="bad"':''}>${A.length} / ${cap(s)}</b></div></div>
  <div class="grid2"><div><label>اسم الكلاس</label><input data-sp="${id}" value="${esc(s.place)}"></div><div><label>الليفل</label><input data-sv="${id}" value="${esc(s.level)}"></div><div><button type="button" class="btn" data-ss="${id}">حفظ الاسم والليفل</button><button type="button" class="btn alt" data-k1="${id}">كشف اللجنة PDF</button>${adm&&!A.length?`<button type="button" class="btn no" data-del="${id}">حذف اللجنة</button>`:''}</div></div>
  <div class="grid2"><div><label>نقل الطلاب المحددين إلى (نفس اليوم والفترة)</label><select id="bs${id}"><option value="">اختر لجنة...</option>${same.map(x=>`<option value="${x.id}">${esc(x.place)} (${(EN[x.id]||[]).length}/${cap(x)})</option>`).join('')}</select></div><div><button type="button" class="btn" data-mv="${id}">نقل المحددين</button></div></div>
  <div class="wrap"><table class="table"><tr><th><input type="checkbox" data-all="${id}"></th><th>الاسم</th><th>الكود</th><th>الكلية</th><th>الليفل</th></tr>${A.map(c=>`<tr><td><input type="checkbox" class="sk" data-s2="${id}" value="${esc(c)}"></td><td>${esc(ST[c]?.name)}</td><td>${esc(c)}</td><td>${esc(ST[c]?.college)}</td><td>${esc(ST[c]?.level)}</td></tr>`).join('')||'<tr><td colspan="5">لا يوجد طلاب</td></tr>'}</table></div>`};
 const upd=async(id,patch)=>{await api('exam_slots?id=eq.'+id,'PATCH',patch);Object.assign(sl.find(x=>x.id==id),patch)};
 b.addEventListener('change',async e=>{const t=e.target;try{
  if(t.dataset.p1!==undefined){await upd(+t.dataset.p1,{lecturer_code:t.value||null});render()}
  if(t.dataset.p2!==undefined){await upd(+t.dataset.p2,{proctor2_code:t.value||null});render()}
  if(t.dataset.cap!==undefined){const v=Math.floor(+t.value);if(!(v>=1))return alert('أدخل رقماً صحيحاً');await upd(+t.dataset.cap,{capacity:v});render()}
  if(t.dataset.all!==undefined)document.querySelectorAll(`#sb${t.dataset.all} .sk`).forEach(c=>c.checked=t.checked)}catch(x){alert(x.message)}});
 b.addEventListener('click',async e=>{const ss=e.target.closest('[data-ss]'),mv=e.target.closest('[data-mv]'),dl=e.target.closest('[data-del]'),k1=e.target.closest('[data-k1]');try{
  if(k1){const s=sl.find(x=>x.id==k1.dataset.k1);if(s)kashfPdf([s])}
  if(ss){const id=+ss.dataset.ss,g=sl.find(x=>x.id==id),pl=$(`[data-sp="${id}"]`).value.trim(),lvl=$(`[data-sv="${id}"]`).value.trim();if(!pl)return alert('اكتب اسم الكلاس');
   if(sl.some(o=>o.id!=id&&o.day==g.day&&tk(o)==tk(g)&&String(o.place).trim().toLowerCase()==pl.toLowerCase()))return alert('يوجد لجنة بنفس الاسم في نفس اليوم والفترة');
   await upd(id,{place:pl,level:lvl||null});render();alert('تم الحفظ')}
  if(mv){const id=+mv.dataset.mv,to=sl.find(x=>x.id==$('#bs'+id).value),cs=[...document.querySelectorAll(`#sb${id} .sk:checked`)].map(c=>c.value);if(!to)return alert('اختر اللجنة الهدف');if(!cs.length)return alert('حدد طلاباً أولاً');
   if((EN[to.id]||[]).length+cs.length>cap(to)){if(!adm)return alert('اللجنة الهدف ستتجاوز الحد الأقصى ولا يسمح بذلك إلا للأدمن');if(!confirm('ستتجاوز اللجنة الهدف الحد الأقصى. المتابعة؟'))return}
   for(const c of chunk(cs,300))await api('exam_enrollments?on_conflict=student_code,slot_id','POST',c.map(k=>({student_code:k,slot_id:to.id})),'resolution=merge-duplicates,return=minimal');
   for(const c of chunk(cs,100))await api(`exam_enrollments?slot_id=eq.${id}&student_code=${inList(c)}`,'DELETE');
   await load();render();alert('تم نقل '+cs.length+' طالب')}
  if(dl){const id=+dl.dataset.del;if(!confirm('حذف هذه اللجنة؟'))return;await api('exam_slots?id=eq.'+id,'DELETE');openSet.delete(id);await load();build()}}catch(x){alert(x.message)}});
 build()}
