import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/config.js';
import { prepare } from '../lib/convert.js';
import { hasPdfHeader, unwrapSigned, xfaDatasets, xmlToText, embeddedFiles, xbrlToText } from '../lib/pdf.js';
import { AppError } from '../lib/util.js';
import { makePdf, makeXfaPdf, makeSignedEnvelope, FORM_XML, XBRL_XML } from './helpers.js';

const cfg = loadConfig({});

test('form data is turned into plain "section / field: value" lines: empty fields dropped, numbers tidied, entities decoded', () => {
  const t = xmlToText(FORM_XML);
  assert.match(t, /^FormMGT7 \/ strCompanyName: RAYS POWER EXPERTS PRIVATE LIMITED$/m);
  assert.match(t, /^FormMGT7 \/ totNumEquityShareIC: 45000000$/m); // 45000000.00000000 -> 45000000
  assert.match(t, /strRemark: Shares & debentures held: see list/);
  assert.doesNotMatch(t, /strEmpty/);
  assert.match(t, /numPrefShareAC: 0/);
  assert.doesNotMatch(xmlToText(FORM_XML, { dropZeros: true }), /numPrefShareAC/);
  assert.equal(xmlToText('<a><b>1.50</b><b>1.50</b><c>2.0</c></a>'), 'a / b: 1.5\na / c: 2');
});

test('the filled-in data of an e-form is found inside the PDF even though its pages only say "Please wait"', async () => {
  const pdf = await makeXfaPdf(FORM_XML);
  const xml = await xfaDatasets(pdf);
  assert.match(xml, /strCompanyName/);
  assert.equal(await xfaDatasets(await makePdf([['Just an ordinary page of text']])), null);
});

test('an e-form PDF with the "Please wait" placeholder is read from its data layer, as text, with checkable lines', async () => {
  const prep = await prepare({ kind: 'pdf', buf: await makeXfaPdf(FORM_XML), name: 'Form MGT-7.pdf' }, cfg);
  assert.equal(prep.mode, 'text');
  assert.equal(prep.via, 'form data layer');
  assert.equal(prep.windows.length, 1);
  const built = await prep.build(prep.windows[0]);
  assert.match(built.parts[0].text, /data layer of a form filed with the Registrar of Companies/);
  assert.match(built.parts[0].text, /totAmountPC: 45000000/);
});

test('a signed certified copy (.OCT.pdf) is opened and its form data is read; the file is not a PDF as it stands', async () => {
  const pdf = await makeXfaPdf(FORM_XML);
  const env = makeSignedEnvelope({ 'EFORMDATA/eforms/submissions/20151228/Form_MGT-7.pdf': pdf });
  assert.equal(hasPdfHeader(env), false);
  const inner = unwrapSigned(env);
  assert.equal(inner.length, 1);
  assert.equal(inner[0].name, 'Form_MGT-7.pdf');
  assert.ok(hasPdfHeader(inner[0].data));
  const prep = await prepare({ kind: 'pdf', buf: env, name: 'Copy of [16]_Form MGT-7-311215.OCT.pdf' }, cfg);
  assert.equal(prep.mode, 'text');
  assert.equal(prep.via, 'signed form, data layer');
  assert.match(prep.windows[0].text, /strCompanyName: RAYS POWER EXPERTS PRIVATE LIMITED/);
});

test('a signed envelope holding an ordinary PDF (no form data) is read as a normal PDF', async () => {
  const env = makeSignedEnvelope({ 'x/attachment.pdf': await makePdf([['Charge created on 22 March 2016 for Rs 5 crore in favour of IOB. '.repeat(3)]]) });
  const prep = await prepare({ kind: 'pdf', buf: env, name: 'Form CHG-1.OCT.pdf' }, cfg);
  assert.equal(prep.mode, 'pdf');
  assert.equal(prep.via, 'signed envelope');
  assert.equal(prep.pages, 1);
});

test('a file that is neither a PDF nor a signed form fails with a clear message', async () => {
  await assert.rejects(() => prepare({ kind: 'pdf', buf: Buffer.from('this is plain text, not a pdf '.repeat(20)), name: 'x.pdf' }, cfg),
    (e) => e instanceof AppError && /not a readable PDF/.test(e.message) && e.code === 'BAD_PDF');
});

