// How the Health care tracker data was fetched (D314, Dec 3 2026). The cloud machine that builds this site cannot reach
// these hosts, so each step below was run in a browser tab on one of Frank's computers (same-origin fetch, public data,
// no key or sign-in) and the result was saved as JSON next to this file. build_healthcare.py reads the saved files.
// Big results were padded past 270,000 characters only so the browser tool would save them to a file instead of a chat.
// Each step is the code as it was run, pasted into the browser console one at a time; here each is wrapped in a function
// so the file reads as valid JavaScript. Run the body of one step at a time, in the tab named for it.

// ---- 1. healthcare_bills.json: run in a tab open on https://www.govinfo.gov/ (GovInfo bill status XML).
// H.R. 7854 was fetched too and then left out of the tracker.
async function bills() {
  async function bill(t,n){
   const r=await fetch('/bulkdata/BILLSTATUS/119/'+t+'/BILLSTATUS-119'+t+n+'.xml'); if(!r.ok) return {id:t+n,status:r.status};
   const x=new DOMParser().parseFromString(await r.text(),'text/xml'); const b=x.querySelector('bill'); const g=(el,s)=>{const q=el.querySelector(s);return q?q.textContent.trim():null};
   const sp=[...b.querySelectorAll(':scope > sponsors > item')].map(i=>({b:g(i,'bioguideId'),name:g(i,'fullName'),party:g(i,'party'),state:g(i,'state'),district:g(i,'district')}));
   const co=[...b.querySelectorAll(':scope > cosponsors > item')].map(i=>({b:g(i,'bioguideId'),first:g(i,'firstName'),last:g(i,'lastName'),full:g(i,'fullName'),party:g(i,'party'),state:g(i,'state'),district:g(i,'district'),date:g(i,'sponsorshipDate'),orig:g(i,'isOriginalCosponsor'),withdrawn:g(i,'sponsorshipWithdrawnDate')}));
   return {id:t+n,title:g(b,':scope > title'),introduced:g(b,':scope > introducedDate'),updated:g(b,':scope > updateDate'),latest:{date:g(b,':scope > latestAction > actionDate'),text:g(b,':scope > latestAction > text')},committees:[...b.querySelectorAll(':scope > committees > item > name')].map(n=>n.textContent),sponsors:sp,cosponsors:co};
  }
  const L=[['hr','3069'],['s','1506'],['hr','3911'],['s','2032'],['hr','4406'],['s','2286'],['s','2073'],['hr','3995'],['s','3369'],['hr','7854']];
  const out={fetched:new Date().toISOString(),source:'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/',bills:[]}; for(const [t,n] of L) out.bills.push(await bill(t,n));
  const s=JSON.stringify(out); s.length<270000? s+' '.repeat(270000-s.length):s
}

// ---- 2. healthcare_lda.json: run in a tab open on https://lda.gov/ (Senate lobbying disclosure API, about one request per
// 3 seconds, waiting on 429). The cloud then kept, for each report, short pieces of the issue text around each match
// as healthcare_lda.json.
async function lobbying() {
  window.__m4a = {rows:{}, log:[]};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const terms=['"Medicare for All"','"single payer"','"single-payer"','"H.R. 3069"','"S. 1506"','"H.R.3069"','"S.1506"','"HR 3069"'];
  (async()=>{
   for (const t of terms) for (const y of [2025,2026]) {
    let url='https://lda.gov/api/v1/filings/?filing_specific_lobbying_issues='+encodeURIComponent(t)+'&filing_year='+y+'&page_size=25';
    while (url) {
     let r; for (let k=0;k<6;k++){ r=await fetch(url,{headers:{Accept:'application/json'}}); if(r.status!==429) break; await sleep(15000*(k+1)); }
     if(!r.ok){window.__m4a.log.push([t,y,r.status]);break;}
     const j=await r.json(); window.__m4a.log.push([t,y,j.count]);
     for (const f of j.results) {
       const rx=/medicare\s*for\s*all|single[\s-]*payer|H\.?\s?R\.?\s?3069|S\.?\s?1506/i;
       const acts=(f.lobbying_activities||[]).filter(a=>rx.test(a.description||'')).map(a=>[a.general_issue_code,(a.description||'').slice(0,1500)]);
       window.__m4a.rows[f.filing_uuid]={u:f.filing_uuid,type:f.filing_type,y:f.filing_year,p:f.filing_period,reg:f.registrant&&f.registrant.name,regid:f.registrant&&f.registrant.id,cl:f.client&&f.client.name,clid:f.client&&f.client.id,inc:f.income,exp:f.expenses,posted:f.dt_posted,acts,terms:[...new Set([...(window.__m4a.rows[f.filing_uuid]?.terms||[]),t])]};
     }
     url=j.next; await sleep(3000);
    }
   }
   window.__m4a.done=true;
  })();
  'started'
}

