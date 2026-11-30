/** A local stand-in for the Metadata API SOAP endpoint. */
const http = require('http');
const X = require('../src/xml');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fp = (type, fullName, by, date, ns) => ({ type, fullName, by: by || 'Priya Shah', date: date || '2026-11-11T10:42:00.000Z', ns: ns || '' });

function fixture() {
  return {
    describe: [
      { xmlName: 'ApexClass', inFolder: false, children: [] },
      { xmlName: 'CustomObject', inFolder: false, children: ['CustomField', 'ValidationRule', 'RecordType'] },
      { xmlName: 'Flow', inFolder: false, children: [] },
      { xmlName: 'Layout', inFolder: false, children: [] },
      { xmlName: 'BrokenType', inFolder: false, children: [] },
      { xmlName: 'Report', inFolder: true, children: [] },
      { xmlName: 'EmailTemplate', inFolder: true, children: [] },
      { xmlName: 'StandardValueSet', inFolder: false, children: [] }
    ],
    list: {
      ApexClass: [fp('ApexClass', 'RenewalOpportunityService', 'You', '2026-11-12T09:00:00.000Z'), fp('ApexClass', 'RenewalOpportunityServiceTest', 'You'), fp('ApexClass', 'pkg__Helper', 'Installer', '2025-01-01T00:00:00.000Z', 'pkg')],
      CustomObject: [fp('CustomObject', 'Opportunity'), fp('CustomObject', 'Contract')],
      CustomField: [fp('CustomField', 'Opportunity.Renewal_Type__c'), fp('CustomField', 'Opportunity.Renewal_Date__c'), fp('CustomField', 'Contract.Renewal_Term_Months__c', 'Arjun Mehta')],
      ValidationRule: [fp('ValidationRule', 'Opportunity.Renewal_Date_Required')],
      RecordType: [fp('RecordType', 'Opportunity.Renewal', 'Arjun Mehta', '2026-03-01T00:00:00.000Z')],
      Flow: [fp('Flow', 'Opportunity_Renewal_Reminder')],
      Layout: [fp('Layout', 'Opportunity-Renewal Layout'), fp('Layout', 'Account-Account %28Marketing%29 Layout')],
      ReportFolder: [fp('ReportFolder', 'Sales_Reports')],
      EmailFolder: [fp('EmailFolder', 'Sales_Templates')],
      'Report@Sales_Reports': [fp('Report', 'Sales_Reports/Renewals_Due_This_Quarter', 'Integration User')],
      'Report@unfiled$public': [fp('Report', 'unfiled$public/My_Scratch_Report', 'You')],
      'EmailTemplate@Sales_Templates': [fp('EmailTemplate', 'Sales_Templates/Renewal_Reminder')],
      'EmailTemplate@unfiled$public': []
    },
    faults: { BrokenType: 'INVALID_TYPE: Unknown type BrokenType', EmailTemplateFolder: 'INVALID_TYPE: EmailTemplateFolder' }
  };
}

function start(opts) {
  const o = Object.assign({ expireOnce: false }, opts || {});
  const data = o.fixture || fixture();
  const calls = [];
  let expired = o.expireOnce;
  const dropped = new Set();
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => {
      const doc = X.parse(body);
      const token = X.text(X.find(doc, 'SessionHeader'), 'sessionId');
      const send = (status, inner) => { res.writeHead(status, { 'Content-Type': 'text/xml' }); res.end('<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns="http://soap.sforce.com/2006/04/metadata"><soapenv:Body>' + inner + '</soapenv:Body></soapenv:Envelope>'); };
      const fault = (code, msg) => send(500, '<soapenv:Fault><faultcode>sf:' + code + '</faultcode><faultstring>' + esc(msg) + '</faultstring></soapenv:Fault>');
      if (o.accept && !o.accept(token)) { calls.push({ op: 'rejected', token }); return fault('INVALID_SESSION_ID', 'Invalid Session ID found in SessionHeader: Illegal Session'); }
      if (expired) { expired = false; calls.push({ op: 'expired', token }); return fault('INVALID_SESSION_ID', 'Invalid Session ID found in SessionHeader: Illegal Session'); }
      if (X.find(doc, 'describeMetadata')) {
        calls.push({ op: 'describe', url: req.url, token });
        return send(200, '<describeMetadataResponse><result>' + data.describe.map(d => '<metadataObjects>' + d.children.map(c => '<childXmlNames>' + c + '</childXmlNames>').join('') +
          '<directoryName>x</directoryName><inFolder>' + d.inFolder + '</inFolder><metaFile>false</metaFile><suffix>x</suffix><xmlName>' + d.xmlName + '</xmlName></metadataObjects>').join('') +
          '<organizationNamespace></organizationNamespace><partialSaveAllowed>true</partialSaveAllowed><testRequired>false</testRequired></result></describeMetadataResponse>');
      }
      const lm = X.find(doc, 'listMetadata');
      if (lm) {
        const qs = X.kids(lm, 'queries').map(q => ({ type: X.text(q, 'type'), folder: X.text(q, 'folder') }));
        calls.push({ op: 'list', queries: qs });
        // a dropped connection, once per listed type
        const drop = qs.find(q => (o.dropOnce || []).includes(q.type) && !dropped.has(q.type));
        if (drop) { dropped.add(drop.type); req.socket.destroy(); return; }
        // the login stops working after some calls (a read interrupted part way)
        if (o.dieAfter !== undefined && calls.filter(c => c.op === 'list').length > o.dieAfter) return fault('INVALID_SESSION_ID', 'Invalid Session ID found in SessionHeader: Illegal Session');
        if (qs.length > 3) return fault('INVALID_ARGUMENT', 'too many queries');
        for (const q of qs) if (data.faults[q.type]) return fault('INVALID_TYPE', data.faults[q.type]);
        let out = '';
        for (const q of qs) for (const f of data.list[q.folder ? q.type + '@' + q.folder : q.type] || []) {
          out += '<result><createdById>005</createdById><createdByName>' + esc(f.by) + '</createdByName><createdDate>' + f.date + '</createdDate><fileName>x/' + esc(f.fullName) + '</fileName><fullName>' + esc(f.fullName) +
            '</fullName><id>01p</id><lastModifiedById>005</lastModifiedById><lastModifiedByName>' + esc(f.by) + '</lastModifiedByName><lastModifiedDate>' + f.date + '</lastModifiedDate>' +
            (f.ns ? '<manageableState>installed</manageableState><namespacePrefix>' + f.ns + '</namespacePrefix>' : '<manageableState>unmanaged</manageableState>') + '<type>' + f.type + '</type></result>';
        }
        return send(200, '<listMetadataResponse>' + out + '</listMetadataResponse>');
      }
      fault('UNKNOWN', 'unknown operation');
    });
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, calls, url: 'http://127.0.0.1:' + server.address().port, close: () => new Promise(c => server.close(c)) })));
}

module.exports = { start, fixture };
