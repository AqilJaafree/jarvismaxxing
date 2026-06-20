# jarvismaxxing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a voice-authorized AI payment agent where a biometric voiceprint mints a bounded session mandate, letting the agent buy items on Solana devnet with no per-transaction wallet popup.

**Architecture:** A pnpm monorepo. A Next.js web app (UI + API routes) hosts the Jarvis interface and the agent orchestrator (Claude API). A Python FastAPI sidecar handles speaker verification (Resemblyzer) and speech-to-text (Whisper). The Solana payment layer runs on devnet via `@solana/web3.js` / `@solana/pay`. Build order is inside-out: prove the payment + mandate core first, then voice, then UI.

**Tech Stack:** Next.js (App Router, TypeScript), Node API routes, Vitest, `@solana/web3.js`, `@solana/pay`, Python 3.11 + FastAPI + Resemblyzer + openai-whisper, pytest, Anthropic SDK (`@anthropic-ai/sdk`), Claude (claude-opus-4-8 for orchestration).

---

## File Structure

```
jarvismaxxing/
├── package.json                      # pnpm workspace root
├── pnpm-workspace.yaml
├── apps/
│   └── web/                          # Next.js app
│       ├── src/
│       │   ├── lib/
│       │   │   ├── mandate.ts        # session mandate mint/validate
│       │   │   ├── merchants.ts      # registry + mock catalog resolver
│       │   │   ├── payment.ts        # Solana devnet payment executor
│       │   │   ├── audit.ts          # append-only audit log
│       │   │   └── intent.ts         # Claude intent parser
│       │   ├── app/
│       │   │   ├── api/
│       │   │   │   ├── enroll/route.ts
│       │   │   │   ├── verify/route.ts
│       │   │   │   └── purchase/route.ts
│       │   │   └── page.tsx          # Jarvis UI
│       │   └── components/
│       │       ├── MicButton.tsx
│       │       ├── SessionPanel.tsx
│       │       └── AuditLog.tsx
│       ├── data/
│       │   └── merchants.json        # mock catalog
│       └── tests/
│           ├── mandate.test.ts
│           ├── merchants.test.ts
│           ├── payment.test.ts
│           └── audit.test.ts
└── services/
    └── voice/                        # Python sidecar
        ├── app.py                    # FastAPI: /enroll, /verify, /transcribe
        ├── voiceprint.py             # embedding + cosine match
        ├── requirements.txt
        └── tests/
            ├── test_voiceprint.py
            └── test_app.py
```

---

## Phase 0 — Scaffold

### Task 0: Monorepo + Next.js scaffold

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `apps/web/` (via create-next-app)

- [ ] **Step 1: Init git**

Run:
```bash
cd /home/wanaqil/Documents/Code/node/hackathon/jarvismaxxing
git init
```
Expected: `Initialized empty Git repository`

- [ ] **Step 2: Create workspace files**

Create `pnpm-workspace.yaml`:
```yaml
packages:
  - "apps/*"
```

Create `package.json`:
```json
{
  "name": "jarvismaxxing",
  "private": true,
  "version": "0.1.0",
  "scripts": {
    "dev": "pnpm --filter web dev",
    "test": "pnpm --filter web test"
  }
}
```

Create `.gitignore`:
```
node_modules
.next
.env
.env.local
__pycache__
*.pyc
data/voiceprints
.venv
```

- [ ] **Step 3: Scaffold Next.js app**

Run:
```bash
cd /home/wanaqil/Documents/Code/node/hackathon/jarvismaxxing
pnpm create next-app apps/web --typescript --app --eslint --no-tailwind --no-src-dir --import-alias "@/*" --use-pnpm
```
Then move into `src/` layout manually if needed. Expected: app created under `apps/web`.

- [ ] **Step 4: Add deps**

Run:
```bash
cd apps/web
pnpm add @solana/web3.js @solana/pay @solana/spl-token bignumber.js @anthropic-ai/sdk
pnpm add -D vitest @vitest/coverage-v8
```

- [ ] **Step 5: Configure Vitest**

Create `apps/web/vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
export default defineConfig({
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
```
Add to `apps/web/package.json` scripts: `"test": "vitest run"`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold monorepo and next.js app"
```

---

## Phase 1 — Payment Core (Solana devnet)

### Task 1: Audit log

**Files:**
- Create: `apps/web/src/lib/audit.ts`
- Test: `apps/web/tests/audit.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// apps/web/tests/audit.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { AuditLog } from "@/lib/audit";