// ---- 2b. Seven reports whose matching words sat past the first 1,500 characters were read again, whole, the same way.
async function lobbyingRecheck() {
  const ids=["9a192528-753d-45f7-b75f-4a3492edfd0d", "d2d41f8d-4727-4f32-95ce-f09344e548a0", "0ec21133-8c61-407e-872d-dc08a2915e7d", "2c1e2648-d1da-4d3b-8f42-38a6c89632e2", "15c2ccfe-8aee-48d8-a7de-a06628474bbe", "ed91bb74-25b1-404e-a4ac-a9b346523193", "cd77f510-f0d8-416b-a11c-b304e8653c7d"];
  const rx=/medicare\s*for\s*all|single[\s-]*payer|H\.?\s?R\.?\s?3069|S\.?\s?1506/ig; const out={};
  for(const id of ids){ let r; for(let k=0;k<5;k++){ r=await fetch('/api/v1/filings/'+id+'/',{headers:{Accept:'application/json'}}); if(r.status!==429) break; await new Promise(s=>setTimeout(s,15000)); }
   const j=await r.json(); const sn=[];
   for(const a of j.lobbying_activities||[]){ const d=a.description||''; for(const m of d.matchAll(rx)) sn.push(d.slice(Math.max(0,m.index-150), m.index+m[0].length+120)); }
   out[id]=[j.client.name,j.filing_year,j.filing_period,sn.slice(0,2)]; await new Promise(s=>setTimeout(s,2500)); }
  JSON.stringify(out)
}

// ---- 3. healthcare_fec.json: run in a tab open on the FEC bulk file host
// https://cg-519a459a-0ea3-42c2-b7bc-fa1143481f74.s3-us-gov-west-1.amazonaws.com/ (where fec.gov's bulk links point).
// webk26 = PAC summaries, cm26 = committee master; each zip holds one text file, unzipped in the page.
async function fecSummaries() {
  async function unzipFirst(url){
   const buf=new Uint8Array(await (await fetch(url)).arrayBuffer());
   const dv=new DataView(buf.buffer);
   // find central directory for sizes (local header may have data descriptor)
   let eocd=buf.length-22; while(dv.getUint32(eocd,true)!==0x06054b50) eocd--;
   const cd=dv.getUint32(eocd+16,true);
   const method=dv.getUint16(cd+10,true), csize=dv.getUint32(cd+20,true), lho=dv.getUint32(cd+42,true);
   const nlen=dv.getUint16(lho+26,true), xlen=dv.getUint16(lho+28,true);
   const data=buf.subarray(lho+30+nlen+xlen, lho+30+nlen+xlen+csize);
   if(method===0) return new TextDecoder('latin1').decode(data);
   const s=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
   return new TextDecoder('latin1').decode(await new Response(s).arrayBuffer());
  }
  const wk=await unzipFirst('/bulk-downloads/2026/webk26.zip');
  const cm=await unzipFirst('/bulk-downloads/2026/cm26.zip');
  window.__wk=wk; window.__cm=cm;
  [wk.length, cm.length, wk.split('\n')[0].slice(0,300), cm.split('\n')[0].slice(0,300)]
}

