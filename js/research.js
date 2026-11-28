// Returns V2: historical NAV analytics and research UI.
function researchStats(rows, riskFree=6) {
  const history=normalizedNavHistory(rows).reverse();
  if(history.length<2)return null;
  const first=history[0],last=history.at(-1), day=86400000;
  const elapsed=(parseAmfiDateString(last.date)-parseAmfiDateString(first.date))/day;
  const values=history.map(x=>Number(x.nav));
  let peak=values[0],drawdown=0;
  for(const v of values){peak=Math.max(peak,v);drawdown=Math.min(drawdown,v/peak-1);}
  // Use completed calendar-month observations, not irregular daily samples.
  const months=new Map();
  for(const row of history){const iso=amfiDateToISO(row.date);months.set(iso.slice(0,7),Number(row.nav));}
  const entries=[...months.entries()]; entries.pop(); // latest month may be incomplete
  const returns=[];
  for(let i=1;i<entries.length;i++){
    const ordinal=k=>Number(k.slice(0,4))*12+Number(k.slice(5));
    if(ordinal(entries[i][0])-ordinal(entries[i-1][0])===1)returns.push(entries[i][1]/entries[i-1][1]-1);
  }
  const rf=Math.pow(1+riskFree/100,1/12)-1;
  const mean=returns.length?returns.reduce((a,b)=>a+b,0)/returns.length:0;
  const sd=returns.length>=12?Math.sqrt(returns.reduce((a,b)=>a+(b-mean)**2,0)/(returns.length-1)):null;
  const downside=returns.length>=12?Math.sqrt(returns.reduce((a,b)=>a+Math.min(0,b-rf)**2,0)/returns.length):null;
  const rolling=[];
  for(let i=12;i<entries.length;i++){
    const a=entries[i-12],b=entries[i];
    const ordinal=k=>Number(k.slice(0,4))*12+Number(k.slice(5));
    if(ordinal(b[0])-ordinal(a[0])===12)rolling.push({date:b[0],value:(b[1]/a[1]-1)*100});
  }
  return {history,first,last,elapsed,absolute:(values.at(-1)/values[0]-1)*100,
    cagr:elapsed>=365?(Math.pow(values.at(-1)/values[0],365.25/elapsed)-1)*100:null,
    drawdown:drawdown*100,volatility:sd===null?null:sd*Math.sqrt(12)*100,
    sharpe:sd>0?(mean-rf)/sd*Math.sqrt(12):null,sortino:downside>0?(mean-rf)/downside*Math.sqrt(12):null,
    sample:returns.length,rolling};
}
function researchBenchmark(fundRows,benchmarkRows,riskFree=6){
  function monthly(rows){const m=new Map();for(const row of normalizedNavHistory(rows).reverse())m.set(amfiDateToISO(row.date).slice(0,7),Number(row.nav));return m;}
  const a=monthly(fundRows),b=monthly(benchmarkRows),keys=[...a.keys()].filter(k=>b.has(k)).sort();keys.pop();
  const x=[],y=[];const ord=k=>Number(k.slice(0,4))*12+Number(k.slice(5));
  for(let i=1;i<keys.length;i++){const p=keys[i-1],q=keys[i];if(ord(q)-ord(p)!==1)continue;x.push(b.get(q)/b.get(p)-1);y.push(a.get(q)/a.get(p)-1);}
  if(x.length<12)return null;const mean=z=>z.reduce((s,v)=>s+v,0)/z.length,mx=mean(x),my=mean(y);
  const variance=x.reduce((s,v)=>s+(v-mx)**2,0);if(!variance)return null;
  const beta=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/variance,rf=Math.pow(1+riskFree/100,1/12)-1;
  return {beta,alpha:12*(my-rf-beta*(mx-rf))*100,sample:x.length};
}
function researchXirr(flows){
  if(!Array.isArray(flows)||flows.length<2)return null;
  const data=flows.map(f=>({t:Date.parse(f.date),v:Number(f.amount)})).sort((a,b)=>a.t-b.t);
  if(data.some(f=>!Number.isFinite(f.t)||!Number.isFinite(f.v))||data[0].t===data.at(-1).t)return null;
  // Only conventional cash flows: outflows followed by inflows, one sign change.
  const nonzero=data.filter(f=>f.v!==0);if(!nonzero.length||nonzero[0].v>=0||nonzero.at(-1).v<=0)return null;
  let seenPositive=false;for(const f of nonzero){if(f.v>0)seenPositive=true;else if(seenPositive)return null;}
  const npv=r=>data.reduce((s,f)=>s+f.v/Math.pow(1+r,(f.t-data[0].t)/31557600000),0);
  let lo=-0.999999,hi=1;while(npv(hi)>0&&hi<1e6)hi*=2;
  if(!(npv(lo)>0)||!(npv(hi)<0))return null;
  for(let i=0;i<100;i++){const mid=(lo+hi)/2;if(npv(mid)>0)lo=mid;else hi=mid;}
  return (lo+hi)/2*100;
}
function researchCard(label,value,note=""){
  const el=document.createElement("div");el.className="research-metric";
  const title=document.createElement("span");title.textContent=label;
  const val=document.createElement("strong");val.textContent=value;
  const sub=document.createElement("small");sub.textContent=note;
  el.append(title,val,sub);return el;
}
function renderQualityMetrics(){
  const root=document.getElementById("qualityMetrics");if(!root)return;
  const funds=(window.MUTUAL_FUNDS||[]).filter(f=>f.dataStatus!=="custom");
  const count=fn=>funds.filter(fn).length, valid=f=>Number.isFinite(f.nav)&&f.nav>0;
  root.replaceChildren(
    researchCard("Catalog schemes",funds.length.toLocaleString("en-IN"),"Local catalog and imports"),
    researchCard("NAV present",count(valid).toLocaleString("en-IN"),"May include bundled snapshots"),
    researchCard("MFAPI refreshed / cached",count(f=>valid(f)&&/^MFAPI/.test(f.navSource||"")).toLocaleString("en-IN"),"Current browser session"),
    researchCard("5Y return present",count(f=>Number.isFinite(f.returns?.y5)).toLocaleString("en-IN"),"Not all figures independently verified"),
    researchCard("NAV missing",count(f=>!valid(f)).toLocaleString("en-IN")),
    researchCard("Dated stale NAV",count(f=>navFreshness(f).startsWith("Stale")).toLocaleString("en-IN"),"More than seven calendar days")
  );
}
async function researchLoad(code){
  if(!/^\d{1,12}$/.test(code))throw Error("Enter a valid numeric AMFI scheme code.");
  const payload=await(await mfapiFetch("https://api.mfapi.in/mf/"+code)).json();
  const rows=normalizedNavHistory(payload.data);
  if(rows.length<2)throw Error("Insufficient valid NAV history.");
  return {rows,name:payload.meta?.scheme_name||"AMFI scheme "+code,code};
}
function initResearch(){
  const form=document.getElementById("researchForm");if(!form)return;
  renderQualityMetrics();
  const status=document.getElementById("researchStatus"),metrics=document.getElementById("researchMetrics"),rolling=document.getElementById("researchRolling");
  const pct=v=>Number.isFinite(v)?v.toFixed(2)+"%":"Unavailable",num=v=>Number.isFinite(v)?v.toFixed(2):"Unavailable";
  form.addEventListener("submit",async e=>{
    e.preventDefault();const button=form.querySelector("button[type=submit]");button.disabled=true;
    metrics.replaceChildren();rolling.replaceChildren();status.textContent="Retrieving and validating NAV history…";
    try{
      const code=document.getElementById("researchCode").value.trim(),rf=Number(document.getElementById("researchRiskFree").value);
      const loaded=await researchLoad(code),stats=researchStats(loaded.rows,rf);
      if(!stats)throw Error("Insufficient valid NAV history.");
      status.textContent=loaded.name+" • MFAPI • "+stats.first.date+" to "+stats.last.date+" • "+stats.history.length+" observations";
      metrics.append(researchCard("Absolute return",pct(stats.absolute),"Full available period"),researchCard("Full-period CAGR",pct(stats.cagr)),...([1,3,5,10].map(y=>researchCard(y+"Y CAGR",pct(computeCagrFromNavHistory(loaded.rows,y))))),researchCard("Maximum drawdown",pct(stats.drawdown),"Full NAV history"),researchCard("Annualized volatility",pct(stats.volatility),stats.sample+" monthly returns"),researchCard("Sharpe ratio",num(stats.sharpe),"Monthly excess returns"),researchCard("Sortino ratio",num(stats.sortino),"Monthly downside deviation"));
      const vals=stats.rolling.map(r=>r.value);
      if(vals.length){const title=document.createElement("h4");title.textContent="12-month rolling returns";rolling.append(title,researchCard("Minimum / median / maximum",pct(Math.min(...vals))+" / "+pct([...vals].sort((a,b)=>a-b)[Math.floor(vals.length/2)])+" / "+pct(Math.max(...vals)),vals.length+" windows"));
        const table=document.createElement("table");table.className="research-table";const head=table.createTHead().insertRow();for(const label of ["Window ending","Return"]){const th=document.createElement("th");th.textContent=label;head.append(th);}const body=table.createTBody();for(const row of stats.rolling.slice(-24).reverse()){const tr=body.insertRow();tr.insertCell().textContent=row.date;tr.insertCell().textContent=pct(row.value);}rolling.append(table);}
      const benchmark=document.getElementById("researchBenchmarkCode")?.value.trim();
      if(benchmark){try{const other=await researchLoad(benchmark),result=researchBenchmark(loaded.rows,other.rows,rf);metrics.append(researchCard("Beta",num(result?.beta),"Relative to "+other.name),researchCard("Annualized alpha",pct(result?.alpha),"Monthly regression estimate"));}catch(err){metrics.append(researchCard("Benchmark comparison","Unavailable",err.message));}}
      if(typeof saveNavHistory==="function")await saveNavHistory(code,loaded.name,loaded.rows);
    }catch(err){status.textContent="Research unavailable: "+err.message;}finally{button.disabled=false;}
  });
  const xform=document.getElementById("researchXirrForm");
  xform?.addEventListener("submit",e=>{e.preventDefault();const lines=document.getElementById("researchFlows").value.trim().split(/\r?\n/);const flows=lines.map(line=>{const [date,amount]=line.split(",").map(v=>v.trim());return {date,amount};});const result=researchXirr(flows);document.getElementById("researchXirrResult").textContent=result===null?"Unavailable — enter dated outflows followed by inflows.":pct(result);});
}
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",initResearch);
