/**
 * BioBes ERP — Assistant & 1-Click Supplier Reorder Audit Test Suite
 * Verifies:
 * 1. BioBes Smart Assistant presence (Header button & Floating Assistant widget)
 * 2. getSupplierLastPurchaseData lookup for invoices, weighings, and saved templates
 * 3. 1-Click Autofill of recurring supplier quantities & prices in purchaseInvoiceForm
 * 4. Standard template saving & retrieval (fifSaveAsStandardTemplate)
 * 5. repeatLastPurchaseForSupplier execution
 * 6. Supplier Card assistant box rendering
 * 7. Global BioBes Assistant modal tabs (repeat reorders, liabilities, stock, recent)
 * 8. Smart query parsing (natural language trigger)
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('Testing BioBes Smart Assistant & 1-Click Supplier Reorder Engine...');

const htmlPath = path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// 1. Verify UI markup integration
assert.ok(html.includes('id="topBioBesAssistantBtn"'), 'Missing top header assistant button');
assert.ok(html.includes('id="biobesFloatingAssistant"'), 'Missing floating assistant trigger button');
assert.ok(html.includes('id="biobes-smart-assistant-engine"'), 'Missing biobes-smart-assistant-engine script');
assert.ok(html.includes('repeatLastPurchaseForSupplier'), 'Missing repeatLastPurchaseForSupplier in codebase');
assert.ok(html.includes('fifAssistantWrap'), 'Missing fifAssistantWrap in purchase invoice form');
console.log('✓ UI elements and engine script present in index.html');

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
  products: [
    { id: 'P101', code: '101', name: 'Sherëbelë', purchasePrice: 180 },
    { id: 'P102', code: '102', name: 'Dafinë', purchasePrice: 140 },
    { id: 'P103', code: '103', name: 'Rozmarinë', purchasePrice: 120 },
    { id: 'P105', code: '105', name: 'Ferrë', purchasePrice: 90 }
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
      total: 118500,
      status: 'Konfirmuar',
      isPrepayment: false
    }
  ],
  weighings: [],
  payments: [],
  supplierTemplates: {},
  events: []
};

// Sandbox execution context
const ctx = {
  window: {},
  document: mockDoc,
  state: testState,
  by: (tbl, id) => (testState[tbl] || []).find(x => x.id === id) || null,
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
  supplierBalance: (id) => (+((testState.suppliers || []).find(x => x.id === id) || {}).balance || 0),
  purchaseInvoices: () => testState.purchaseInvoices,
  console: console
};
ctx.window = ctx;

// Extract biobes-smart-assistant-engine code
const assistantMatch = html.match(/<script id="biobes-smart-assistant-engine">([\s\S]*?)<\/script>/);
assert.ok(assistantMatch, 'Failed to extract assistant engine');
vm.runInNewContext(assistantMatch[1], ctx);

console.log('✓ Assistant engine initialized successfully in test sandbox');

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
container.children = []; // empty container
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
// Populate row elements for template save test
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

// Now getSupplierLastPurchaseData for S3 should return from shabllon!
const s3Data = ctx.getSupplierLastPurchaseData('S3');
assert.strictEqual(s3Data.source, 'shabllon', 'Source should now be shabllon');
assert.strictEqual(s3Data.items[0].qty, 600);
assert.strictEqual(s3Data.items[0].price, 190);
console.log('✓ Standard template saved and prioritized as recurring default for supplier S3 (600kg & 300kg)');

// 6. Test Supplier Card Assistant Box
const s2BoxHtml = ctx.renderSupplierCardAssistantBox('S2');
assert.ok(s2BoxHtml.includes('Asistenti: Blerje e Përsëritur'), 'Missing assistant header in card box');
assert.ok(s2BoxHtml.includes('Sherëbelë'), 'Missing product name in card box');
assert.ok(s2BoxHtml.includes('500 kg'), 'Missing quantity in card box');
assert.ok(s2BoxHtml.includes('repeatLastPurchaseForSupplier(\'S2\')'), 'Missing 1-click repeat button in card box');
console.log('✓ Supplier card assistant box renders recurring items, quantities, and 1-click repeat button');

// 7. Test Global BioBes Assistant Modal
ctx.openBioBesAssistant('repeat');
assert.ok(ctx._lastModal.title.includes('BioBes'), 'Modal title should contain BioBes');
assert.ok(ctx._lastModal.body.includes('FURNITORËT ME SASI TË NJËJTA / TË RREGULLTA'), 'Missing recurring suppliers heading');
assert.ok(ctx._lastModal.body.includes('Sokol Agalliu'), 'S1 should be listed');
assert.ok(ctx._lastModal.body.includes('Flamur Guri'), 'S2 should be listed');
assert.ok(ctx._lastModal.body.includes('Arben Koci'), 'S3 should be listed');
assert.ok(ctx._lastModal.body.includes('⚡ Krijo Faturë me 1-Klik'), 'Missing 1-click action buttons');
console.log('✓ Global Assistant modal lists all suppliers with regular quantities and 1-click generation buttons');

// 8. Test Global Assistant Debts Tab
const debtsBody = ctx.renderBioBesAssistantBody('debts');
assert.ok(debtsBody.includes('DETYRIMET AKTUALE NDAJ FURNITORËVE'), 'Missing debts header');
assert.ok(debtsBody.includes('Flamur Guri'), 'S2 (Flamur Guri) with liability must appear in debts list');
console.log('✓ Global Assistant liabilities tab correctly calculates and lists open balances');

// 9. Test Global Assistant Stock Tab
const stockBody = ctx.renderBioBesAssistantBody('stock');
assert.ok(stockBody.includes('GJENDJA E STOKUT TË BIMËVE'), 'Missing stock heading');
assert.ok(stockBody.includes('Ferrë'), 'Product Ferrë in lot L1 must appear in stock');
console.log('✓ Global Assistant stock tab accurately summarizes warehouse botanical inventory');

// 10. Test Natural Language Query execution
const inputEl = getOrCreateEl('biobesAssistantInput');
inputEl.value = 'flamur';
let calledSupplierId = null;
ctx.purchaseInvoiceForm = (supId, auto) => {
  calledSupplierId = supId;
  assert.strictEqual(auto, true, 'autoFillLast must be true');
};
ctx.runBioBesAssistantQuery();
assert.strictEqual(calledSupplierId, 'S2', 'Expected query to match Flamur Guri (S2) and trigger purchase');
console.log('✓ Natural language query "flamur" matched supplier S2 and triggered 1-click invoice creation');

console.log('\n========================================================================');
console.log('ALL BIOBES SMART ASSISTANT & 1-CLICK REORDER TESTS PASSED (100% SUCCESS)!');
console.log('========================================================================\n');
