Add a new macro event to config/macro-events.json.

Steps:
1. Ask: "Event name?" (e.g. "ECB Rate Decision")
2. Ask: "Date? (YYYY-MM-DD)"
3. Ask: "Block window in hours? (default: 4)"
4. Read config/macro-events.json
5. Append the new event: { "name": "<name>", "date": "<date>", "windowHours": <hours> }
6. Write the updated array back to config/macro-events.json
7. Run: pnpm test src/filter/macro.test.ts to confirm parsing still works
8. Commit: git commit -m "chore: add macro event <name> on <date>"