describe("AuditLog", () => {
  let log: AuditLog;
  beforeEach(() => { log = new AuditLog(); });

  it("appends an entry and returns it in order", () => {
    log.append({ mandateId: "m1", item: "water", amountUsd: 0.5, txSig: "sig1" });
    log.append({ mandateId: "m1", item: "water", amountUsd: 0.5, txSig: "sig2" });
    const entries = log.all();
    expect(entries).toHaveLength(2);
    expect(entries[0].txSig).toBe("sig1");
    expect(entries[0].at).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && pnpm vitest run tests/audit.test.ts`
Expected: FAIL — cannot find module `@/lib/audit`.

- [ ] **Step 3: Write minimal implementation**

```ts
// apps/web/src/lib/audit.ts
export interface AuditEntry {
  mandateId: string;
  item: string;
  amountUsd: number;
  txSig: string;
  at: string;
}

export class AuditLog {
  private entries: AuditEntry[] = [];
  append(e: Omit<AuditEntry, "at">): AuditEntry {
    const entry = { ...e, at: new Date().toISOString() };
    this.entries.push(entry);
    return entry;
  }
  all(): AuditEntry[] { return [...this.entries]; }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && pnpm vitest run tests/audit.test.ts`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/audit.ts apps/web/tests/audit.test.ts
git commit -m "feat: append-only audit log"
```

---

### Task 2: Session mandate

**Files:**
- Create: `apps/web/src/lib/mandate.ts`
- Test: `apps/web/tests/mandate.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// apps/web/tests/mandate.test.ts
import { describe, it, expect } from "vitest";
import { mintMandate, checkMandate } from "@/lib/mandate";

describe("mandate", () => {
  it("mints a mandate with budget, categories and expiry", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    expect(m.mandateId).toMatch(/^m_/);
    expect(m.spentUsd).toBe(0);
    expect(m.categories).toContain("water");
  });

  it("authorizes a spend within budget and category", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    expect(checkMandate(m, { item: "water", amountUsd: 0.5 }).ok).toBe(true);
  });

  it("rejects out-of-category items", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    const r = checkMandate(m, { item: "beer", amountUsd: 0.5 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("category");
  });

  it("rejects spends over remaining budget", () => {
    const m = mintMandate({ budgetUsd: 1, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    m.spentUsd = 0.8;
    const r = checkMandate(m, { item: "water", amountUsd: 0.5 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("budget");
  });

  it("rejects expired mandates", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: -1, voiceScore: 0.9 });
    const r = checkMandate(m, { item: "water", amountUsd: 0.5 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("expired");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && pnpm vitest run tests/mandate.test.ts`
Expected: FAIL — cannot find module `@/lib/mandate`.

- [ ] **Step 3: Write minimal implementation**

```ts
// apps/web/src/lib/mandate.ts
import { randomBytes } from "crypto";

export interface Mandate {
  mandateId: string;
  budgetUsd: number;
  spentUsd: number;
  categories: string[];
  issuedAt: string;
  expiresAt: string;
  voiceScore: number;
}

export interface MintArgs {
  budgetUsd: number;
  categories: string[];
  ttlMs: number;
  voiceScore: number;
}

export function mintMandate(a: MintArgs): Mandate {
  const now = Date.now();
  return {
    mandateId: "m_" + randomBytes(6).toString("hex"),
    budgetUsd: a.budgetUsd,
    spentUsd: 0,
    categories: a.categories,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + a.ttlMs).toISOString(),
    voiceScore: a.voiceScore,
  };
}

export interface CheckResult { ok: boolean; reason?: "expired" | "category" | "budget"; }

export function checkMandate(m: Mandate, req: { item: string; amountUsd: number }): CheckResult {
  if (Date.now() > Date.parse(m.expiresAt)) return { ok: false, reason: "expired" };
  if (!m.categories.includes(req.item)) return { ok: false, reason: "category" };
  if (m.spentUsd + req.amountUsd > m.budgetUsd) return { ok: false, reason: "budget" };
  return { ok: true };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && pnpm vitest run tests/mandate.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/mandate.ts apps/web/tests/mandate.test.ts
git commit -m "feat: session mandate mint and validation"
```

---

### Task 3: Merchant resolver (registry → mock fallback)

**Files:**
- Create: `apps/web/src/lib/merchants.ts`, `apps/web/data/merchants.json`
- Test: `apps/web/tests/merchants.test.ts`

- [ ] **Step 1: Create mock catalog**

```json
// apps/web/data/merchants.json
[
  { "name": "AquaVend", "category": "water", "item": "water", "priceUsd": 0.5, "devnetWallet": "REPLACE_WITH_DEVNET_PUBKEY_1" },
  { "name": "CityBus", "category": "bus", "item": "bus", "priceUsd": 1.2, "devnetWallet": "REPLACE_WITH_DEVNET_PUBKEY_2" }
]
```

- [ ] **Step 2: Write the failing test**

```ts
// apps/web/tests/merchants.test.ts
import { describe, it, expect } from "vitest";
import { resolveMerchant } from "@/lib/merchants";

describe("resolveMerchant", () => {
  it("resolves a known item from the mock catalog", async () => {
    const m = await resolveMerchant("water", { registryLookup: async () => null });
    expect(m?.name).toBe("AquaVend");
    expect(m?.priceUsd).toBe(0.5);
  });

  it("prefers the registry result when available", async () => {
    const m = await resolveMerchant("water", {
      registryLookup: async () => ({ name: "RegistryAqua", category: "water", item: "water", priceUsd: 0.4, devnetWallet: "X" }),
    });
    expect(m?.name).toBe("RegistryAqua");
  });

  it("returns null for unknown items", async () => {
    const m = await resolveMerchant("rocket", { registryLookup: async () => null });
    expect(m).toBeNull();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd apps/web && pnpm vitest run tests/merchants.test.ts`
Expected: FAIL — cannot find module `@/lib/merchants`.

- [ ] **Step 4: Write minimal implementation**

```ts
// apps/web/src/lib/merchants.ts
import catalog from "../../data/merchants.json";

export interface Merchant {
  name: string;
  category: string;
  item: string;
  priceUsd: number;
  devnetWallet: string;
}

export interface ResolveOpts {
  registryLookup?: (item: string) => Promise<Merchant | null>;
}

export async function resolveMerchant(item: string, opts: ResolveOpts = {}): Promise<Merchant | null> {
  if (opts.registryLookup) {
    const hit = await opts.registryLookup(item).catch(() => null);
    if (hit) return hit;
  }
  const local = (catalog as Merchant[]).find((m) => m.item === item);
  return local ?? null;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd apps/web && pnpm vitest run tests/merchants.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/lib/merchants.ts apps/web/data/merchants.json apps/web/tests/merchants.test.ts
git commit -m "feat: merchant resolver with registry and mock fallback"
```

---

### Task 4: Solana devnet payment executor

**Files:**
- Create: `apps/web/src/lib/payment.ts`
- Test: `apps/web/tests/payment.test.ts`

This module isolates the Solana SDK behind a small interface so it can be unit-tested with an injected connection, and run for real against devnet.

- [ ] **Step 1: Write the failing test**

```ts
// apps/web/tests/payment.test.ts
import { describe, it, expect, vi } from "vitest";
import { executePayment } from "@/lib/payment";
import { Keypair } from "@solana/web3.js";

describe("executePayment", () => {
  it("sends a transfer and returns the signature", async () => {
    const payer = Keypair.generate();
    const fakeConn = {
      getLatestBlockhash: vi.fn().mockResolvedValue({ blockhash: "abc", lastValidBlockHeight: 1 }),
      sendRawTransaction: vi.fn().mockResolvedValue("SIGNATURE123"),
      confirmTransaction: vi.fn().mockResolvedValue({ value: { err: null } }),
    } as any;

    const sig = await executePayment({
      connection: fakeConn,
      payer,
      recipient: Keypair.generate().publicKey.toBase58(),
      lamports: 1000,
    });

    expect(sig).toBe("SIGNATURE123");
    expect(fakeConn.sendRawTransaction).toHaveBeenCalledOnce();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && pnpm vitest run tests/payment.test.ts`
Expected: FAIL — cannot find module `@/lib/payment`.

- [ ] **Step 3: Write minimal implementation**

```ts
// apps/web/src/lib/payment.ts
import {
  Connection, Keypair, PublicKey, SystemProgram,
  Transaction, clusterApiUrl,
} from "@solana/web3.js";

export interface PayArgs {
  connection: Pick<Connection, "getLatestBlockhash" | "sendRawTransaction" | "confirmTransaction">;
  payer: Keypair;
  recipient: string;
  lamports: number;
}

export function devnetConnection(): Connection {
  return new Connection(clusterApiUrl("devnet"), "confirmed");
}

export async function executePayment(args: PayArgs): Promise<string> {
  const { blockhash, lastValidBlockHeight } = await args.connection.getLatestBlockhash();
  const tx = new Transaction({ feePayer: args.payer.publicKey, blockhash, lastValidBlockHeight });
  tx.add(SystemProgram.transfer({
    fromPubkey: args.payer.publicKey,
    toPubkey: new PublicKey(args.recipient),
    lamports: args.lamports,
  }));
  tx.sign(args.payer);
  const sig = await args.connection.sendRawTransaction(tx.serialize());
  await args.connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight });
  return sig;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && pnpm vitest run tests/payment.test.ts`
Expected: PASS (1 test).

- [ ] **Step 5: Manual devnet smoke test (one-time, documented)**

Create `apps/web/scripts/devnet-smoke.md` documenting:
```bash
# Generate a payer keypair, fund it, run a real transfer:
solana-keygen new -o ./data/payer.json
solana airdrop 2 $(solana-keygen pubkey ./data/payer.json) --url devnet
# Replace REPLACE_WITH_DEVNET_PUBKEY_* in data/merchants.json with real devnet pubkeys.
```
Expected: airdrop confirms; merchant wallets populated.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/lib/payment.ts apps/web/tests/payment.test.ts apps/web/scripts/devnet-smoke.md
git commit -m "feat: solana devnet payment executor with injectable connection"
```

---

## Phase 2 — Intent Parsing (Claude)

### Task 5: Claude intent parser

**Files:**
- Create: `apps/web/src/lib/intent.ts`
- Test: `apps/web/tests/intent.test.ts`

The parser takes a transcript and returns a structured action. The Anthropic client is injected so the unit test never hits the network.

- [ ] **Step 1: Write the failing test**

```ts
// apps/web/tests/intent.test.ts
import { describe, it, expect } from "vitest";
import { parseIntent } from "@/lib/intent";

describe("parseIntent", () => {
  it("maps a transcript to a structured purchase action", async () => {
    const fakeClient = {
      messages: {
        create: async () => ({
          content: [{ type: "text", text: '{"item":"water","qty":1,"maxPriceUsd":1}' }],
        }),
      },
    } as any;

    const action = await parseIntent("Jarvis, buy some water", fakeClient);
    expect(action).toEqual({ item: "water", qty: 1, maxPriceUsd: 1 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && pnpm vitest run tests/intent.test.ts`
Expected: FAIL — cannot find module `@/lib/intent`.

- [ ] **Step 3: Write minimal implementation**

```ts
// apps/web/src/lib/intent.ts
import Anthropic from "@anthropic-ai/sdk";

export interface PurchaseAction { item: string; qty: number; maxPriceUsd: number; }

const SYSTEM = `You convert a user's spoken request into a JSON purchase action.
Respond with ONLY minified JSON: {"item": string, "qty": number, "maxPriceUsd": number}.
Known items: "water", "bus". If unclear, choose the closest known item.`;

export async function parseIntent(
  transcript: string,
  client: Pick<Anthropic, "messages"> = new Anthropic(),
): Promise<PurchaseAction> {
  const res = await client.messages.create({
    model: "claude-opus-4-8",
    max_tokens: 200,
    system: SYSTEM,
    messages: [{ role: "user", content: transcript }],
  });
  const block = res.content.find((c: any) => c.type === "text");
  const text = (block as any)?.text ?? "{}";
  return JSON.parse(text) as PurchaseAction;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && pnpm vitest run tests/intent.test.ts`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/intent.ts apps/web/tests/intent.test.ts
git commit -m "feat: claude intent parser with injectable client"
```

---

## Phase 3 — Voice Sidecar (Python)

### Task 6: Voiceprint embedding + cosine match

**Files:**
- Create: `services/voice/voiceprint.py`, `services/voice/requirements.txt`
- Test: `services/voice/tests/test_voiceprint.py`

- [ ] **Step 1: Create requirements + venv**

`services/voice/requirements.txt`:
```
fastapi==0.115.0
uvicorn==0.30.6
resemblyzer==0.1.4
numpy==1.26.4
soundfile==0.12.1
openai-whisper==20231117
python-multipart==0.0.9
pytest==8.3.2
```
Run:
```bash
cd services/voice
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

- [ ] **Step 2: Write the failing test**

```python
# services/voice/tests/test_voiceprint.py
import numpy as np
from voiceprint import cosine_match, average_embedding

def test_average_embedding_normalizes():
    embs = [np.array([1.0, 0.0]), np.array([0.0, 1.0])]
    avg = average_embedding(embs)
    assert avg.shape == (2,)

def test_cosine_match_identical_is_high():
    a = np.array([1.0, 2.0, 3.0])
    assert cosine_match(a, a) > 0.99

def test_cosine_match_orthogonal_is_low():
    a = np.array([1.0, 0.0])
    b = np.array([0.0, 1.0])
    assert cosine_match(a, b) < 0.1
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd services/voice && python -m pytest tests/test_voiceprint.py -v`
Expected: FAIL — cannot import `voiceprint`.

- [ ] **Step 4: Write minimal implementation**

```python
# services/voice/voiceprint.py
import numpy as np
from resemblyzer import VoiceEncoder, preprocess_wav

_encoder = None

def _enc():
    global _encoder
    if _encoder is None:
        _encoder = VoiceEncoder()
    return _encoder

def embed_wav(path: str) -> np.ndarray:
    wav = preprocess_wav(path)
    return _enc().embed_utterance(wav)

def average_embedding(embs: list[np.ndarray]) -> np.ndarray:
    return np.mean(np.stack(embs), axis=0)

def cosine_match(a: np.ndarray, b: np.ndarray) -> float:
    denom = (np.linalg.norm(a) * np.linalg.norm(b)) or 1e-9
    return float(np.dot(a, b) / denom)
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd services/voice && python -m pytest tests/test_voiceprint.py -v`
Expected: PASS (3 tests). Note: `embed_wav` is not unit-tested (needs audio + model); it's exercised in the API integration test.

- [ ] **Step 6: Commit**

```bash
git add services/voice/voiceprint.py services/voice/requirements.txt services/voice/tests/test_voiceprint.py
git commit -m "feat: voiceprint embedding and cosine match"
```

---

### Task 7: FastAPI voice service (/enroll, /verify, /transcribe)

**Files:**
- Create: `services/voice/app.py`
- Test: `services/voice/tests/test_app.py`

- [ ] **Step 1: Write the failing test**

```python
# services/voice/tests/test_app.py
from fastapi.testclient import TestClient
import numpy as np
import app as appmod
from app import app

client = TestClient(app)

def test_verify_returns_score_and_decision(monkeypatch):
    # Enrolled and live embeddings are identical -> high score -> verified
    fixed = np.array([1.0, 2.0, 3.0])
    monkeypatch.setattr(appmod, "embed_upload", lambda f: fixed)
    appmod.STORE["default"] = fixed

    res = client.post("/verify", files={"audio": ("v.wav", b"FAKE", "audio/wav")})
    body = res.json()
    assert res.status_code == 200
    assert body["verified"] is True
    assert body["score"] > 0.99

def test_verify_rejects_when_no_enrollment(monkeypatch):
    appmod.STORE.clear()
    monkeypatch.setattr(appmod, "embed_upload", lambda f: np.array([1.0, 0.0]))
    res = client.post("/verify", files={"audio": ("v.wav", b"FAKE", "audio/wav")})
    assert res.json()["verified"] is False
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd services/voice && python -m pytest tests/test_app.py -v`
Expected: FAIL — cannot import `app`.

- [ ] **Step 3: Write minimal implementation**

```python
# services/voice/app.py
import tempfile
import numpy as np
from fastapi import FastAPI, UploadFile, File
import whisper
from voiceprint import embed_wav, average_embedding, cosine_match

app = FastAPI()
STORE: dict[str, np.ndarray] = {}
THRESHOLD = 0.75
_whisper_model = None

def _save_tmp(f: UploadFile) -> str:
    suffix = ".wav"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    tmp.write(f.file.read())
    tmp.close()
    return tmp.name

def embed_upload(f: UploadFile) -> np.ndarray:
    return embed_wav(_save_tmp(f))

def _wmodel():
    global _whisper_model
    if _whisper_model is None:
        _whisper_model = whisper.load_model("base")
    return _whisper_model

@app.post("/enroll")
async def enroll(samples: list[UploadFile] = File(...)):
    embs = [embed_upload(s) for s in samples]
    STORE["default"] = average_embedding(embs)
    return {"enrolled": True, "count": len(embs)}

@app.post("/verify")
async def verify(audio: UploadFile = File(...)):
    enrolled = STORE.get("default")
    if enrolled is None:
        return {"verified": False, "score": 0.0, "reason": "no-enrollment"}
    live = embed_upload(audio)
    score = cosine_match(enrolled, live)
    return {"verified": score >= THRESHOLD, "score": score}

@app.post("/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    path = _save_tmp(audio)
    result = _wmodel().transcribe(path)
    return {"text": result["text"].strip()}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd services/voice && python -m pytest tests/test_app.py -v`
Expected: PASS (2 tests).

- [ ] **Step 5: Manual run check**

Run: `cd services/voice && uvicorn app:app --port 8000`
Then in another shell: `curl -s localhost:8000/docs -o /dev/null -w "%{http_code}\n"`
Expected: `200`.

- [ ] **Step 6: Commit**

```bash
git add services/voice/app.py services/voice/tests/test_app.py
git commit -m "feat: fastapi voice service enroll/verify/transcribe"
```

---

## Phase 4 — Orchestration API Routes

### Task 8: `/api/verify` route (proxy to sidecar + mint mandate)

**Files:**
- Create: `apps/web/src/app/api/verify/route.ts`, `apps/web/src/lib/session.ts`
- Test: `apps/web/tests/session.test.ts`

`session.ts` holds the current in-memory mandate (single-user demo).

- [ ] **Step 1: Write the failing test**

```ts
// apps/web/tests/session.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { setMandate, getMandate, clearMandate } from "@/lib/session";
import { mintMandate } from "@/lib/mandate";

describe("session", () => {
  beforeEach(() => clearMandate());
  it("stores and retrieves the active mandate", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 1000, voiceScore: 0.9 });
    setMandate(m);
    expect(getMandate()?.mandateId).toBe(m.mandateId);
  });
  it("returns null when no mandate set", () => {
    expect(getMandate()).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && pnpm vitest run tests/session.test.ts`
Expected: FAIL — cannot find module `@/lib/session`.

- [ ] **Step 3: Write minimal implementation**

```ts
// apps/web/src/lib/session.ts
import type { Mandate } from "./mandate";

let active: Mandate | null = null;
export function setMandate(m: Mandate) { active = m; }
export function getMandate(): Mandate | null { return active; }
export function clearMandate() { active = null; }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && pnpm vitest run tests/session.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Write the verify route**

```ts
// apps/web/src/app/api/verify/route.ts
import { NextRequest, NextResponse } from "next/server";
import { mintMandate } from "@/lib/mandate";
import { setMandate } from "@/lib/session";

const VOICE_URL = process.env.VOICE_URL ?? "http://localhost:8000";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const proxied = new FormData();
  proxied.append("audio", form.get("audio") as Blob);

  const r = await fetch(`${VOICE_URL}/verify`, { method: "POST", body: proxied });
  const v = await r.json();
  if (!v.verified) return NextResponse.json({ verified: false, score: v.score }, { status: 401 });

  const mandate = mintMandate({
    budgetUsd: 5,
    categories: ["water", "bus"],
    ttlMs: 600_000,
    voiceScore: v.score,
  });
  setMandate(mandate);
  return NextResponse.json({ verified: true, mandate });
}
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/lib/session.ts apps/web/src/app/api/verify/route.ts apps/web/tests/session.test.ts
git commit -m "feat: verify route proxies sidecar and mints session mandate"
```

---

### Task 9: `/api/purchase` route (the full authorized flow)

**Files:**
- Create: `apps/web/src/app/api/purchase/route.ts`, `apps/web/src/lib/orchestrator.ts`
- Test: `apps/web/tests/orchestrator.test.ts`

The orchestrator is pure logic (no Next types) so it can be unit-tested: given a mandate + transcript + injected deps, it verifies the mandate, resolves the merchant, executes payment, and logs.

- [ ] **Step 1: Write the failing test**

```ts
// apps/web/tests/orchestrator.test.ts
import { describe, it, expect } from "vitest";
import { runPurchase } from "@/lib/orchestrator";
import { mintMandate } from "@/lib/mandate";
import { AuditLog } from "@/lib/audit";

describe("runPurchase", () => {
  it("executes a payment within the mandate and logs it", async () => {
    const mandate = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    const log = new AuditLog();
    const res = await runPurchase({
      mandate,
      transcript: "buy some water",
      log,
      parse: async () => ({ item: "water", qty: 1, maxPriceUsd: 1 }),
      resolve: async () => ({ name: "AquaVend", category: "water", item: "water", priceUsd: 0.5, devnetWallet: "WALLET" }),
      pay: async () => "SIG_OK",
    });
    expect(res.ok).toBe(true);
    expect(res.txSig).toBe("SIG_OK");
    expect(mandate.spentUsd).toBe(0.5);
    expect(log.all()).toHaveLength(1);
  });

  it("refuses when the mandate rejects the item", async () => {
    const mandate = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    const log = new AuditLog();
    const res = await runPurchase({
      mandate,
      transcript: "buy beer",
      log,
      parse: async () => ({ item: "beer", qty: 1, maxPriceUsd: 1 }),
      resolve: async () => ({ name: "X", category: "beer", item: "beer", priceUsd: 0.5, devnetWallet: "W" }),
      pay: async () => "SHOULD_NOT_HAPPEN",
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("category");
    expect(log.all()).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && pnpm vitest run tests/orchestrator.test.ts`
Expected: FAIL — cannot find module `@/lib/orchestrator`.

- [ ] **Step 3: Write minimal implementation**

```ts
// apps/web/src/lib/orchestrator.ts
import { Mandate, checkMandate } from "./mandate";
import { AuditLog } from "./audit";
import type { PurchaseAction } from "./intent";
import type { Merchant } from "./merchants";

export interface OrchestratorDeps {
  mandate: Mandate;
  transcript: string;
  log: AuditLog;
  parse: (t: string) => Promise<PurchaseAction>;
  resolve: (item: string) => Promise<Merchant | null>;
  pay: (recipient: string, lamports: number) => Promise<string>;
}

export interface PurchaseResult {
  ok: boolean;
  reason?: string;
  txSig?: string;
  merchant?: string;
  amountUsd?: number;
}

const USD_PER_SOL = 150; // demo-fixed conversion

export async function runPurchase(d: OrchestratorDeps): Promise<PurchaseResult> {
  const action = await d.parse(d.transcript);
  const merchant = await d.resolve(action.item);
  if (!merchant) return { ok: false, reason: "no-merchant" };

  const check = checkMandate(d.mandate, { item: action.item, amountUsd: merchant.priceUsd });
  if (!check.ok) return { ok: false, reason: check.reason };

  const lamports = Math.round((merchant.priceUsd / USD_PER_SOL) * 1e9);
  const txSig = await d.pay(merchant.devnetWallet, lamports);

  d.mandate.spentUsd += merchant.priceUsd;
  d.log.append({ mandateId: d.mandate.mandateId, item: action.item, amountUsd: merchant.priceUsd, txSig });

  return { ok: true, txSig, merchant: merchant.name, amountUsd: merchant.priceUsd };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && pnpm vitest run tests/orchestrator.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Write the purchase route (wires real deps)**

```ts
// apps/web/src/app/api/purchase/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getMandate } from "@/lib/session";
import { runPurchase } from "@/lib/orchestrator";
import { parseIntent } from "@/lib/intent";
import { resolveMerchant } from "@/lib/merchants";
import { executePayment, devnetConnection } from "@/lib/payment";
import { AuditLog } from "@/lib/audit";
import { Keypair } from "@solana/web3.js";
import fs from "fs";

const sharedLog = new AuditLog();

export async function POST(req: NextRequest) {
  const mandate = getMandate();
  if (!mandate) return NextResponse.json({ ok: false, reason: "no-mandate" }, { status: 401 });

  const { transcript } = await req.json();
  const payerSecret = JSON.parse(fs.readFileSync(process.env.PAYER_KEYPAIR ?? "./data/payer.json", "utf8"));
  const payer = Keypair.fromSecretKey(Uint8Array.from(payerSecret));
  const connection = devnetConnection();

  const res = await runPurchase({
    mandate,
    transcript,
    log: sharedLog,
    parse: (t) => parseIntent(t),
    resolve: (item) => resolveMerchant(item),
    pay: (recipient, lamports) => executePayment({ connection, payer, recipient, lamports }),
  });

  return NextResponse.json({ ...res, audit: sharedLog.all() }, { status: res.ok ? 200 : 403 });
}
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/lib/orchestrator.ts apps/web/src/app/api/purchase/route.ts apps/web/tests/orchestrator.test.ts
git commit -m "feat: purchase orchestrator and authorized payment route"
```

---

### Task 10: `/api/enroll` route

**Files:**
- Create: `apps/web/src/app/api/enroll/route.ts`

- [ ] **Step 1: Write the route**

```ts
// apps/web/src/app/api/enroll/route.ts
import { NextRequest, NextResponse } from "next/server";

const VOICE_URL = process.env.VOICE_URL ?? "http://localhost:8000";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const proxied = new FormData();
  for (const sample of form.getAll("samples")) proxied.append("samples", sample as Blob);
  const r = await fetch(`${VOICE_URL}/enroll`, { method: "POST", body: proxied });
  return NextResponse.json(await r.json(), { status: r.status });
}
```

- [ ] **Step 2: Manual check (after sidecar running)**

Run the dev server (`pnpm dev`) and confirm the route compiles without type errors:
`cd apps/web && pnpm exec tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/api/enroll/route.ts
git commit -m "feat: enroll route proxies samples to voice sidecar"
```

---

## Phase 5 — Jarvis Web UI

### Task 11: Mic capture hook + components

**Files:**
- Create: `apps/web/src/components/MicButton.tsx`, `SessionPanel.tsx`, `AuditLog.tsx`, `apps/web/src/lib/useRecorder.ts`

- [ ] **Step 1: Recorder hook**

```ts
// apps/web/src/lib/useRecorder.ts
"use client";
import { useRef, useState } from "react";

export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const chunks = useRef<Blob[]>([]);
  const rec = useRef<MediaRecorder | null>(null);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks.current = [];
    rec.current = new MediaRecorder(stream);
    rec.current.ondataavailable = (e) => chunks.current.push(e.data);
    rec.current.start();
    setRecording(true);
  }

  function stop(): Promise<Blob> {
    return new Promise((resolve) => {
      const r = rec.current!;
      r.onstop = () => resolve(new Blob(chunks.current, { type: "audio/wav" }));
      r.stop();
      setRecording(false);
    });
  }

  return { recording, start, stop };
}
```

- [ ] **Step 2: MicButton component**

```tsx
// apps/web/src/components/MicButton.tsx
"use client";
import { useRecorder } from "@/lib/useRecorder";

export function MicButton({ onAudio, label }: { onAudio: (b: Blob) => void; label: string }) {
  const { recording, start, stop } = useRecorder();
  return (
    <button
      onClick={async () => (recording ? onAudio(await stop()) : start())}
      style={{ padding: "1rem 2rem", borderRadius: 999, fontSize: 18,
               background: recording ? "#c0392b" : "#2d6cdf", color: "white" }}
    >
      {recording ? "● Listening… (tap to stop)" : `🎤 ${label}`}
    </button>
  );
}
```

- [ ] **Step 3: SessionPanel + AuditLog components**

```tsx
// apps/web/src/components/SessionPanel.tsx
"use client";
export function SessionPanel({ mandate }: { mandate: any }) {
  if (!mandate) return <p>No active session. Verify your voice to begin.</p>;
  return (
    <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 12 }}>
      <strong>Session mandate</strong>
      <div>Budget: ${mandate.budgetUsd} · Spent: ${mandate.spentUsd}</div>
      <div>Categories: {mandate.categories.join(", ")}</div>
      <div>Voice score: {mandate.voiceScore?.toFixed?.(2)}</div>
      <div>Expires: {new Date(mandate.expiresAt).toLocaleTimeString()}</div>
    </div>
  );
}
```

```tsx
// apps/web/src/components/AuditLog.tsx
"use client";
export function AuditLog({ entries }: { entries: any[] }) {
  return (
    <div>
      <strong>📜 Audit log</strong>
      <ul>
        {entries.map((e, i) => (
          <li key={i}>{e.at}: {e.item} ${e.amountUsd} → {e.txSig.slice(0, 8)}…</li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 4: Type-check**

Run: `cd apps/web && pnpm exec tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components apps/web/src/lib/useRecorder.ts
git commit -m "feat: mic capture hook and Jarvis UI components"
```

---

### Task 12: Main page wiring (enroll → verify → purchase)

**Files:**
- Modify: `apps/web/src/app/page.tsx`

- [ ] **Step 1: Write the page**

```tsx
// apps/web/src/app/page.tsx
"use client";
import { useState } from "react";
import { MicButton } from "@/components/MicButton";
import { SessionPanel } from "@/components/SessionPanel";
import { AuditLog } from "@/components/AuditLog";

export default function Home() {
  const [mandate, setMandate] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [status, setStatus] = useState("");

  async function verify(audio: Blob) {
    setStatus("Verifying voice…");
    const fd = new FormData();
    fd.append("audio", audio, "v.wav");
    const r = await fetch("/api/verify", { method: "POST", body: fd });
    const j = await r.json();
    if (!j.verified) return setStatus(`❌ Voice not verified (score ${j.score?.toFixed?.(2)})`);
    setMandate(j.mandate);
    setStatus("✅ Verified — session open");
    // transcribe + purchase in one go
    const t = new FormData();
    t.append("audio", audio, "v.wav");
    const tr = await fetch(`${process.env.NEXT_PUBLIC_VOICE_URL ?? ""}/api/transcribe`, { method: "POST", body: t }).catch(() => null);
    const transcript = tr ? (await tr.json()).text : "buy some water";
    await purchase(transcript, j.mandate);
  }

  async function purchase(transcript: string, m: any) {
    setStatus(`Purchasing: "${transcript}"…`);
    const r = await fetch("/api/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript }),
    });
    const j = await r.json();
    if (!j.ok) return setStatus(`❌ ${j.reason}`);
    setMandate({ ...m, spentUsd: (m.spentUsd ?? 0) + j.amountUsd });
    setAudit(j.audit ?? []);
    setStatus(`✅ Bought ${j.merchant} for $${j.amountUsd} — no wallet popup`);
  }

  return (
    <main style={{ maxWidth: 640, margin: "3rem auto", fontFamily: "system-ui" }}>
      <h1>jarvismaxxing</h1>
      <p>Voice-authorized agentic payments on Solana devnet.</p>
      <MicButton label="Speak to Jarvis" onAudio={verify} />
      <p>{status}</p>
      <SessionPanel mandate={mandate} />
      <AuditLog entries={audit} />
    </main>
  );
}
```

- [ ] **Step 2: Add a transcribe API route (proxy)**

```ts
// apps/web/src/app/api/transcribe/route.ts
import { NextRequest, NextResponse } from "next/server";
const VOICE_URL = process.env.VOICE_URL ?? "http://localhost:8000";
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const proxied = new FormData();
  proxied.append("audio", form.get("audio") as Blob);
  const r = await fetch(`${VOICE_URL}/transcribe`, { method: "POST", body: proxied });
  return NextResponse.json(await r.json(), { status: r.status });
}
```
Update the page fetch to call `/api/transcribe` (not the external URL): replace the transcribe fetch line with
`const tr = await fetch("/api/transcribe", { method: "POST", body: t });`

- [ ] **Step 3: Type-check**

Run: `cd apps/web && pnpm exec tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/page.tsx apps/web/src/app/api/transcribe/route.ts
git commit -m "feat: wire enroll/verify/transcribe/purchase in Jarvis UI"
```

---

## Phase 6 — End-to-End Demo

### Task 13: Run book + full demo validation

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write the run book**

`README.md`:
```markdown
# jarvismaxxing

## Run (3 terminals)
1. Voice sidecar: `cd services/voice && source .venv/bin/activate && uvicorn app:app --port 8000`
2. Web app: `cd apps/web && pnpm dev`
3. Env: create `apps/web/.env.local` with `ANTHROPIC_API_KEY=...`, `VOICE_URL=http://localhost:8000`, `PAYER_KEYPAIR=./data/payer.json`

## Devnet prep
- `solana-keygen new -o apps/web/data/payer.json`
- `solana airdrop 2 $(solana-keygen pubkey apps/web/data/payer.json) --url devnet`
- Put real devnet pubkeys into `apps/web/data/merchants.json`

## Demo script
1. Enroll voice (3 samples) — POST /api/enroll
2. Tap "Speak to Jarvis", say "buy some water"
3. Watch: verified → mandate opens → payment on devnet → audit entry, no wallet popup
4. Say "buy some water" again — no re-auth (session still open)
```

- [ ] **Step 2: Run the full test suite**

Run: `cd apps/web && pnpm vitest run` and `cd services/voice && python -m pytest -v`
Expected: all green.

- [ ] **Step 3: Manual end-to-end (devnet)**

Follow the demo script. Confirm:
- S2: impostor voice rejected, enrolled voice accepted
- S4: water purchased on devnet, real tx signature, no wallet popup
- S5: second purchase needs no re-auth
- S6: audit log shows both entries with mandate id + tx sig

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: run book and demo script"
```

---

## Self-Review

**Spec coverage:**
- Problem/approval-gap framing → documented in README + PRD (context, not code) ✓
- Biometric voice verification → Task 6, 7 (voiceprint + /verify), S2 ✓
- Session mandate (budget/time/category) → Task 2, validated in Task 9 ✓
- Frictionless payment, no popup → Task 4, 9 (server-side payer keypair), S4 ✓
- No re-auth within session → Task 8 (session store) + Task 12 (UI reuse), S5 ✓
- Audit trail → Task 1, written in Task 9, shown in Task 11/12, S6 ✓
- Merchant registry → mock fallback → Task 3 ✓
- Claude intent parsing → Task 5, wired in Task 9 ✓
- Whisper STT → Task 7 /transcribe, wired in Task 12 ✓
- Jarvis web UI → Tasks 11, 12 ✓
- Bus ticket stretch goal → present in `merchants.json` catalog, not required path ✓
- Out of scope (mainnet, multi-user, cart, liveness) → not implemented ✓

**Placeholder scan:** No "TODO/TBD" in code steps. The only literal placeholders are `REPLACE_WITH_DEVNET_PUBKEY_*` in `merchants.json`, intentionally replaced in Task 4 Step 5 / Task 13 devnet prep. ✓

**Type consistency:** `Mandate`, `PurchaseAction`, `Merchant`, `AuditEntry` used consistently across mandate.ts, intent.ts, merchants.ts, orchestrator.ts. `runPurchase` deps (`parse`/`resolve`/`pay`) match the route wiring in Task 9. `checkMandate` reasons (`expired`/`category`/`budget`) match orchestrator return + tests. ✓

---

*Plan complete. Next: execute task-by-task.*
