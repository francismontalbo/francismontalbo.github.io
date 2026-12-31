'use strict'
// Merge by UTC date, never by adding overlapping reports. Publish only the
// allowlisted numeric columns. Never copy CSV strings or markup to the site.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const day=86400000
function checked(value,lower=0){
  assert.ok(Number.isSafeInteger(value)&&value>=lower,'Invalid visit count')
  return value
}
function clean(row){
  const date=row.date,hits=checked(row.hits),countries={}
  assert.match(date,/^\d{4}-\d\d-\d\d$/)
  assert.equal(new Date(date).toISOString().slice(0,10),date)
  let known=0
  for(const [code,value] of Object.entries(row.countries)){
    assert.match(code,/^[A-Z]{2}$/)
    countries[code]=checked(value,1)
    known+=value
  }
  assert.ok(known<=hits,'More countries assigned than visits')
  return {date,hits,countries}
}
function merge(report,prior){
  const updated=new Date(report.updated).toISOString()
  const today=updated.slice(0,10)
  const total=checked(report.total)
  if(prior){
    assert.ok(prior.updated<=updated,'Received an older report')
    assert.ok(prior.total<=total,'Lifetime visit total regressed')
  }
  const index=new Map()
  for(const row of prior?.days||[])index.set(row.date,clean(row))
  const covered=new Set()
  for(const row of report.days){
    const next=clean(row)
    assert.ok(!covered.has(next.date)&&next.date<=today,'Inconsistent date range')
    covered.add(next.date)
    const before=index.get(next.date)
    // Never erase an observed country when the export is temporarily empty.
    if(before&&next.hits<before.hits){
      assert.notEqual(next.date,today,'Today regressed')
      continue
    }
    if(before&&next.hits===before.hits&&Object.keys(next.countries).length<Object.keys(before.countries).length)continue
    index.set(next.date,next)
  }
  assert.ok(covered.has(today),'Current UTC report missing')
  const cutoff=new Date(Date.parse(today)-29*day).toISOString().slice(0,10)
  const days=[...index.values()].filter(r=>r.date>=cutoff&&r.date<=today).sort((a,b)=>b.date.localeCompare(a.date))
  assert.ok(days.reduce((sum,d)=>sum+d.hits,0)<=total,'Daily visits exceed lifetime total')
  return {updated,total,days}
}
module.exports=merge
if(require.main===module){
  const [latest,archive]=process.argv.slice(2)
  const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
  const result=merge(read(latest),fs.existsSync(archive)?read(archive):null)
  fs.writeFileSync(archive,JSON.stringify(result)+'\n')
  console.log('Validated',result.days.length,'daily reports through',result.days[0].date)
}
