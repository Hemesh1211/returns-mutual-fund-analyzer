const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const context = vm.createContext({});
for(const path of ["js/finance.js","js/format.js","js/research.js"]) vm.runInContext(fs.readFileSync(path,"utf8"),context);
const f=context;
test("zero, negative and positive projections", () => {
  assert.equal(f.projectInvestment({rate:0,years:2,amount:1000}).corpus,24000);
  assert.equal(f.projectInvestment({rate:0,years:2,amount:1000,stepUp:10}).corpus,25200);
  assert.equal(f.projectInvestment({rate:-10,years:2,amount:1000,mode:"lumpsum"}).corpus,810);
  assert.ok(Math.abs(f.projectInvestment({rate:10,years:2,amount:1000,mode:"lumpsum"}).corpus-1210)<1e-8);
  assert.equal(f.projectInvestment({rate:-100,years:1,amount:1000}).corpus,0);
  assert.equal(f.computeWealthSeries(0,2,"sip")[2],240000);
  for (const rate of [null,NaN,-101]) assert.equal(f.projectInvestment({rate,years:1,amount:1000}),null);
  assert.equal(f.projectInvestment({rate:5,years:1,amount:0}),null);
});
test("NAV dates and missing horizons", () => {
  assert.equal(f.parseAmfiDateString("31-02-2025"),null);
  assert.ok(f.parseAmfiDateString("29-02-2024"));
  const history=[{date:"01-01-2026",nav:"100"},{date:"01-01-2025",nav:"90"}];
  assert.equal(f.computeCagrFromNavHistory(history,5),null);
  assert.equal(f.computeCagrFromNavHistory(history,1),11.1);
});
test("HTML escaping",()=>assert.equal(f.escapeHtml("<img>"),"&lt;img&gt;"));
test("catalog IDs and scheme codes are unique",()=>{
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync("data.js","utf8"),context);
  const funds=context.window.MUTUAL_FUNDS;
  assert.ok(funds.length>0);
  for(const key of ["id","amfiCode"]){
    const values=funds.map(f=>f[key]).filter(v=>v!=null&&v!=="").map(String);
    assert.equal(new Set(values).size,values.length,key);
  }
});

test("normalize NAV history and reject invalid rows",()=>{
 const rows=f.normalizedNavHistory([{date:"01-01-2024",nav:"100"},{date:"02-01-2024",nav:"120"},{date:"02-01-2024",nav:"999"},{date:"31-02-2024",nav:"100"},{date:"03-01-2024",nav:"0"},{date:"01-01-2099",nav:"100"}]);
 assert.equal(rows.length,2);assert.equal(rows[0].nav,"120");
 assert.match(f.navFreshness({nav:100,navDate:"01-01-2024"},new Date("2024-01-10T00:00:00Z")),/Stale/);
});
test("research drawdown and return",()=>{
 const stats=f.researchStats([{date:"01-01-2024",nav:"100"},{date:"01-02-2024",nav:"120"},{date:"01-03-2024",nav:"90"}]);
 assert.ok(Math.abs(stats.drawdown+25)<1e-8);assert.ok(Math.abs(stats.absolute+10)<1e-8);
 assert.equal(stats.volatility,null);assert.equal(stats.cagr,null);
});
test("XIRR conventional cash flows",()=>{
 assert.ok(Math.abs(f.researchXirr([{date:"2023-01-01",amount:-1000},{date:"2024-01-01",amount:1100}])-10)<0.05);
 assert.equal(f.researchXirr([{date:"2023-01-01",amount:1000},{date:"2024-01-01",amount:1100}]),null);
});
