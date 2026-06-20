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
