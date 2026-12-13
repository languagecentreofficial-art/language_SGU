/* ===== لجان الامتحان: نسخة مستقلة من الجداول + مراقب ثانٍ + ضبط القاعات + كشوف ===== */
Object.assign(MAP,{'لجان الامتحان':'table'});
Object.assign(DESC,{'لجان الامتحان':'توزيع الطلاب على لجان الامتحان وطباعة كشوف اللجان'});

/* المبنى: كلاس يبدأ بـ H ثم رقم (H027) أو فيه ذكر طب الأسنان = كلية طب الأسنان، وما عدا ذلك (أرقام فقط أو صيدلة) = كلية الصيدلة */
function examBuilding(place){const s=String(place||'').trim();return(/^(class\s*)?h[\s\-_]*\d+/i.test(s)||/dent|أسنان|اسنان/i.test(s))?'كلية طب الأسنان':'كلية الصيدلة'}

async function examCommTab(b){
 if(!document.getElementById('sp-css'))document.head.insertAdjacentHTML('beforeend','<style id="sp-css">.perh2{display:flex;align-items:center;gap:8px;font-weight:700;color:#12307a;margin:16px 4px 8px;font-size:.92rem}.perh2 i{width:10px;height:10px;border-radius:50%;display:inline-block}.perh2 small{color:#5d6b8f;font-weight:600}.tm{padding:3px 10px;border-radius:8px;font-weight:700;color:#0a1a44}</style>');
 const adm=me().role=='admin',cap=s=>s.capacity||35,lv=x=>String(x||'').trim().toUpperCase(),tk=s=>fmt(s.start_time)+' – '+fmt(s.end_time),
  slb=s=>`${s.day} ${fmt(s.start_time)}-${fmt(s.end_time)} | ${esc(s.place)}${s.level?' | '+esc(s.level):''}`,
  chunk=(a,n)=>{const r=[];for(let i=0;i<a.length;i+=n)r.push(a.slice(i,i+n));return r},
  inList=a=>'in.('+a.map(encodeURIComponent).join(',')+')',
  cmpName=(x,y)=>String(ST[x]?.name||'').localeCompare(String(ST[y]?.name||''),'ar'),
  PC=['#3b82f6','#14b8a6','#8b5cf6','#ec4899','#f97316','#22c55e','#06b6d4','#eab308'];
 let sl=[],EN={},ST={},LEC=[],LN={},HLP={};const sel=new Set(),openSet=new Set();
 const load=async()=>{
  const [s,e,st,lc,hp,ha]=await Promise.all([all('exam_slots?select=*&order=start_time'),all('exam_enrollments?select=slot_id,student_code'),all('students?select=code,name,college,level,study_level'),api('staff?select=code,name&order=name'),all('exam_helpers?select=id,name,college').catch(()=>[]),all('exam_helper_assign?select=helper_id,slot_id').catch(()=>[])]);
  {const HM=Object.fromEntries(hp.map(h=>[h.id,h]));HLP={};ha.forEach(x=>{const h=HM[x.helper_id];if(h)(HLP[x.slot_id]=HLP[x.slot_id]||[]).push(h.name+' ('+h.college+')')})}
  sl=s;ST=Object.fromEntries(st.map(x=>[x.code,x]));LEC=lc;LN=Object.fromEntries(lc.map(x=>[x.code,x.name]));EN={};
  e.forEach(x=>(EN[x.slot_id]=EN[x.slot_id]||[]).push(x.student_code));Object.values(EN).forEach(a=>a.sort(cmpName))};
 const needSetup=e=>{b.innerHTML=`<div class="card"><h3>لجان الامتحان</h3><div class="msg"><b>جداول لجان الامتحان غير موجودة في قاعدة البيانات.</b><br>افتح Supabase ← SQL Editor وشغّل الملف <b>exam_committees.sql</b>، ثم أعد تحميل الصفحة (Ctrl+F5). إن استمر الخطأ فقد تحتاج دالة البوابة (gw) إلى السماح بالجدولين <b>exam_slots</b> و<b>exam_enrollments</b>.<br><small>${esc(e.message||'')}</small></div></div>`};
 try{await load()}catch(e){return needSetup(e)}

 /* ---------- إنشاء اللجان من الجداول الحالية ---------- */
 const seed=async()=>{
  if(sl.length&&!confirm('سيتم حذف كل لجان الامتحان الحالية (بما فيها التعديلات والكلاسات التجريبية وتسكين المراقبين المساعدين) وإعادة إنشائها من جداول المحاضرات الحالية. متابعة؟'))return;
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
 const exDate=()=>$('#xd').value.trim(),dt=s=>exDate()||String(s.exam_date||'');
 const kashf=s=>{const A=EN[s.id]||[];return`<div style="page-break-after:always"><h3 style="text-align:center">كشف لجنة امتحان — ${esc(s.place)}</h3><table class="table"><tr><th>اليوم</th><td>${esc(s.day)}${dt(s)?' — '+esc(dt(s)):''}</td><th>الفترة</th><td><bdi dir="ltr">${tk(s)}</bdi></td></tr><tr><th>المراقب الأول</th><td>${esc(LN[s.lecturer_code]||'')}</td><th>المراقب الثاني</th><td>${esc(LN[s.proctor2_code]||'')}</td></tr><tr><th>عدد الطلاب</th><td>${A.length}</td><th>الليفل</th><td>${esc(s.level||'')}</td></tr><tr><th>المبنى</th><td colspan="3">${examBuilding(s.place)}</td></tr><tr><th>المراقبون المساعدون</th><td colspan="3">${esc((HLP[s.id]||[]).join('، '))}</td></tr></table><table class="table"><thead><tr><th>م</th><th>اسم الطالب</th><th>الكود</th><th>الكلية</th><th>الليفل</th><th style="width:22%">التوقيع</th></tr></thead><tbody>${A.map((c,i)=>`<tr><td>${i+1}</td><td>${esc(ST[c]?.name)}</td><td>${esc(c)}</td><td>${esc(ST[c]?.college)}</td><td>${esc(ST[c]?.level)}</td><td></td></tr>`).join('')||'<tr><td colspan="6">لا يوجد طلاب</td></tr>'}</tbody></table></div>`};
 const scope=()=>{const d=$('#xday').value,k=$('#xper').value;if(!d)throw new Error('اختر اليوم');return sl.filter(s=>s.day==d&&(!k||tk(s)==k)&&(EN[s.id]||[]).length).sort((x,y)=>fmt(x.start_time).localeCompare(fmt(y.start_time))||String(x.place).localeCompare(String(y.place),undefined,{numeric:true}))};
 const kashfPdf=L=>printReport('كشوف لجان الامتحان',L[0].day+(exDate()?' — '+exDate():'')+' | '+L.length+' لجنة',L.map(kashf).join(''));
 const kashfXls=L=>{if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const wb=XLSX.utils.book_new(),used=new Set();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['اليوم','الفترة','اللجنة','الليفل','المراقب الأول','المراقب الثاني','عدد الطلاب','الحد'],...L.map(s=>[s.day,tk(s),s.place,s.level||'',LN[s.lecturer_code]||'',LN[s.proctor2_code]||'',(EN[s.id]||[]).length,cap(s)])]),'ملخص');
  L.forEach(s=>{let n=(fmt(s.start_time).replace(':','')+' '+s.place).replace(/[\[\]:*?\/\\]/g,'_').slice(0,28),i=1,nm=n;while(used.has(nm))nm=n.slice(0,26)+'_'+(++i);used.add(nm);
   const A=EN[s.id]||[],rows=[['كشف لجنة امتحان — '+s.place],['اليوم',s.day+(dt(s)?' — '+dt(s):''),'الفترة',tk(s)],['المراقب الأول',LN[s.lecturer_code]||'','المراقب الثاني',LN[s.proctor2_code]||''],['المبنى',examBuilding(s.place)],['المراقبون المساعدون',(HLP[s.id]||[]).join('، ')],['عدد الطلاب',A.length,'الليفل',s.level||''],[],['م','اسم الطالب','الكود','الكلية','الليفل','التوقيع'],...A.map((c,k)=>[k+1,ST[c]?.name||'',c,ST[c]?.college||'',ST[c]?.level||'',''])];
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
  <div class="card"><h3>الطلاب المسجلون في أكثر من لجنة</h3><p class="note">الطالب يجب أن يمتحن في لجنة واحدة. الفحص يعرض كل طالب له أكثر من لجنة مع اقتراح الإبقاء على اللجنة المطابقة لليفله (ثم الأبكر)، ويمكنك تغيير الاختيار. الإزالة تخص نسخة لجان الامتحان فقط ولا تمس جدول الطالب الحقيقي، وتُنزَّل نسخة احتياطية قبل الإزالة.</p><button class="btn" id="dsc" type="button">فحص الطلاب المكررين</button><div id="dres"></div></div>
  
<div class="card"><h3>إتاحة جدول الاختبارات للطلاب</h3><p class="note">عند الإتاحة تظهر للطالب أيقونة «جدول الاختبارات» ببيانات لجنته: اليوم، التاريخ، الوقت، الكلاس، والمبنى (كلاس به حرف H = كلية طب الأسنان، وغيره = كلية الصيدلة).</p><p>الحالة: <span id="vst">...</span></p><button class="btn" id="vbt" type="button">...</button>
  <label>تاريخ الامتحان لكل لجان يوم محدد</label><div class="evnav"><select id="dday">${D.map(d=>`<option>${d}</option>`).join('')}</select><input type="date" id="ddt"><button class="btn alt" id="dgo" type="button">تطبيق على اليوم</button></div></div>
  <div class="card"><h3>تحميل كشوف اللجان</h3><label>اليوم</label><select id="xday">${D.map(d=>`<option>${d}</option>`).join('')}</select><label>الفترة</label><select id="xper"></select><label>تاريخ الامتحان (يظهر في الكشوف، اختياري)</label><input id="xd" placeholder="مثال: 15/1/2027"><button class="btn" id="xpdf" type="button">PDF</button><button class="btn alt" id="xxls" type="button">Excel</button></div><div id="nv"></div><div id="g"></div>`;
  const fillP=(dayId,perId,all0)=>{const d=$(dayId).value;$(perId).innerHTML=(all0?'<option value="">اليوم كامل (كل الفترات)</option>':'')+keys(d).map(k=>`<option>${k}</option>`).join('')};
  const fillC=()=>{const c=periodOf($('#bd').value,$('#bp').value);$('#bcl').innerHTML=c.map(s=>`<label class="chk"><input type="checkbox" class="bk" value="${s.id}"> ${esc(s.place)} (${(EN[s.id]||[]).length}/${cap(s)})</label>`).join('')||'-';const m=Math.max(0,...c.map(cap));if(m)$('#btc').value=m};
  fillP('#bd','#bp',false);fillC();fillP('#xday','#xper',true);
  $('#bd').onchange=()=>{fillP('#bd','#bp',false);fillC()};$('#bp').onchange=fillC;$('#xday').onchange=()=>fillP('#xday','#xper',true);
  document.querySelectorAll('#dc .chip').forEach(c=>c.onclick=()=>{c.classList.toggle('on');c.classList.contains('on')?sel.add(c.dataset.d):sel.delete(c.dataset.d)});
  if($('#seed'))$('#seed').onclick=()=>seed().catch(e=>alert(e.message));
  $('#go').onclick=render;
  $('#xpdf').onclick=()=>{try{const L=scope();if(!L.length)return alert('لا توجد لجان بها طلاب في هذا النطاق');kashfPdf(L)}catch(e){alert(e.message)}};

  const dayI=d=>{const i=DAYS.indexOf(d);return i<0?9:i};
  const dupList=()=>{const M={};Object.entries(EN).forEach(([id,cs])=>cs.forEach(c=>(M[c]=M[c]||[]).push(+id)));
   return Object.entries(M).filter(([c,a])=>a.length>1).map(([c,a])=>{const L=a.map(i=>sl.find(x=>x.id==i)).filter(Boolean).sort((x,y)=>dayI(x.day)-dayI(y.day)||fmt(x.start_time).localeCompare(fmt(y.start_time)));
    const l0=lv(ST[c]?.level),best=L.find(x=>lv(x.level)==l0)||L[0];return{c,L,best}}).filter(x=>x.L.length>1).sort((x,y)=>String(ST[x.c]?.name||'').localeCompare(String(ST[y.c]?.name||''),'ar'))};
  $('#dsc').onclick=()=>{const D=dupList();
   $('#dres').innerHTML=D.length?`<div class="msg"><b>${D.length}</b> طالب مسجل في أكثر من لجنة.</div><div class="wrap"><table class="table"><tr><th>الطالب</th><th>الكود</th><th>الليفل</th><th>اللجنة التي يبقى فيها</th></tr>${D.map(x=>`<tr><td>${esc(ST[x.c]?.name)}</td><td>${esc(x.c)}</td><td>${esc(ST[x.c]?.level)}</td><td><select data-dk="${esc(x.c)}">${x.L.map(l=>`<option value="${l.id}" ${l.id==x.best.id?'selected':''}>${esc(l.day)} ${fmt(l.start_time)}-${fmt(l.end_time)} | ${esc(l.place)} | ${esc(l.level)}</option>`).join('')}</select></td></tr>`).join('')}</table></div><button class="btn" id="dfx" type="button">تطبيق وإزالة المكرر</button>`:'<div class="msg okmsg">✔ لا يوجد طالب مسجل في أكثر من لجنة</div>';
   if($('#dfx'))$('#dfx').onclick=async()=>{try{
    if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل، ولن يتم التنفيذ لأن النسخة الاحتياطية مطلوبة');
    const keep={};document.querySelectorAll('select[data-dk]').forEach(s=>keep[s.dataset.dk]=+s.value);
    const rm=[];D.forEach(x=>x.L.forEach(l=>{if(l.id!=keep[x.c])rm.push({c:x.c,l})}));
    if(!rm.length)return;if(!confirm('سيتم إزالة '+rm.length+' تسكين مكرر من لجان الامتحان (نسخة احتياطية ستُنزَّل أولاً). متابعة؟'))return;
    const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['الكود','الاسم','اليوم','الوقت','الكلاس','رقم اللجنة'],...rm.map(r=>[r.c,ST[r.c]?.name||'',r.l.day,tk(r.l),r.l.place,r.l.id])]),'Removed');XLSX.writeFile(w,'exam_duplicates_removed_'+Date.now()+'.xlsx');
    const by={};rm.forEach(r=>(by[r.l.id]=by[r.l.id]||[]).push(r.c));
    for(const [id,cs] of Object.entries(by))for(const c of chunk(cs,100))await api(`exam_enrollments?slot_id=eq.${id}&student_code=${inList(c)}`,'DELETE');
    await load();render();const left=dupList().length;
    $('#dres').innerHTML=left?`<div class="msg"><b class="bad">✖ بقي ${left} طالب مكرر.</b> أعد الفحص.</div>`:`<div class="msg okmsg">✔ تمت إزالة ${rm.length} تسكين مكرر، وتحقق من قاعدة البيانات: لا يوجد طالب في أكثر من لجنة.</div>`}catch(e){alert(e.message)}}};

  const rv=async()=>{try{const [r]=await api('rules?key=eq.exam_committees_visible&select=value');return !!r&&+r.value==1}catch(e){return false}};
  const paintV=async()=>{const v=await rv();$('#vst').innerHTML=v?'<b class="ok">متاح للطلاب</b>':'<b class="bad">مخفي عن الطلاب</b>';$('#vbt').textContent=v?'إخفاء عن الطلاب':'إتاحة للطلاب'};paintV();
  $('#vbt').onclick=async()=>{try{const v=await rv();await api('rules?on_conflict=key','POST',{key:'exam_committees_visible',value:v?0:1},'resolution=merge-duplicates,return=minimal');await paintV()}catch(e){alert(e.message)}};
  $('#dgo').onclick=async()=>{const d=$('#dday').value,v=$('#ddt').value;if(!d)return;if(!confirm('تطبيق '+(v?'التاريخ '+v:'مسح التاريخ')+' على كل لجان يوم '+d+'؟'))return;try{await api('exam_slots?day=eq.'+encodeURIComponent(d),'PATCH',{exam_date:v||null});await load();alert('تم')}catch(e){alert(e.message+'\nتأكد من تشغيل exam_committees_2.sql')}};
  $('#xxls').onclick=()=>{try{const L=scope();if(!L.length)return alert('لا توجد لجان بها طلاب في هذا النطاق');kashfXls(L)}catch(e){alert(e.message)}};
  $('#bpv').onclick=()=>{try{const x=planFromUI(),P=planBal(x.cls,x.ids,x.tol,x.tc);$('#bres').innerHTML=previewHtml(P,x);const g=$('#bgo2');if(g)g.onclick=async()=>{g.disabled=true;try{
     await load();const x2=planFromUI(),P2=planBal(x2.cls,x2.ids,x2.tol,x2.tc);
     if(P2.moves.length!=P.moves.length||P2.news.length!=P.news.length){$('#bres').innerHTML='<div class="msg">تغيرت البيانات منذ المعاينة، راجع المعاينة الجديدة.</div>'+previewHtml(P2,x2);return}
     const bad=await runPlan(x2,P2);build();$('#bres').innerHTML=bad?`<div class="msg"><b class="bad">✖ ${bad} طالب لم يُنقل كما ينبغي.</b> أعد المعاينة والتنفيذ.</div>`:`<div class="msg okmsg">✔ تم نقل ${P2.moves.length} طالب${P2.news.length?' وإنشاء '+P2.news.length+' كلاس تجريبي':''}، وتم التحقق من قاعدة البيانات.</div>`;render()}catch(e){alert(e.message);g.disabled=false}}}catch(e){alert(e.message)}};
  render()};

 const view=()=>{const t=$('#q').value.trim().toLowerCase(),lc=$('#lc').value,fs=$('#fs').value,dd=sel.size?DAYS.filter(d=>sel.has(d)):DAYS;
  const by=new Set();if(t)Object.entries(EN).forEach(([id,cs])=>{if(cs.some(c=>String(c).toLowerCase()==t||String(ST[c]?.name||'').toLowerCase().includes(t)))by.add(+id)});
  return sl.filter(s=>dd.includes(s.day)&&(!lc||s.lecturer_code==lc||s.proctor2_code==lc)&&(!fs||(fs=='1'&&(EN[s.id]||[]).length)||(fs=='0'&&!(EN[s.id]||[]).length)||(fs=='2'&&(EN[s.id]||[]).length>cap(s))||(fs=='3'&&!s.proctor2_code))&&(!t||by.has(s.id)||[s.place,s.level,LN[s.lecturer_code],LN[s.proctor2_code],(HLP[s.id]||[]).join(' ')].join(' ').toLowerCase().includes(t)))};
 const dayHtml=(d,L)=>{const A=L.filter(s=>s.day==d).sort((x,y)=>fmt(x.start_time).localeCompare(fmt(y.start_time))||fmt(x.end_time).localeCompare(fmt(y.end_time))||String(x.place).localeCompare(String(y.place),undefined,{numeric:true})),P=[];
  A.forEach(s=>{const k=tk(s);let g=P.find(x=>x.k==k);if(!g)P.push(g={k,a:[]});g.a.push(s)});
  return`<div class="dayh" id="day-${DAYS.indexOf(d)}">${d}<small> — ${A.length} لجنة</small></div>`+P.map((g,i)=>{const c=PC[i%PC.length];return`<div class="perh2"><i style="background:${c}"></i>الفترة <bdi dir="ltr">${g.k}</bdi><small>${g.a.length} لجنة</small></div>`+g.a.map(s=>`<div class="srow" data-id="${s.id}" style="border-inline-start:6px solid ${c};background:${c}10"><b>كلاس ${esc(s.place)}</b>${s.trial?'<span class="pill">تجريبي</span>':''}<span class="tm" style="background:${c}26"><bdi dir="ltr">${tk(s)}</bdi></span><span class="pill">${esc(s.level)}</span>${pill(s)}<span>المراقب الأول: ${esc(LN[s.lecturer_code]||'بدون')}</span><span>المراقب الثاني: ${esc(LN[s.proctor2_code]||'بدون')}</span>${HLP[s.id]?`<span>المساعدون: ${esc(HLP[s.id].join('، '))}</span>`:''}<span class="pill">${examBuilding(s.place)}</span></div><div class="sbody" id="sb${s.id}" hidden></div>`).join('')}).join('')};
 const render=()=>{const L=view(),D=DAYS.filter(d=>L.some(s=>s.day==d));
  $('#nv').innerHTML=D.length>1?`<div class="card"><h3>انتقال سريع</h3>${D.map(d=>`<a class="chip" href="#day-${DAYS.indexOf(d)}">${d}</a>`).join('')}</div>`:'';
  $('#g').innerHTML=D.map(d=>dayHtml(d,L)).join('')||'<div class="msg">لا توجد لجان مطابقة</div>';
  document.querySelectorAll('#g .srow').forEach(r=>r.onclick=()=>{const id=+r.dataset.id,x=$('#sb'+id);x.hidden=!x.hidden;x.hidden?openSet.delete(id):(openSet.add(id),openC(id))});
  openSet.forEach(id=>{const x=$('#sb'+id);if(x){x.hidden=false;openC(id)}else openSet.delete(id)})};
  const mvOpts=id=>{const s=sl.find(x=>x.id==id),sel=$('#bs'+id),nt=$('#bn'+id);if(!s||!sel||!nt)return;
  const cs=[...document.querySelectorAll(`#sb${id} .sk:checked`)].map(c=>c.value),L=[...new Set(cs.map(c=>lv(ST[c]?.level)))];
  if(!cs.length){sel.innerHTML='<option value="">اختر لجنة...</option>';nt.textContent='حدد طلاباً لتظهر اللجان المتاحة (نفس ليفل الطالب، في نفس اليوم، أي فترة).';return}
  if(L.length>1){sel.innerHTML='<option value="">—</option>';nt.innerHTML='<b class="bad">الطلاب المحددون من ليفلات مختلفة ('+L.map(esc).join('، ')+'). حدد طلاب ليفل واحد في كل مرة.</b>';return}
  const lvl=L[0],opts=sl.filter(x=>x.id!=id&&x.day==s.day&&lv(x.level)==lvl).sort((x,y)=>fmt(x.start_time).localeCompare(fmt(y.start_time))||String(x.place).localeCompare(String(y.place),undefined,{numeric:true})),G=[...new Set(opts.map(tk))];
  sel.innerHTML='<option value="">اختر لجنة...</option>'+G.map(g=>`<optgroup label="الفترة ${g}${g==tk(s)?' (نفس فترة هذه اللجنة)':''}">${opts.filter(x=>tk(x)==g).map(x=>`<option value="${x.id}">${esc(x.place)} | ${esc(x.level)} (${(EN[x.id]||[]).length}/${cap(x)})</option>`).join('')}</optgroup>`).join('');
  nt.textContent=opts.length?`اللجان المعروضة: ليفل ${lvl||'—'} فقط، في يوم ${s.day}.`:`لا توجد لجان أخرى بليفل ${lvl||'—'} في يوم ${s.day}.`};
 const openC=id=>{const s=sl.find(x=>x.id==id),box=$('#sb'+id);if(!s||!box)return;const A=EN[id]||[],same=sl.filter(x=>x.id!=id&&x.day==s.day&&tk(x)==tk(s));
  box.innerHTML=`<div class="grid2"><div><label>المراقب الأول</label>${lecSel('data-p1',id,s.lecturer_code)}</div><div><label>المراقب الثاني</label>${lecSel('data-p2',id,s.proctor2_code)}</div>${adm?`<div><label>الحد الأقصى للطلاب</label><input type="number" min="1" data-cap="${id}" value="${cap(s)}"></div>`:''}<div><label>عدد الطلاب</label><b ${A.length>cap(s)?'class="bad"':''}>${A.length} / ${cap(s)}</b></div><div><label>المراقبون المساعدون</label><b>${esc((HLP[s.id]||[]).join('، ')||'—')}</b></div><div><label>المبنى</label><b>${examBuilding(s.place)}</b></div></div>
  <div class="grid2"><div><label>اسم الكلاس</label><input data-sp="${id}" value="${esc(s.place)}"></div><div><label>الليفل</label><input data-sv="${id}" value="${esc(s.level)}"></div><div><button type="button" class="btn" data-ss="${id}">حفظ الاسم والليفل</button><button type="button" class="btn alt" data-k1="${id}">كشف اللجنة PDF</button>${adm&&!A.length?`<button type="button" class="btn no" data-del="${id}">حذف اللجنة</button>`:''}</div></div>
  <div class="grid2"><div><label>نقل الطلاب المحددين إلى لجنة أخرى في نفس اليوم (أي فترة، ونفس ليفل الطالب فقط)</label><select id="bs${id}"><option value="">اختر لجنة...</option></select><div class="note" id="bn${id}">حدد طلاباً لتظهر اللجان المتاحة (نفس ليفل الطالب، في نفس اليوم، أي فترة).</div></div><div><button type="button" class="btn" data-mv="${id}">نقل المحددين</button></div></div>
  <div class="wrap"><table class="table"><tr><th><input type="checkbox" data-all="${id}"></th><th>الاسم</th><th>الكود</th><th>الكلية</th><th>الليفل</th></tr>${A.map(c=>`<tr><td><input type="checkbox" class="sk" data-s2="${id}" value="${esc(c)}"></td><td>${esc(ST[c]?.name)}</td><td>${esc(c)}</td><td>${esc(ST[c]?.college)}</td><td>${esc(ST[c]?.level)}</td></tr>`).join('')||'<tr><td colspan="5">لا يوجد طلاب</td></tr>'}</table></div>`};
 const upd=async(id,patch)=>{await api('exam_slots?id=eq.'+id,'PATCH',patch);Object.assign(sl.find(x=>x.id==id),patch)};
 b.addEventListener('change',async e=>{const t=e.target;try{
  if(t.dataset.p1!==undefined){await upd(+t.dataset.p1,{lecturer_code:t.value||null});render()}
  if(t.dataset.p2!==undefined){await upd(+t.dataset.p2,{proctor2_code:t.value||null});render()}
  if(t.dataset.cap!==undefined){const v=Math.floor(+t.value);if(!(v>=1))return alert('أدخل رقماً صحيحاً');await upd(+t.dataset.cap,{capacity:v});render()}
  if(t.dataset.all!==undefined){document.querySelectorAll(`#sb${t.dataset.all} .sk`).forEach(c=>c.checked=t.checked);mvOpts(+t.dataset.all)}
  if(t.classList&&t.classList.contains('sk'))mvOpts(+t.dataset.s2)}catch(x){alert(x.message)}});
 b.addEventListener('click',async e=>{const ss=e.target.closest('[data-ss]'),mv=e.target.closest('[data-mv]'),dl=e.target.closest('[data-del]'),k1=e.target.closest('[data-k1]');try{
  if(k1){const s=sl.find(x=>x.id==k1.dataset.k1);if(s)kashfPdf([s])}
  if(ss){const id=+ss.dataset.ss,g=sl.find(x=>x.id==id),pl=$(`[data-sp="${id}"]`).value.trim(),lvl=$(`[data-sv="${id}"]`).value.trim();if(!pl)return alert('اكتب اسم الكلاس');
   if(sl.some(o=>o.id!=id&&o.day==g.day&&tk(o)==tk(g)&&String(o.place).trim().toLowerCase()==pl.toLowerCase()))return alert('يوجد لجنة بنفس الاسم في نفس اليوم والفترة');
   await upd(id,{place:pl,level:lvl||null});render();alert('تم الحفظ')}
  if(mv){const id=+mv.dataset.mv,to=sl.find(x=>x.id==$('#bs'+id).value),cs=[...document.querySelectorAll(`#sb${id} .sk:checked`)].map(c=>c.value);if(!to)return alert('اختر اللجنة الهدف');if(!cs.length)return alert('حدد طلاباً أولاً');
   const from=sl.find(x=>x.id==id);if(to.day!=from.day)return alert('النقل مسموح داخل نفس اليوم فقط');
   const badLv=cs.filter(c=>lv(ST[c]?.level)!=lv(to.level));if(badLv.length)return alert('لا يمكن النقل: '+badLv.length+' من الطلاب المحددين ليفلهم لا يطابق ليفل اللجنة الهدف ('+(to.level||'غير محدد')+'): '+badLv.slice(0,5).map(c=>(ST[c]?.name||c)+' ('+(ST[c]?.level||'-')+')').join('، '));
   if(tk(to)!=tk(from)&&!confirm('اللجنة الهدف في فترة مختلفة ('+tk(to)+') عن فترة اللجنة الحالية ('+tk(from)+'). متابعة النقل؟'))return;
   if((EN[to.id]||[]).length+cs.length>cap(to)){if(!adm)return alert('اللجنة الهدف ستتجاوز الحد الأقصى ولا يسمح بذلك إلا للأدمن');if(!confirm('ستتجاوز اللجنة الهدف الحد الأقصى. المتابعة؟'))return}
   for(const c of chunk(cs,300))await api('exam_enrollments?on_conflict=student_code,slot_id','POST',c.map(k=>({student_code:k,slot_id:to.id})),'resolution=merge-duplicates,return=minimal');
   for(const c of chunk(cs,100))await api(`exam_enrollments?slot_id=eq.${id}&student_code=${inList(c)}`,'DELETE');
   await load();render();const miss=cs.filter(c=>!(EN[to.id]||[]).includes(c)||(EN[id]||[]).includes(c)).length;alert(miss?('تنبيه: '+miss+' طالب لم يكتمل نقله، أعد المحاولة'):('تم نقل '+cs.length+' طالب إلى '+to.place+' ('+tk(to)+') وتحقق من قاعدة البيانات'))}
  if(dl){const id=+dl.dataset.del;if(!confirm('حذف هذه اللجنة؟'))return;await api('exam_slots?id=eq.'+id,'DELETE');openSet.delete(id);await load();build()}}catch(x){alert(x.message)}});
 build()}

