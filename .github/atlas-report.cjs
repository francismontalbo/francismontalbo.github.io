'use strict'
// Run outside the Pages document root with Playwright Core and Chrome.
// The public dashboard exports completed UTC days separately from today.
const fs=require('node:fs')
const {strict:assert}=require('node:assert')
const site='https://francismontalbo.github.io/'
const status='https://visitorbadge.io/status?path='+encodeURIComponent(site)

// Explicitly exclude world regions, historic codes and unknown locations.
const codes=('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ '+
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR '+
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP '+
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ '+
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ '+
  'TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW').split(' ')
const names=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'})
const normalize=name=>name.normalize('NFKD').toLowerCase().replace(/&/g,'and').replace(/[^a-z]/g,'')
const labels=new Map(codes.map(code=>[normalize(names.of(code)||code),code]))
for(const [code,aliases] of Object.entries({
  GB:['United Kingdom of Great Britain and Northern Ireland','UK','Great Britain'],
  US:['United States of America','USA'],AE:['UAE'],KR:['Korea, Republic of','Republic of Korea'],
  KP:["Korea, Democratic People's Republic of"],CN:["People's Republic of China"],TW:['Taiwan, Province of China'],
  CD:['Democratic Republic of the Congo','Congo, The Democratic Republic of the','DR Congo'],
  CG:['Republic of the Congo'],CI:['Ivory Coast'],CZ:['Czech Republic'],CV:['Cape Verde'],
  VN:['Viet Nam'],TR:['Turkey','Türkiye'],RU:['Russian Federation'],HK:['Hong Kong'],MO:['Macao','Macau'],
  PS:['Palestine','Palestine, State of'],SZ:['Swaziland'],MK:['Macedonia'],TZ:['Tanzania, United Republic of']
}))for(const alias of aliases)labels.set(normalize(alias),code)
function country(name){
  // Do not interpret ordinary words or "N/A" as two-letter region codes.
  if(/^[A-Z]{2}$/.test(name)&&codes.includes(name))return name
  return labels.get(normalize(name))
}
function count(text){
  assert.equal(typeof text,'string','Missing public total')
  const value=text.trim()
  assert.ok(/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value),'Unexpected count format')
  const n=Number(value.replace(/,/g,''))
  assert.ok(Number.isSafeInteger(n),'Invalid count')
  return n
}

// The provider quotes fields, including names that contain commas. Consume
// escaped quotes and embedded newlines in fields we never export as well.
function* rows(csv){
  const input=csv.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const field=/(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/y
  let row=[]
  while(field.lastIndex<input.length){
    const match=field.exec(input)
    assert.ok(match,'Invalid CSV field')
    row.push(match[1]===undefined?match[2]:match[1].replace(/""/g,'"'))
    if(match[3]!==','){
      if(row.length>1||row[0])yield row
      row=[]
    }
  }
  assert.equal(row.length,0,'Incomplete CSV record')
}
function day(date,hits,pairs){
  const countries={}
  let listed=0
  for(const [name,quantity] of pairs){
    const value=count(quantity)
    listed+=value
    const code=country(name.trim())
    if(code&&value)countries[code]=(countries[code]||0)+value
  }
  // Unclassified and omitted countries remain part of hits. Never assign
  // missing data proportionally or infer a country from the website owner.
  assert.ok(listed<=hits,'Country counts exceed daily hits')
  return {date,hits,countries}
}
function report({updated,total,today,pairs,csv}){
  const instant=new Date(updated)
  assert.equal(instant.toISOString(),updated,'Expected an ISO timestamp')
  const date=offset=>new Date(instant.getTime()-offset*86400000).toISOString().slice(0,10)
  const days=[day(date(0),count(today),pairs)]
  const complete=new Map([1,2].map(n=>[date(n),{pairs:[]}]))
  const records=rows(csv)
  assert.deepEqual(records.next().value,['date','type','name','hits'],'Unexpected CSV columns')
  for(const row of records){
    assert.equal(row.length,4,'Invalid CSV record')
    const [stamp,type,name,value]=row
    const data=complete.get(stamp)
    if(!data)continue // Longer provider history does not change the window.
    if(type==='total'){
      assert.equal(data.hits,undefined,'Duplicate daily total')
      data.hits=count(value)
    }
    if(type==='country')data.pairs.push([name,value])
  }
  for(const [stamp,{hits,pairs}] of complete){
    assert.ok(hits!==undefined,'Missing completed UTC day')
    days.push(day(stamp,hits,pairs))
  }
  const lifetime=count(total)
  assert.ok(days.reduce((n,d)=>n+d.hits,0)<=lifetime,'Recent visits exceed lifetime total')
  return {updated,total:lifetime,days}
}

async function collect(){
  const {chromium}=require('playwright-core')
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({timezoneId:'UTC',locale:'en-US'})
    const start=new Date().toISOString().slice(0,10)
    await page.goto(status,{waitUntil:'domcontentloaded'})
    const download=page.getByText('Download CSV',{exact:true}).first()
    await download.waitFor()
    assert.equal((await page.locator('h1').first().innerText()).trim(),site,'Wrong dashboard')
    // The odometer displays every digit in the DOM. Its accessible label
    // contains the actual count, even while the reels are still moving.
    const total=await page.getByText('Total Hits',{exact:true}).first()
      .locator('..').getByRole('img').getAttribute('aria-label')
    const today=await page.getByText("Today's Hits",{exact:true}).first()
      .locator('..').locator('dd').first().innerText()
    const [file]=await Promise.all([page.waitForEvent('download'),download.click()])
    const csv=fs.readFileSync(await file.path(),'utf8')
    await file.delete()
    let pairs=[]
    // The provider omits the button on days with no visits.
    if(count(today)>0){
      await page.getByText("View today's breakdown",{exact:true}).first().click()
      await page.getByText('Today so far',{exact:true}).waitFor()
      const daily=page.getByText('Total Hits',{exact:true}).nth(1).locator('..').locator('dd')
      assert.equal(count(await daily.innerText()),count(today),'Dashboard changed during export')
      const heading=page.getByText('Top Countries',{exact:true})
      await heading.waitFor()
      pairs=await heading.locator('..').locator('ol li').evaluateAll(items=>
        items.map(item=>Array.from(item.querySelectorAll('span'),el=>el.textContent.trim())))
      assert.ok(pairs.every(pair=>pair.length===2),'Unexpected country list format')
    }
    const updated=new Date().toISOString()
    assert.equal(updated.slice(0,10),start,'UTC date changed during export')
    return report({updated,total,today,pairs,csv})
  }finally{await browser.close()}
}
module.exports={collect,report,country,count}
if(require.main===module){
  const output=process.argv[2]
  if(!output)throw Error('Usage: node atlas-report.cjs OUTFILE')
  collect().then(snapshot=>{
    const temporary=output+'.'+process.pid+'.tmp'
    fs.writeFileSync(temporary,JSON.stringify(snapshot)+'\n',{flag:'wx'})
    fs.renameSync(temporary,output)
    console.log('Published country aggregates checked at '+snapshot.updated)
  }).catch(error=>{
    // Do not expose CSV rows, referrers or unfiltered page text in CI logs.
    console.error(error.code==='ERR_ASSERTION'?error.message.split('\n')[0]:'Visitor Badge export failed ('+error.name+')')
    process.exitCode=1
  })
}
