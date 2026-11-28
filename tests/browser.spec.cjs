const { test, expect } = require('@playwright/test');
test.beforeEach(async ({page}) => {
  await page.route('https://api.mfapi.in/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/search')) return route.fulfill({json:[{schemeCode:123456,schemeName:'QA Test Fund Direct Growth'},{schemeCode:'1);alert(1)',schemeName:'Invalid'}]});
    if (url.pathname === '/mf') return route.fulfill({json:[]});
    return route.fulfill({json:{meta:{scheme_name:'QA Test Fund Direct Growth',fund_house:'QA AMC'},data:[{date:'01-11-2026',nav:'120'},{date:'01-11-2025',nav:'100'}]}});
  });
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.addInitScript(() => localStorage.setItem('returns_onboarding_v1','{"skipped":true}'));
});
test('navigation, calculation, dialogs and screenshots', async ({page}, info) => {
  const errors=[];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#heroOverview')).toBeVisible();
  await page.screenshot({path:info.outputPath('home.png'),fullPage:true});
  await page.evaluate(()=>window.setAppPage('compare','comparisonStudioSection',true));
  await expect(page.locator('#comparisonStudioSection')).toBeVisible();
  await expect(page.locator('#comparisonMatrixTable')).not.toBeEmpty();
  await page.screenshot({path:info.outputPath('compare.png'),fullPage:true});
  await page.evaluate(()=>window.setAppPage('tools','sipCalculatorSection',true));
  await expect(page.locator('#sipCalculatorSection')).toBeVisible();
  await page.evaluate(()=>{
    STATE.calc.customCagr=0;STATE.calc.mode='sip';STATE.calc.frequency='monthly';STATE.calc.monthlyAmount=1000;STATE.calc.years=1;STATE.calc.stepUpPercent=0;runCalculator();
  });
  await expect(page.locator('#calcTotalVal')).toHaveText(/12,000/);
  await page.screenshot({path:info.outputPath('calculator.png'),fullPage:true});
  await page.evaluate(()=>{STATE.calc.customCagr=null;window.openFundModal(window.MUTUAL_FUNDS[0].id)});
  await expect(page.locator('#fundDetailModal')).toHaveClass(/open/);
  await page.evaluate(()=>window.closeFundModal());
  await expect(page.locator('#fundDetailModal')).not.toHaveClass(/open/);
  await page.evaluate(()=>window.setAppPage('details','fundDetailsSection',true));
  await expect(page.locator('#detailFundSearch')).toBeVisible();
  await page.locator('#detailFundSearch').fill('Nippon');
  await page.screenshot({path:info.outputPath('details.png'),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 2)).toBeTruthy();
  expect(errors).toEqual([]);
});
test('unsafe scheme code is rejected and API failure is bounded',async ({page})=>{
  await page.goto('/');
  const result=await page.evaluate(async()=>{
    const data=await (await mfapiFetch('https://api.mfapi.in/mf/search?q=qa')).json();
    return data.map(x=>String(x.schemeCode));
  });
  expect(result).toEqual(['123456']);
  await page.route('https://api.mfapi.in/mf/999999',route=>route.fulfill({status:404,body:'Not found'}));
  expect(await page.evaluate(async()=>{try{await mfapiFetch('https://api.mfapi.in/mf/999999');return false}catch(e){return /404/.test(e.message)}})).toBeTruthy();
});

test('advanced research and XIRR interface', async ({page},info)=>{
 await page.goto('/');await page.evaluate(()=>window.setAppPage('details','fundDetailsSection',true));
 await expect(page.locator('#qualityMetrics .research-metric')).toHaveCount(6);
 await page.locator('#researchCode').fill('123456');await page.locator('#researchForm button[type=submit]').click();
 await expect(page.locator('#researchStatus')).toContainText('QA Test Fund');
 await expect(page.locator('#researchMetrics')).toContainText('Maximum drawdown');
 await page.locator('#researchFlows').fill('2023-01-01, -1000\\n2024-01-01, 1100');
 await page.locator('#researchXirrForm button').click();await expect(page.locator('#researchXirrResult')).toHaveText(/10\.0[01]%/);
 await page.screenshot({path:info.outputPath('research.png'),fullPage:true});
});
