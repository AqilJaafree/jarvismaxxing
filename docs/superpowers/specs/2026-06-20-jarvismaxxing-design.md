# jarvismaxxing — Product Requirements Document (PRD)

**Date:** 2026-06-20
**Status:** Approved design — ready for implementation planning
**Type:** Hackathon project (Solana + agentic payments)

---

## 1. One-Liner

A voice-authorized AI payment agent that solves the agentic **"approval gap."** Your biometric voiceprint is the signed mandate, so the agent trans
acts within a bounded session budget — no per-transaction wallet confirmation friction.

---

## 2. Problem Statement

### 2.1 The core structural tension
Current payment rails were not built for autonomous AI agents. A central challenge (per the IMF note) is the interaction between **probabilistic, adaptive AI decision-making** and the **deterministic, auditable requirements** of payment infrastructure. Payment systems need predictability and auditability; LLMs give you neither by default. The unanswered question every transaction raises: **"Did the user actually approve this?"**

### 2.2 The "approval gap" — the friction that defeats the point
Even though agents *can* pay autonomously, most flows still require a **human wallet confirmation per transaction**, which is economically absurd at micropayment scale:

- x402 saw ~**2.89M transactions in May 2026**, average size **$0.52**.
- A 5–15 second manual confirmation on each = **4,000–12,000 user-hours of approval friction per month**.
- At $25/hour time value, each confirmation costs **$0.03–$0.10** — material for a $0.52 transaction, and absurd for a $0.01 API call.
- **When human approval cost per transaction approaches or exceeds the transaction value, the utility of micropayments collapses.**

