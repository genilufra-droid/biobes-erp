/**
 * test-fiscal-suite.cjs
 * Comprehensive test suite verifying Albanian DPT Fiscalization Suite
 * and exact parity with GULIT SHPK.pdf official fiscal format.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const vm = require('vm');

console.log('Testing Enhanced Fiscal Suite (DPT Box + easyPOS)...');

const htmlPath = path.join(__dirname, '../index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

const dom = {
  window: {},
  document: { getElementById: () => null, querySelectorAll: () => [] },
  navigator: {},
  sessionStorage: { getItem: () => null, setItem: () => {} },
  localStorage: { getItem: () => null, setItem: () => {} }
};
dom.window = dom;
const ctx = vm.createContext(dom);

const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
for (let s of scriptMatches) {
  try { vm.runInContext(s[1], ctx); } catch(e) {}
}

// 1. Verify functions exist
assert.strictEqual(typeof ctx.renderUnifiedDptInvoiceHtml, 'function', 'renderUnifiedDptInvoiceHtml must be defined');
assert.strictEqual(typeof ctx.renderEasyPosInvoiceHtml, 'function', 'renderEasyPosInvoiceHtml must be defined');
assert.strictEqual(typeof ctx.renderGoodsTransportNoteHtml, 'function', 'renderGoodsTransportNoteHtml must be defined');
assert.strictEqual(typeof ctx.formatFiscalInvoiceNumber, 'function', 'formatFiscalInvoiceNumber must be defined');
assert.strictEqual(typeof ctx.formatFiscalDate, 'function', 'formatFiscalDate must be defined');
console.log('✓ All fiscalization rendering functions exist');

// Mock data
ctx.state = {
  company: {
    name: 'Biobes shpk',
    nipt: 'L43904401I',
    address: 'Komuna Gradishte, fshati Sopes, lagjja e vjeter,nr 53 ne qender'
  },
  settings: {
    fiscal: {
      nipt: 'L43904401I',
      businessUnitCode: 'ks201hu275',
      tcrCode: 'ks201hu275',
      operatorCode: 'zb495nf902'
    }
  },
  customers: [{ id: 'CUST-001', code: 'K001', name: 'Bio Herbal Export GmbH', vat: 'DE328194019' }],
  suppliers: [{ id: 'SUP-001', code: 'S001', name: 'Gulit shpk', nipt: 'K11326004A', address: 'Autostrada Tirane - Durres, Km 5, Kashar, Albania' }],
  products: [
    { id: 'P001', code: 'SH-01', name: 'Thase letre', unit: 'Copë' },
    { id: 'P002', code: 'SH-02', name: 'Thase pp', unit: 'Copë' }
  ]
};

// 2. Test Sales Invoice in DPT Box Format (GULIT SHPK.pdf parity)
const saleDoc = {
  id: 'FS-2026-0042',
  invoiceNumber: '1297',
  date: '2026-12-16',
  fiscalDateTime: '2026-12-16T09:49:42',
  customer: 'CUST-001',
  customerName: 'Biobes shpk',
  customerVat: 'L43904401I',
  vat: 20,
  subtotal: 367700,
  vatAmount: 73540,
  total: 441240,
  currency: 'ALL',
  fiscalIIC: 'F556C7B03DEE1C96AB306604C6E25675',
  fiscalFIC: 'b1ef1d48-b5e5-4444-8596-04ac0cac7405',
  lines: [
    { product: 'P001', net: 4320, price: 47.50, discount: 0, vat: 20 },
    { product: 'P002', net: 19500, price: 8.33, discount: 0, vat: 20 }
  ]
};

const dptHtml = ctx.renderUnifiedDptInvoiceHtml(saleDoc, false, true);
assert.ok(dptHtml.includes('FATURË'), 'DPT must include FATURË title');
assert.ok(dptHtml.includes('Numri i sigurisë së lëshuesit të faturës (NSLF):'), 'Must include NSLF label');
assert.ok(dptHtml.includes(saleDoc.fiscalIIC), 'Must include NSLF value');
assert.ok(dptHtml.includes('Numri identifikues të veçantë të faturës (NIVF):'), 'Must include NIVF label');
assert.ok(dptHtml.includes(saleDoc.fiscalFIC), 'Must include NIVF value');
assert.ok(dptHtml.includes('Shpërndarja e TVSH-së'), 'Must include TVSH breakdown table');
assert.ok(dptHtml.includes('Totali per tu paguar (LEK)'), 'Must include Totali per tu paguar');
assert.ok(dptHtml.includes(ctx.fmt2(441240)), 'Must display exact total');
assert.ok(dptHtml.includes('Mënyrën e pagesës:'), 'Must include Mënyrën e pagesës table');
assert.ok(dptHtml.includes('unifiedQrBox_FS-2026-0042'), 'Must include QR container');
console.log('✓ DPT CIS Box Format (GULIT SHPK.pdf parity) verified successfully');

// 3. Test Sales Invoice in easyPOS Format (Foto 1 parity)
const epHtml = ctx.renderEasyPosInvoiceHtml(saleDoc, false, true);
assert.ok(epHtml.includes('Faturë Tatimore'), 'easyPOS must include Faturë Tatimore');
assert.ok(epHtml.includes('BIOBES'), 'easyPOS must include BIOBES header');
assert.ok(epHtml.includes('DETAJE'), 'easyPOS must include DETAJE section');
assert.ok(epHtml.includes('Artikujt'), 'easyPOS must include Artikujt table');
assert.ok(epHtml.includes('TVSH'), 'easyPOS must include TVSH section');
assert.ok(epHtml.includes('Pagesa'), 'easyPOS must include Pagesa section');
assert.ok(epHtml.includes('SHITËSI (Emër, Mbiemër, Firmë)'), 'easyPOS must include Signatures section');
assert.ok(epHtml.includes('epQrBox_FS-2026-0042'), 'easyPOS must include epQrBox_ container');
console.log('✓ easyPOS Format (Foto 1 parity) verified successfully');

// 4. Test Purchase Invoice in DPT Format
const purDoc = {
  id: 'FB-2026-0001',
  supplierInvoiceNo: '1297',
  date: '2026-12-16',
  fiscalDateTime: '2026-12-16T09:49:42',
  supplier: 'SUP-001',
  supplierName: 'Gulit shpk',
  product: 'P001',
  billable: 4320,
  physical: 4320,
  price: 47.50,
  discount: 0,
  vat: 20,
  subtotal: 205200,
  vatAmount: 41040,
  total: 246240,
  currency: 'ALL',
  fiscalIIC: 'F556C7B03DEE1C96AB306604C6E25675',
  fiscalFIC: 'b1ef1d48-b5e5-4444-8596-04ac0cac7405'
};

const purDptHtml = ctx.renderUnifiedDptInvoiceHtml(purDoc, true, true);
assert.ok(purDptHtml.includes('FATURË'), 'Purchase fiscal invoice title must be FATURË');
assert.ok(purDptHtml.includes('Biobes shpk'), 'Buyer must be BioBes');
assert.ok(purDptHtml.includes('L43904401I'), 'Buyer TIN must be L43904401I');
assert.ok(purDptHtml.includes('Gulit shpk'), 'Seller must be Gulit shpk');
assert.ok(purDptHtml.includes('Totali per tu paguar (LEK)'), 'Must include Totali per tu paguar');
assert.ok(purDptHtml.includes(ctx.fmt2(246240)), 'Must include total');
console.log('✓ Purchase Invoicing DPT format verified successfully');

// 5. Test Clean PDF output without non-fiscal or internal marks
const cleanPdfHtml = ctx.renderUnifiedDptInvoiceHtml(saleDoc, false, true);
assert.ok(!cleanPdfHtml.includes('JO-FISKALE'), 'Must NOT have JO-FISKALE marks');
assert.ok(!cleanPdfHtml.includes('VETËFATURIM'), 'Must NOT have VETËFATURIM badges in title');
assert.ok(!cleanPdfHtml.includes('DOKUMENT I BRENDSHËM'), 'Must NOT have internal document markings');
console.log('✓ Clean PDF Output (without badges, vetefaturim or jo-fiskale marks) verified successfully');

console.log('\nALL FISCAL SUITE TESTS PASSED WITH 100% SUCCESS!');
