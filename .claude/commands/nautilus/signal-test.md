Run a dry-run signal cycle against the current price buffer and print the full SignalResult to the terminal.

Steps:
1. Read src/fetcher/index.ts to understand getBuffer()
2. Call getBuffer() and log the current buffer length
3. Call computeSignal() from src/engine/index.ts with the buffer
4. Print the full SignalResult as formatted JSON
5. Print a human-readable summary: direction, RSI-14, EMA cross status, sweep, MSS, FVG