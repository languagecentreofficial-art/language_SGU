/* ===== نتائج الترم والترقية: رفع أعمال السنة + تطبيق القواعد عند الإغلاق + نشر النتائج + تقارير الليفلات ===== */
Object.assign(P,{cap:'<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v6"/>'});
Object.assign(MAP,{'نتائج الترم والترقية':'cap'});
Object.assign(DESC,{'نتائج الترم والترقية':'رفع أعمال السنة، تطبيق قواعد الترقية، نشر النتائج وطباعة الراسبين'});

/* يُستدعى تلقائياً عند إغلاق الترم ومن زر «إعادة الاحتساب».
   لا حد لعدد السجلات: كل القراءات تمر عبر db_all (صفحات متتالية مرتبة)، والمجاميع عبر eval_report لكل ليفل. */
async function termResultsApply(termId,say){
 const tell=m=>{try{say&&say(m)}catch(e){}},lvk=x=>String(x||'').trim().toUpperCase(),enc=encodeURIComponent;
 const [tm]=await api('terms?id=eq.'+(+termId)+'&select=*');if(!tm)throw new Error('الترم غير موجود');
 tell('قراءة القواعد والطلاب...');
 const [rules,exams,stAll,prev]=await Promise.all([api('level_rules?order=id'),api('exams?order=id'),all('students?select=code,name,college,level&order=code'),all(`term_results?term_id=eq.${tm.id}&select=student_code,old_level&order=student_code`)]);
 const E=Object.fromEntries(exams.map(e=>[e.id,e])),base={};prev.forEach(r=>base[r.student_code]=r.old_level);
 const levels=[...new Set(stAll.map(s=>String(s.level||'').trim()).filter(Boolean))],T={};
 for(const L of levels){tell('احتساب مجاميع ليفل '+L+'...');
  const take=r=>(r.rows||[]).forEach(x=>T[x.code]={total:x.total,att:x.att_pct,work:(+x.participation||0)+(+x.assignment||0)});
  try{take(await gw('eval_report',{term_id:tm.id,level:L}))}
  catch(e){const cols=[...new Set(stAll.filter(s=>String(s.level||'').trim()==L).map(s=>s.college).filter(Boolean))];if(!cols.length)throw e;for(const c of cols){tell('احتساب ليفل '+L+' — '+c+'...');take(await gw('eval_report',{term_id:tm.id,level:L,college:c}))}}}
 const ids=[...new Set(rules.flatMap(r=>r.exam_ids||[]))];
 tell('قراءة درجات الاختبارات...');
 const gr=ids.length?await all(`grades?exam_id=in.(${ids.join(',')})&select=exam_id,student_code,mark&order=exam_id,student_code`):[],G={};
 gr.forEach(g=>(G[g.student_code]=G[g.student_code]||{})[g.exam_id]=g.mark);
 const evalRule=(r,s,t)=>{const sel=(r.exam_ids||[]).map(i=>E[i]).filter(Boolean),g=G[s.code]||{};let pc=0,sum=0;
  sel.forEach(e=>{const mk=g[e.id];if(typeof passOf=='function'&&passOf(mk,e))pc++;sum+=mk!=null&&+e.max_mark>0?(+mk)/(+e.max_mark)*100:0});
  const need=r.pass_mode=='count'?(r.min_count||0):sel.length,avg=sel.length?sum/sel.length:null,why=[];
  if(sel.length&&pc<need)why.push(`اجتاز ${pc} من ${need} اختبار مطلوب`);
  if(r.min_avg!=null&&!(avg!=null&&avg>=+r.min_avg))why.push(`متوسط الاختبارات ${avg==null?'-':avg.toFixed(1)}% أقل من ${r.min_avg}%`);
  if(r.min_att!=null&&!(t.att!=null&&t.att>=+r.min_att))why.push(`الحضور ${t.att==null?'-':t.att}% أقل من ${r.min_att}%`);
  if(r.min_work!=null&&!(t.work!=null&&t.work>=+r.min_work))why.push(`أعمال السنة ${t.work==null?'-':+(+t.work).toFixed(2)} أقل من ${r.min_work}`);
  if(r.min_total!=null&&!(t.total!=null&&t.total>=+r.min_total))why.push(`مجموع الترم ${t.total==null?'-':t.total} أقل من ${r.min_total}`);
  return{ok:!why.length,why:why.join('، ')}};
 const out=[],want={};let missing=0;
 stAll.forEach(s=>{if(!String(s.level||'').trim())return;const t=T[s.code];if(!t){missing++;return}
  const oldL=base[s.code]||s.level,rs=rules.filter(r=>lvk(r.from_level)==lvk(oldL));let passed=null,newL=oldL,reason='لا توجد قاعدة انتقال لهذا الليفل';
  if(rs.length){let hit=null,why='';for(const r of rs){const x=evalRule(r,s,t);if(x.ok){hit=r;break}why=why||x.why}
   if(hit){passed=true;newL=hit.to_level;reason=''}else{passed=false;reason=why}}
  out.push({term_id:tm.id,student_code:s.code,name:s.name,college:s.college,old_level:oldL,new_level:newL,total:t.total,att_pct:t.att,passed,reason,updated_at:new Date().toISOString()});
  if(lvk(newL)!=lvk(s.level))(want[newL]=want[newL]||[]).push(s.code)});
 tell('حفظ '+out.length+' نتيجة...');
 for(let i=0;i<out.length;i+=500)await api('term_results?on_conflict=term_id,student_code','POST',out.slice(i,i+500),'resolution=merge-duplicates,return=minimal');
 let moved=0;
 for(const [L,codes] of Object.entries(want))for(let i=0;i<codes.length;i+=80){tell('تحديث الليفل إلى '+L+'...');await api('students?code=in.('+codes.slice(i,i+80).map(enc).join(',')+')','PATCH',{level:L});moved+=Math.min(80,codes.length-i)}
 tell('التحقق من قاعدة البيانات...');
 const chk=await all('students?select=code,level&order=code'),cur=Object.fromEntries(chk.map(s=>[s.code,s.level]));
 const bad=out.filter(r=>lvk(cur[r.student_code])!=lvk(r.new_level)).length,saved=(await count('term_results','student_code','&term_id=eq.'+tm.id));
 const c=k=>out.filter(r=>r.passed===k).length;
 return `تم احتساب نتائج ${out.length} طالب (ناجح ${c(true)}، راسب ${c(false)}، بلا قاعدة ${c(null)})، وتحديث ليفل ${moved} طالب${missing?`، وتعذر احتساب ${missing} طالب لعدم ظهور مجموعهم`:''}. التحقق: ${bad||saved<out.length?'✖ يوجد '+bad+' ليفل غير مطابق، المحفوظ '+saved+' من '+out.length:'✔ كل النتائج محفوظة والليفلات مطابقة'}.`}

