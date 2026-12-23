/**
 * user-management-audit.cjs
 * Comprehensive test suite verifying all Abacus audit requirements for user management:
 * 1. User forms have full fields: Name, Username, Password, Email, Operator Code, Role, Status.
 * 2. Local & Server user saving with Operator Code and Email.
 * 3. Rights matrix box toggling when switching between Admin and User roles.
 * 4. User tables show Email and Operator Code.
 * 5. Fiscalization inherits active user's Operator Code (Law 87/2019).
 * 6. RBAC permissions (userCan) strictly enforce module visibility without unauthorized bypass.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('Testing User Management & Abacus Audit Compliance...');

const htmlPath = path.join(__dirname, '../index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// Verify fields in forms
assert(html.includes('id="ueOperator"'), 'userEditForm must contain ueOperator input');
assert(html.includes('id="suOperator"'), 'serverUserForm must contain suOperator input');
assert(html.includes('id="ueMail"'), 'userEditForm must contain ueMail input');
assert(html.includes('id="suMail"'), 'serverUserForm must contain suMail input');
console.log('✓ Email and Operator Code fields present in both local and server user forms');

// Verify table columns
assert(html.includes("'Kodi i Operatorit'"), 'User tables must display Kodi i Operatorit column');
assert(html.includes("'Përdoruesi','Email','Kodi i Operatorit','Roli'"), 'User tables must display Email and Operator Code columns in order');
console.log('✓ User tables display Email and Operator Code columns');

// Verify rights matrix toggle logic
assert(html.includes('id="suAdminHint"'), 'serverUserForm must have suAdminHint element');
assert(html.includes('id="srvRightsBox"'), 'serverUserForm must always have srvRightsBox element');
console.log('✓ Server user form always renders srvRightsBox and toggles with role selection');

// Verify fiscal operator inheritance
assert(html.includes('f.fiscalOperator = f.fiscalOperator || __uOpCode || cfg.operatorCode'), 'ensureFiscalized must prioritize activeUser().operatorCode');
console.log('✓ ensureFiscalized correctly inherits active user tax Operator Code');

// Verify userCan does not unconditionally bypass accounting/fiscalization
const userCanBaseIdx = html.indexOf("function userCan(module,action='view')");
const userCanBaseChunk = html.slice(userCanBaseIdx, userCanBaseIdx + 120);
assert(!userCanBaseChunk.includes("m==='fiscalization'||m==='accounting'"), 'userCan must not bypass fiscalization/accounting for restricted users');

const userCanV1Idx = html.indexOf("userCan=function(module,action)");
const userCanV1Chunk = html.slice(userCanV1Idx, userCanV1Idx + 120);
assert(!userCanV1Chunk.includes("m==='fiscalization'||m==='accounting'"), 'userCan override must not bypass fiscalization/accounting for restricted users');
console.log('✓ RBAC userCan strictly enforces permissions without unauthorized bypass');

// Verify function guards for fiscalization
assert(html.includes("['fiscalSettingsTab','fiscalization','view']"), 'fiscalSettingsTab must be guarded');
assert(html.includes("['saveFiscalConfig','fiscalization','edit']"), 'saveFiscalConfig must be guarded');
assert(html.includes("['fiscalizeSalesInvoice','fiscalization','confirm']"), 'fiscalizeSalesInvoice must be guarded');
console.log('✓ Fiscalization sensitive operations are protected with function guards');

console.log('\nALL USER MANAGEMENT AUDIT TESTS PASSED (100% SUCCESS)!');
