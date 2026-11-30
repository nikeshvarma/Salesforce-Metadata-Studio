"""
Makes the README's screenshots from the real page (media/page.js and media/page.css) with made-up data:
a fictional org and generic component and people names, never anything from a real org.

    python3 tools/screenshots.py          # writes media/readme/*.png

Needs Playwright with Chromium (python -m pip install playwright && python -m playwright install chromium).
"""
import asyncio, json, os, random, time
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'media', 'readme')
THEMES = json.load(open(os.path.join(ROOT, 'test', 'page', 'themes.json')))
W, H, SCALE = 1180, 720, 2

NOW = int(time.time() * 1000)
DAY = 86400000
HOUR = 3600000

# ---------- the made-up org ----------
TYPES = [
    ('ApexClass', 'Apex class'), ('ApexTrigger', 'Apex trigger'), ('CustomField', 'Custom field'), ('LightningComponentBundle', 'Lightning web component'),
    ('Flow', 'Flow'), ('PermissionSet', 'Permission set'), ('PermissionSetGroup', 'Permission set group'), ('Layout', 'Page layout'),
    ('FlexiPage', 'Lightning page'), ('CustomObject', 'Custom object'), ('ValidationRule', 'Validation rule'), ('Report', 'Report'),
    ('EmailTemplate', 'Email template'), ('RecordType', 'Record type'), ('CustomLabel', 'Custom label'), ('StaticResource', 'Static resource'),
    ('ListView', 'List view'), ('CustomMetadata', 'Custom metadata record'), ('QuickAction', 'Quick action'), ('Dashboard', 'Dashboard'),
    ('CustomPermission', 'Custom permission'),
]
TI = {n: i for i, (n, _) in enumerate(TYPES)}
PEOPLE = ['Priya Shah', 'Alex Kim', 'Sam Lee', 'Jordan Diaz', 'Maria Lopez', 'Chris Novak', 'Integration User']
OBJECTS = ['Account', 'Contact', 'Opportunity', 'Lead', 'Case', 'Contract', 'Quote', 'Order', 'Product2', 'Campaign', 'Asset', 'Shipment__c']
NOUNS = ['Service', 'Selector', 'Handler', 'Controller', 'Helper', 'Batch', 'Scheduler', 'Queueable', 'Mapper', 'Validator', 'Builder', 'Gateway']
AREAS = ['Account', 'Billing', 'Case', 'Contract', 'Discount', 'Forecast', 'Lead', 'Order', 'Payment', 'Pricing', 'Quote', 'Renewal', 'Shipping', 'Territory']
FIELDS = ['Status', 'Tier', 'Region', 'Due_Date', 'Score', 'Priority', 'Channel', 'Segment', 'Start_Date', 'End_Date', 'Owner_Team', 'Approval_State', 'Source', 'Rating']

rng = random.Random(7)
items, seen = [], set()

def add(t, name, by=None, ago=None, ns=''):
    key = (t, name)
    if key in seen: return
    seen.add(key)
    items.append([TI[t], name, by or rng.choice(PEOPLE), NOW - (ago if ago is not None else rng.randint(20, 700) * DAY), ns, 0])

