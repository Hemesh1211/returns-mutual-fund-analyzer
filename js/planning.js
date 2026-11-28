// Additional planning calculators. All results are hypothetical, before tax.
function planningResult(mode,p){
 const {amount,rate,years,inflation,withdrawal,fee,goal}=p;
 if(![amount,rate,years,inflation,withdrawal,fee,goal].every(Number.isFinite)||amount<=0||rate<=-100||years<1||years>50||!Number.isInteger(years)||inflation<0||fee<0||withdrawal<0||goal<0)return null;
 const annual=1+rate/100,monthly=annual**(1/12),inflationFactor=(1+inflation/100)**years;
 let balance=amount,paid=0;
 if(mode==="swp"||mode==="stp"){
   let target=0;
   for(let i=0;i<years*12;i++){balance*=monthly;const take=Math.min(balance,withdrawal);balance-=take;paid+=take;if(mode==="stp")target=(target+take)*(1+fee/100)**(1/12);}
   return {remaining:balance,transferred:paid,...(mode==="stp"?{destination:target}:{})};
 }
 if(mode==="inflation")return {futureCost:amount*inflationFactor,purchasingPower:amount/inflationFactor};
 if(mode==="fees"){if(rate-fee<=-100)return null;return {withoutFee:amount*annual**years,withFee:amount*(1+(rate-fee)/100)**years,impact:amount*(annual**years-(1+(rate-fee)/100)**years)};}
 if(mode==="retirement"){const annualExpense=withdrawal*12*inflationFactor;return {annualExpense,illustrativeCorpus:fee>0?annualExpense/(fee/100):null};}
 if(mode==="goal"){const needed=goal/inflationFactor;return {futureGoal:goal,presentPurchasingPower:needed,lumpSumRequired:goal/annual**years};}
 return {futureValue:amount*annual**years,realValue:amount*annual**years/inflationFactor};
}
function initPlanning(){
 const form=document.getElementById("planningForm");if(!form)return;
 form.addEventListener("submit",e=>{e.preventDefault();const p={};for(const k of ["amount","rate","years","inflation","withdrawal","fee","goal"])p[k]=Number(form.elements[k].value);const result=planningResult(form.elements.mode.value,p),out=document.getElementById("planningResults");out.replaceChildren();if(!result){out.textContent="Invalid assumptions.";return;}for(const [k,v] of Object.entries(result))out.append(researchCard(k.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase()),Number.isFinite(v)?formatIndianCompact(v):"Unavailable"));});
}
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",initPlanning);