test('an ordinary PDF that happens to mention Adobe Reader is not mistaken for an e-form', async () => {
  const lines = Array.from({ length: 30 }, (_, i) => `Line ${i} of a long agreement text, please wait for the Adobe Reader to open the schedule, with enough words to count as a real text layer`);
  const prep = await prepare({ kind: 'pdf', buf: await makePdf([lines]), name: 'agreement.pdf' }, cfg);
  assert.equal(prep.mode, 'pdf');
  assert.equal(prep.via, null);
});

test('XBRL financial statements become "Element [period]: value unit" lines; text blocks and empty facts are left out', () => {
  const t = xbrlToText(XBRL_XML);
  assert.match(t, /^RevenueFromOperations \[2014-04-01 to 2015-03-31\]: 1844618140 INR$/m);
  assert.match(t, /^ReservesAndSurplus \[at 2015-03-31; Seg=Parent\]: 196100866 INR$/m);
  assert.doesNotMatch(t, /TextBlock|NilFact/);
  assert.match(t, /OtherIncome .*: 0 INR/);
  assert.doesNotMatch(xbrlToText(XBRL_XML, { dropZeros: true }), /OtherIncome/);
});

test('files attached inside an e-form are found once each, and an AOC-4 style form is read through its XBRL attachment', async () => {
  const xbrl = Buffer.from(XBRL_XML);
  const pdf = await makeXfaPdf(FORM_XML, { attachments: [{ name: '9100', data: xbrl }, { name: 'FS-2014-2015.xml', data: xbrl }] });
  const emb = await embeddedFiles(pdf);
  assert.equal(emb.length, 1, 'the same content under two names is one attachment');
  assert.ok(emb[0].data.equals(xbrl));
  const prep = await prepare({ kind: 'pdf', buf: pdf, name: 'AOC-4.pdf' }, cfg);
  assert.equal(prep.mode, 'text');
  assert.match(prep.windows[0].text, /strCompanyName: RAYS POWER EXPERTS PRIVATE LIMITED/);
  assert.match(prep.windows[0].text, /--- attachment inside the form: .* ---\nRevenueFromOperations \[2014-04-01 to 2015-03-31\]: 1844618140 INR/);
});

test('a PDF attachment with text is read, one without text is reported as not read', async () => {
  const withText = await makePdf([['Shareholders list: Mr A holds 4,50,000 equity shares of Rs 10 each. '.repeat(3)]]);
  const scanned = await makePdf([['']], { blank: true });
  const pdf = await makeXfaPdf(FORM_XML, { attachments: [{ name: 'list.pdf', data: withText }, { name: 'scan.pdf', data: scanned }] });
  const prep = await prepare({ kind: 'pdf', buf: pdf, name: 'MGT-7.pdf' }, cfg);
  const text = prep.windows[0].text;
  assert.match(text, /attachment inside the form: list\.pdf ---\n\[page 1\] Shareholders list: Mr A holds 4,50,000 equity shares/);
  assert.match(text, /attachment inside the form: scan\.pdf ---\n\(this attachment is a scanned picture with no text, so it was not read\)/);
});


// ---------- version 1.2.1: PDFs with only an edit/copy lock ----------
const fixture = (name) => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

test('a PDF that only has an edit/copy lock opens without a password and is read as text, whatever its encryption', async () => {
  for (const name of ['locked-owner-rc4.pdf', 'locked-owner-aes256.pdf']) {
    const prep = await prepare({ kind: 'pdf', buf: fixture(name), name }, cfg);
    assert.equal(prep.mode, 'text', name);
    assert.match(prep.via, /edit\/copy lock/);
    assert.match(prep.fullText, /--- page 1 ---/);
    assert.match(prep.fullText, /--- page 2 ---/);
    assert.match(prep.fullText, /Total income 40058760 rupees for assessment year 2024-25/);
    assert.equal(prep.windows.length, 1);
  }
});

test('a PDF that really asks for a password to open is still refused, and says so', async () => {
  await assert.rejects(prepare({ kind: 'pdf', buf: fixture('locked-password.pdf'), name: 'x.pdf' }, cfg), (e) => e instanceof AppError && e.code === 'ENCRYPTED' && /password-protected/.test(e.message));
});
