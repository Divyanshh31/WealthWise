# WealthWise workspace guide

The development preview runs at [127.0.0.1:8081](http://127.0.0.1:8081/). Choose **Explore with sample data**. Use fictional records and documents. The preview is isolated from the usual app on port 8080.

## Five-minute demo

Opening WealthWise, refreshing a workspace URL, signing in or registering starts at the homepage. The 50-second tutorial shows the homepage, dashboard, transactions, loans, and savings goals with fictional data. Select **Enable sound** to hear the effects or choose a chapter to jump ahead. Reduced-motion visitors can start it manually. After refreshing a signed-in workspace, **Continue where you left off** returns to that page. **Open your dashboard** uses the preferred workspace screen. **Explore with sample data** goes straight into a disposable workspace.

1. Open **Overview**. Select a category to open its ledger entries. Scroll to **My dashboard**, choose **Arrange widgets**, then hide or move a panel. The arrows are the keyboard alternative to dragging.
2. Select the floating star or press **Alt+A**. Ask “Show expenses above ₹5,000”. Try “Add ₹450 expense for Swiggy”. Check the proposed currency, date, amount and workspace. **Cancel** leaves the ledger unchanged. **Confirm & save** writes the entry using your current permissions.
3. In **AI assistant**, ask “What if I cut expenses by 15%?” followed by “What about 20%?”. Use the sliders to explore alternatives. The experiment keeps income and debt payments fixed.
4. Upload two synthetic text files with different early repayment clauses. Open **Compare document passages** and search for “early repayment”. The search covers the workspace and filters the retrieved results by file. Check the source passages before relying on an answer. A missing passage may just fall outside the search results.
5. Open **What-if simulator**, pick **Car purchase**, then **Save comparison**. Select **Education** to see the lines together. Change the interest rate or duration. Scroll down to the separate server calculator for repayment strategies, simulated risk, goal timing and the amortisation schedule.
6. In **Settings**, try a colour theme, compact spacing, reduced effects, a profile photo or an alternative start screen. Use **Alt+P** for the full privacy cover. **Hide amounts** only obscures common number displays, so use the full cover before sharing your screen.

## Navigation

| Control | What it does |
| --- | --- |
| Ctrl+K or Cmd+K | Search pages and financial records in the active workspace. Type T, G, B, A, S, R or D and press Enter for transaction, goal, budget, assistant, simulator, report or dark mode. |
| Shortcuts and Pin | Open the floating rail, keep frequently used pages handy and revisit recent sections. |
| Month and workspace selectors | Change the financial context. Family totals include shared entries only. |
| Mobile dock | Jump to Overview, Transactions, Savings goals, the assistant or Settings. |

## Reading the results

- **Money flow** splits the selected month's income and any shortfall across expenses, debt payments and available cash. The wellness gauge is experimental.
- **Transactions** shows daily spending, a configurable payday split and possible recurring expenses based on matching descriptions across three months. UPI labels use transaction text.
- **Budgets** estimates end-of-month spend from the pace so far. **Savings goals** assumes a constant monthly contribution and no returns when previewing an alternative.
- **Investments** uses manually entered prices. SIP, deposit and retirement-account estimates use simplified compounding. EPF and PPF estimates do not model statutory rules. Currency conversions in the lab use the rate entered there.
- **Wealth Twin** calculates an INR cash balance plus accumulated monthly investments. It assumes constant recorded payments and ignores taxes, inflation, loan principal still owed and resale value. A negative cash balance indicates an unfunded scenario. The separate server simulator and saved reports have their own assumptions.
- **Insights** compares recorded expenses with the server forecast. The financial-year report uses April through March. Use **Print story / preview PDF** for the selected widgets. The existing **Download PDF** produces the standard server report.

## Privacy and limits

Chat tools use live dashboard values. Reopening a chart can reflect changed data. Chat threads hold up to 20 turns each and eight archived threads per context. Personal chats can be kept on this device by opting in. That stores questions, figures and retrieved document excerpts in browser local storage. Disable retention and clear current and archived chats to remove them. Shared chats stay in tab storage. Layout settings, nicknames, profile photos and check-in dates are browser preferences. Comparison plans and calculator estimates are tab-local.

Voice input and playback depend on browser support, available voices and permissions. The browser may process speech online. The app asks before starting. Typed commands for new entries use supported English phrases and INR. Unsupported phrasing may go to document search. Document retrieval, server calculations and local chart tools are separate capabilities. No bank or credit bureau is connected.
