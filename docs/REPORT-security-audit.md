# Gap Analysis Report: Security Audit (Phase 1)

> **Audit Date:** 2026-01-26  
> **Scope:** 127+ source files (Mobile, Web, Backend)  
> **Standard:** OWASP Top 10, PCI-DSS  

---

## 🚨 CRITICAL FINDINGS

### 1. Production Secrets Exposed in Repository

**File:** `backend/.env.production`  
**Severity:** 🔴 CRITICAL  
**Risk:** Full database/infrastructure compromise

| Secret | Current State |
|--------|--------------|
| `POSTGRES_PASSWORD` | `@ccesseR831` (plaintext) |
| `AZURE_STORAGE_KEY` | Full key exposed |
| `JWT_SECRET` | 128-char hex string exposed |
| `DATABASE_URL` | Complete connection string |

**Evidence:**
```
POSTGRES_PASSWORD=@ccesseR831
AZURE_STORAGE_KEY=mdE7wSnClCNaGatx7ucd23UPohFKSVCPkxaEBaqaV94ZIFZDLUqL2tfBlj/X9PHZtB/uyN/Yz05q+AStr3nAoQ==
JWT_SECRET=4c32c71c540dc8c0ad44d4702ad1eddfd36e2914a1638534aa9af04482c161033b681755ab55a5c20c72a9dae8631f1c76c1fe9950a7812b20625d7df7dcce0b
```

**Issue:** No `.gitignore` file found in repository root.

**Remediation:**
1. Immediately rotate ALL exposed credentials
2. Add `.gitignore` excluding `*.env*`
3. Use Azure Key Vault for secrets
4. Audit git history for exposed secrets

---

### 2. No Rate Limiting on Any API

**Affected Files:** All 8 API endpoints  
**Severity:** 🔴 CRITICAL  
**Risk:** Brute force attacks, DoS

| Endpoint | Rate Limited? |
|----------|--------------|
| `login` | ❌ No |
| `getProducts` | ❌ No |
| `createOrder` | ❌ No |
| `checkPaymentStatus` | ❌ No |
| `paymentWebhook` | ❌ No |
| `updateRolePermissions` | ❌ No |
| `getRolePermissions` | ❌ No |

**Remediation:**
- Add Azure API Management rate limiting
- Or implement custom middleware with Redis

---

## 🟠 HIGH FINDINGS

### 3. Plaintext PIN Comparison

**File:** `backend/src/functions/login.ts:59`  
**Severity:** 🟠 HIGH  
**Code:**
```typescript
if (staffMember.pin !== pin) {
```

**Issue:** PIN stored and compared as plaintext. Attacker with DB access gets all PINs.

**Remediation:**
```typescript
import bcrypt from 'bcrypt';
if (!await bcrypt.compare(pin, staffMember.pinHash)) {
```

---

### 4. All APIs Use Anonymous Auth Level

**Severity:** 🟠 HIGH  
**Affected:** 8 endpoints

```typescript
authLevel: 'anonymous',
```

**Issue:** Azure Functions doesn't enforce any auth. Relies entirely on custom middleware.

**Finding:** Only `createOrder` and `rbac` endpoints use `withAuth()` wrapper. Others are unprotected.

| Endpoint | `withAuth` Middleware? |
|----------|----------------------|
| `login` | N/A (login itself) |
| `getProducts` | ❌ No |
| `createOrder` | ✅ Yes |
| `checkPaymentStatus` | ❌ No |
| `paymentWebhook` | ❌ No (needs webhook secret) |
| `updateRolePermissions` | ✅ Yes |
| `getRolePermissions` | ✅ Yes |

**Remediation:** Add `withAuth()` to all endpoints except `login` and webhooks.

---

### 5. Sensitive Data Logged

**File:** `backend/src/functions/login.ts:61`  
**Severity:** 🟠 HIGH  

```typescript
context.log(`[AUTH] Failed login attempt for ${phone}`);
```

**Issue:** Phone numbers logged. May violate data protection regulations.

**Remediation:** Log masked phone: `${phone.slice(0,3)}****${phone.slice(-2)}`

---

## 🟡 MEDIUM FINDINGS

### 6. Custom JWT Implementation

**File:** `backend/src/functions/login.ts:120-135`  
**Severity:** 🟡 MEDIUM  

**Issue:** Hand-rolled JWT generation instead of using `jsonwebtoken` library.

**Risks:**
- No token revocation
- No refresh token flow
- Minimal algorithm support

**Remediation:**
```typescript
import jwt from 'jsonwebtoken';
const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
```

---

### 7. Duplicate API Files

**Files:** 
- `backend/src/functions/getProducts.js` (old)
- `backend/src/functions/getProducts.ts` (new)

**Issue:** Both files exist. Unclear which is active.

**Remediation:** Delete `.js` version, keep only TypeScript.

---

### 8. Missing Webhook Signature Verification

**Files:** 
- `backend/src/functions/paymentWebhook.js`
- `backend/src/functions/aggregator/swiggyWebhook.js`
- `backend/src/functions/aggregator/zomatoWebhook.js`

**Issue:** No HMAC signature verification on incoming webhooks.

**Remediation:** Add signature validation against `ZOMATO_WEBHOOK_SECRET`, etc.

---

## 🟢 POSITIVE FINDINGS

| Check | Status |
|-------|--------|
| SQL Injection (Drizzle) | ✅ Protected (parameterized queries) |
| Zod Input Validation | ✅ Used on TypeScript endpoints |
| CORS Configuration | ✅ Restricted origins |
| HTTPS | ✅ Azure enforces |
| No raw SQL in `.ts` files | ✅ All use Drizzle ORM |
| Secure token storage (Mobile) | ✅ Uses `flutter_secure_storage` |

---

## Remediation Priority

| Priority | Finding | Effort | Impact |
|----------|---------|--------|--------|
| P0 | Rotate exposed secrets | 1 hour | Prevents immediate breach |
| P0 | Add `.gitignore` | 5 min | Prevents future exposure |
| P1 | Add rate limiting | 2 hours | Prevents brute force |
| P1 | Implement bcrypt for PINs | 1 hour | Protects credentials |
| P2 | Add `withAuth()` to all APIs | 1 hour | Enforces access control |
| P2 | Use jsonwebtoken library | 30 min | Proper token handling |
| P3 | Add webhook signature verification | 1 hour | Prevents spoofing |
| P3 | Remove duplicate JS files | 10 min | Code hygiene |

---

## Next Phase

**Phase 2: Code Quality Audit** - Will analyze:
- TypeScript strict mode compliance
- Dead code detection
- Documentation coverage
- Test coverage