// ---- 3b. pas226 = PAC gifts to candidates.
async function fecGifts() {
  async function unzipFirst(url){
   const buf=new Uint8Array(await (await fetch(url)).arrayBuffer()); const dv=new DataView(buf.buffer);
   let eocd=buf.length-22; while(dv.getUint32(eocd,true)!==0x06054b50) eocd--; const cd=dv.getUint32(eocd+16,true);
   const method=dv.getUint16(cd+10,true), csize=dv.getUint32(cd+20,true), lho=dv.getUint32(cd+42,true);
   const nlen=dv.getUint16(lho+26,true), xlen=dv.getUint16(lho+28,true); const data=buf.subarray(lho+30+nlen+xlen, lho+30+nlen+xlen+csize);
   if(method===0) return new TextDecoder('latin1').decode(data);
   return new TextDecoder('latin1').decode(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  const pas=await unzipFirst('/bulk-downloads/2026/pas226.zip'); window.__pas=pas;
  [pas.length, pas.split('\n').length, pas.split('\n')[0]]
}

// ---- 3c. Health PACs picked by words in the PAC's name and its sponsor's name; direct gifts (24K) to candidates only.
// window.__leg is the congress-legislators list (step 4). build_healthcare.py drops a few wrong matches by name.
async function fecHealthPacs() {
  const S=[
   ['unions',/SEIU|NURSES UNITED|UNION OF HEALTHCARE WORKERS|HEALTHCARE WORKERS EAST|AFSCME|NURSES ALLIANCE/],
   ['insurers',/UNITEDHEALTH|ELEVANCE|ANTHEM|CIGNA|HUMANA|CENTENE|AETNA|CVS HEALTH|BLUE CROSS|BLUECROSS|BLUE SHIELD|BLUEPAC|HEALTH INSURANCE PLANS|MOLINA|HEALTH CARE SERVICE CORP|KAISER|PHARMACEUTICAL CARE MANAGEMENT|DELTA DENTAL|INDEPENDENCE BLUE|HIGHMARK|PREMERA|REGENCE|WELLCARE|OSCAR HEALTH|ALIGNMENT HEALTH|EXPRESS SCRIPTS|OPTUM/],
   ['drugs',/PHARMACEUTICAL RESEARCH|PFIZER|MERCK|LILLY|ABBVIE|AMGEN|JOHNSON & JOHNSON|BRISTOL|GILEAD|NOVARTIS|SANOFI|ASTRAZENECA|GENENTECH|NOVO NORDISK|BIOGEN|BIOTECHNOLOGY|VERTEX|TAKEDA|REGENERON|ALNYLAM|ALEXION|BIOMARIN|OTSUKA|BAYER|GLAXO|GSK|BOEHRINGER|TEVA|VIATRIS|ASTELLAS|EISAI|DAIICHI|JAZZ PHARM|NEUROCRINE|INCYTE|ALKERMES|UCB|LUNDBECK|ACCESSIBLE MEDICINES|(?<!CARE )PHARMACEUTICALS?\b(?! CARE)/],
   ['hospitals',/HOSPITAL|HCA HEALTHCARE|TENET|HEALTH CARE ASSOCIATION|DAVITA|FRESENIUS|ASCENSION|COMMONSPIRIT|UNIVERSAL HEALTH SERVICES|COMMUNITY HEALTH SYSTEMS|LIFEPOINT|ENCOMPASS|SELECT MEDICAL|KINDRED|HOSPICE|HOME CARE|DIALYSIS/],
   ['clinicians',/MEDICAL ASSOCIATION|PHYSICIAN|SURGEON|ANESTHESIOLOG|RADIOLOG|NURSES ASSOCIATION|NURSE ANESTHET|NURSE PRACTITIONER|DENTAL ASSOCIATION|DENTIST|OPTOMETR|CHIROPRACT|PODIATR|PSYCHIATR|PSYCHOLOG|ONCOLOG|NEUROLOG|CARDIOLOG|DERMATOLOG|OPHTHALMOL|GASTROENTEROL|UROLOG|ORTHOPAED|PATHOLOG|OBSTETRIC|PEDIATRIC|EMERGENCY MEDICINE|PHARMACISTS|PHYSICAL THERAP|AUDIOLOG|AMPAC/],
   ['other',/MCKESSON|CARDINAL HEALTH|CENCORA|AMERISOURCE|ABBOTT|MEDTRONIC|GE HEALTHCARE|HEALTHCARE DISTRIBUTION|ADVANCED MEDICAL TECHNOLOGY|CLINICAL LAB|QUEST DIAGNOSTICS|LABCORP|BECTON|STRYKER|BOSTON SCIENTIFIC|SIEMENS HEALTH|BAXTER|EDWARDS LIFESCIENCES|HOLOGIC|INTUITIVE SURGICAL|ZIMMER|PHARMACY COMPOUNDING|SENIOR CARE PHARMACY|COMMUNITY PHARMACISTS/]];
  const SKIP=/OCCIDENTAL|DEMOCRATS RESHAPING|VETERINAR|AIR METHODS|PROVIDENCE ANESTHESIOLOGY ASSOCIATES/;
  const org={}; for(const l of window.__cm.split('\n')){const f=l.split('|'); if(f[0]) org[f[0]]=[f[1],f[13]||'',f[9],f[12]];}
  const pacs={};
  for(const l of window.__wk.split('\n')){const f=l.split('|'); if(!f[0]||!/[QN]/.test(f[2])) continue; const o=org[f[0]]||[f[1],'','','']; const s=(f[1]+' | '+o[1]).toUpperCase(); if(SKIP.test(s)) continue;
   let sec=null; for(const [k,rx] of S){ if(rx.test(s)){sec=k;break;} }
   // AHA, ACS cancer etc not matched remain out
   if(!sec) continue;
   pacs[f[0]]={id:f[0],n:f[1],org:o[1],sec,tp:o[3],rec:+f[5],gave:+f[22],cvg:f[26],cand:0,nc:0};}
  // FEC id -> bioguide
  const fec2b={}; for(const m of window.__leg) for(const id of (m.id.fec||[])) fec2b[id]=m.id.bioguide;
  const seen=new Map();
  for(const l of window.__pas.split('\n')){const f=l.split('|'); if(f[5]!=='24K'||!pacs[f[0]]||f[19]==='X') continue; seen.set(f[0]+'|'+f[17]+'|'+f[21], f);}
  const byMember={}; let tot=0;
  for(const f of seen.values()){ const p=pacs[f[0]], amt=+f[14]; p.cand+=amt; p.nc++; tot+=amt; const b=fec2b[f[16]]; if(!b) continue; const m=byMember[b]||(byMember[b]={t:0,s:{},p:{}}); m.t+=amt; m.s[p.sec]=(m.s[p.sec]||0)+amt; m.p[f[0]]=(m.p[f[0]]||0)+amt; }
  const ps=Object.values(pacs).sort((a,b)=>b.cand-a.cand);
  const secTot={}; ps.forEach(p=>secTot[p.sec]=(secTot[p.sec]||0)+p.cand);
  window.__out={built:new Date().toISOString(),pas_last_modified:'2026-11-29',pacs:ps,secTot,tot,byMember};
  JSON.stringify({n:ps.length,tot,secTot,members:Object.keys(byMember).length,top:ps.slice(0,12).map(p=>[p.n.slice(0,40),p.sec,p.cand,p.gave])})
}

// ---- 4. healthcare_members.json: current members of Congress.
async function members() {
  const j=await (await fetch('https://unitedstates.github.io/congress-legislators/legislators-current.json')).json();
  const s=JSON.stringify({source:'https://unitedstates.github.io/congress-legislators/legislators-current.json',fetched:new Date().toISOString().slice(0,10),members:j.map(m=>{const t=m.terms[m.terms.length-1]; return [m.id.bioguide, m.name.official_full||(m.name.first+' '+m.name.last), t.type, t.party, t.state, t.district==null?'':t.district];})}); s+' '.repeat(Math.max(0,270000-s.length))
}
