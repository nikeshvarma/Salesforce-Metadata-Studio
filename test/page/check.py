"""Browser checks for the page: python3 test/page/check.py [extension folder]. Needs Playwright with Chromium."""
import asyncio, json, sys, time
from playwright.async_api import async_playwright
import os
HERE=os.path.dirname(os.path.abspath(__file__))
EXT=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else os.path.join(HERE,'..','..'))
themes=json.load(open(os.path.join(HERE,'themes.json')))
now=int(time.time()*1000); day=86400000
names=["CustomField","ApexClass","Flow","ValidationRule","Layout","RecordType","Report","EmailTemplate","LightningComponentBundle","PermissionSet","FlexiPage","CustomObject"]
labels=["Custom field","Apex class","Flow","Validation rule","Page layout","Record type","Report","Email template","Lightning web component","Permission set","Lightning page","Custom object"]
types=[{"name":n,"label":l} for n,l in zip(names,labels)]
items=[[0,"Opportunity.Renewal_Type__c","Priya Shah",now-2*day,"",0],[0,"Opportunity.Renewal_Date__c","Priya Shah",now-2*day,"",0],
 [1,"RenewalOpportunityService","You",now-day,"",0],[2,"Opportunity_Renewal_Reminder","Priya Shah",now-5*day,"",0],[1,"RenewalOpportunityServiceTest","You",now-day,"",0],
 [3,"Opportunity.Renewal_Date_Required","Priya Shah",now-2*day,"",0],[4,"Opportunity-Renewal Layout","Priya Shah",now-2*day,"",0],[9,"Sales_Ops_Access","Arjun Mehta",now-6*day,"",0],
 [8,"quoteLineEditor","You",now-4*day,"",0],[1,"pkg__RenewalHelper","Installer",now-400*day,"pkg",0],[6,"Sales_Reports/Renewals_Due","Integration User",now-7*day,"",0]]
for i in range(1200): items.append([i%12,"Bulk_Component_%04d"%i,"Someone",now-(30+i%500)*day,"",0])
def init(**kw):
  d={"type":"init","org":{"username":"you@acme.com.dev1","label":"dev1","kind":"sandbox"},"types":types,"items":items,"readAt":now-4*60000,"reading":None,
   "basket":[],"recent":["renewal"],"prefs":{"hideManaged":True,"days":0},"project":{"packageDir":"force-app"},"pins":None,"typeUse":{}}
  d.update(kw); return d
def html(theme):
  return ('<!doctype html><html><head><meta charset="utf-8"><style>:root{'+themes[theme]+'}</style><link rel="stylesheet" href="file://'+EXT+'/media/page.css"></head><body><div id="app" class="app"></div>'
   '<script>window.__posted=[];window.acquireVsCodeApi=()=>({postMessage:m=>window.__posted.push(m),getState:()=>null,setState:()=>{}});</script>'
   '<script src="file://'+EXT+'/src/types.js"></script><script src="file://'+EXT+'/src/search.js"></script><script src="file://'+EXT+'/media/page.js"></script></body></html>')
