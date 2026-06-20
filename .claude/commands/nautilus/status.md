Print a live status summary: Railway health, current XAUt price, last sent signal.

Steps:
1. Check Railway health: curl -s https://<your-railway-domain>/health
2. Fetch live price: curl -s "https://dlmm-api.meteora.ag/v1/pool/${METEORA_POOL_ADDRESS}" | jq "{price: .current_price, volume: .trade_volume_24h}"
3. Read ./tmp/cooldown.json (or /data/cooldown.json if RAILWAY_ENVIRONMENT is set) and print last signal direction and timestamp
4. Print all three as a formatted summary