This is why every major actor building agentic payment infrastructure now concentrates on **authorization frameworks** (e.g. AP2's signed mandates).

### 2.3 Our wedge
jarvismaxxing replaces per-transaction confirmation with **one biometric voice authorization that opens a bounded, auditable spending session.** This is:
- **Frictionless** for the human (authorize once, agent acts within limits).
- **Predictable and auditable** for the rails (every action bound to a signed mandate with explicit caps).

---

## 3. Goals & Non-Goals

### 3.1 Goals
- Demonstrate **biometric voice authorization** as a substitute for per-transaction wallet confirmation.
- Issue a **session mandate** (time-boxed, amount-capped, category-scoped) on successful voice verification.
- Execute a real Solana payment on **devnet** via `@solana/pay`, with **no wallet popup** at transaction time.
- Produce a **deterministic audit trail** binding every transaction to its mandate.
- Deliver a polished, demoable **web UI** in the spirit of the public "Jarvis" voice-assistant UIs.

### 3.2 Non-Goals (explicit YAGNI for hackathon)
- Mainnet deployment, real merchants, or real fiat settlement.
- Multi-user accounts or cloud-hosted voiceprint storage (local store only).
- Groceries / multi-item cart flow.
- Production-grade anti-spoofing / liveness detection (note as future work).

---

## 4. Users & Success Criteria

### 4.1 Primary user
A "verified voice" user who enrolls once, then delegates spending to a Jarvis-style agent via voice.

### 4.2 Success criteria (demo-day)
| # | Criterion | Pass condition |
|---|-----------|----------------|
| S1 | Voice enrollment | User records 3 samples; voiceprint stored locally |
| S2 | Biometric verification | Live voice matches enrolled voiceprint above threshold; impostor voice is rejected |
| S3 | Session mandate | On pass, a signed mandate is minted with explicit budget/time/category caps |
| S4 | Frictionless payment | "Buy some water" executes on devnet with **no wallet popup** |
| S5 | No re-auth within session | A second in-session purchase requires **no new voice auth** (visibly demonstrates eliminated friction) |
| S6 | Audit trail | Every transaction logged with who/what/when/mandate-id |

---

## 5. Architecture

```
┌─────────────────────────────────────────────────────────┐
│  1. JARVIS WEB UI (React / Next.js)                      │
│     Mic capture · enrollment · session/budget display     │
│     · live transaction log                                │
└───────────────┬─────────────────────────────────────────┘
                │ audio + intent
┌───────────────▼─────────────────────────────────────────┐
│  2. VOICE AUTH SERVICE (Node + Python sidecar)           │
│     • Enrollment: record → voiceprint embedding           │
│     • Verify: live voice → cosine match vs enrolled        │
│     • SpeechBrain / Resemblyzer (open source)            │
│     • Whisper → speech-to-text for intent                 │
└───────────────┬─────────────────────────────────────────┘
                │ verified=true → issue session mandate
┌───────────────▼─────────────────────────────────────────┐
│  3. AGENT ORCHESTRATOR (Claude API)                      │
│     • Parse intent ("buy some water")                     │
│     • Resolve merchant (registry → mock fallback)         │
│     • Enforce session budget / limits                     │
│     • Trigger payment within mandate                      │
└───────────────┬─────────────────────────────────────────┘
                │ authorized action
┌───────────────▼─────────────────────────────────────────┐
│  4. PAYMENT LAYER (Solana devnet)                        │
│     • npx @solana/pay claude "buy some water with pay"    │
│     • Mock merchant catalog (water, bus) w/ devnet wallets│
│     • Signed session mandate as on-chain memo / audit log │
└─────────────────────────────────────────────────────────┘
```

---

## 6. Components & Responsibilities

| Component | Responsibility | Inputs | Outputs | Depends on |
|-----------|----------------|--------|---------|------------|
| **Enrollment** | Record 3 voice samples, compute & store voiceprint embedding | mic audio | stored embedding | SpeechBrain/Resemblyzer |
| **Voice Verifier** | Live voice → cosine similarity vs enrolled; pass/fail at threshold | live audio, stored embedding | `{verified, score}` | embedding store |
| **Session Mandate** | On voice-pass, mint signed budget mandate | verifier result | mandate `{id, budget, expiry, categories}` | verifier |
| **Intent Parser** | Whisper transcript → Claude → structured action | transcript | `{item, qty, maxPrice}` | Whisper, Claude API |
| **Merchant Resolver** | Registry lookup → mock catalog fallback | parsed item | merchant `{name, devnetWallet, price}` | catalog JSON, registry |
| **Payment Executor** | Run Solana Pay within mandate limits; write audit entry | action + mandate | tx signature, audit entry | @solana/pay, devnet |
| **Audit Log** | Append-only record binding tx → mandate | tx result | log entry `{who, what, when, mandateId, sig}` | — |

---

## 7. Data Flow — Hero Demo ("Buy some water")

1. **Enroll (one-time):** User records 3 voice samples → voiceprint embedding stored locally.
2. **Invoke:** User clicks mic and says *"Jarvis, buy some water."*
3. **Verify:** Voice Verifier matches live voice to enrolled voiceprint (biometric pass).
4. **Mandate:** On pass, mint a **session mandate** — e.g. `$5 budget · 10 min · {water, bus} categories`.
5. **Parse & resolve:** Whisper transcribes → Claude parses intent → Merchant Resolver returns the water vendor's devnet wallet + price.
6. **Pay:** Payment Executor runs `@solana/pay` on devnet **within mandate limits** — **no wallet popup**.
7. **Confirm:** UI shows `✅ verified · 💧 water purchased · 📜 audit log entry`.
8. **Repeat (bonus):** A second in-session purchase needs **no re-auth** — visibly demonstrates the eliminated friction.

---

## 8. Authorization Model — Session Mandate

- One voice authorization = a **time-boxed, amount-capped, category-scoped** mandate.
- The agent transacts freely **within** the mandate's limits.
- **Re-authorization** (fresh voice auth) is required when:
  - the mandate **expires** (time window elapsed), or
  - the **budget is exhausted**, or
  - a request falls **outside the authorized category set**.
- Every transaction writes an **audit entry** (who / what / when / mandate-id / tx signature), satisfying the deterministic + auditable requirement the IMF note demands.

### Mandate shape (illustrative)
```json
{
  "mandateId": "m_8f2a...",
  "userId": "voiceprint:local",
  "budgetUsd": 5.00,
  "spentUsd": 0.52,
  "categories": ["water", "bus"],
  "issuedAt": "2026-06-20T10:00:00Z",
  "expiresAt": "2026-06-20T10:10:00Z",
  "voiceScore": 0.91
}
```

---

## 9. Technology Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Web UI | React / Next.js | Browser mic access; reuse public Jarvis UI inspiration; easy live demo |
| Voice biometrics | SpeechBrain or Resemblyzer (Python sidecar) | Open-source speaker verification, true voiceprint match |
| Speech-to-text | OpenAI Whisper (local/open) | Robust transcription for intent parsing |
| Agent brain | Claude API (Anthropic) | Intent parsing, merchant resolution, orchestration; matches "Jarvis" assistant vibe |
| Payment | `@solana/pay` on **devnet** | Required payment layer; `npx @solana/pay claude "buy some water with pay"` |
| Merchant discovery | Registry lookup → mock catalog fallback | Authentic narrative with reliable demo fallback |
| Storage | Local (embedding + audit log) | No cloud dependency for hackathon |

---

## 10. Scope & Roadmap

### 10.1 Must-have (guaranteed demo)
- Voice enrollment + biometric verification.
- Session mandate issuance.
- "Buy some water" on devnet with no wallet popup.
- Audit trail + no re-auth within session.

### 10.2 Stretch goal (documented, not guaranteed)
- **Bus ticket** purchase flow (needs a mock ticket merchant on devnet).

### 10.3 Future work (out of scope now)
- Tiered mandate model (micropayments flow freely under a threshold; large payments require fresh voice).
- Liveness / anti-spoofing detection.
- Mainnet + real merchants + multi-user cloud accounts.
- Groceries / multi-item cart.

---

## 11. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Voice match unreliable live (noise) | Demo fails at S2 | Tune threshold; record enrollment in demo environment; fallback enrolled sample |
| Whisper/Claude latency | Sluggish demo | Pre-warm services; short prompts; cache merchant catalog |
| Devnet flakiness | Payment fails at S4 | Pre-fund devnet wallets; retry logic; local audit log proceeds regardless |
| Voice spoofing (playback attack) | Credibility question from judges | Acknowledge as known limitation; cite liveness detection as future work |
| Merchant registry unavailable | Resolver fails | Mock catalog fallback is always present |

---

## 12. Open Questions

- Exact voice-match threshold (tune during integration).
- Whether mandate is signed by a real keypair vs. simulated for demo (lean simulated unless time allows).
- On-chain memo format for audit binding (memo program vs. off-chain log).

---

*Approved 2026-06-20. Next step: implementation plan (writing-plans).*
