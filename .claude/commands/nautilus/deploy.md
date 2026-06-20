Build, run all tests, smoke test, then print deploy instructions for human to execute.

Steps:
1. Run: pnpm typecheck -- must exit 0
2. Run: pnpm test -- all unit tests must pass
3. Run: pnpm build -- must produce dist/
4. Run: node dist/index.js --dry-run -- must exit 0
5. Print: "All checks passed. Run railway up to deploy. Confirm before proceeding."
6. STOP -- do not run railway up. Human must confirm and run it.