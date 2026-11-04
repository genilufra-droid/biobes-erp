const fs = require('fs');
const assert = require('assert');
const vm = require('vm');

console.log('Testing Enhanced Fiscal Suite (DPT Box + easyPOS)...');

const html = fs.readFileSync('/home/user/biobes-erp/index.html', 'utf8');

// Set up mock browser environment
const dom = {
  window: {},
  document: {
    getElementById: (id) => null,
    querySelectorAll: () => []
  },
  navigator: {},
  sessionStorage: { getItem: () => null, setItem: () => {} },
  localStorage: { getItem: () => null, setItem: () => {} }
};
dom.window = dom;

// Create context
const ctx = vm.createContext(dom);

// Extract and run scripts in context
const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
for (let i = 0; i < scriptMatches.length; i++) {
  try {
    vm.runInContext(scriptMatches[i][1], ctx);
  } catch (e) {
    // some DOM/browser scripts may throw, that's normal in node mock
  }
}

// 1. Check functions exist
assert.strictEqual(typeof ctx.renderUnifiedDptInvoiceHtml, 'function', 'renderUnifiedDptInvoiceHtml must be a function');
assert.strictEqual(typeof ctx.renderEasyPosInvoiceHtml, 'function', 'renderEasyPosInvoiceHtml must be a function');
assert.strictEqual(typeof ctx.renderGoodsTransportNoteHtml, 'function', 'renderGoodsTransportNoteHtml must be a function');
assert.strictEqual(typeof ctx.formatFiscalInvoiceNumber, 'function', 'formatFiscalInvoiceNumber must be a function');
assert.strictEqual(typeof ctx.switchInvoiceLayout, 'function', 'switchInvoiceLayout must be a function');
console.log('✓ All fiscalization rendering functions exist');

// 2. Test Sales Invoice in DPT Box Format
const saleDoc = {
  id: 'FS-2026-0042',
  invoiceNumber: 'FS-2026-0042',
  date: '2026-06-18',
  fiscalDateTime: '2026-06-18T14:30:00',
  total: 450000,
  subtotal: 375000,
  vat: 20,
  vatAmount: 75000,
  customer: 'CUST-001',
  customerName: 'KRAUTER-HANDEL GMBH',
  currency: 'ALL',
  lines: [
    { product: 'P001', net: 2500, price: 150, discount: 0 }
  ]
};

const dptHtml = ctx.renderUnifiedDptInvoiceHtml(saleDoc, false, true);
assert.ok(dptHtml.includes('FATURË'), 'DPT must include FATURË title');
assert.ok(dptHtml.includes('E FISKALIZUAR NË DREJTORINË E PËRGJITHSHME TË TATIMEVE (DPT)'), 'Must include DPT badge');
assert.ok(dptHtml.includes('NSLF / IIC'), 'Must include NSLF / IIC');
assert.ok(dptHtml.includes('NIVF / FIC'), 'Must include NIVF / FIC');
assert.ok(dptHtml.includes('KODI QR ZYRTAR I DREJTORISË SË PËRGJITHSHME TË TATIMEVE'), 'Must include DPT QR note');
assert.ok(dptHtml.includes('Shpërndarja e TVSH-së'), 'Must include TVSH breakdown table');
assert.ok(dptHtml.includes('Totali per tu paguar (LEK)'), 'Must include Totali per tu paguar');
console.log('✓ DPT CIS Box Format (filename-38.pdf parity) verified successfully');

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

// 4. Test Purchase Invoice (Vetëfaturim Bujku)
const purDoc = {
  id: 'FB-2026-0001',
  supplierInvoiceNo: 'FB-2026-0001',
  date: '2026-09-24',
  fiscalDateTime: '2026-09-24T18:06:01',
  supplier: 'SUP-001',
  supplierName: 'Sokol KOLA SHKODER',
  product: 'P002',
  billable: 200,
  physical: 200,
  price: 150,
  discount: 0,
  vat: 0,
  subtotal: 30000,
  vatAmount: 0,
  total: 30000,
  currency: 'ALL'
};

const purDptHtml = ctx.renderUnifiedDptInvoiceHtml(purDoc, true, true);
assert.ok(purDptHtml.includes('Vetëfaturim nga Blerësi'), 'Purchase fiscal invoice must be categorized as Vetëfaturim nga Blerësi');
assert.ok(purDptHtml.includes('BIOBES sh.p.k.'), 'Buyer must be BioBes');
assert.ok(purDptHtml.includes('L43904401I'), 'Buyer TIN must be L43904401I');
assert.ok(purDptHtml.includes('Sokol KOLA SHKODER'), 'Seller must be the farmer');
console.log('✓ Farmer Self-Invoicing (FB) DPT format verified successfully');

// 5. Test Non-Fiscal Mode (Toggle OFF)
const nonFiscalDptHtml = ctx.renderUnifiedDptInvoiceHtml(purDoc, true, false);
assert.ok(nonFiscalDptHtml.includes('DOKUMENT I BRENDSHËM KONTABËL (JO-FISKALE)'), 'Must indicate internal accounting document');
assert.ok(!nonFiscalDptHtml.includes('Numri i sigurisë së lëshuesit'), 'Must NOT include NSLF');
assert.ok(!nonFiscalDptHtml.includes('Numri identifikues të veçantë'), 'Must NOT include NIVF');
assert.ok(!nonFiscalDptHtml.includes('unifiedQrBox_'), 'Must NOT render QR box');
console.log('✓ Non-Fiscal Mode (Toggle OFF) verified successfully');

console.log('\nALL FISCAL SUITE TESTS PASSED WITH 100% SUCCESS!');