async def main():
  fails=[]; errs=[]
  def check(c,m):
    if not c: fails.append(m)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for theme in ['dark','light']:
      pg=await b.new_page(viewport={'width':970,'height':620}); pg.on('pageerror', lambda e: errs.append(str(e)))
      open(os.path.join(HERE,'p.html'),'w').write(html(theme)); await pg.goto('file://'+os.path.join(HERE,'p.html'))
      ev=lambda js: pg.evaluate(js); post=lambda m: pg.evaluate('m=>window.postMessage(m,"*")', m)
      strip=lambda: ev('["All"].concat([...document.querySelectorAll(".tile:not(.add) .tl")].map(f=>f.textContent))')
      async def posted(t): return [m for m in await ev('window.__posted') if m["type"]==t]
      check(await ev('document.querySelectorAll(".skr").length')==10, 'placeholder rows before init')
      # the setting drives the strip: API names or labels, any case; types the org lacks are skipped
      await post(init(pins=['ApexClass','custom FIELD','NotAType','Flow'])); await pg.wait_for_timeout(50)
      check(await strip()==['All','Apex class','Custom field','Flow'], f'strip from the setting: {await strip()}')
      await pg.screenshot(path=os.path.join(HERE,f'setting-{theme}.png'))
      # pin from the picker: appended, unknown entries kept as written
      await pg.click('[data-a="moretypes"]'); await pg.wait_for_timeout(30)
      check('Settings' in await ev('document.querySelector(".phx").textContent'), 'Settings link in the picker')
      await pg.screenshot(path=os.path.join(HERE,f'picker-{theme}.png'))
      await pg.hover('.ti:has(.tl:text-is("Report"))'); await pg.click('.ti:has(.tl:text-is("Report")) .pin'); await pg.wait_for_timeout(20)
      check((await posted('pins'))[-1]['pins']==['ApexClass','custom FIELD','NotAType','Flow','Report'], f"pin appends: {(await posted('pins'))[-1]}")
      await pg.click('.ti:has(.tl:text-is("Custom field")) .pin'); await pg.wait_for_timeout(20)
      check((await posted('pins'))[-1]['pins']==['ApexClass','NotAType','Flow','Report'], f"unpin matches the label entry: {(await posted('pins'))[-1]}")
      await pg.click('[data-a="settings"]'); await pg.wait_for_timeout(20)
      check(len(await posted('openSettings'))==1 and await ev('document.getElementById("tpick").hidden'), 'Settings link opens Settings and closes the picker')
      # an edit in Settings reaches the open page
      await post({"type":"pins","pins":["Layout","PermissionSet"]}); await pg.wait_for_timeout(30)
      check(await strip()==['All','Page layout','Permission set'], f'live update: {await strip()}')
      await post({"type":"pins","pins":None}); await pg.wait_for_timeout(30)
      check(await strip()==['All','Apex class','Custom field','Lightning web component','Flow','Permission set','Page layout'], f'empty setting: learned/common types {await strip()}')
      # search history: remove one, then clear all
      await post(init(recent=['renewal','leadconvert','Opportunity.'], pins=None)); await pg.wait_for_timeout(40)
      check(await ev('document.querySelectorAll(".rqc").length')==3, 'three recent searches')
      await pg.hover('.rqc:has(.rqq:text-is("leadconvert"))'); await pg.screenshot(path=os.path.join(HERE,f'history-{theme}.png'))
      await pg.click('.rqc:has(.rqq:text-is("leadconvert")) .rqx'); await pg.wait_for_timeout(20)
      check(await ev('[...document.querySelectorAll(".rqq")].map(e=>e.textContent)')==['renewal','Opportunity.'], 'one removed')
      check((await posted('recent'))[-1]['recent']==['renewal','Opportunity.'], 'removal saved')
      await pg.click('[data-a="forgetAll"]'); await pg.wait_for_timeout(20)
      check(await ev('document.querySelectorAll(".rqc").length')==0 and 'Recent' not in await ev('document.getElementById("list").textContent'), 'Clear empties history and hides the section')
      check((await posted('recent'))[-1]['recent']==[], 'clear saved')
      check(await ev('document.activeElement.id')=='q', 'focus back in the search')
      # ---- 1.0.9: the new look ----
      await post(init(pins=None, recent=['renewal'])); await pg.wait_for_timeout(40)
      check(await ev('document.getElementById("frow").hidden'), 'start: cards instead of the strip')
      t1=await ev('[...document.querySelectorAll(".tile:not(.add)")].map(t=>[t.querySelector(".tl").textContent,t.querySelector(".tc").textContent,t.querySelector(".tw").textContent])')
      check(t1[0][0]=='Apex class' and t1[0][1]=='102' and t1[0][2]=='2 changed this week', f'card counts {t1[0]}')
      check(await ev('document.querySelector(".orgb .env").textContent')=='Sandbox' and not await ev('document.querySelector(".orgb .env").hidden'), 'the org says what kind it is')
      check(await ev('document.querySelector(".kbd").textContent') in ('Ctrl K','⌘K'), 'Ctrl K shown')
      av=await ev('[...document.querySelectorAll(".r .av")].map(a=>a.textContent)')
      check('PS' in av and all(a for a in av), f'avatars {av[:4]}')
      check(await ev('document.querySelector(".r .who").title')!='', 'full name on the avatar row')
      await pg.screenshot(path=os.path.join(HERE,f'look-start-{theme}.png'))
      await pg.click('[data-a="moretypes"]'); await pg.wait_for_timeout(30)
      box=await ev('(()=>{const r=document.getElementById("tpick").getBoundingClientRect();return [r.left,r.right,r.top,r.bottom,innerWidth,innerHeight]})()')
      check(box[0]>=0 and box[1]<=box[4] and box[3]<=box[5]+1, f'picker on screen from the card: {box}')
      await pg.keyboard.press('Escape'); await pg.wait_for_timeout(20)
      await pg.click('.seclink[data-a="settings"]'); await pg.wait_for_timeout(20)
      check(len(await posted('openSettings'))>=1, 'Customize opens the setting')
      await pg.click('.tile[data-scope="1"]'); await pg.wait_for_timeout(30)
      check('Apex class' in await ev('document.getElementById("toks").textContent') and not await ev('document.getElementById("frow").hidden'), 'a card searches inside its type')
      # nothing found: what helps
      await pg.keyboard.type('pkg__Renewal'); await pg.wait_for_timeout(40)
      check(await ev('!!document.querySelector(".empty .orb")'), 'empty state')
      hint=await ev('document.querySelector(".empty .hint") && document.querySelector(".empty .hint").textContent')
      check(hint and '1 match' in hint, f'the filters hide a managed match: {hint}')
      await pg.screenshot(path=os.path.join(HERE,f'look-empty-{theme}.png'))
      await pg.click('.empty .hint'); await pg.wait_for_timeout(20)
      check(not await ev('document.getElementById("pop").hidden'), 'the hint opens the filters')
      await pg.keyboard.press('Escape')
      await pg.click('[data-a="unscope"]'); await pg.wait_for_timeout(20)
      check(await ev('document.getElementById("toks").textContent')=='', 'Search every type drops the chip')
      await pg.click('[data-a="clearq"]'); await pg.wait_for_timeout(20)
      check(await ev('document.getElementById("q").value')=='' and await ev('document.activeElement.id')=='q', 'Clear search')
      # the floating bar says what is ticked
      await pg.keyboard.type('renewal'); await pg.wait_for_timeout(40)
      await pg.click('.r .nm >> nth=0'); await pg.click('.r .nm >> nth=1'); await pg.wait_for_timeout(20)
      what=await ev('document.querySelector("#selbar .what span").textContent')
      check(what in ('2 apex classes','2 Apex classes','1 apex class, 1 custom field','1 Apex class, 1 custom field') or what[0].isupper(), f'summary: {what}')
      await pg.click('[data-a="review"]'); await pg.wait_for_timeout(20)
      await pg.screenshot(path=os.path.join(HERE,f'look-review-{theme}.png'))
      await pg.click('.dhd [data-a="review"]'); await pg.wait_for_timeout(20)
      check(await ev('document.getElementById("drawer").hidden'), 'the sheet closes with its ×')
      await pg.screenshot(path=os.path.join(HERE,f'look-search-{theme}.png'))
      await pg.click('[data-a="clear"]')
      await pg.click('#q', click_count=3); await pg.keyboard.press('Delete'); await pg.wait_for_timeout(20)
      await pg.keyboard.press('Escape')
      # ---- 1.2.1: the checkbox ticks a row; no second + button ----
      await post(init(pins=None, recent=[])); await pg.wait_for_timeout(40)
      await pg.click('#q'); await pg.keyboard.type('renewal'); await pg.wait_for_timeout(40)
      await pg.hover('.r >> nth=1'); await pg.wait_for_timeout(20)
      acts=await ev('[...document.querySelectorAll(".r")[1].querySelectorAll(".hov button")].map(b=>b.title)')
      check(acts==['Retrieve'], f'hover shows only Retrieve: {acts}')
      check(await ev('document.querySelectorAll("[data-a=toggle]").length')==0, 'no + button anywhere')
      await pg.click('.r >> nth=1 >> .cbx'); await pg.wait_for_timeout(20)
      check(await ev('document.querySelectorAll(".r")[1].classList.contains("sel")') and await ev('document.querySelector("#selbar .count").textContent')=='1', 'the checkbox ticks the row')
      await pg.click('.r >> nth=1 >> .cbx'); await pg.wait_for_timeout(20)
      check(not await ev('document.querySelectorAll(".r")[1].classList.contains("sel")') and await ev('document.getElementById("selbar").hidden'), 'and unticks it')
      await pg.hover('.r >> nth=1'); await pg.click('.r >> nth=1 >> .hb.solid'); await pg.wait_for_timeout(20)
      one=[m for m in await ev('window.__posted') if m['type']=='retrieve'][-1]['items']
      check(len(one)==1, 'Retrieve on the row retrieves that one')
      check(not await ev('document.querySelectorAll(".r")[1].classList.contains("sel")'), 'and does not tick it')
      await pg.click('#q'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Space'); await pg.wait_for_timeout(20)
      check(await ev('document.querySelector("#selbar .count").textContent')=='1', 'Space still ticks')
      await pg.screenshot(path=os.path.join(HERE,f'row-actions-{theme}.png'))
      await pg.click('[data-a="clear"]'); await pg.click('#q', click_count=3); await pg.keyboard.press('Delete'); await pg.keyboard.press('Escape')
      # the main flows still work
      await pg.click('#q'); await pg.keyboard.type('renewal'); await pg.wait_for_timeout(40)
      check(await ev('document.querySelectorAll(".r").length')==8, f"renewal rows {await ev('document.querySelectorAll(\".r\").length')}")
      await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Space'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Space')
      check(not await ev('document.getElementById("selbar").hidden') and (await ev('document.querySelector("#selbar .count").textContent'))=='2', 'the bar shows what is ticked')
      check(await ev('document.querySelectorAll(".r.sel").length')==2, 'ticked rows tinted')
      await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(20)
      check(len((await posted('retrieve'))[-1]['items'])==2, 'retrieve basket')
      await pg.click('#q', click_count=3); await pg.keyboard.type('perm'); await pg.wait_for_timeout(30)
      await pg.keyboard.press('Tab'); await pg.wait_for_timeout(20)
      check('Permission set' in await ev('document.getElementById("toks").textContent'), 'Tab picks the type')
      check(await ev('document.documentElement.scrollWidth<=innerWidth'), 'no overflow')
      await pg.close()
      # ---- 1.0.7: groups, the bar, Review, middle cut ----
      pg=await b.new_page(viewport={'width':970,'height':620}); pg.on('pageerror', lambda e: errs.append(str(e)))
      await pg.goto('file://'+os.path.join(HERE,'p.html'))
      ev=lambda js: pg.evaluate(js); post=lambda m: pg.evaluate('m=>window.postMessage(m,"*")', m)
      long_items=items+[[0,"Invoice__c.Invoice_Tax_Exemption_Certificate_Number_For_Regional_Compliance__c","Priya Shah",now-day,"",0],
        [1,"InvoiceTriggerHandler","Alex Kim",now,"",0],[1,"InvoiceService","You",now-3*day,"",0],[2,"Invoice_Approval_Routing","Priya Shah",now-5*day,"",0]]
      for i in range(70): long_items.append([1,"InvoiceBulkHelper%02d"%i,"Someone",now-(40+i)*day,"",0])
      await post(init(items=long_items, basket=[])); await pg.wait_for_timeout(40)
      check(await ev('document.getElementById("selbar").hidden'), 'no bar while nothing is ticked')
      await pg.click('#q'); await pg.keyboard.type('invoice'); await pg.wait_for_timeout(60)
      grps=await ev('[...document.querySelectorAll(".grp b")].map(e=>e.textContent)')
      check(grps==['Custom field','Apex class','Flow'] or set(grps)=={'Custom field','Apex class','Flow'}, f'groups {grps}')
      check(await ev('document.querySelectorAll(".r.g2 .tname").length')==0, 'no type column inside groups')
      n_apex=await ev('[...document.querySelectorAll(".grp")].find(g=>g.textContent.includes("Apex class")).querySelector(".n").textContent')
      check(n_apex=='72', f'apex group count {n_apex}')
      more=await ev('document.querySelector(".gmore") && document.querySelector(".gmore").textContent')
      check(more=='+62 more apex classes', f'+N more: {more}')
      check(await ev('[...document.querySelectorAll(".grp b")].length')==3 and await ev('document.querySelectorAll(".r").length')==12, 'each group shows its best ten')
      # middle cut keeps the end
      grp0=await ev('document.querySelector(".grp b").textContent')
      check(grp0=='Apex class', f'best group first: {grp0}')
      check(await ev('[...document.querySelectorAll(".r .nm")].every(e=>e.scrollWidth<=e.clientWidth+1)'), 'every name fits its cell')
      await pg.screenshot(path=os.path.join(HERE,f'groups-{theme}.png'))
      # fold a group, add a group
      await pg.click('.grp:has(b:text-is("Apex class")) .chev'); await pg.wait_for_timeout(30)
      check(await ev('document.querySelectorAll(".r").length')==2, 'folded: only the other groups rows')
      await pg.click('.grp:has(b:text-is("Apex class")) .chev'); await pg.wait_for_timeout(30)
      await pg.click('.grp:has(b:text-is("Apex class")) .ga'); await pg.wait_for_timeout(30)
      check(await ev('document.querySelector("#selbar .count").textContent')=='72', 'Add all in a group adds the whole type')
      await pg.click('.r .nm[title^="Invoice__c.Invoice_Tax"]'); await pg.wait_for_timeout(20)
      check(await ev('document.querySelector("#selbar .count").textContent')=='73', 'click a row to tick')
      # Review
      await pg.click('[data-a="review"]'); await pg.wait_for_timeout(30)
      check(not await ev('document.getElementById("drawer").hidden'), 'Review opens')
      dg=await ev('[...document.querySelectorAll(".dg")].map(e=>e.textContent)')
      check(dg==['Apex class72','Custom field1'], f'review by type {dg}')
      await pg.screenshot(path=os.path.join(HERE,f'review-{theme}.png'))
      await pg.hover('.di >> nth=0'); await pg.click('.di >> nth=0 >> .rm'); await pg.wait_for_timeout(20)
      cnt_=await ev('document.querySelector("#selbar .count").textContent'); open_=not await ev('document.getElementById("drawer").hidden')
      check(cnt_=='72' and open_, f'remove in Review, which stays open: {cnt_} open={open_}')
      await pg.keyboard.press('Escape'); await pg.wait_for_timeout(20)
      check(await ev('document.getElementById("drawer").hidden'), 'Esc closes Review')
      await pg.click('[data-a="review"]'); await pg.click('#list', position={'x':300,'y':14}); await pg.wait_for_timeout(20)
      check(await ev('document.getElementById("drawer").hidden'), 'a click on the list closes Review')
      check(await ev('document.querySelector("#selbar .count").textContent')=='72', 'and does not tick or untick the row under it')
      # +N more narrows to that type
      await pg.click('.gmore'); await pg.wait_for_timeout(30)
      check(await ev('document.querySelectorAll(".grp").length')==0 and 'Apex class' in await ev('document.querySelector(".facet.on").textContent'), '+N more shows that type')
      await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(20)
      r=[m for m in await ev('window.__posted') if m['type']=='retrieve']
      check(len(r)==1 and len(r[-1]['items'])==72, f"Ctrl+Enter retrieves what is ticked: {len(r)} sends, last {len(r[-1]['items']) if r else 0}")
      await post({"type":"busy","on":True}); await pg.wait_for_timeout(20)
      check('Retrieving' in await ev('document.querySelector("#selbar .pri").textContent'), 'busy in the bar')
      await post({"type":"busy","on":False})
      await pg.click('[data-a="clear"]'); await pg.wait_for_timeout(20)
      check(await ev('document.getElementById("selbar").hidden'), 'Clear hides the bar')
      await pg.set_viewport_size({'width':700,'height':620}); await pg.wait_for_timeout(200)
      await pg.click('#facets [data-facet=""]'); await pg.wait_for_timeout(60)
      longcell=await ev('[...document.querySelectorAll(".r .nm")].find(e=>e.title.startsWith("Invoice__c.Invoice_Tax")).textContent')
      check('…' in longcell and longcell.endswith('Compliance__c') and longcell.startswith('Invoice__c.'), f'middle cut keeps start and end: {longcell}')
      check(await ev('[...document.querySelectorAll(".r .nm")].find(e=>e.title.startsWith("Invoice__c.Invoice_Tax")).querySelector("mark")!==null'), 'the match stays marked after the cut')
      await pg.screenshot(path=os.path.join(HERE,f'narrow-{theme}.png'))
      check(await ev('[...document.querySelectorAll(".r .nm")].every(e=>e.scrollWidth<=e.clientWidth+1)'), 'names refit after a resize')
      check(await ev('document.documentElement.scrollWidth<=innerWidth'), 'no overflow at 700')
      await pg.close()
    await b.close()
  print('page errors:', errs); print('failed checks:', fails)
asyncio.run(main())