/* ===== المراقبون المساعدون: بيانات + إتاحة + تسكين عشوائي + تقرير حسب الكلية ===== */
Object.assign(MAP,{'المراقبون المساعدون':'users'});
Object.assign(DESC,{'المراقبون المساعدون':'إضافة المراقبين المنتدبين وتسكينهم عشوائياً على لجان الامتحان وطباعة تقريرهم'});
async function examHelpersTab(b){
 const tk=s=>fmt(s.start_time)+' – '+fmt(s.end_time),bld=examBuilding,
  chunk=(a,n)=>{const r=[];for(let i=0;i<a.length;i+=n)r.push(a.slice(i,i+n));return r},
  shuffle=a=>{const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]]}return x},
  byPlace=(x,y)=>String(x.place).localeCompare(String(y.place),undefined,{numeric:true}),
  dIdx=d=>{const i=DAYS.indexOf(d);return i<0?9:i};
 let sl=[],N={},H=[],AS=[],editId=null,LN={};
 const load=async()=>{const [s,e,h,a,sf]=await Promise.all([all('exam_slots?select=*&order=start_time'),all('exam_enrollments?select=slot_id'),all('exam_helpers?select=*&order=name'),all('exam_helper_assign?select=helper_id,slot_id'),all('staff?select=code,name').catch(()=>[])]);LN=Object.fromEntries(sf.map(x=>[x.code,x.name]));
  sl=s;N={};e.forEach(x=>N[x.slot_id]=(N[x.slot_id]||0)+1);H=h;AS=a};
 try{await load()}catch(e){b.innerHTML=`<div class="card"><h3>المراقبون المساعدون</h3><div class="msg"><b>جداول المراقبين غير جاهزة.</b><br>شغّل الملف <b>exam_committees_2.sql</b> في Supabase (بعد exam_committees.sql)، وتأكد أن البوابة gw تسمح بالجداول <b>exam_helpers</b> و<b>exam_helper_assign</b> ثم أعد تحميل الصفحة.<br><small>${esc(e.message||'')}</small></div></div>`;return}
 const periods=()=>{const M=new Map();sl.forEach(s=>{const k=s.day+'|'+tk(s);if(!M.has(k))M.set(k,{key:k,day:s.day,k:tk(s),st:fmt(s.start_time)})});return[...M.values()].sort((x,y)=>dIdx(x.day)-dIdx(y.day)||x.st.localeCompare(y.st))};
 const SM=()=>Object.fromEntries(sl.map(s=>[s.id,s])),HM=()=>Object.fromEntries(H.map(h=>[h.id,h]));

 const draw=()=>{
  const P=periods(),days=[...new Set(P.map(p=>p.day))],cnt={};AS.forEach(a=>cnt[a.helper_id]=(cnt[a.helper_id]||0)+1);
  const cols=[...new Set(H.map(h=>h.college))].sort((x,y)=>x.localeCompare(y,'ar'));
  const CF=conflicts(),DH=dupHelpers();
  b.innerHTML=`<div>
  <div class="card"><h3>فحص تعارض المراقبين <small style="color:#5d6b8f">(إصدار 4)</small></h3><p class="note">يفحص هل يوجد مراقب مسكَّن في لجنتين متداخلتين في الوقت في نفس اليوم.</p><button class="btn alt" id="cfc" type="button">فحص التعارضات الآن</button><div id="cfr"></div></div>
  ${DH.length?`<div class="card"><div class="msg"><b class="bad">⚠ يوجد ${DH.length} مراقب مضاف أكثر من مرة (نفس الاسم والكلية):</b> ${DH.slice(0,8).map(g=>esc(g[0].name+' ('+g.length+' سجلات)')).join('، ')}.<br>هذا هو سبب ظهور نفس المراقب في أكثر من لجنة في نفس الوقت.</div><button class="btn" id="dhm" type="button">دمج المراقبين المكررين</button></div>`:''}
  ${CF.length?`<div class="card"><div class="msg"><b class="bad">⚠ تم اكتشاف ${CF.length} تكليف متعارض:</b> مراقب مسكَّن في أكثر من لجنة في وقت متداخل.<br><small>${CF.slice(0,8).map(c=>esc((HM()[c.hid]?.name||'')+': '+c.keep.day+' '+tk(c.keep)+' كلاس '+c.keep.place+' ⟷ كلاس '+c.drop.place)).join('<br>')}</small></div><button class="btn" id="cfx" type="button">إصلاح التعارضات تلقائياً</button></div>`:''}
  <div class="card"><h3>${editId?'تعديل مراقب مساعد':'إضافة مراقب مساعد'}</h3>
   <label>الاسم</label><input id="hn"><label>الكلية التابع لها (المنتدب منها)</label><input id="hc" list="hcl" placeholder="مثال: حاسبات"><datalist id="hcl">${cols.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
   <label>رقم الهاتف (اختياري)</label><input id="hp">
   <label>الأيام والفترات التي يكون متاحاً فيها</label>
   ${P.length?days.map(d=>`<div><b>${esc(d)}:</b> ${P.filter(p=>p.day==d).map(p=>`<label class="chk"><input type="checkbox" class="hv" value="${esc(p.key)}"> ${esc(p.k)}</label>`).join('')}</div>`).join(''):'<div class="msg">لا توجد لجان بعد؛ أنشئ لجان الامتحان أولاً.</div>'}
   <button class="chip" id="hall" type="button">تحديد كل الفترات</button><button class="chip" id="hnone" type="button">إلغاء الكل</button><br>
   <button class="btn" id="hsv" type="button">${editId?'حفظ التعديل':'إضافة'}</button>${editId?'<button class="btn alt" id="hcn" type="button">إلغاء التعديل</button>':''}</div>
  <div class="card wrap"><h3>المراقبون المساعدون (${H.length})</h3><table class="table"><tr><th>الاسم</th><th>الكلية</th><th>الهاتف</th><th>الفترات المتاحة</th><th>التكليفات</th><th></th></tr>${H.map(h=>`<tr><td>${esc(h.name)}</td><td>${esc(h.college)}</td><td>${esc(h.phone||'')}</td><td><small>${esc((h.avail||[]).map(k=>k.replace('|',' ')).join(' | ')||'—')}</small></td><td>${cnt[h.id]||0}</td><td><button class="chip" data-e="${h.id}" type="button">تعديل</button><button class="chip" data-x="${h.id}" type="button">حذف</button></td></tr>`).join('')||'<tr><td colspan="6">لا يوجد مراقبون</td></tr>'}</table></div>
  <div class="card"><h3>التسكين العشوائي على اللجان</h3><div class="grid2"><div><label>اليوم</label><select id="ad"><option value="">كل الأيام</option>${days.map(d=>`<option>${esc(d)}</option>`).join('')}</select></div><div><label>عدد المراقبين المساعدين لكل لجنة</label><input type="number" id="an" min="1" value="1"></div></div>
   <p class="note">لكل فترة يُسكَّن المراقبون المتاحون فيها عشوائياً على اللجان التي بها طلاب، بمراقب واحد على الأكثر في الفترة الواحدة، مع توزيع عادل لعدد التكليفات. يُستبدل التسكين السابق للفترات المحددة فقط.</p>
   <button class="btn" id="aas" type="button">تسكين عشوائي</button><div id="ares"></div></div>
  <div class="card"><h3>تقرير المراقبين المساعدين</h3><label>اليوم</label><select id="rd"><option value="">كل الأيام</option>${days.map(d=>`<option>${esc(d)}</option>`).join('')}</select>
   <button class="btn" id="rpd" type="button">تقرير حسب الكلية PDF</button><button class="btn alt" id="rxl" type="button">تقرير حسب الكلية Excel</button></div>
  <div class="card"><h3>جدول توزيع المراقبين على اللجان (للتعليق)</h3><p class="note">صفحة مستقلة لكل فترة بنفس تصميم الجدول المعتمد: عنوان الفترة وإجمالي اللجان، ثم جدول كلية الصيدلة وجدول كلية طب الأسنان (رقم اللجنة، المستوى، المراقب الأساسي، المراقب المساند). يشمل اللجان التي بها طلاب فقط. المراقب المساند = المراقبون المساعدون المسكَّنون + المراقب الثاني إن وُجد. الاختيار حسب اليوم أعلاه.</p><button class="btn" id="dpd" type="button">طباعة جدول التوزيع PDF</button><button class="btn alt" id="dxl" type="button">جدول التوزيع Excel</button></div></div>`;
  const fill=h=>{$('#hn').value=h.name;$('#hc').value=h.college;$('#hp').value=h.phone||'';document.querySelectorAll('.hv').forEach(c=>c.checked=(h.avail||[]).includes(c.value))};
  if(editId){const h=H.find(x=>x.id==editId);if(h)fill(h)}
  $('#hall').onclick=()=>document.querySelectorAll('.hv').forEach(c=>c.checked=true);$('#hnone').onclick=()=>document.querySelectorAll('.hv').forEach(c=>c.checked=false);
  if($('#hcn'))$('#hcn').onclick=()=>{editId=null;draw()};
  $('#hsv').onclick=async()=>{const name=$('#hn').value.trim(),col=$('#hc').value.trim(),av=[...document.querySelectorAll('.hv:checked')].map(c=>c.value);
   if(!name||!col)return alert('اكتب الاسم والكلية');if(!av.length&&!confirm('لم تحدد أي فترة متاحة، ولن يُسكَّن هذا المراقب. متابعة؟'))return;
   const row={name,college:col,phone:$('#hp').value.trim()||null,avail:av};
   try{if(editId)await api('exam_helpers?id=eq.'+editId,'PATCH',row);else await api('exam_helpers','POST',row,'return=minimal');editId=null;await load();draw()}catch(e){alert(e.message)}};
  b.querySelectorAll('[data-e]').forEach(k=>k.onclick=()=>{editId=+k.dataset.e;draw();scrollTo(0,0)});
  b.querySelectorAll('[data-x]').forEach(k=>k.onclick=async()=>{const h=H.find(x=>x.id==k.dataset.x);if(!confirm('حذف '+h.name+' وكل تكليفاته؟'))return;try{await api('exam_helpers?id=eq.'+h.id,'DELETE');await load();draw()}catch(e){alert(e.message)}});
  $('#aas').onclick=assign;$('#dpd').onclick=()=>distPdf($('#rd').value);$('#dxl').onclick=()=>distXls($('#rd').value);if($('#cfx'))$('#cfx').onclick=fixConf;if($('#dhm'))$('#dhm').onclick=mergeH;
  $('#cfc').onclick=()=>{const C=conflicts(),DD=dupHelpers();$('#cfr').innerHTML=(DD.length?`<div class="msg"><b class="bad">⚠ يوجد ${DD.length} مراقب مكرر بالاسم والكلية.</b> أعد فتح التبويب لظهور زر الدمج.</div>`:'')+(C.length?`<div class="msg"><b class="bad">⚠ ${C.length} تكليف متعارض.</b> أعد تحميل التبويب لظهور زر الإصلاح، أو اضغط الزر أدناه.</div><button class="btn" id="cfx2" type="button">إصلاح التعارضات تلقائياً</button>`:'<div class="msg okmsg">✔ لا يوجد أي شخص مسكَّن في لجنتين متداخلتين في الوقت.</div>');if($('#cfx2'))$('#cfx2').onclick=fixConf};
  $('#rpd').onclick=()=>{const R=repData($('#rd').value);if(!R.rows.length)return alert('لا توجد تكليفات');printReport('تقرير المراقبين المساعدين',($('#rd').value||'كل الأيام')+' | '+R.rows.length+' تكليف',repHtml(R))};
  $('#rxl').onclick=()=>{const R=repData($('#rd').value);if(!R.rows.length)return alert('لا توجد تكليفات');repXls(R)}};

 /* ---------- أدوات الوقت والتعارض (الشخص = الاسم + الكلية، فلا يفلت المراقب المكرر بسجلات متعددة) ---------- */
 const nrm=s=>String(s||'').normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim().toLowerCase();
 const PK=h=>nrm(h.name)+'|'+nrm(h.college);
 const mm=x=>{const [h,m]=String(x).slice(0,5).split(':');return +h*60+ +m},ivl=s=>({d:s.day,a:mm(s.start_time),z:mm(s.end_time)}),ovl=(x,y)=>x.d==y.d&&x.a<y.z&&y.a<x.z;
 const availOK=(h,s)=>{const v=ivl(s);return(h.avail||[]).some(k=>{const [d,tt]=String(k).split('|'),q=String(tt||'').split('–').map(x=>x.trim());return d==s.day&&q.length==2&&mm(q[0])<v.z&&v.a<mm(q[1])})};
 const dupHelpers=()=>{const G={};H.forEach(h=>(G[PK(h)]=G[PK(h)]||[]).push(h));return Object.values(G).filter(a=>a.length>1)};
 const conflicts=()=>{const S=SM(),Hm=HM(),by={},out=[];AS.forEach(a=>{const h=Hm[a.helper_id];if(S[a.slot_id]&&h)(by[PK(h)]=by[PK(h)]||[]).push({s:S[a.slot_id],hid:a.helper_id})});
  Object.entries(by).forEach(([pk,L])=>{L.sort((x,y)=>dIdx(x.s.day)-dIdx(y.s.day)||mm(x.s.start_time)-mm(y.s.start_time)||x.s.id-y.s.id||x.hid-y.hid);const kept=[];
   L.forEach(x=>{const c=kept.find(k=>ovl(ivl(k.s),ivl(x.s)));if(c)out.push({hid:x.hid,pk,keep:c.s,drop:x.s});else kept.push(x)})});return out};
 const backupAS=()=>{if(typeof XLSX=='undefined')return false;const S=SM(),Hm=HM(),w=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['المراقب','الكلية','رقم السجل','اليوم','من','إلى','الكلاس'],...AS.map(a=>{const h=Hm[a.helper_id],s=S[a.slot_id];return[h?.name||'',h?.college||'',a.helper_id,s?.day||'',s?fmt(s.start_time):'',s?fmt(s.end_time):'',s?.place||'']})]),'Backup');
  XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['رقم السجل','الاسم','الكلية','الهاتف','الفترات المتاحة'],...H.map(h=>[h.id,h.name,h.college,h.phone||'',(h.avail||[]).join(' ; ')])]),'Helpers');XLSX.writeFile(w,'helpers_backup_'+Date.now()+'.xlsx');return true};

 /* ---------- دمج المراقبين المكررين (نفس الاسم والكلية) ---------- */
 const mergeH=async()=>{const D=dupHelpers();if(!D.length)return;
  if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل، ولن يتم الدمج لأن النسخة الاحتياطية مطلوبة');
  if(!confirm(`يوجد ${D.length} مراقب مكرر (نفس الاسم والكلية) بإجمالي ${D.reduce((n,g)=>n+g.length-1,0)} سجل زائد. سيُدمج كل مكرر في سجل واحد: تُجمع فتراته المتاحة وتنتقل تكليفاته إليه، ثم يُحذف السجل الزائد. ستُنزَّل نسخة احتياطية أولاً. متابعة؟`))return;
  try{backupAS();const extra=[];
   for(const g of D){g.sort((x,y)=>x.id-y.id);const keep=g[0],others=g.slice(1),oi=new Set(others.map(o=>o.id)),av=[...new Set(g.flatMap(h=>h.avail||[]))],ph=g.map(h=>h.phone).find(Boolean)||null;
    await api('exam_helpers?id=eq.'+keep.id,'PATCH',{avail:av,phone:ph});
    const mv=AS.filter(a=>oi.has(a.helper_id)).map(a=>({helper_id:keep.id,slot_id:a.slot_id}));
    for(const c of chunk(mv,300))await api('exam_helper_assign?on_conflict=helper_id,slot_id','POST',c,'resolution=merge-duplicates,return=minimal');
    others.forEach(o=>extra.push(o.id))}
   for(const c of chunk(extra,100))await api('exam_helpers?id=in.('+c.join(',')+')','DELETE');
   await load();const cf=conflicts().length,dh=dupHelpers().length;draw();
   $('#ares').innerHTML=`<div class="msg ${dh?'':'okmsg'}">${dh?'✖ بقي '+dh+' مراقب مكرر':'✔ تم دمج المراقبين المكررين وتحقق من قاعدة البيانات'}.${cf?` ظهر الآن <b>${cf}</b> تكليف متعارض لنفس الشخص، اضغط «إصلاح التعارضات تلقائياً» أعلاه.`:''}</div>`}
  catch(e){alert(e.message)}};

 /* ---------- التسكين (لا يُسكَّن الشخص في لجنتين متداخلتين في الوقت) ---------- */
 const assign=async()=>{
  const dsel=$('#ad').value,per=Math.max(1,Math.floor(+$('#an').value||1)),P=periods().filter(p=>!dsel||p.day==dsel);
  if(!P.length)return alert('لا توجد فترات');if(!H.length)return alert('أضف مراقبين أولاً');
  const S=SM(),Hm=HM(),replaced=new Set(),plan=[],short=[],load={},IV={};H.forEach(h=>{load[PK(h)]=0;IV[PK(h)]=[]});
  P.forEach(p=>sl.filter(s=>s.day==p.day&&tk(s)==p.k).forEach(s=>replaced.add(s.id)));
  AS.forEach(a=>{const h=Hm[a.helper_id];if(replaced.has(a.slot_id)||!S[a.slot_id]||!h)return;IV[PK(h)].push(ivl(S[a.slot_id]));load[PK(h)]++});
  P.forEach(p=>{const cs=sl.filter(s=>s.day==p.day&&tk(s)==p.k&&(N[s.id]||0)>0).sort(byPlace),pool=shuffle(H);
   for(let r=0;r<per;r++)cs.forEach(s=>{const v=ivl(s),c=pool.filter(h=>availOK(h,s)&&!IV[PK(h)].some(x=>ovl(x,v))).sort((x,y)=>load[PK(x)]-load[PK(y)])[0];
    if(!c){short.push(`${p.day} ${p.k} — ${s.place}`);return}IV[PK(c)].push(v);load[PK(c)]++;plan.push({helper_id:c.id,slot_id:s.id})})});
  if(!plan.length)return alert('لا يوجد مراقبون متاحون للفترات المحددة أو لا توجد لجان بها طلاب');
  if(!confirm(`سيتم تسكين ${plan.length} تكليف في ${P.length} فترة${short.length?` (يوجد نقص: ${short.length} موضع بلا مراقب)`:''}، واستبدال التسكين السابق لهذه الفترات فقط (بعد تنزيل نسخة احتياطية). متابعة؟`))return;
  const k=$('#aas');k.disabled=true;
  try{backupAS();const ids=[...replaced];for(const c of chunk(ids,100))await api('exam_helper_assign?slot_id=in.('+c.join(',')+')','DELETE');
   for(const c of chunk(plan,300))await api('exam_helper_assign?on_conflict=helper_id,slot_id','POST',c,'resolution=merge-duplicates,return=minimal');
   await load();const got=AS.filter(a=>replaced.has(a.slot_id)).length,cf=conflicts().length;draw();
   $('#ares').innerHTML=`<div class="msg ${got==plan.length&&!cf?'okmsg':''}">${got==plan.length&&!cf?'✔ تم التسكين وتحقق من قاعدة البيانات: '+got+' تكليف بلا أي تعارض في الأوقات.':'✖ تنبيه: المسجَّل '+got+' من '+plan.length+(cf?'، ويوجد '+cf+' تعارض':'')}</div>${short.length?`<div class="msg"><b>مواضع بلا مراقب متاح (${short.length}):</b><br>${short.map(esc).join('<br>')}</div>`:''}`}
  catch(e){alert(e.message);k.disabled=false}};

 /* ---------- إصلاح التعارضات الموجودة ---------- */
 const fixConf=async()=>{const C=conflicts();if(!C.length)return;
  if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل، ولن يتم الإصلاح لأن النسخة الاحتياطية مطلوبة');
  if(!confirm(`يوجد ${C.length} تكليف متعارض (نفس الشخص في لجنتين في وقت متداخل). سيُبقى أول تكليف لكل شخص ويُستبدل المتعارض بمراقب متاح غير مشغول، فإن لم يوجد يُترك الموضع بلا مراقب. ستُنزَّل نسخة احتياطية أولاً. متابعة؟`))return;
  try{backupAS();const S=SM(),Hm=HM(),drop=new Set(C.map(c=>c.hid+'|'+c.drop.id)),IV={},load={};H.forEach(h=>{IV[PK(h)]=[];load[PK(h)]=0});
   AS.forEach(a=>{const h=Hm[a.helper_id];if(drop.has(a.helper_id+'|'+a.slot_id)||!S[a.slot_id]||!h)return;IV[PK(h)].push(ivl(S[a.slot_id]));load[PK(h)]++});
   const adds=[],lost=[];
   C.forEach(c=>{const v=ivl(c.drop),cand=shuffle(H.filter(h=>PK(h)!=c.pk&&availOK(h,c.drop)&&!IV[PK(h)].some(x=>ovl(x,v)))).sort((x,y)=>load[PK(x)]-load[PK(y)])[0];
    if(cand){IV[PK(cand)].push(v);load[PK(cand)]++;adds.push({helper_id:cand.id,slot_id:c.drop.id})}else lost.push(c)});
   for(const c of C)await api(`exam_helper_assign?helper_id=eq.${c.hid}&slot_id=eq.${c.drop.id}`,'DELETE');
   for(const c of chunk(adds,300))await api('exam_helper_assign?on_conflict=helper_id,slot_id','POST',c,'resolution=merge-duplicates,return=minimal');
   await load();const left=conflicts().length;draw();
   $('#ares').innerHTML=`<div class="msg ${left?'':'okmsg'}">${left?'✖ بقي '+left+' تعارض':'✔ تم إصلاح كل التعارضات وتحقق من قاعدة البيانات'}. استُبدل ${adds.length} تكليف بمراقب آخر${lost.length?'، وبقي '+lost.length+' موضع بلا مراقب لعدم توفر مراقب متاح':''}.</div>${lost.length?`<div class="msg"><b>مواضع تحتاج مراقباً:</b><br>${lost.map(c=>esc(c.drop.day+' '+tk(c.drop)+' — '+c.drop.place)).join('<br>')}</div>`:''}`}
  catch(e){alert(e.message)}};

 
