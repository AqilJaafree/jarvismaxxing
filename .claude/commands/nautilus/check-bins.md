Given current Meteora pool data, calculate and print the optimal bin range using the 69-bin constraint.

Steps:
1. Fetch current pool data: curl -s "https://dlmm-api.meteora.ag/v1/pool/${METEORA_POOL_ADDRESS}" | jq "{price: .current_price, bin: .active_bin_id, step: .bin_step}"
2. Ask: "Bias? LONG or SHORT"
3. Calculate bin range:
   - LONG bias: lower = activeBinId - 10, upper = lower + 68
   - SHORT bias: lower = activeBinId - 58, upper = lower + 68
4. Print: activeBinId, lower bound, upper bound, current price, bin step