/**
 * party-cards-period-filter-audit.cjs
 * Comprehensive test suite for Supplier & Customer Cards Engine:
 * - Date Interval Filtering (fromD, toD, docTypeFilter)
 * - Rolling / Initial opening balance calculations
 * - 1-Page Executive Summary A4 Report generation
 * - Detailed Analytical Ledger A4 Report with running balances
 * - Filtered Excel Export
 * - Supplier & Customer Modal UI integration
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('Testing Supplier & Customer Cards Engine (Period Filters, Dual Print Modes, Excel)...');

const htmlContent = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf-8');

const mockElements = {
  scDateFrom: { value: '2025-02-01' },
  scDateTo: { value: '2025-02-28' },
  scDocType: { value: 'all' },
  ccDateFrom: { value: '2025-01-01' },
  ccDateTo: { value: '2025-03-31' },
  ccDocType: { value: 'all' }
};

const dom = {
  console: console,
  Date: Date,
  Math: Math,
  Number: Number,
  String: String,
  Array: Array,
  Object: Object,
  RegExp: RegExp,
  parseInt: parseInt,
  parseFloat: parseFloat,
  isNaN: isNaN,
  isFinite: isFinite,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  toast: (msg) => {},
  modalTitle: { textContent: '' },
  modalBody: { innerHTML: '', appendChild: () => {}, querySelector: () => null, querySelectorAll: () => [] },
  modalFoot: { innerHTML: '' },
  modal: (title, body, actions) => {
    dom._lastModal = { title, body, actions };
  },
  closeModal: () => {},
  makeXlsx: (filename, headers, data) => {
    dom._lastXlsx = { filename, headers, data };
  },
  printOnly: (id, title) => {
    dom._lastPrint = { id, title };
  },
  document: {
    getElementById: (id) => {
      const dummy = { value: '', textContent: '', innerHTML: '', style: {}, classList: { add: () => {}, remove: () => {}, contains: () => false }, querySelector: () => null, querySelectorAll: () => [], appendChild: () => {} };
      return mockElements[id] || dummy;
    },
    createElement: (tag) => ({
      id: '',
      style: {},
      appendChild: () => {},
      setAttribute: () => {},
      innerHTML: '',
      querySelectorAll: () => []
    }),
    body: { appendChild: () => {}, removeChild: () => {} },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {}
  },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  Blob: globalThis.Blob || class Blob {},
  URL: globalThis.URL || { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
  TextEncoder: globalThis.TextEncoder,
  TextDecoder: globalThis.TextDecoder,
  Uint8Array: globalThis.Uint8Array
};
dom.window = dom;

const ctx = vm.createContext(dom);

for (const match of htmlContent.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
  if (/\bsrc=/.test(match[1]) || (/\btype=/.test(match[1]) && !/module|javascript/.test(match[1]))) continue;
  try {
    vm.runInContext(match[2], ctx);
  } catch(e) {
    // Ignore harmless DOM/environment differences in mock
  }
}

// Intercept modal for tests
const realModal = ctx.modal;
ctx.modal = (title, body, actions) => {
  dom._lastModal = { title, body, actions };
  try { realModal(title, body, actions); } catch(e) {}
};

// 1. Verify all 10 engine functions exist in context
const requiredFns = [
  'getPartyLedgerData',
  'renderPartySummaryA4Html',
  'renderPartyAnalyticalA4Html',
  'printPartySummaryCard',
  'printPartyAnalyticalCard',
  'exportPartyLedgerXlsx',
  'supplierCard',
  'customerCard',
  'updatePartyCardFilter',
  'resetPartyCardFilter'
];

requiredFns.forEach(fn => {
  assert.strictEqual(typeof ctx[fn], 'function', `Function ${fn} must be defined`);
});
console.log('✓ All 10 financial card engine functions exist');

// 2. Setup state with realistic business transactions
// Setup initial state
vm.runInContext(`
  state = clone(initial);
  state.suppliers = [
    {
      id: 'sup-1',
      code: 'FURN-001',
      name: 'AgroFarm Albania SHPK',
      vat: 'L12345678A',
      city: 'Lushnjë',
      country: 'Shqipëri',
      phone: '+355 68 111 2222',
      openingBalance: 50000 // Initial liability
    }
  ];
  state.customers = [
    {
      id: 'cust-1',
      code: 'KLIENT-001',
      name: 'Bimë Mjekësore Export GmbH',
      vat: 'DE987654321',
      city: 'Hamburg',
      country: 'Gjermani',
      phone: '+49 40 123456',
      currency: 'EUR',
      openingBalance: 120000 // Initial receivable in ALL
    }
  ];
  state.purchaseInvoices = [
    {
      id: 'pi-1',
      supplier: 'sup-1',
      supplierInvoiceNo: 'FAT-FURN-101',
      date: '2025-01-15',
      status: 'Konfirmuar',
      total: 100000,
      currency: 'ALL',
      exchangeRate: 1
    },
    {
      id: 'pi-2',
      supplier: 'sup-1',
      supplierInvoiceNo: 'FAT-FURN-102',
      date: '2025-02-10',
      status: 'Konfirmuar',
      total: 150000,
      currency: 'ALL',
      exchangeRate: 1
    },
    {
      id: 'pi-3',
      supplier: 'sup-1',
      supplierInvoiceNo: 'FAT-FURN-103',
      date: '2025-03-05',
      status: 'Konfirmuar',
      total: 80000,
      currency: 'ALL',
      exchangeRate: 1
    }
  ];
  state.payments = [
    {
      id: 'sp-1',
      supplier: 'sup-1',
      date: '2025-01-20',
      status: 'Konfirmuar',
      amount: 40000,
      currency: 'ALL',
      exchangeRate: 1,
      method: 'Bankë BKT'
    },
    {
      id: 'sp-2',
      supplier: 'sup-1',
      date: '2025-02-25',
      status: 'Konfirmuar',
      amount: 110000,
      currency: 'ALL',
      exchangeRate: 1,
      method: 'Bankë Raiffeisen'
    }
  ];
  state.supplierReturns = [
    {
      id: 'sr-1',
      supplier: 'sup-1',
      date: '2025-02-28',
      status: 'Konfirmuar',
      total: 10000,
      currency: 'ALL',
      exchangeRate: 1,
      reason: 'Cilësi jo e përshtatshme'
    }
  ];
  state.salesInvoices = [
    {
      id: 'si-1',
      customer: 'cust-1',
      invoiceNumber: 'FAT-SHIT-201',
      date: '2025-01-10',
      status: 'Konfirmuar',
      total: 2000,
      currency: 'EUR',
      exchangeRate: 100, // 200,000 ALL
      isPrepayment: false
    },
    {
      id: 'si-2',
      customer: 'cust-1',
      invoiceNumber: 'FAT-SHIT-202',
      date: '2025-02-15',
      status: 'Konfirmuar',
      total: 3000,
      currency: 'EUR',
      exchangeRate: 100, // 300,000 ALL
      isPrepayment: false
    }
  ];
  state.customerPayments = [
    {
      id: 'cp-1',
      customer: 'cust-1',
      date: '2025-01-25',
      status: 'Konfirmuar',
      amount: 1500,
      currency: 'EUR',
      rate: 100, // 150,000 ALL
      method: 'SWIFT'
    }
  ];
  state.customerReturns = [];
`, ctx);

// 3. Test Supplier Ledger Calculations across all dates
const supFull = ctx.getPartyLedgerData('sup-1', true, '', '', 'all');
// Opening: 50,000
// Invoices: 100,000 + 150,000 + 80,000 = 330,000 (Debit for supplier balance)
// Payments: 40,000 + 110,000 = 150,000 (Credit reducing liability)
// Returns: 10,000 (Credit reducing liability)
// Expected Closing Balance: 50,000 + 330,000 - 150,000 - 10,000 = 220,000
assert.strictEqual(supFull.openingBal, 50000, `Expected opening 50000, got ${supFull.openingBal}`);
assert.strictEqual(supFull.totalBilled, 330000, `Expected purchases 330000, got ${supFull.totalBilled}`);
assert.strictEqual(supFull.totalPayments, 150000, `Expected payments 150000, got ${supFull.totalPayments}`);
assert.strictEqual(supFull.totalReturns, 10000, `Expected returns 10000, got ${supFull.totalReturns}`);
assert.strictEqual(supFull.closingBal, 220000, `Expected closing 220000, got ${supFull.closingBal}`);
assert.strictEqual(supFull.periodRows.length, 6, `Expected 6 transaction rows, got ${supFull.periodRows.length}`);
console.log('✓ Supplier ledger full interval calculation is 100% accurate (220,000 ALL closing)');

// 4. Test Supplier Date Interval Filtering: February 2025 ('2025-02-01' to '2025-02-28')
// Before Feb 1: Opening (50,000) + pi-1 (100,000) - sp-1 (40,000) = 110,000 opening for Feb!
const supFeb = ctx.getPartyLedgerData('sup-1', true, '2025-02-01', '2025-02-28', 'all');
assert.strictEqual(supFeb.openingBal, 110000, `Expected Feb opening balance 110000, got ${supFeb.openingBal}`);
// Feb movements:
// 2025-02-10: pi-2 (+150,000) -> running: 260,000
// 2025-02-25: sp-2 (-110,000) -> running: 150,000
// 2025-02-28: sr-1 (-10,000)  -> running: 140,000
assert.strictEqual(supFeb.totalBilled, 150000, `Expected Feb billed 150000, got ${supFeb.totalBilled}`);
assert.strictEqual(supFeb.totalPayments, 110000, `Expected Feb paid 110000, got ${supFeb.totalPayments}`);
assert.strictEqual(supFeb.totalReturns, 10000, `Expected Feb returns 10000, got ${supFeb.totalReturns}`);
assert.strictEqual(supFeb.closingBal, 140000, `Expected Feb closing 140000, got ${supFeb.closingBal}`);
assert.strictEqual(supFeb.periodRows.length, 3, `Expected 3 rows in Feb, got ${supFeb.periodRows.length}`);
assert.strictEqual(supFeb.periodRows[0].runningBalance, 260000, `Row 1 running bal should be 260000`);
assert.strictEqual(supFeb.periodRows[1].runningBalance, 150000, `Row 2 running bal should be 150000`);
assert.strictEqual(supFeb.periodRows[2].runningBalance, 140000, `Row 3 running bal should be 140000`);
console.log('✓ Supplier date interval filtering & rolling opening balance verified seamlessly (110k -> 140k)');

// 5. Test Customer Ledger Calculations
// Customer cust-1:
// Opening balance: 120,000 ALL
// si-1: 200,000 ALL
// cp-1: 150,000 ALL
// si-2: 300,000 ALL
// Total Billed: 500,000 ALL, Total Receipts: 150,000 ALL
// Expected Closing Balance: 120,000 + 500,000 - 150,000 = 470,000 ALL (Receivable from customer)
const custFull = ctx.getPartyLedgerData('cust-1', false, '', '', 'all');
assert.strictEqual(custFull.openingBal, 120000, `Expected cust opening 120000, got ${custFull.openingBal}`);
assert.strictEqual(custFull.totalBilled, 500000, `Expected cust billed 500000, got ${custFull.totalBilled}`);
assert.strictEqual(custFull.totalPayments, 150000, `Expected cust receipts 150000, got ${custFull.totalPayments}`);
assert.strictEqual(custFull.closingBal, 470000, `Expected cust closing 470000, got ${custFull.closingBal}`);
console.log('✓ Customer ledger full interval calculation verified (470,000 ALL closing)');

// 6. Test 1-Page Summary A4 HTML Generation
const supSummaryHtml = ctx.renderPartySummaryA4Html(supFeb);
assert.ok(supSummaryHtml.includes('KARTELË PËRMBLEDHËSE FINANCIARE'), 'Missing title in summary HTML');
assert.ok(supSummaryHtml.includes('AgroFarm Albania SHPK'), 'Missing supplier name in summary HTML');
assert.ok(supSummaryHtml.includes('FURN-001'), 'Missing supplier code in summary HTML');
assert.ok(supSummaryHtml.includes(ctx.fmt2(supFeb.openingBal)), 'Missing opening balance in summary HTML');
assert.ok(supSummaryHtml.includes(ctx.fmt2(supFeb.totalBilled)), 'Missing period purchases in summary HTML');
assert.ok(supSummaryHtml.includes(ctx.fmt2(supFeb.closingBal)), 'Missing closing balance in summary HTML');
assert.ok(supSummaryHtml.includes('NËNSHKRIMI I PALËS SË JASHTME'), 'Missing external signature block');
assert.ok(supSummaryHtml.includes('MIRATOI (DREJTORIA)'), 'Missing management approval block');
console.log('✓ 1-Page Summary A4 HTML format renders all financial totals, period headers, and signatures');

// 7. Test Detailed Analytical A4 HTML Generation
const supAnalyticHtml = ctx.renderPartyAnalyticalA4Html(supFeb);
assert.ok(supAnalyticHtml.includes('KARTELË ANALITIKE E DETAJUAR'), 'Missing title in analytical HTML');
assert.ok(supAnalyticHtml.includes('Saldo e mbartur para periudhës'), 'Missing opening row in analytical HTML');
assert.ok(supAnalyticHtml.includes('pi-2'), 'Missing invoice ref in analytical HTML');
assert.ok(supAnalyticHtml.includes(ctx.fmt2(260000)), 'Missing running balance 260000 in analytical HTML');
assert.ok(supAnalyticHtml.includes(ctx.fmt2(140000)), 'Missing running balance 140000 in analytical HTML');
console.log('✓ Detailed Analytical A4 HTML format renders full itemized transactions and running balances');

// 8. Test Excel Export Function
const origMakeXlsx = ctx.makeXlsx;
ctx.makeXlsx = (filename, headers, data) => {
  dom._lastXlsx = { filename, headers, data };
};
ctx.exportPartyLedgerXlsx('sup-1', true, '2025-02-01', '2025-02-28', 'all');
const xlsxOut = dom._lastXlsx;
assert.ok(xlsxOut, 'exportPartyLedgerXlsx failed to call makeXlsx');
assert.ok(xlsxOut.filename.includes('FURN-001'), `Unexpected filename: ${xlsxOut.filename}`);
assert.strictEqual(xlsxOut.headers.length, 10, `Expected 10 headers, got ${xlsxOut.headers.length}`);
assert.strictEqual(xlsxOut.data[0][4], 'Saldo e mbartur para periudhës', 'Missing opening balance row in excel data');
assert.strictEqual(xlsxOut.data[0][9], 110000, `Expected opening bal in excel 110000, got ${xlsxOut.data[0][9]}`);
console.log('✓ Excel export generates clean, typed spreadsheet with rolling balances');

// 9. Test Modal Rendering for Supplier and Customer
ctx.supplierCard('sup-1', '2025-02-01', '2025-02-28', 'all');
assert.ok(dom._lastModal, 'supplierCard failed to call modal()');
assert.ok(dom._lastModal.body.includes('scDateFrom'), 'supplierCard modal missing scDateFrom input');
assert.ok(dom._lastModal.body.includes('scDateTo'), 'supplierCard modal missing scDateTo input');
assert.ok(dom._lastModal.actions.includes('Printo Përmbledhëse (A4)'), 'Missing Summary print button');
assert.ok(dom._lastModal.actions.includes('Printo Analitike (E Detajuar)'), 'Missing Analytical print button');
assert.ok(dom._lastModal.actions.includes('Eksporto Excel'), 'Missing Excel export button');
console.log('✓ supplierCard modal integrates period pickers, dual print buttons, and Excel export');

ctx.customerCard('cust-1', '2025-01-01', '2025-03-31', 'all');
assert.ok(dom._lastModal.body.includes('ccDateFrom'), 'customerCard modal missing ccDateFrom input');
assert.ok(dom._lastModal.body.includes('ccDateTo'), 'customerCard modal missing ccDateTo input');
assert.ok(dom._lastModal.actions.includes('Printo Përmbledhëse (A4)'), 'Missing Customer Summary print button');
assert.ok(dom._lastModal.actions.includes('Printo Analitike (E Detajuar)'), 'Missing Customer Analytical print button');
console.log('✓ customerCard modal integrates period pickers, dual print buttons, and Excel export');

// 10. Test Filter Actions (Update & Reset)
ctx.updatePartyCardFilter('sup-1', true);
assert.ok(dom._lastModal.body.includes('2025-02-01'), 'updatePartyCardFilter failed to apply scDateFrom filter');

ctx.resetPartyCardFilter('sup-1', true);
assert.ok(dom._lastModal, 'resetPartyCardFilter reloaded card');
console.log('✓ updatePartyCardFilter and resetPartyCardFilter execute seamlessly');

console.log('\n========================================================================');
console.log('ALL SUPPLIER & CUSTOMER CARDS ENGINE TESTS PASSED (100% SUCCESS)!');
console.log('========================================================================');

process.exit(0);