/* ---------- التقرير ---------- */
 const repData=day=>{const S=SM(),Hm=HM(),rows=AS.map(a=>({h:Hm[a.helper_id],s:S[a.slot_id]})).filter(x=>x.h&&x.s&&(!day||x.s.day==day))
   .sort((x,y)=>x.h.college.localeCompare(y.h.college,'ar')||x.h.name.localeCompare(y.h.name,'ar')||dIdx(x.s.day)-dIdx(y.s.day)||fmt(x.s.start_time).localeCompare(fmt(y.s.start_time)));
  const G=new Map();rows.forEach(r=>{if(!G.has(r.h.college))G.set(r.h.college,[]);G.get(r.h.college).push(r)});return{rows,G}};
 const stats=R=>[...R.G].map(([c,a])=>[c,H.filter(h=>h.college==c).length,new Set(a.map(r=>r.h.id)).size,a.length]);
 const line=r=>[r.h.name,r.s.day,r.s.exam_date||'',fmt(r.s.start_time),fmt(r.s.end_time),r.s.place,bld(r.s.place)];
 const HD=['المراقب','اليوم','التاريخ','من','إلى','الكلاس','مكان الكلاس'];
 const repHtml=R=>`<h3>إحصائية المراقبين حسب الكلية</h3><table class="table"><tr><th>الكلية</th><th>عدد المراقبين</th><th>المكلَّفون</th><th>عدد التكليفات</th></tr>${stats(R).map(r=>'<tr>'+r.map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>').join('')}</table>`+
  [...R.G].map(([c,a])=>`<div style="page-break-before:always"><h3>المراقبون المنتدبون من ${esc(c)}</h3><table class="table"><thead><tr><th>م</th>${HD.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${a.map((r,i)=>'<tr><td>'+(i+1)+'</td>'+line(r).map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`).join('');
 const repXls=R=>{if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const wb=XLSX.utils.book_new(),used=new Set();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['الكلية','عدد المراقبين','المكلَّفون','عدد التكليفات'],...stats(R)]),'إحصائية');
  [...R.G].forEach(([c,a])=>{let n=('كلية '+c).replace(/[\[\]:*?\/\\]/g,'_').slice(0,28),m=n,i=1;while(used.has(m))m=n.slice(0,26)+'_'+(++i);used.add(m);
   const ws=XLSX.utils.aoa_to_sheet([['المراقبون المنتدبون من '+c],[],['م',...HD],...a.map((r,i)=>[i+1,...line(r)])]);ws['!cols']=[{wch:5},{wch:26},{wch:10},{wch:12},{wch:8},{wch:8},{wch:12},{wch:18}];XLSX.utils.book_append_sheet(wb,ws,m)});
  wb.Workbook={Views:[{RTL:true}]};XLSX.writeFile(wb,'exam_helpers_report.xlsx')};
 /* ---------- جدول توزيع المراقبين الأساسيين والمساندين (صفحة لكل فترة) ---------- */
 const ORD=['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة','التاسعة','العاشرة'];
 const commNo=pl=>{const s=String(pl||''),m=s.match(/\bH[\s\-_]*\d+\b/i)||s.match(/(^|[^\d])(\d{2,5})(?!\d)/);if(!m)return s.trim();return m[2]!==undefined&&!/^H/i.test(m[0])?m[2]:m[0].replace(/[\s\-_]/g,'').toUpperCase()};
 const distData=day=>{const all0=periods(),ord={},cnt={};all0.forEach(p=>{cnt[p.day]=(cnt[p.day]||0)+1;ord[p.key]=cnt[p.day]});
  const Hm=HM(),hn={};AS.forEach(a=>{const h=Hm[a.helper_id];if(h)(hn[a.slot_id]=hn[a.slot_id]||[]).push(h.name+' ('+h.college+')')});
  return all0.filter(p=>!day||p.day==day).map(p=>{const cs=sl.filter(s=>s.day==p.day&&tk(s)==p.k&&(N[s.id]||0)>0).map(s=>({no:commNo(s.place),level:s.level||'—',main:LN[s.lecturer_code]||'—',
     aux:[...new Set([LN[s.proctor2_code],...(hn[s.id]||[])].filter(Boolean))].join('، ')||'—',b:bld(s.place),date:s.exam_date||''}))
     .sort((x,y)=>String(x.no).localeCompare(String(y.no),undefined,{numeric:true}));
   const secs=['كلية الصيدلة','كلية طب الأسنان'].map(b=>({b,rows:cs.filter(c=>c.b==b)})).filter(x=>x.rows.length);
   return{p,title:`${p.day}${cs[0]?.date?' '+cs[0].date:''} – الفترة ${ORD[ord[p.key]-1]||ord[p.key]}`,time:p.k,total:cs.length,secs}}).filter(x=>x.total)};
 const WORDS=['أولاً','ثانياً','ثالثاً'];
 const distCss=`@page{size:A4 portrait;margin:0}.dist{page-break-after:always;padding:2mm 3mm}.dist:last-child{page-break-after:auto}
.dist .dh{display:flex;align-items:center;gap:14px;border-bottom:4px solid #d4a63a;padding-bottom:8px;margin-bottom:10px}.dist .dh img{height:70px;width:70px;object-fit:contain}
.dist .dh .tt{flex:1;text-align:center}.dist .dh h1{margin:0 0 6px;font-size:24px;color:#0a1a44}.dist .dh .s1{font-size:17px;font-weight:700;color:#12307a}.dist .dh .s2{font-size:15px;font-weight:700;color:#0a1a44;margin-top:4px}
.dist h2{font-size:17px;margin:12px 0 6px;color:#0a1a44;border-inline-start:6px solid #d4a63a;padding-inline-start:10px}
.dist .table th{background:#0a1a44!important;color:#f2cf6b!important;font-size:13.5px!important;text-align:center!important;padding:6px!important}
.dist .table td{font-size:13.5px!important;padding:4px 6px!important;text-align:center!important;border:1px solid #cfd6e8!important}.dist .table tr:nth-child(even) td{background:#f4f6fb!important}
.dist .table td:first-child,.dist .table th:first-child{width:auto!important;white-space:normal!important}`;
 const distPages=D=>{const logo=new URL('assets/logo.png',location.href).href;
  return D.map(d=>`<div class="dist"><div class="dh"><img src="${logo}" alt=""><div class="tt"><h1>جدول توزيع المراقبين الأساسيين والمساندين</h1><div class="s1">${esc(d.title)} | <bdi dir="ltr">${esc(d.time)}</bdi></div><div class="s2">إجمالي اللجان: ${d.total} لجنة</div></div><div style="width:70px"></div></div>
   ${d.secs.map((s,i)=>`<h2>${WORDS[i]||''}: ${esc(s.b)}</h2><table class="table"><thead><tr><th>رقم اللجنة</th><th>المستوى</th><th>المراقب الأساسي</th><th>المراقب المساند</th></tr></thead><tbody>${s.rows.map(r=>`<tr><td><b>${esc(r.no)}</b></td><td>${esc(r.level)}</td><td>${esc(r.main)}</td><td>${esc(r.aux)}</td></tr>`).join('')}</tbody></table>`).join('')}</div>`).join('')};
 const distPdf=day=>{const D=distData(day);if(!D.length)return alert('لا توجد لجان بها طلاب في هذا النطاق');printWin('<div class="printarea">'+distPages(D)+'</div>','جدول توزيع المراقبين',distCss)};
 const distXls=day=>{const D=distData(day);if(!D.length)return alert('لا توجد لجان بها طلاب في هذا النطاق');if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');
  const wb=XLSX.utils.book_new(),used=new Set();
  D.forEach(d=>{const A=[['جدول توزيع المراقبين الأساسيين والمساندين'],[d.title+' | '+d.time],['إجمالي اللجان: '+d.total+' لجنة'],[]];
   d.secs.forEach((s,i)=>{A.push([(WORDS[i]||'')+': '+s.b],['رقم اللجنة','المستوى','المراقب الأساسي','المراقب المساند']);s.rows.forEach(r=>A.push([r.no,r.level,r.main,r.aux]));A.push([])});
   let n=(d.p.day+' '+d.p.st.replace(':','')).replace(/[\[\]:*?\/\\]/g,'_').slice(0,28),m=n,i=1;while(used.has(m))m=n.slice(0,26)+'_'+(++i);used.add(m);
   const ws=XLSX.utils.aoa_to_sheet(A);ws['!cols']=[{wch:14},{wch:10},{wch:26},{wch:34}];XLSX.utils.book_append_sheet(wb,ws,m)});
  wb.Workbook={Views:[{RTL:true}]};XLSX.writeFile(wb,'proctors_distribution.xlsx')};


 draw()}