# what the screenshots search for and show changing this week
for t, n, by, ago in [
    ('ApexClass', 'InvoiceService', 'Priya Shah', 3 * HOUR), ('ApexClass', 'InvoiceServiceTest', 'Priya Shah', 3 * HOUR), ('ApexClass', 'InvoiceTriggerHandler', 'Alex Kim', 1 * DAY),
    ('ApexClass', 'InvoicePdfController', 'Sam Lee', 12 * DAY), ('ApexClass', 'InvoiceLineCalculator', 'Jordan Diaz', 40 * DAY), ('ApexClass', 'InvoiceLineCalculatorTest', 'Jordan Diaz', 40 * DAY),
    ('ApexTrigger', 'InvoiceTrigger', 'Alex Kim', 1 * DAY), ('ApexTrigger', 'InvoiceLineTrigger', 'Alex Kim', 90 * DAY),
    ('CustomField', 'Invoice__c.Status__c', 'Maria Lopez', 2 * DAY), ('CustomField', 'Invoice__c.Due_Date__c', 'Maria Lopez', 2 * DAY),
    ('CustomField', 'Invoice__c.Tax_Exemption_Certificate_Number__c', 'Maria Lopez', 5 * DAY), ('CustomField', 'Account.Last_Invoice_Date__c', 'Chris Novak', 30 * DAY),
    ('Flow', 'Invoice_Approval_Routing', 'Sam Lee', 4 * DAY), ('LightningComponentBundle', 'invoiceLineEditor', 'Jordan Diaz', 6 * HOUR),
    ('Layout', 'Invoice__c-Invoice Layout', 'Maria Lopez', 2 * DAY), ('CustomObject', 'Invoice__c', 'Maria Lopez', 2 * DAY),
    ('PermissionSet', 'Invoice_Manager', 'Chris Novak', 3 * DAY), ('ValidationRule', 'Invoice__c.Due_Date_After_Issue_Date', 'Maria Lopez', 2 * DAY),
    ('Report', 'Finance_Reports/Overdue_Invoices', 'Integration User', 8 * DAY), ('EmailTemplate', 'Billing_Templates/Invoice_Reminder', 'Sam Lee', 60 * DAY),
    ('ApexClass', 'LeadAssignmentService', 'Alex Kim', 5 * HOUR), ('Flow', 'Lead_Round_Robin_Assignment', 'Alex Kim', 7 * HOUR),
    ('PermissionSetGroup', 'Sales_Operations', 'Chris Novak', 1 * DAY), ('FlexiPage', 'Opportunity_Record_Page', 'Priya Shah', 2 * DAY),
    ('CustomField', 'Opportunity.Renewal_Type__c', 'Priya Shah', 3 * DAY), ('ApexClass', 'QuotePricingEngine', 'Sam Lee', 4 * DAY),
    ('LightningComponentBundle', 'quoteLineTable', 'Jordan Diaz', 5 * DAY), ('CustomLabel', 'Invoice_Overdue_Message', 'Maria Lopez', 6 * DAY),
    ('ApexClass', 'fflib_Application', 'Package', 300 * DAY),
    ('ApexClass', 'PermissionCheckService', 'Chris Novak', 2 * DAY), ('ApexClass', 'PermissionCheckServiceTest', 'Chris Novak', 2 * DAY),
    ('ApexClass', 'FieldPermissionAuditor', 'Sam Lee', 20 * DAY), ('PermissionSet', 'Permission_Auditor', 'Chris Novak', 20 * DAY),
    ('CustomPermission', 'Bypass_Permission_Checks', 'Chris Novak', 9 * DAY), ('CustomPermission', 'Approve_Large_Discounts', 'Priya Shah', 50 * DAY),
    ('CustomPermission', 'View_Margin', 'Priya Shah', 80 * DAY),
]:
    add(t, n, by, ago, 'acme' if n.startswith('fflib') else '')
# a managed package's invoice class, hidden by default
add('ApexClass', 'billingpkg__InvoiceSync', 'Package', 200 * DAY, 'billingpkg')
add('ApexClass', 'billingpkg__InvoiceSyncTest', 'Package', 200 * DAY, 'billingpkg')

# the rest of the org, for realistic counts
for a in AREAS:
    for n in NOUNS:
        add('ApexClass', a + n); add('ApexClass', a + n + 'Test')
for a in AREAS[:9]: add('ApexTrigger', a + 'Trigger')
for o in OBJECTS:
    for f in FIELDS: add('CustomField', o + '.' + f + '__c')
    add('Layout', o + '-' + o.replace('__c', '') + ' Layout'); add('ListView', o + '.All_' + o.replace('__c', '') + 's'); add('RecordType', o + '.Standard')
    add('ValidationRule', o + '.Required_Fields_Check'); add('FlexiPage', o.replace('__c', '') + '_Record_Page'); add('QuickAction', o.replace('__c', '') + '.New_Task')
for a in AREAS:
    add('LightningComponentBundle', a[0].lower() + a[1:] + 'Summary'); add('LightningComponentBundle', a[0].lower() + a[1:] + 'Editor')
    add('Flow', a + '_Approval'); add('Flow', a + '_Notification'); add('PermissionSet', a + '_User'); add('PermissionSet', a + '_Admin')
    add('Report', 'Sales_Reports/' + a + '_Pipeline'); add('EmailTemplate', 'Sales_Templates/' + a + '_Update'); add('CustomLabel', a + '_Error_Message')
    add('CustomMetadata', 'Integration_Setting.' + a); add('StaticResource', a + 'Icons'); add('Dashboard', 'Sales_Dashboards/' + a + '_Overview')
for g in ['Sales_Users', 'Service_Agents', 'Finance_Team', 'Partner_Users']: add('PermissionSetGroup', g)
for o in ['Invoice__c', 'Shipment__c', 'Payment__c', 'Integration_Setting__mdt']: add('CustomObject', o)

INIT = {
    'type': 'init', 'org': {'username': 'admin@acme.example.dev', 'label': 'acme-dev', 'kind': 'sandbox'},
    'types': [{'name': n, 'label': l} for n, l in TYPES], 'items': items, 'readAt': NOW - 5 * 60000, 'reading': None, 'basket': [],
    'recent': ['invoice', 'Opportunity.', 'type:flow approval', 'LeadAssignment'], 'prefs': {'hideManaged': True, 'days': 0},
    'project': {'packageDir': 'force-app'}, 'pins': ['ApexClass', 'CustomField', 'LightningComponentBundle', 'Flow', 'PermissionSet', 'Layout'], 'typeUse': {}
}


