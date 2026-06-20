# Devnet Smoke Test

Generate a payer keypair, fund it, run a real transfer:
```bash
solana-keygen new -o ./data/payer.json
solana airdrop 2 $(solana-keygen pubkey ./data/payer.json) --url devnet
```

Replace REPLACE_WITH_DEVNET_PUBKEY_* in data/merchants.json with real devnet pubkeys.