async function termResultsTab(b){
 if(me().role!='admin'){b.innerHTML='<div class="msg">للأدمن فقط</div>';return}
 const lvk=x=>String(x||'').trim().toUpperCase(),enc=encodeURIComponent,chunk=(a,n)=>{const r=[];for(let i=0;i<a.length;i+=n)r.push(a.slice(i,i+n));return r};
 let terms=[];try{terms=await api('terms?order=start_date.desc');await api('term_results?select=term_id&limit=1')}
 catch(e){b.innerHTML=`<div class="card"><h3>نتائج الترم والترقية</h3><div class="msg"><b>الجدول غير جاهز.</b><br>شغّل الملف <b>term_results.sql</b> في Supabase، وعدّل البوابة gw بحسب <b>gw_patch_2.txt</b> ثم أعد تحميل الصفحة.<br><small>${esc(e.message||'')}</small></div></div>`;return}
 if(!terms.length){b.innerHTML='<div class="msg">لا توجد فصول دراسية.</div>';return}
 let tid=(terms.find(t=>t.status=='closed')||terms[0]).id,R=[],rules=[],hasMT=true;
 const term=()=>terms.find(t=>t.id==tid),cfgv=(t,k)=>(t.config&&t.config[k])||{};
 b.innerHTML=`<div>
 <div class="card"><h3>الترم</h3><select id="trt">${terms.map(t=>`<option value="${t.id}" ${t.id==tid?'selected':''}>${esc(t.name)} — ${esc(t.year_label)} (${t.status=='active'?'جارٍ':'منتهٍ'})</option>`).join('')}</select></div>
 <div class="card"><h3>رفع أعمال السنة (إكسيل)</h3><p class="note">ملف به عمودان: كود الطالب ومجموع أعمال السنة. يُقسَّم المجموع نصفين: نصف للمشاركة ونصف للـ Assignment (مثلاً 30 ← 15 و15). يجب ألا يزيد النصف عن الدرجة العظمى لكل بند في إعدادات الترم. يُسجَّل في حقول التقييم نفسها فتدخل في مجموع الطالب ونتائج التقييمات. إعادة رفع نفس الطالب تستبدل درجته السابقة.</p>
  <p id="trmax" class="note"></p><button class="btn alt" id="trtp" type="button">تحميل نموذج الإكسيل</button><br><input type="file" id="trf" accept=".xlsx,.xls,.csv"><div id="trpv"></div>
  <label class="chk"><input type="checkbox" id="trrep"> استبدال كل أعمال السنة المرفوعة سابقاً لهذا الترم (يحذف ما رُفع سابقاً لطلاب غير موجودين في هذا الملف)</label><br>
  <button class="btn" id="trgo" type="button" disabled>استيراد</button><div id="trres"></div></div>
 <div class="card wrap"><h3>قواعد النتيجة والترقية</h3><p class="note">تُطبَّق قواعد «شروط النجاح والترقية» (اجتياز الاختبارات، المتوسط، الحضور) ويمكن هنا (أو عند إنشاء القاعدة) إضافة شرطين اختياريين: <b>أقل أعمال سنة</b> (مشاركة + Assignment) و<b>أقل مجموع درجات للترم</b> (أعمال السنة + الميد + النهائي). للليفلات التي تُرقّى في الترم الأول بلا نهائي: استخدم أقل أعمال سنة مع الميد تيرم كاختبار مطلوب، ولا تستخدم «أقل مجموع الترم» لأنه يحتسب النهائي صفراً. من يستوفي قاعدة ليفله ينتقل إلى الليفل الأعلى، ومن لا يستوفيها يبقى ويُعدّ راسباً. من ليس له قاعدة يبقى دون تغيير.</p><div id="trrules"></div></div>
 <div class="card"><h3>تطبيق النتائج وتحديث الليفلات</h3><p class="note">يتم تلقائياً عند إغلاق الترم. يمكنك إعادة الاحتساب هنا (بعد رفع أعمال السنة أو تعديل القواعد) وسيُحسب كل شيء من الليفل الأصلي المسجل أولاً، فلا تتراكم الترقيات.</p><button class="btn" id="trap" type="button">احتساب النتائج وتحديث الليفلات</button><div id="trapr"></div></div>
 <div id="trout"></div></div>`;

 /* ---------- أعمال السنة ---------- */
 const paintMax=()=>{const t=term();$('#trmax').innerHTML=`الدرجة العظمى الحالية في هذا الترم: المشاركة <b>${cfgv(t,'participation').max??5}</b> — Assignment <b>${cfgv(t,'assignment').max??5}</b> (تُعدَّل من «الفصول الدراسية»).`};
 let PV=null;
 $('#trtp').onclick=()=>{if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const t=term(),mx=Math.min(+(cfgv(t,'participation').max??5),+(cfgv(t,'assignment').max??5))*2,wb=XLSX.utils.book_new();
  const ws=XLSX.utils.aoa_to_sheet([['الكود','أعمال السنة'],['261541',Math.min(30,mx)],['261542',Math.min(24,mx)],['261543',Math.min(18,mx)]]);ws['!cols']=[{wch:16},{wch:16}];XLSX.utils.book_append_sheet(wb,ws,'أعمال السنة');
  const nt=XLSX.utils.aoa_to_sheet([['تعليمات الرفع'],['1) العمود الأول: كود الطالب (نص كما هو في النظام، مع الأصفار إن وُجدت). العمود الثاني: مجموع أعمال السنة.'],['2) احذف الصفوف النموذجية (الثلاثة الأولى) قبل الرفع.'],['3) يُقسَّم المجموع نصفين: نصف للمشاركة ونصف للـ Assignment، مثال 30 ← 15 و15.'],['4) أقصى مجموع مقبول في هذا الترم حالياً: '+mx+' (ضعف الدرجة العظمى الأصغر بين المشاركة والـ Assignment)، ويمكن رفعه من «الفصول الدراسية».'],['5) الصف الأول للعناوين، والأفضل أن تُبقي العناوين كما هي.']]);nt['!cols']=[{wch:110}];XLSX.utils.book_append_sheet(wb,nt,'تعليمات');
  wb.Workbook={Views:[{RTL:true}]};XLSX.writeFile(wb,'year_work_template.xlsx')};
 $('#trf').onchange=async e=>{PV=null;$('#trgo').disabled=true;const f=e.target.files[0];if(!f)return;
  try{if(typeof XLSX=='undefined')throw new Error('مكتبة الإكسيل لم تُحمَّل');
   const wb=XLSX.read(await f.arrayBuffer()),rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:null,raw:false});
   const ar=s=>String(s==null?'':s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫|,/g,'.').trim();
   let h=rows.findIndex(r=>r.some(c=>/code|كود/i.test(String(c||''))));let ci=0,mi=1;
   if(h>=0){ci=rows[h].findIndex(c=>/code|كود/i.test(String(c||'')));const m=rows[h].findIndex((c,i)=>i!=ci&&/درجة|درجه|اعمال|أعمال|total|mark|grade|مجموع/i.test(String(c||'')));mi=m>=0?m:(ci==0?1:0)}
   const t=term(),mxp=+(cfgv(t,'participation').max??5),mxa=+(cfgv(t,'assignment').max??5),ok=new Map(),bad=[],dup=[];
   rows.slice(h>=0?h+1:0).forEach((r,i)=>{const code=ar(r[ci]),raw=ar(r[mi]);if(!code&&!raw)return;const v=parseFloat(raw);
    if(!code||!isFinite(v)||v<0){bad.push([code||'-',raw||'-','كود أو درجة غير صالحة']);return}
    const half=Math.round(v/2*100)/100;if(half>mxp||half>mxa){bad.push([code,v,`النصف ${half} يتجاوز الدرجة العظمى (مشاركة ${mxp} / Assignment ${mxa})`]);return}
    if(ok.has(code))dup.push(code);ok.set(code,{code,v,half})});
   PV={ok:[...ok.values()],bad,dup};
   $('#trpv').innerHTML=`<div class="msg">صالح: <b class="ok">${PV.ok.length}</b> — مرفوض: <b class="bad">${bad.length}</b>${dup.length?` — أكواد مكررة في الملف (تُؤخذ الأخيرة): ${dup.length}`:''}</div>${bad.length?`<div class="wrap"><table class="table"><tr><th>الكود</th><th>القيمة</th><th>السبب</th></tr>${bad.slice(0,100).map(x=>'<tr>'+x.map(c=>`<td>${esc(c)}</td>`).join('')+'</tr>').join('')}</table>${bad.length>100?'<small>... وغيرها</small>':''}</div>`:''}${PV.ok.length?`<div class="wrap"><table class="table"><tr><th>الكود</th><th>المجموع</th><th>المشاركة</th><th>Assignment</th></tr>${PV.ok.slice(0,10).map(x=>`<tr><td>${esc(x.code)}</td><td>${x.v}</td><td>${x.half}</td><td>${x.half}</td></tr>`).join('')}</table><small>معاينة أول 10 سجلات</small></div>`:''}`;
   $('#trgo').disabled=!PV.ok.length}catch(x){$('#trpv').innerHTML='<div class="msg">'+esc(x.message)+'</div>'}};
 $('#trgo').onclick=async()=>{if(!PV||!PV.ok.length)return;const t=term(),DT=evAdd(t.start_date,-1),k=$('#trgo');
  if(!confirm(`سيتم تسجيل أعمال السنة لـ ${PV.ok.length} طالب في ${t.name} ${t.year_label} (نصف للمشاركة ونصف للـ Assignment). متابعة؟`))return;
  k.disabled=true;$('#trres').innerHTML='<div class="msg">جارٍ التسجيل...</div>';
  try{const [sts,en]=await Promise.all([all('students?select=code&order=code'),all('enrollments?select=student_code,slot_id&order=student_code,slot_id')]);
   const S=new Set(sts.map(s=>s.code)),SL={};en.forEach(e=>{if(!(e.student_code in SL))SL[e.student_code]=e.slot_id});
   const noS=[],noSl=[],rows=[],exp={};
   PV.ok.forEach(x=>{if(!S.has(x.code)){noS.push(x.code);return}if(!(x.code in SL)){noSl.push(x.code);return}
    ['participation','assignment'].forEach(c=>{rows.push({term_id:t.id,student_code:x.code,slot_id:SL[x.code],date:DT,comp:c,mark:x.half,by_code:me().code,updated_at:new Date().toISOString()});exp[x.code+'|'+c]=x.half})});
   if($('#trrep').checked){const keep=new Set(PV.ok.map(x=>x.code));const old=await all(`eval_records?term_id=eq.${t.id}&date=eq.${DT}&select=student_code&order=student_code,comp`);
    const rm=[...new Set(old.map(o=>o.student_code))].filter(c=>!keep.has(c));for(const c of chunk(rm,80))await api(`eval_records?term_id=eq.${t.id}&date=eq.${DT}&student_code=in.(${c.map(enc).join(',')})`,'DELETE')}
   for(const c of chunk(rows,500))await api('eval_records?on_conflict=term_id,student_code,date,comp','POST',c,'resolution=merge-duplicates,return=minimal');
   const got=await all(`eval_records?term_id=eq.${t.id}&date=eq.${DT}&select=student_code,comp,mark&order=student_code,comp`),G={};got.forEach(g=>G[g.student_code+'|'+g.comp]=+g.mark);
   const miss=Object.keys(exp).filter(k=>!(k in G)||Math.abs(G[k]-exp[k])>0.001).length;
   $('#trres').innerHTML=`<div class="msg ${miss?'':'okmsg'}">${miss?'✖ لم يُسجَّل '+miss+' سجل، أعد المحاولة':'✔ تم تسجيل أعمال السنة لـ '+(rows.length/2)+' طالب وتحقق من قاعدة البيانات'}${noS.length?` — أكواد غير موجودة في النظام (${noS.length}): ${noS.slice(0,15).map(esc).join('، ')}`:''}${noSl.length?` — طلاب بلا جروب تعذر تسجيلهم (${noSl.length}): ${noSl.slice(0,15).map(esc).join('، ')}`:''}</div>`}
  catch(e){$('#trres').innerHTML='<div class="msg"><b class="bad">تعذر التنفيذ:</b> '+esc(e.message)+'</div>'}k.disabled=false};

 /* ---------- القواعد ---------- */
 const loadRules=async()=>{rules=await api('level_rules?order=id');hasMT=!rules.length||('min_total' in rules[0]&&'min_work' in rules[0]);
  $('#trrules').innerHTML=!hasMT?'<div class="msg">عمودا min_total وmin_work غير موجودين في قواعد الانتقال. شغّل term_results.sql ثم level_rules_work.sql.</div>':`<table class="table"><tr><th>القاعدة</th><th>من</th><th>إلى</th><th>أقل أعمال سنة</th><th>أقل مجموع درجات الترم</th><th></th></tr>${rules.map(r=>`<tr><td>${esc(r.name)||'#'+r.id}</td><td>${esc(r.from_level)}</td><td>${esc(r.to_level)}</td><td><input type="number" min="0" step="0.5" style="width:100px" data-mw="${r.id}" value="${r.min_work??''}"></td><td><input type="number" min="0" step="0.5" style="width:100px" data-mt="${r.id}" value="${r.min_total??''}"></td><td><button class="btn alt" style="margin:0" data-ms="${r.id}" type="button">حفظ</button></td></tr>`).join('')||'<tr><td colspan="6">لا توجد قواعد؛ أضفها من «شروط النجاح والترقية»</td></tr>'}</table>`;
  $('#trrules').querySelectorAll('[data-ms]').forEach(k=>k.onclick=async()=>{const v=$('#trrules').querySelector(`[data-mt="${k.dataset.ms}"]`).value,w=$('#trrules').querySelector(`[data-mw="${k.dataset.ms}"]`).value;if((v!==''&&+v<0)||(w!==''&&+w<0))return alert('قيمة غير صحيحة');
   try{await api('level_rules?id=eq.'+k.dataset.ms,'PATCH',{min_total:v===''?null:+v,min_work:w===''?null:+w});alert('تم الحفظ. أعد احتساب النتائج ليسري التغيير.')}catch(e){alert(e.message)}})};

 /* ---------- التطبيق ---------- */
 $('#trap').onclick=async()=>{const t=term();
  if(!confirm(`احتساب نتائج ${t.name} ${t.year_label} وتحديث ليفل كل طالب حسب القواعد؟${t.status=='active'?'\nتنبيه: هذا الترم ما زال جارياً ولم يُغلق.':''}\nتُحسب الترقية من الليفل الأصلي المسجل، فلا تتكرر عند الإعادة.`))return;
  const k=$('#trap');k.disabled=true;$('#trapr').innerHTML='<div class="msg" id="trst">جارٍ العمل...</div>';
  try{const m=await termResultsApply(t.id,s=>{const e=$('#trst');if(e)e.textContent=s});$('#trapr').innerHTML=`<div class="msg ${/✖/.test(m)?'':'okmsg'}">${esc(m)}<br><small>جروباتهم ما زالت بالليفل القديم؛ استخدم «إعادة توزيع الليفل المخالف» لنقلهم.</small></div>`;await loadRes()}
  catch(e){$('#trapr').innerHTML='<div class="msg"><b class="bad">تعذر التنفيذ:</b> '+esc(e.message)+'</div>'}k.disabled=false};

 /* ---------- النتائج والنشر والتقارير ---------- */
 const rtxt=p=>p===true?'ناجح':p===false?'راسب':'بلا قاعدة';
 const groups=(failed)=>{const sel=new Set([...document.querySelectorAll('.trl:checked')].map(c=>c.value)),G={};
  R.forEach(r=>{const l=String(r.old_level||'').trim()||'—';if(sel.size&&!sel.has(l))return;if(failed&&r.passed!==false)return;(G[l]=G[l]||[]).push(r)});
  return Object.keys(G).sort((x,y)=>x.localeCompare(y,'en',{numeric:true})).map(l=>({lv:l,rows:G[l].sort((x,y)=>String(x.name||'').localeCompare(String(y.name||''),'ar'))}))};
 const stat=a=>({n:a.length,p:a.filter(r=>r.passed===true).length,f:a.filter(r=>r.passed===false).length,z:a.filter(r=>r.passed===null).length});
 const resCss=`@page{size:A4 portrait;margin:0}.rs{page-break-after:always;padding:2mm 3mm}.rs:last-child{page-break-after:auto}
.rs .dh{display:flex;align-items:center;gap:14px;border-bottom:4px solid #d4a63a;padding-bottom:8px;margin-bottom:10px}.rs .dh img{height:64px;width:64px;object-fit:contain}.rs .dh .tt{flex:1;text-align:center}
.rs h1{margin:0 0 4px;font-size:21px;color:#0a1a44}.rs .s1{font-size:15px;font-weight:700;color:#12307a}.rs .s2{font-size:13px;font-weight:700;color:#0a1a44;margin-top:3px}
.rs .table th{background:#0a1a44!important;color:#f2cf6b!important;font-size:12px!important;text-align:center!important;padding:5px!important}.rs .table td{font-size:12px!important;padding:3px 5px!important;text-align:center!important;border:1px solid #cfd6e8!important}
.rs .table tr:nth-child(even) td{background:#f4f6fb!important}.rs .table td:first-child,.rs .table th:first-child{width:auto!important;white-space:normal!important}`;
 const pages=(G,failed)=>{const t=term(),logo=new URL('assets/logo.png',location.href).href;
  return G.map(g=>{const s=stat(g.rows);return`<div class="rs"><div class="dh"><img src="${logo}" alt=""><div class="tt"><h1>${failed?'الطلاب الذين لم يجتازوا':'نتيجة الترم'} — ليفل ${esc(g.lv)}</h1><div class="s1">${esc(t.name)} — ${esc(t.year_label)}</div><div class="s2">${failed?'عدد الراسبين: '+g.rows.length:`عدد الطلاب: ${s.n} — ناجح: ${s.p} — راسب: ${s.f}${s.z?' — بلا قاعدة: '+s.z:''}`}</div></div><div style="width:64px"></div></div>
   <table class="table"><thead><tr><th>م</th><th>الاسم</th><th>الكود</th><th>الكلية</th><th>الليفل القديم</th><th>الدرجة</th><th>النتيجة</th><th>الليفل الجديد</th>${failed?'<th>السبب</th>':''}</tr></thead><tbody>${g.rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.name)}</td><td>${esc(r.student_code)}</td><td>${esc(r.college)}</td><td>${esc(r.old_level)}</td><td>${r.total==null?'-':+(+r.total).toFixed(2)}</td><td>${rtxt(r.passed)}</td><td>${esc(r.new_level)}</td>${failed?`<td>${esc(r.reason)}</td>`:''}</tr>`).join('')}</tbody></table></div>`}).join('')};
 const xls=(G,failed)=>{if(typeof XLSX=='undefined')return alert('مكتبة الإكسيل لم تُحمَّل');const t=term(),wb=XLSX.utils.book_new(),used=new Set();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['الليفل','عدد الطلاب','ناجح','راسب','بلا قاعدة'],...G.map(g=>{const s=stat(g.rows);return[g.lv,s.n,s.p,s.f,s.z]})]),'ملخص');
  G.forEach(g=>{let n=('Level '+g.lv).replace(/[\[\]:*?\/\\]/g,'_').slice(0,28),m=n,i=1;while(used.has(m))m=n.slice(0,26)+'_'+(++i);used.add(m);
   const H=['م','الاسم','الكود','الكلية','الليفل القديم','الدرجة','النتيجة','الليفل الجديد',...(failed?['السبب']:[])];
   const ws=XLSX.utils.aoa_to_sheet([[(failed?'الراسبون — ':'نتيجة الترم — ')+t.name+' '+t.year_label+' — ليفل '+g.lv],[],H,...g.rows.map((r,i)=>[i+1,r.name,r.student_code,r.college,r.old_level,r.total==null?'':+(+r.total).toFixed(2),rtxt(r.passed),r.new_level,...(failed?[r.reason||'']:[])])]);
   ws['!cols']=[{wch:5},{wch:32},{wch:12},{wch:22},{wch:12},{wch:9},{wch:10},{wch:12},{wch:34}];XLSX.utils.book_append_sheet(wb,ws,m)});
  wb.Workbook={Views:[{RTL:true}]};XLSX.writeFile(wb,(failed?'failed_':'results_')+t.name.replace(/\s+/g,'_')+'.xlsx')};
 const loadRes=async()=>{$('#trout').innerHTML='<div class="msg">جارٍ تحميل النتائج...</div>';R=await all(`term_results?term_id=eq.${tid}&select=*&order=old_level,student_code`);
  if(!R.length){$('#trout').innerHTML='<div class="card"><div class="msg">لا توجد نتائج محتسبة لهذا الترم بعد. اضغط «احتساب النتائج وتحديث الليفلات».</div></div>';return}
  const L={};R.forEach(r=>{const l=String(r.old_level||'').trim()||'—';(L[l]=L[l]||[]).push(r)});const ls=Object.keys(L).sort((x,y)=>x.localeCompare(y,'en',{numeric:true})),tot=stat(R);
  $('#trout').innerHTML=`<div class="card wrap"><h3>نتائج ${esc(term().name)} ${esc(term().year_label)} (${R.length} طالب)</h3>
   <p class="note">حدد ليفلاً أو أكثر للنشر أو الطباعة (بدون تحديد = كل الليفلات). النشر يُظهر للطالب نتيجته في أيقونة «نتيجتي».</p>
   <table class="table"><tr><th></th><th>الليفل</th><th>الطلاب</th><th>ناجح</th><th>راسب</th><th>بلا قاعدة</th><th>تغيّر ليفلهم</th><th>منشورة للطلاب</th></tr>${ls.map(l=>{const a=L[l],s=stat(a),pub=a.filter(r=>r.published).length;return`<tr><td><input type="checkbox" class="trl" value="${esc(l)}"></td><td><b>${esc(l)}</b></td><td>${s.n}</td><td class="ok">${s.p}</td><td class="bad">${s.f}</td><td>${s.z}</td><td>${a.filter(r=>lvk(r.new_level)!=lvk(r.old_level)).length}</td><td>${pub==s.n?'<b class="ok">الكل</b>':pub?pub+' من '+s.n:'لا'}</td></tr>`}).join('')}<tr><th></th><th>الإجمالي</th><th>${tot.n}</th><th>${tot.p}</th><th>${tot.f}</th><th>${tot.z}</th><th></th><th></th></tr></table>
   <button class="btn" id="trpub" type="button">إتاحة المحدد للطلاب</button><button class="btn no" id="trhid" type="button">إخفاء المحدد عن الطلاب</button><br>
   <button class="btn alt" id="trpd" type="button">نتيجة الليفلات PDF</button><button class="btn alt" id="trxl" type="button">نتيجة الليفلات Excel</button><button class="btn alt" id="trfp" type="button">الراسبون PDF</button><button class="btn alt" id="trfx" type="button">الراسبون Excel</button></div>`;
  const sel=()=>[...document.querySelectorAll('.trl:checked')].map(c=>c.value),pubSet=async v=>{const s=sel(),lab=s.length?'الليفلات: '+s.join('، '):'كل الليفلات';if(!confirm((v?'إتاحة':'إخفاء')+' النتيجة '+(v?'للطلاب في ':'عن الطلاب في ')+lab+'؟'))return;
    try{const f=s.length?`&old_level=in.(${s.map(enc).join(',')})`:'';await api(`term_results?term_id=eq.${tid}${f}`,'PATCH',{published:v});
     if(v){const codes=R.filter(r=>!s.length||s.includes(String(r.old_level||'').trim()||'—')).map(r=>r.student_code);for(const c of chunk(codes,500))await notify(c,'تم إتاحة نتيجة الترم','يمكنك الاطلاع على نتيجتك من أيقونة «نتيجتي».')}
     await loadRes();alert(v?'تمت الإتاحة':'تم الإخفاء')}catch(e){alert(e.message)}};
  $('#trpub').onclick=()=>pubSet(true);$('#trhid').onclick=()=>pubSet(false);
  const run=(f,failed)=>{const G=groups(failed);if(!G.length)return alert(failed?'لا يوجد راسبون في النطاق المحدد':'لا توجد نتائج');f(G,failed)};
  $('#trpd').onclick=()=>run((G,f)=>printWin('<div class="printarea">'+pages(G,f)+'</div>','نتيجة الترم',resCss),false);$('#trxl').onclick=()=>run(xls,false);
  $('#trfp').onclick=()=>run((G,f)=>printWin('<div class="printarea">'+pages(G,f)+'</div>','الراسبون',resCss),true);$('#trfx').onclick=()=>run(xls,true)};

 $('#trt').onchange=async()=>{tid=+$('#trt').value;PV=null;$('#trf').value='';$('#trpv').innerHTML='';$('#trgo').disabled=true;$('#trres').innerHTML='';$('#trapr').innerHTML='';paintMax();try{await loadRes()}catch(e){$('#trout').innerHTML='<div class="msg">'+esc(e.message)+'</div>'}};
 paintMax();await loadRules();try{await loadRes()}catch(e){$('#trout').innerHTML='<div class="msg">'+esc(e.message)+'</div>'}}