def page_html(theme):
    return ('<!doctype html><html><head><meta charset="utf-8"><style>:root{' + THEMES[theme] + '}</style>'
            '<link rel="stylesheet" href="file://' + ROOT + '/media/page.css"></head><body><div id="app" class="app"></div>'
            '<script>window.acquireVsCodeApi=()=>({postMessage:()=>{},getState:()=>null,setState:()=>{}});</script>'
            '<script src="file://' + ROOT + '/src/types.js"></script><script src="file://' + ROOT + '/src/search.js"></script>'
            '<script src="file://' + ROOT + '/media/page.js"></script></body></html>')


async def main():
    os.makedirs(OUT, exist_ok=True)
    html_file = os.path.join(OUT, '.page.html')
    made = []
    async with async_playwright() as p:
        browser = await p.chromium.launch()

        async def fresh(theme='dark'):
            pg = await browser.new_page(viewport={'width': W, 'height': H}, device_scale_factor=SCALE)
            open(html_file, 'w').write(page_html(theme))
            await pg.goto('file://' + html_file)
            await pg.evaluate('m => window.postMessage(m, "*")', INIT)
            await pg.wait_for_timeout(120)
            return pg

        async def shot(pg, name, fit=False):
            await pg.mouse.move(W - 4, 4)        # no hover left on a row
            await pg.wait_for_timeout(450)       # let the floating bar finish sliding in
            clip = None
            if fit:  # end below the last thing on the page, not at the window's bottom
                bottom = await pg.evaluate('Math.max(...[...document.querySelectorAll(".card, .empty, .frow")].map(e => e.getBoundingClientRect().bottom))')
                clip = {'x': 0, 'y': 0, 'width': W, 'height': min(H, max(360, int(bottom) + 28))}
            await pg.screenshot(path=os.path.join(OUT, name + '.png'), clip=clip)
            made.append(name)
            await pg.close()

        async def search(pg, q):
            await pg.click('#q'); await pg.keyboard.type(q); await pg.wait_for_timeout(120)

        async def tick(pg, names):
            for t in names:
                await pg.click('.r .nm[title="' + t + '"]')
            # as a person leaves it: the cursor back in the search bar, the list at the top
            await pg.focus('#q')
            await pg.evaluate('document.getElementById("list").scrollTop = 0')

        # 1 start screen, in both themes
        for theme in ['dark', 'light']:
            pg = await fresh(theme)
            await shot(pg, 'start' if theme == 'dark' else 'start-light')

        # 2 a search across types, grouped, with two ticked and the floating bar
        pg = await fresh()
        await search(pg, 'invoice')
        await tick(pg, ['InvoiceService', 'Invoice__c.Status__c'])
        await shot(pg, 'search')

        # 3 inside a type: a chip in the search bar
        pg = await fresh()
        await pg.click('.tile[data-scope="%d"]' % TI['ApexClass']); await pg.keyboard.type('invoice'); await pg.wait_for_timeout(120)
        await shot(pg, 'scope', fit=True)

        # 4 typing a type's name offers it
        pg = await fresh()
        await search(pg, 'perm')
        await shot(pg, 'suggest')

        # 5 every type in the org
        pg = await fresh()
        await search(pg, 'renewal')
        await pg.click('#moret'); await pg.wait_for_timeout(100)
        await pg.click('.ti:has(.tl:text-is("Apex trigger")) .cbx'); await pg.click('.ti:has(.tl:text-is("Apex class")) .cbx')
        await pg.screenshot(path=os.path.join(OUT, 'types.png')); made.append('types'); await pg.close()

        # 6 Review what's ticked
        pg = await fresh()
        await search(pg, 'invoice')
        await tick(pg, ['InvoiceService', 'InvoiceServiceTest', 'InvoiceTrigger', 'Invoice__c.Status__c', 'Invoice__c.Due_Date__c', 'Invoice_Approval_Routing'])
        await pg.click('[data-a="review"]')
        await shot(pg, 'review')

        # 7 the filters
        pg = await fresh()
        await search(pg, 'invoice')
        await pg.click('#filters'); await pg.wait_for_timeout(100)
        await pg.screenshot(path=os.path.join(OUT, 'filters.png')); made.append('filters'); await pg.close()

        # 8 nothing found, and why
        pg = await fresh()
        await search(pg, 'InvoiceSync')
        await shot(pg, 'empty', fit=True)

        await browser.close()
    os.remove(html_file)
    print('wrote', ', '.join(m + '.png' for m in made), 'to', os.path.relpath(OUT, ROOT))

asyncio.run(main())
