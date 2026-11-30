/**
 * describeMetadata() and listMetadata() over the Metadata API's SOAP endpoint,
 * with the access token the CLI already holds. No libraries: VS Code's extension host
 * routes Node's https through the user's proxy settings.
 */
const https = require('https');
const http = require('http');
const { URL } = require('url');
const X = require('./xml');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const MAX_QUERIES = 3; // listMetadata accepts up to three queries per call

class ApiError extends Error {
  constructor(message, code) { super(message); this.name = 'ApiError'; this.code = code || ''; }
}

function post(url, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'http:' ? http : https;
    const req = lib.request(u, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '""', 'Content-Length': Buffer.byteLength(body), 'Accept-Encoding': 'identity' }
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.setTimeout(timeoutMs || 120000, () => req.destroy(new ApiError('Salesforce didn’t answer within ' + Math.round((timeoutMs || 120000) / 1000) + ' seconds', 'TIMEOUT')));
    req.on('error', e => reject(e instanceof ApiError ? e : new ApiError('Couldn’t reach Salesforce: ' + e.message, e.code)));
    req.end(body);
  });
}

const envelope = (token, op) =>
  '<?xml version="1.0" encoding="utf-8"?>' +
  '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:met="http://soap.sforce.com/2006/04/metadata">' +
  '<soapenv:Header><met:SessionHeader><met:sessionId>' + esc(token) + '</met:sessionId></met:SessionHeader></soapenv:Header>' +
  '<soapenv:Body>' + op + '</soapenv:Body></soapenv:Envelope>';

class MetadataApi {
  /** auth: { accessToken, instanceUrl, apiVersion }; reauth(): a fresh auth when the session has expired. */
  constructor(auth, reauth, opts) {
    this.auth = auth;
    this.reauth = reauth;
    this.timeoutMs = (opts && opts.timeoutMs) || 120000;
    this.version = auth.apiVersion || '60.0';
  }

  /** A fresh login, shared by every call that is waiting for one (several run at once). */
  renew(staleToken) {
    if (this.auth.accessToken !== staleToken) return Promise.resolve(this.auth); // another call already renewed it
    if (!this.renewing) {
      this.renewing = Promise.resolve(this.reauth()).then(a => { this.auth = a; return a; }).finally(() => { this.renewing = null; });
    }
    return this.renewing;
  }

  async call(op, retried) {
    const token = this.auth.accessToken;
    const url = this.auth.instanceUrl + '/services/Soap/m/' + this.version;
    const res = await post(url, envelope(token, op), this.timeoutMs);
    const doc = X.parse(res.body);
    const fault = X.find(doc, 'Fault');
    if (fault) {
      const code = X.text(fault, 'faultcode').replace(/^.*:/, '');
      const msg = X.text(fault, 'faultstring') || code;
      if (code === 'INVALID_SESSION_ID' && this.reauth && !retried) {
        await this.renew(token);
        return this.call(op, true);
      }
      if (code === 'INVALID_SESSION_ID') throw new ApiError('Salesforce rejected the login even after the CLI refreshed it', 'SESSION_EXPIRED');
      throw new ApiError(msg, code);
    }
    if (res.status >= 400) throw new ApiError('Salesforce answered ' + res.status, 'HTTP_' + res.status);
    return doc;
  }

  /** The org's metadata types: [{ xmlName, inFolder, childXmlNames }]. */
  async describe() {
    const doc = await this.call('<met:describeMetadata><met:asOfVersion>' + esc(this.version) + '</met:asOfVersion></met:describeMetadata>');
    const result = X.find(doc, 'result');
    return X.kids(result, 'metadataObjects').map(m => ({
      xmlName: X.text(m, 'xmlName'),
      inFolder: X.text(m, 'inFolder') === 'true',
      childXmlNames: X.kids(m, 'childXmlNames').map(c => c.text.trim()).filter(Boolean)
    })).filter(t => t.xmlName);
  }

  /** queries: up to three { type, folder }. Returns FileProperties as plain objects. */
  async list(queries) {
    if (queries.length > MAX_QUERIES) throw new ApiError('listMetadata takes at most ' + MAX_QUERIES + ' queries', 'TOO_MANY');
    const q = queries.map(x => '<met:queries>' + (x.folder ? '<met:folder>' + esc(x.folder) + '</met:folder>' : '') + '<met:type>' + esc(x.type) + '</met:type></met:queries>').join('');
    const doc = await this.call('<met:listMetadata>' + q + '<met:asOfVersion>' + esc(this.version) + '</met:asOfVersion></met:listMetadata>');
    const resp = X.find(doc, 'listMetadataResponse');
    return X.kids(resp, 'result').map(r => ({
      fullName: X.text(r, 'fullName'),
      type: X.text(r, 'type'),
      fileName: X.text(r, 'fileName'),
      lastModifiedByName: X.text(r, 'lastModifiedByName'),
      lastModifiedDate: X.text(r, 'lastModifiedDate'),
      namespacePrefix: X.text(r, 'namespacePrefix'),
      manageableState: X.text(r, 'manageableState')
    }));
  }
}

module.exports = { MetadataApi, ApiError, MAX_QUERIES };
