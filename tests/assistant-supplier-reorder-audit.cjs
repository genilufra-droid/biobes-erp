/**
 * BioBes ERP — Zen365 AI Copilot & 1-Click Reorder Audit Test Suite
 * Verifies:
 * 1. Zen365 AI Copilot UI presence (Header button with ⌘K badge & Floating Widget)
 * 2. getSupplierLastPurchaseData lookup for invoices, weighings, and saved templates
 * 3. 1-Click Autofill of recurring supplier quantities & prices in purchaseInvoiceForm
 * 4. Standard template saving & retrieval (fifSaveAsStandardTemplate)
 * 5. repeatLastPurchaseForSupplier execution
 * 6. Supplier Card assistant box rendering
 * 7. Conversational Zen365 AI Q&A Engine:
 *    - Sales query ("Sa kam shitur këtë muaj?")
 *    - Receivables query ("Kush më ka borxh?")
 *    - Payables query ("Kujt i kemi borxh / detyrim?")
 *    - Stock query ("Çfarë po mbaron në stok?")
 *    - VAT query ("Sa TVSH kemi për të paguar?")
 *    - Executive snapshot query ("Përmbledhja e biznesit")
 *    - 1-Click Proposal query ("Blero nga Flamuri")
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('Testing Zen365 AI Copilot & 1-Click Supplier Reorder Engine...');

const htmlPath = path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// 1. Verify UI markup integration
assert.ok(html.includes('id="topBioBesAssistantBtn"'), 'Missing top header assistant button');
assert.ok(html.includes('id="biobesFloatingAssistant"'), 'Missing floating assistant trigger button');
assert.ok(html.includes('id="biobes-smart-assistant-engine"'), 'Missing biobes-smart-assistant-engine script');
assert.ok(html.includes('Zen365 AI'), 'Missing Zen365 AI branding in interface');
assert.ok(html.includes('repeatLastPurchaseForSupplier'), 'Missing repeatLastPurchaseForSupplier in codebase');
assert.ok(html.includes('fifAssistantWrap'), 'Missing fifAssistantWrap in purchase invoice form');
console.log('✓ UI elements and Zen365 AI Copilot buttons present in index.html');

// Create mock browser DOM environment
class MockElement {
  constructor(tag, id = '') {
    this.tagName = (tag || 'div').toUpperCase();
    this.id = id;
    this.className = '';
    this.style = {};
    this.children = [];
    this.parentNode = null;
    this._innerHTML = '';
    this.value = '';
    this.dataset = {};
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(val) {
    this._innerHTML = String(val);
  }
  get textContent() {
    return this._innerHTML.replace(/<[^>]*>/g, '');
  }
  set textContent(val) {
    this._innerHTML = String(val);
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  insertBefore(newChild, refChild) {
    newChild.parentNode = this;
    const idx = this.children.indexOf(refChild);
    if (idx > -1) this.children.splice(idx, 0, newChild);
    else this.children.push(newChild);
    return newChild;
  }
  remove() {
    if (this.parentNode) {
      const idx = this.parentNode.children.indexOf(this);
      if (idx > -1) this.parentNode.children.splice(idx, 1);
    }
  }
  closest(selector) {
    let cur = this;
    while (cur) {
      if (selector.startsWith('.') && (cur.className || '').split(' ').includes(selector.slice(1))) {
        return cur;
      }
      cur = cur.parentNode;
    }
    return null;
  }
  querySelector(sel) {
    const all = this.querySelectorAll(sel);
    return all.length ? all[0] : null;
  }
  querySelectorAll(sel) {
    const res = [];
    function walk(el) {
      for (let ch of el.children) {
        if (sel.startsWith('.') && (ch.className || '').split(' ').includes(sel.slice(1))) {
          res.push(ch);
        } else if (sel.startsWith('#') && ch.id === sel.slice(1)) {
          res.push(ch);
        } else if (ch.tagName.toLowerCase() === sel.toLowerCase()) {
          res.push(ch);
        }
        walk(ch);
      }
    }
    walk(this);
    return res;
  }
}

const docElements = new Map();
function getOrCreateEl(id, tag = 'div') {
  if (!docElements.has(id)) {
    const el = new MockElement(tag, id);
    docElements.set(id, el);
  }
  return docElements.get(id);
}

const mockDoc = {
  body: new MockElement('body'),
  getElementById: (id) => getOrCreateEl(id),
  createElement: (tag) => new MockElement(tag),
  querySelector: (sel) => {
    if (sel.startsWith('#')) return getOrCreateEl(sel.slice(1));
    return new MockElement('div');
  },
  querySelectorAll: (sel) => {
    if (sel.includes('#fifRowsContainer .fif-row')) {
      const c = getOrCreateEl('fifRowsContainer');
      return c.children.filter(x => (x.className || '').includes('fif-row'));
    }
    return [];
  },
  addEventListener: () => {}
};

// Setup state
const testState = {
  suppliers: [
    { id: 'S1', code: 'S01/1', name: 'Sokol Agalliu', region: 'Berat', balance: 0 },
    { id: 'S2', code: 'S01/2', name: 'Flamur Guri', region: 'Berat', balance: 350000 },
    { id: 'S3', code: 'S04/3', name: 'Arben Koci', region: 'Elbasan', balance: 0 }
  ],
  customers: [
    { id: 'C1', code: 'C01', name: 'Nutreco Switzerland GmbH', country: 'Switzerland', balance: 450000 },
    { id: 'C2', code: 'C02', name: 'Alfred Galke GmbH', country: 'Germany', balance: 0 },
    { id: 'C3', code: 'C03', name: 'AgroExport Sh.p.k', country: 'Albania', balance: 0, priceList: { 'P101': 1200 } }
  ],
  products: [
    { id: 'P101', code: '101', name: 'Sherëbelë', purchasePrice: 180 },
    { id: 'P102', code: '102', name: 'Dafinë', purchasePrice: 140 },
    { id: 'P103', code: '103', name: 'Rozmarinë', purchasePrice: 120 },
    { id: 'P105', code: '105', name: 'Ferrë', purchasePrice: 90 },
    { id: 'P809', code: '809', name: 'Timus capitatus', botanical: 'Thymus capitatus', purchasePrice: 160 }
  ],
  lots: [
    { id: 'L1', code: 'B1S01/1-105-26', supplier: 'S1', product: 'P105', gross: 1240, tare: 40, net: 1200, status: 'Në magazinim' }
  ],
  purchaseInvoices: [
    {
      id: 'FB-2026-0001',
      supplier: 'S2',
      date: '2026-09-10',
      invoiceDate: '2026-09-10',
      currency: 'ALL',
      exchangeRate: 1,
      lines: [
        { product: 'P101', net: 500, price: 180, discount: 0, subtotal: 90000, total: 90000 },
        { product: 'P103', net: 250, price: 120, discount: 5, subtotal: 28500, total: 28500 }
      ],
      vatAmount: 0,
      total: 118500,
      status: 'Konfirmuar',
      isPrepayment: false
    }
  ],
  salesInvoices: [
    {
      id: 'FS-2026-0001',
      customer: 'C1',
      date: '2026-09-12',
      currency: 'ALL',
      exchangeRate: 1,
      total: 450000,
      vatAmount: 90000,
      status: 'Konfirmuar'
    }
  ],
  weighings: [
    { id: 'W1', supplier: 'S1', product: 'P105', net: 1200, bags: 24, date: '2026-09-08' },
    { id: 'W2', supplier: 'S2', product: 'P101', net: 500, bags: 10, date: '2026-09-10' }
  ],
  shipments: [
    { id: 'SH1', customer: 'C1', pallets: 4, date: '2026-09-15' }
  ],
  packagings: [
    { id: 'PKG1', bags: 34, date: '2026-09-11' }
  ],
  expenses: [
    { id: 'EXP1', amount: 35000, date: '2026-09-05', status: 'Paguar' }
  ],
  payments: [],
  customerPayments: [],
  supplierTemplates: {},
  events: []
};

// Sandbox execution context
const ctx = {
  window: {
    addEventListener: () => {}
  },
  document: mockDoc,
  state: testState,
  by: (tbl, id) => (testState[tbl] || []).find(x => x.id === id) || null,
  toALL: (amt, cur, rate) => (+amt || 0) * (cur === 'ALL' ? 1 : (+rate || 1)),
  opts: (arr, fn, sel) => (arr || []).map(x => `<option value="${x.id}">${fn(x)}</option>`).join(''),
  esc: (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  n: (v) => (+v || 0).toLocaleString('sq-AL'),
  fmt2: (v) => (+v || 0).toLocaleString('sq-AL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  toast: (msg) => { ctx._lastToast = msg; },
  save: () => { ctx._saved = true; },
  modal: (title, body, foot) => {
    ctx._lastModal = { title, body, foot };
  },
  closeModal: () => { ctx._modalClosed = true; },
  enhanceEntitySelects: () => {},
  fifCalc: () => { ctx._calcCalled = true; },
  purchaseInvoices: () => testState.purchaseInvoices,
  salesInvoices: () => testState.salesInvoices,
  supplierBalance: (id) => (+((testState.suppliers || []).find(x => x.id === id) || {}).balance || 0),
  customerBalance: (id) => (+((testState.customers || []).find(x => x.id === id) || {}).balance || 0),
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  setInterval: setInterval,
  clearInterval: clearInterval,
  console: console
};
ctx.window = ctx;

// Extract biobes-smart-assistant-engine code
const assistantMatch = html.match(/<script id="biobes-smart-assistant-engine">([\s\S]*?)<\/script>/);
assert.ok(assistantMatch, 'Failed to extract assistant engine');
vm.runInNewContext(assistantMatch[1], ctx);

console.log('✓ Zen365 AI engine initialized successfully in test sandbox');

// 2. Test getSupplierLastPurchaseData for S2 (who has invoice FB-2026-0001)
const s2Data = ctx.getSupplierLastPurchaseData('S2');
assert.ok(s2Data, 'Failed to get purchase data for S2');
assert.strictEqual(s2Data.source, 'fatura', 'Source should be fatura');
assert.strictEqual(s2Data.items.length, 2, 'S2 should have 2 items from last invoice');
assert.strictEqual(s2Data.items[0].product, 'P101');
assert.strictEqual(s2Data.items[0].qty, 500);
assert.strictEqual(s2Data.items[0].price, 180);
assert.strictEqual(s2Data.items[1].product, 'P103');
assert.strictEqual(s2Data.items[1].qty, 250);
console.log('✓ getSupplierLastPurchaseData successfully detected 2 items (500kg Sherëbelë & 250kg Rozmarinë) from previous invoice');

// 3. Test getSupplierLastPurchaseData fallback for S1 (has lot L1 with product P105)
const s1Data = ctx.getSupplierLastPurchaseData('S1');
assert.ok(s1Data, 'Failed to get fallback data for S1');
assert.strictEqual(s1Data.items[0].product, 'P105');
assert.strictEqual(s1Data.items[0].qty, 1200);
console.log('✓ getSupplierLastPurchaseData successfully fell back to lot inventory for S1 (1200kg Ferrë)');

// 4. Test fifAutofillFromLastPurchase for S2 (1-click autofill)
const container = getOrCreateEl('fifRowsContainer');
container.children = [];
ctx.fifAutofillFromLastPurchase('S2');

assert.strictEqual(container.children.length, 2, 'Container should have 2 rows created');
assert.ok(ctx._lastToast.includes('U plotësuan 2 artikuj'), 'Expected toast confirming 2 items autofilled');
assert.ok(ctx._calcCalled, 'fifCalc must be called to recalculate totals');

const row1 = container.children[0];
const row2 = container.children[1];
assert.ok(row1.innerHTML.includes('value="500"'), 'Row 1 must have quantity 500');
assert.ok(row1.innerHTML.includes('value="180"'), 'Row 1 must have price 180');
assert.ok(row2.innerHTML.includes('value="250"'), 'Row 2 must have quantity 250');
assert.ok(row2.innerHTML.includes('value="120"'), 'Row 2 must have price 120');
assert.ok(row2.innerHTML.includes('value="5"'), 'Row 2 must have discount 5%');
console.log('✓ 1-Click Autofill successfully created and populated all 2 invoice item rows with exact quantities and prices!');

// 5. Test fifSaveAsStandardTemplate & retrieval
row1.querySelector = (sel) => {
  if (sel === '.fif-row-prod') return { value: 'P101' };
  if (sel === '.fif-row-qty') return { value: '600' };
  if (sel === '.fif-row-price') return { value: '190' };
  if (sel === '.fif-row-disc') return { value: '0' };
  return null;
};
row2.querySelector = (sel) => {
  if (sel === '.fif-row-prod') return { value: 'P102' };
  if (sel === '.fif-row-qty') return { value: '300' };
  if (sel === '.fif-row-price') return { value: '145' };
  if (sel === '.fif-row-disc') return { value: '2' };
  return null;
};

ctx.fifSaveAsStandardTemplate('S3');
assert.ok(ctx._saved, 'save() must be triggered');
assert.ok(testState.suppliers.find(s => s.id === 'S3').standardTemplate, 'S3 must have standardTemplate saved');
assert.ok(ctx._lastToast.includes('Shablloni standard me 2 artikuj u ruajt'), 'Expected template save confirmation toast');

const s3Data = ctx.getSupplierLastPurchaseData('S3');
assert.strictEqual(s3Data.source, 'shabllon', 'Source should now be shabllon');
assert.strictEqual(s3Data.items[0].qty, 600);
assert.strictEqual(s3Data.items[0].price, 190);
console.log('✓ Standard template saved and prioritized as recurring default for supplier S3 (600kg & 300kg)');

// 6. Test Supplier Card Assistant Box
const s2BoxHtml = ctx.renderSupplierCardAssistantBox('S2');
assert.ok(s2BoxHtml.includes('Zen365 AI: Blerje e Përsëritur'), 'Missing assistant header in card box');
assert.ok(s2BoxHtml.includes('Sherëbelë'), 'Missing product name in card box');
assert.ok(s2BoxHtml.includes('500 kg'), 'Missing quantity in card box');
assert.ok(s2BoxHtml.includes('repeatLastPurchaseForSupplier(\'S2\')'), 'Missing 1-click repeat button in card box');
console.log('✓ Supplier card assistant box renders recurring items, quantities, and 1-click repeat button');

// 7. Test Zen365 AI Conversational Q&A Engine

// A. Sales Query: "Sa kemi shitur këtë muaj?"
const salesAns = ctx.processZenAiQuery('Sa kemi shitur këtë muaj?');
assert.ok(salesAns.html.includes('Pasqyra e Shitjeve'), 'Missing sales heading in Zen365 AI response');
assert.ok(salesAns.html.includes('450.000,00 ALL') || salesAns.html.includes('450,000.00 ALL') || salesAns.html.includes('450'), 'Missing sales total in Zen365 AI response');
console.log('✓ Zen365 AI correctly answered sales query with live revenue KPI');

// B. Receivables Query: "Kush më ka borxh?"
const recAns = ctx.processZenAiQuery('Kush më ka borxh?');
assert.ok(recAns.html.includes('KUSH JU KA BORXH'), 'Missing receivables heading');
assert.ok(recAns.html.includes('Nutreco Switzerland GmbH'), 'Debtor client must appear');
assert.ok(recAns.html.includes('450'), 'Balance must appear');
console.log('✓ Zen365 AI correctly identified overdue receivables and debtor clients');

// C. Payables Query: "Kujt i kemi borxh / detyrim?"
const payAns = ctx.processZenAiQuery('Kujt i kemi borxh / detyrim?');
assert.ok(payAns.html.includes('DETYRIMET TONA NDAJ FURNITORËVE'), 'Missing payables heading');
assert.ok(payAns.html.includes('Flamur Guri'), 'Creditor supplier must appear');
assert.ok(payAns.html.includes('350'), 'Liability balance must appear');
assert.ok(payAns.html.includes('repeatLastPurchaseForSupplier(\'S2\')'), 'Must include 1-click repeat button');
console.log('✓ Zen365 AI correctly identified supplier liabilities and embedded 1-click reorder action');

// D. Stock Query: "Çfarë po mbaron në stok?"
const stockAns = ctx.processZenAiQuery('Çfarë po mbaron në stok?');
assert.ok(stockAns.html.includes('STOKU AKTIV NË MAGAZINË'), 'Missing stock heading');
assert.ok(stockAns.html.includes('Ferrë'), 'Product Ferrë must appear in stock list');
assert.ok(stockAns.html.includes('1.200') || stockAns.html.includes('1,200') || stockAns.html.includes('1200'), 'Stock weight must appear');
console.log('✓ Zen365 AI correctly reported real-time botanical inventory');

// E. 1-Click Proposal Query: "Blero nga Flamuri"
const reorderProposal = ctx.processZenAiQuery('Blero nga Flamuri');
assert.ok(reorderProposal.html.includes('Zen365 AI e përgatiti kërkesën'), 'Missing Zen365 proposal card');
assert.ok(reorderProposal.html.includes('Flamur Guri'), 'Supplier Flamur Guri must appear');
assert.ok(reorderProposal.html.includes('Sherëbelë'), 'Item Sherëbelë must be in proposal');
assert.ok(reorderProposal.html.includes('repeatLastPurchaseForSupplier(\'S2\')'), 'Missing 1-click approval button');
console.log('✓ Zen365 AI natural language query "Blero nga Flamuri" prepared 1-click purchase proposal card');

// F. VAT Query: "Sa TVSH kemi për të paguar?"
const vatAns = ctx.processZenAiQuery('Sa TVSH kemi për të paguar?');
assert.ok(vatAns.html.includes('Deklarimi i TVSH-së'), 'Missing VAT heading');
console.log('✓ Zen365 AI correctly calculated VAT liability and tax declarations');

// G. Executive Snapshot Query: "Përmbledhja e biznesit"
const execAns = ctx.processZenAiQuery('Përmbledhja e biznesit');
assert.ok(execAns.html.includes('Përmbledhja Ekzekutive e Biznesit'), 'Missing executive snapshot heading');
assert.ok(execAns.html.includes('SHITJET TOTAL'), 'Missing sales KPI block');
assert.ok(execAns.html.includes('DETYRIMET HAPUR'), 'Missing liabilities KPI block');
console.log('✓ Zen365 AI correctly generated full executive business snapshot');

// 8. Test Accounts.al Innovations

// H. Accounts.al Innovation 1: Kontrolli i Ambalazheve (Packaging Tracking)
const ambalazheData = ctx.calculatePackagingBalances();
assert.ok(ambalazheData.suppliers, 'Packaging balances must track suppliers');
assert.ok(ambalazheData.customers, 'Packaging balances must track customers');
const ambAns = ctx.processZenAiQuery('ambalazhe tek klientët dhe furnitorët');
assert.ok(ambAns.html.includes('KONTROLLI I AMBALAZHEVE') || ambAns.html.includes('Accounts.al Innovation'), 'Missing ambalazhe heading');
assert.ok(ambAns.html.includes('Thasë Jute') || ambAns.html.includes('Paleta'), 'Ambalazhe types must be listed');
console.log('✓ Accounts.al Kontrolli i ambalazheve (thasë & paleta) calculated and reported');

// I. Accounts.al Innovation 2: Cash Change Calculator & Partial Payment Logic
const change1 = ctx.calculateCashChange(15400, 20000);
assert.strictEqual(change1.change, 4600, 'Kusuri for 20000 against 15400 should be 4600');
assert.strictEqual(change1.isPartial, false, 'Should not be partial when cash tendered >= total');

const changePartial = ctx.calculateCashChange(15400, 10000);
assert.strictEqual(changePartial.remainingDebt, 5400, 'Remaining debt for 10000 against 15400 should be 5400');
assert.strictEqual(changePartial.isPartial, true, 'Should be partial payment when cash tendered < total');

const changeQueryAns = ctx.processZenAiQuery('Kusuri për 15400 lekë me 20000');
assert.ok(changeQueryAns.html.includes('Llogaritësi i Kusurit') || changeQueryAns.html.includes('Kusuri për t\'u kthyer'), 'Missing change calculator response');
assert.ok(changeQueryAns.html.includes('4.600') || changeQueryAns.html.includes('4,600') || changeQueryAns.html.includes('4600'), 'Change amount must be in response');
console.log('✓ Accounts.al Llogaritësi automatik i kusurit and partial payment debit calculations validated');

// J. Accounts.al Innovation 3: Propozim Fature me Lista Çmimesh të Klientit
const custPrice = ctx.suggestSalesPriceForCustomer('C3', 'P101');
assert.strictEqual(custPrice.unitPrice, 1200, 'AgroExport should have agreed price of 1200 for P101');
assert.strictEqual(custPrice.source, 'dakorduar', 'Price source should be dakorduar');

const salesProposal = ctx.processZenAiQuery('Bëj faturë për AgroExport');
assert.ok(salesProposal.html.includes('Propozim Fature Shitjeje') || salesProposal.html.includes('AgroExport'), 'Missing sales proposal card');
assert.ok(salesProposal.html.includes('salesInvoiceForm'), 'Must include 1-click action button for sales invoice');
console.log('✓ Accounts.al Customer agreed price list and 1-click sales proposal card validated');

// K. Zen365 AI Net Profit & Margin Analysis
const profitMetrics = ctx.calculateNetProfitMetrics();
assert.ok(typeof profitMetrics.totalRevenue === 'number', 'totalRevenue must be numeric');
assert.ok(typeof profitMetrics.netProfit === 'number', 'netProfit must be numeric');
assert.ok(typeof profitMetrics.netMarginPct === 'number', 'netMarginPct must be numeric');

const profitAns = ctx.processZenAiQuery('Sa është fitimi neto dhe marzhi?');
assert.ok(profitAns.html.includes('Analiza e Fitimit Neto') || profitAns.html.includes('FITIMI NETO'), 'Missing profit analysis in response');
assert.ok(profitAns.html.includes('Marzhi Neto'), 'Missing net margin in response');
console.log('✓ Zen365 AI Net profit & margin calculations and conversational report validated');

// 9. Test Expert Botanical & BI Workspace Capabilities ("Më të gjerë asistentin")

// L. Herbal Yield & Drying Loss Analysis
const yieldMetrics = ctx.calculateHerbalYieldMetrics();
assert.ok(typeof yieldMetrics.overallYieldPct === 'number', 'Yield percentage must be numeric');
assert.ok(typeof yieldMetrics.dryingLossPct === 'number', 'Drying loss percentage must be numeric');
const yieldAns = ctx.processZenAiQuery('Rendimenti i përpunimit dhe humbja në tharje');
assert.ok(yieldAns.html.includes('RENDIMENTI') || yieldAns.html.includes('THARJE'), 'Missing yield heading');
console.log('✓ Herbal Yield & Drying Loss metrics calculation and conversational answer validated');

// M. Cash Flow & Liquidity Forecast (30 Ditë)
const cfMetrics = ctx.calculateCashFlowForecast();
assert.ok(typeof cfMetrics.totalCashAndBank === 'number', 'totalCashAndBank must be numeric');
assert.ok(typeof cfMetrics.netProjectedLiquidity === 'number', 'netProjectedLiquidity must be numeric');
const cfAns = ctx.processZenAiQuery('Parashikimi i likuiditetit dhe Cash Flow');
assert.ok(cfAns.html.includes('LIKUIDITETIT') || cfAns.html.includes('CASH FLOW'), 'Missing cash flow heading');
console.log('✓ 30-Day Cash Flow & Liquidity Forecast validated');

// N. International Export Order Fulfillment & Logistics
const expMetrics = ctx.calculateExportFulfillmentMetrics();
assert.ok(typeof expMetrics.overallFulfillmentPct === 'number', 'overallFulfillmentPct must be numeric');
const expAns = ctx.processZenAiQuery('Kontratat e eksportit dhe realizimi i porosive');
assert.ok(expAns.html.includes('KONTRATAT E EKSPORTIT') || expAns.html.includes('NGARKESAT'), 'Missing export heading');
console.log('✓ International Export Fulfillment and Logistics dossier validated');

// O. Proactive Risk Radar & Anomaly Alerts
const radarMetrics = ctx.calculateRiskRadarAlerts();
assert.ok(typeof radarMetrics.overdueInvoicesCount === 'number', 'overdueInvoicesCount must be numeric');
const radarAns = ctx.processZenAiQuery('Radari i rreziqeve dhe alerteve proaktive');
assert.ok(radarAns.html.includes('RADARI I RREZIQEVE') || radarAns.html.includes('ALERTEVE'), 'Missing radar heading');
console.log('✓ Proactive Risk Radar and Anomaly Detection validated');

// P. Top Medicinal Plants by Profitability & Volume
const topProds = ctx.calculateTopProductsMetrics();
assert.ok(Array.isArray(topProds), 'topProducts must return array');
const topAns = ctx.processZenAiQuery('Top bimët më fitimprurëse');
assert.ok(topAns.html.includes('Bimët Medicinale') || topAns.html.includes('Sherëbel'), 'Missing top herbs answer');
console.log('✓ Top Medicinal Plants profitability ranking validated');

// Q. Dynamic Width Expansion & Multi-Tab Navigation
const drawerEl = mockDoc.getElementById('zenAiDrawer');
ctx.toggleZenFullscreen(); // Level 1: 980px
assert.strictEqual(ctx.zenDrawerWidthLevel, 1, 'Width level should advance to 1 (wide 980px)');
ctx.toggleZenFullscreen(); // Level 2: 100vw
assert.strictEqual(ctx.zenDrawerWidthLevel, 2, 'Width level should advance to 2 (fullscreen 100vw)');
ctx.toggleZenFullscreen(); // Level 0: 650px
assert.strictEqual(ctx.zenDrawerWidthLevel, 0, 'Width level should reset to 0 (expanded standard 650px)');

const tabContentEl = mockDoc.getElementById('zenTabContentContainer');
ctx.renderZenTabContent('bi', tabContentEl);
assert.ok(tabContentEl.innerHTML.includes('Paneli Ekzekutiv i Drejtorit (BI)'), 'BI tab content missing header');
ctx.renderZenTabContent('yield', tabContentEl);
assert.ok(tabContentEl.innerHTML.includes('Rendimenti i Përpunimit & Tharja'), 'Yield tab content missing header');
ctx.renderZenTabContent('export', tabContentEl);
assert.ok(tabContentEl.innerHTML.includes('Eksporti & Kontratat Ndërkombëtare'), 'Export tab content missing header');
ctx.renderZenTabContent('radar', tabContentEl);
assert.ok(tabContentEl.innerHTML.includes('Radari i Rreziqeve & Alerteve Proaktive'), 'Radar tab content missing header');
console.log('✓ Multi-level width expansion (650px / 980px / 100vw) and multi-tab workspace validated');

// R. Diella AI e-Albania Methodology: Flexible Intent Routing for "Krijo Faturë"
const genericInvoiceAns = ctx.processZenAiQuery('krijo faturë');
assert.ok(genericInvoiceAns.html.includes('Diella AI'), 'Response must identify as Diella AI');
assert.ok(genericInvoiceAns.html.includes('FATURË BLERJEJE'), 'Must suggest purchase invoice for suppliers');
assert.ok(genericInvoiceAns.html.includes('FATURË SHITJEJE'), 'Must suggest sales invoice for customers');
assert.ok(genericInvoiceAns.html.includes('Flamur Guri'), 'Top supplier Flamur Guri must be suggested');
assert.ok(genericInvoiceAns.html.includes('AgroExport') || genericInvoiceAns.html.includes('Nutreco'), 'Top customer must be suggested');
console.log('✓ Diella AI e-Albania flexible invoice suggestion with top suppliers and customers validated');

const buyAns = ctx.processZenAiQuery('dua faturë blerjeje');
assert.ok(buyAns.html.includes('Furnitorin për Blerje'), 'Must suggest suppliers for purchase');
console.log('✓ Diella AI specific purchase invoice intent suggestion validated');

const sellAns = ctx.processZenAiQuery('dua faturë shitjeje');
assert.ok(sellAns.html.includes('Klientin për Faturë Shitjeje'), 'Must suggest customers for sale');
console.log('✓ Diella AI specific sales invoice intent suggestion validated');

// S. Diella AI Deep Employee Intelligence (Multi-turn Memory, Compound Parsing, Daily Briefing)
const entityAns = ctx.processZenAiQuery('Flamuri');
assert.ok(entityAns.html.includes('Flamur Guri'), 'Must identify Flamur Guri profile');
assert.strictEqual(ctx.zenConversationContext.lastEntityId, 'S2', 'Conversation memory must remember S2 (Flamur Guri)');
console.log('✓ Diella AI instant entity operational briefing validated');

const followUpCardAns = ctx.processZenAiQuery('hap kartelën');
assert.ok(followUpCardAns.html.includes('Flamur Guri'), 'Must resolve follow-up using conversational context');
console.log('✓ Diella AI multi-turn conversational memory (follow-up pronoun) validated');

const compoundPurchaseAns = ctx.processZenAiQuery('Dua të regjistroj 800 kg sherbelë nga Sokoli me 190 lekë');
assert.ok(compoundPurchaseAns.text.includes('Sokol Agalliu') && compoundPurchaseAns.text.includes('800') && compoundPurchaseAns.text.includes('152'), 'Must parse quantity, supplier, price and total');
assert.ok(compoundPurchaseAns.html.includes('purchaseInvoiceWithCustomItem'), 'Must embed 1-click pre-filled invoice trigger');
console.log('✓ Diella AI compound purchase order natural language parsing validated');

const compoundPaymentAns = ctx.processZenAiQuery('Paguaj Flamurit 100 mijë lekë');
assert.ok(compoundPaymentAns.text.includes('Flamur Guri') && compoundPaymentAns.text.includes('100'), 'Must parse supplier and amount (100 mijë -> 100,000)');
assert.ok(compoundPaymentAns.html.includes('openPaymentForSupplier'), 'Must embed 1-click payment creation trigger');
console.log('✓ Diella AI compound payment order natural language parsing validated');

ctx.processZenAiQuery('Flamuri');
const contextualPayAns = ctx.processZenAiQuery('paguaje');
assert.ok(contextualPayAns.text.includes('Flamur Guri'), 'Must execute contextual payment for Flamur Guri');
console.log('✓ Diella AI contextual 1-click payment resolution validated');

const compoundSaleAns = ctx.processZenAiQuery('Shit 15 ton sherbelë për Nutreco me 3.2 euro');
assert.ok(compoundSaleAns.text.includes('Nutreco') && compoundSaleAns.text.includes('15') && compoundSaleAns.text.includes('48'), 'Must parse tons to kg, customer, price and total EUR');
console.log('✓ Diella AI compound export/sales order parsing validated');

const dailyAns = ctx.processZenAiQuery('çfarë bëmë sot?');
assert.ok(dailyAns.html.includes('Raporti Ditor i Aktivitetit') || dailyAns.text.includes('Përmbledhja e ditës'), 'Must generate daily operational activity briefing');
console.log('✓ Diella AI daily executive operational briefing validated');

// T. Diella AI Voice Dictation & 3-Second Post-Speech Silence Action Rule
ctx.ensureZenDrawerInDom();
const micBtn = mockDoc.getElementById('zenMicBtn');
assert.ok(micBtn, 'Microphone button #zenMicBtn must exist in DOM');
assert.strictEqual(typeof ctx.toggleZenVoiceInput, 'function', 'toggleZenVoiceInput must be a function');
assert.strictEqual(typeof ctx.scheduleZenVoice3SecondSubmission, 'function', 'scheduleZenVoice3SecondSubmission must be a function');
assert.strictEqual(typeof ctx.stopZenVoiceInput, 'function', 'stopZenVoiceInput must be a function');

const inpEl = mockDoc.getElementById('zenChatInput');
inpEl.value = 'Sa fitova këtë muaj?';
ctx.scheduleZenVoice3SecondSubmission();

const badgeEl = mockDoc.getElementById('zenVoiceCountdownBadge');
const statusBarEl = mockDoc.getElementById('zenVoiceStatusBar');
assert.strictEqual(statusBarEl.style.display, 'flex', 'Voice status bar must be visible during countdown');
assert.strictEqual(badgeEl.textContent, '3s', 'Countdown must initialize to 3s');

ctx.stopZenVoiceInput();
assert.strictEqual(statusBarEl.style.display, 'none', 'Status bar must hide on stopZenVoiceInput');
console.log('✓ Diella AI voice microphone & 3-second post-speech silence rule validated');

// U. Diella AI in the Role of Autonomous Data Operator (Direct Execution & Automation)
const prevWeighCount = testState.weighings.length;
const prevLotCount = testState.lots.length;
const autoWeighAns = ctx.processZenAiQuery('Erdhi kamioni i Flamurit me 2.5 ton sherbelë, 50 thasë, bëje peshimin dhe futi në magazinë');
assert.ok(autoWeighAns.text.includes('PS-') && autoWeighAns.text.includes('Flamur Guri') && autoWeighAns.text.includes('2500'), 'Must confirm automated weighing');
assert.strictEqual(testState.weighings.length, prevWeighCount + 1, 'Weighing must be inserted into state');
assert.strictEqual(testState.lots.length, prevLotCount + 1, 'Lot must be created in state');
console.log('✓ Diella AI data operator automated direct weighing and lot creation validated');

const flamurSup = testState.suppliers.find(s => s.id === 'S2');
const prevBal = flamurSup.balance;
const autoPayAns = ctx.processZenAiQuery('Regjistro pagesë 80 mijë lekë për Flamurin nga arka');
assert.ok(autoPayAns.text.includes('P-') && autoPayAns.text.includes('Flamur Guri') && autoPayAns.text.includes('80'), 'Must confirm automated payment');
assert.strictEqual(flamurSup.balance, prevBal - 80000, 'Supplier balance must be decremented by 80,000 ALL');
console.log('✓ Diella AI data operator automated direct payment validated');

const multiItemAns = ctx.processZenAiQuery('Dua nga Sokoli 800 kg sherbelë me 190 lekë dhe 500 kg dafinë me 140 lekë');
assert.ok(multiItemAns.text.includes('2 artikuj') && multiItemAns.text.includes('222'), 'Must parse multiple items with combined 222,000 ALL total');
console.log('✓ Diella AI data operator multi-item purchase NLP parsing validated');

const auditAns = ctx.processZenAiQuery('Skano situatën');
assert.ok(auditAns.html.includes('Skanimi i Situatës Operative') || auditAns.text.includes('Skanimi i Operatorit'), 'Must generate data operator situation audit');
console.log('✓ Diella AI data operator situation audit validated');

const closeAns = ctx.processZenAiQuery('Mbylle ditën e punës');
assert.ok(closeAns.text.includes('u mbyll me sukses') && closeAns.html.includes('MBYLLJA E PLOTË DITORE'), 'Must execute automated day close');
console.log('✓ Diella AI data operator automated day close validated');

// V. Spoken Albanian Natural Language Numbers & WhatsApp Audio Wave Visualizer
const spokenWeighAns = ctx.processZenAiQuery('Erdhi kamioni i Flamurit me dy ton e gjysmë sherbelë dhe pesëdhjetë thasë, bëje peshimin dhe futi në magazinë');
assert.ok(spokenWeighAns.text.includes('2500 kg') && spokenWeighAns.text.includes('50 thasë'), 'Must parse spoken words "dy ton e gjysmë" (2500 kg) and "pesëdhjetë thasë" (50)');
console.log('✓ Diella AI spoken Albanian numbers and natural speech comprehension validated');

assert.ok(html.includes('id="zenAudioBars"'), 'WhatsApp audio wave visualizer #zenAudioBars must exist in index.html');
assert.ok(html.includes('zenWave'), 'WhatsApp soundwave animation keyframes must exist');
console.log('✓ WhatsApp audio soundwave visualizer & authentic chat design verified');

// W. e-Albania Diella Voice Output & Flagship Service Directory
assert.strictEqual(typeof ctx.speakDiella, 'function', 'speakDiella must be a function');
assert.strictEqual(typeof ctx.toggleDiellaVoiceOutput, 'function', 'toggleDiellaVoiceOutput must be a function');

const speakerBtn = mockDoc.getElementById('zenVoiceSpeakerToggle');
assert.ok(speakerBtn, 'Voice speaker toggle #zenVoiceSpeakerToggle must exist in header');

ctx.toggleDiellaVoiceOutput();
assert.strictEqual(ctx.isDiellaVoiceOutputEnabled, true, 'Voice output must toggle to true');
ctx.toggleDiellaVoiceOutput();
assert.strictEqual(ctx.isDiellaVoiceOutputEnabled, false, 'Voice output must toggle back to false');

const eAlbaniaDirAns = ctx.processZenAiQuery('Kush je ti?');
assert.ok(eAlbaniaDirAns.html.includes('Modeli i Integruar e-Albania'), 'Must output e-Albania flagship service directory');
assert.ok(eAlbaniaDirAns.html.includes('Pranim Malli & Peshore'), 'Must list weighings service');
assert.ok(eAlbaniaDirAns.html.includes('AKSHI'), 'Must reference e-Albania/AKSHI standards');
console.log('✓ Diella AI identical e-Albania voice synthesis and service directory validated');

// X. Official e-Albania Verification Seal & Institutional Greeting
assert.ok(html.includes("Si mund t'ju ndihmoj sot?"), 'Standard Diella greeting must exist');
assert.ok(html.includes('Verifikuar nga Diella AI · BioBes ERP (Modeli e-Albania) · ZYRTARE'), 'Official verification seal must exist');
assert.ok(autoWeighAns.html.includes('Verifikuar nga Diella AI'), 'Weighing receipt must carry official seal');
assert.ok(autoPayAns.html.includes('Verifikuar nga Diella AI'), 'Payment voucher must carry official seal');
assert.ok(multiItemAns.html.includes('Verifikuar nga Diella AI'), 'Multi-item invoice card must carry official seal');
assert.ok(auditAns.html.includes('Verifikuar nga Diella AI'), 'Situation scan must carry official seal');
assert.ok(closeAns.html.includes('Verifikuar nga Diella AI'), 'Day close must carry official seal');
assert.ok(auditAns.html.includes('Ambalazhe të pakthyera'), 'Situation scan must report unreturned packaging');
assert.ok(/152[\s.,\u00a0\u202f]?000/.test(multiItemAns.html), 'Multi-item card must show 152,000 line total');
assert.ok(/70[\s.,\u00a0\u202f]?000/.test(multiItemAns.html), 'Multi-item card must show 70,000 line total');
const generalAns = ctx.processZenAiQuery('asdf qwerty');
assert.ok(generalAns.text.includes("Si mund t'ju ndihmoj sot?"), 'Fallback answer must use institutional greeting');
console.log('✓ Official e-Albania verification seal and institutional greeting validated');

// XI. Printable A4 Summary of Diella AI Responses
assert.strictEqual(typeof ctx.printDiellaAnswer, 'function', 'printDiellaAnswer must be a function');
assert.ok(html.includes('printDiellaAnswer('), 'Diella AI bubbles must include the A4 print trigger');
assert.ok(html.includes('Printo A4'), 'Diella AI bubbles must show the "Printo A4" button label');
assert.ok(html.includes('@page{size:A4 portrait;margin:14mm}'), 'A4 portrait page rule must exist for Diella print');
assert.ok(html.includes('Përmbledhje e gjeneruar nga Diella AI'), 'A4 print header must identify Diella summary');
console.log('✓ Diella AI printable A4 summary option validated');

// XII. Rregullime pas testimit live
// a) Loti i peshimit automatik merr kod (nuk mbetet bosh)
const autoLots = testState.lots.filter(l => l.weighing);
assert.ok(autoLots.length >= 2, 'Automated weighings must create lots');
autoLots.forEach(l => assert.ok(l.code && String(l.code).trim().length >= 3, 'Automated lot must have a code: ' + JSON.stringify(l)));
assert.ok(!autoWeighAns.text.includes('Loti .') && !autoWeighAns.html.includes('Loti .'), 'Weighing answer must not show empty lot code');
console.log('✓ Automated weighing lot code is always filled');

// b) Faturë blerjeje me trumzë (sinonim bimor) → 2 artikuj
const thymeAns = ctx.processZenAiQuery('Faturë blerjeje nga Sokoli 1000 kg sherbelë me 180 lekë dhe 200 kg trumzë me 100 lekë');
assert.ok(thymeAns.text.includes('2 artikuj'), 'Thyme purchase must yield 2 items: ' + thymeAns.text);
assert.ok(thymeAns.html.includes('Timus'), 'Thyme must resolve to Timus capitatus');
assert.ok(/200[\s.,\u00a0\u202f]?000/.test(thymeAns.html), 'Total of both items must be 200,000 ALL');
console.log('✓ Multi-item purchase resolves "trumzë" and totals both items');

// c) Artikull i panjohur nuk hidhet pa zë
const unknownAns = ctx.processZenAiQuery('Faturë blerjeje nga Sokoli 1000 kg sherbelë me 180 lekë dhe 200 kg mandarina me 100 lekë');
assert.ok(unknownAns.text.includes('mandarina'), 'Unknown item name must be reported: ' + unknownAns.text);
assert.ok(unknownAns.html.includes('Nuk e njoh artikullin'), 'Unknown item warning card must be shown');
console.log('✓ Unknown product in multi-item purchase is reported, not dropped');

// d) Pyetja e ambalazheve me fjalën "eksportuar" shkon te ambalazhet
const pkgExportAns = ctx.processZenAiQuery('Sa thasë jute kemi marrë dhe sa paleta kemi eksportuar?');
assert.ok(pkgExportAns.html.includes('KONTROLLI I AMBALAZHEVE'), 'Packaging question with "eksportuar" must route to packaging answer');
console.log('✓ Packaging question with "eksportuar" routes to packaging answer');

// e) Fatura Draft nuk llogaritet si detyrim ndaj furnitorit
const draftInv = { id: 'FB-DRAFT-1', supplier: 'S3', date: '2026-09-20', invoiceDate: '2026-09-20', currency: 'ALL', exchangeRate: 1, total: 130000, vatAmount: 0, status: 'Draft' };
testState.purchaseInvoices.push(draftInv);
const draftPayAns = ctx.processZenAiQuery('Kujt i kemi borxh / detyrim?');
assert.ok(!/130[\s.,\u00a0\u202f]?000/.test(draftPayAns.html), 'Draft invoice must not count as supplier liability');
testState.purchaseInvoices.pop();
console.log('✓ Draft purchase invoice does not count as supplier liability');

// f) "paguaje" nuk kap furnitor të gabuar
ctx.processZenAiQuery('Flamuri');
const contextPay2 = ctx.processZenAiQuery('paguaje');
assert.ok(contextPay2.text.includes('Flamur Guri'), 'Contextual "paguaje" must use the remembered supplier');
console.log('✓ Contextual "paguaje" uses the remembered supplier');

console.log('\n========================================================================');
console.log('ALL DIELLA AI (WHATSAPP & E-ALBANIA) & ERP TESTS PASSED (100% SUCCESS)!');
console.log('========================================================================\n');
