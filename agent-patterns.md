# Agent patterns

How the coding agent approaches design work in this project, written by Backstage after each request.
The reasons are the agent's own account, summarised. Backstage rewrites this file, so keep your own notes elsewhere.

## Recurring

- Tests its own change against the untouched base code to see whether a failure is its fault. (seen 1 time)
- Gives a plain progress report with time estimates and admits its own mistakes when asked. (seen 1 time)
- Builds throwaway copies on separate ports to reproduce a flaky failure faster. (seen 1 time)
- Records an unproven cause as likely rather than proven instead of spending more time on it. (seen 1 time)

## By request

### 2026-12-25, Explain progress and chase a flaky check

- Asked: What's the progress - why is it taking so long?
- Looked up before changing: none of design system, decision log or contracts
- Looked for: It looked for why the "Before and after" switch on the compare view showed up only sometimes. It searched for the pairAt logic, hasRegions, the chosen request, and the gap between the saved after image and its changed region. It also looked for how to open a preview.
- Found: The pre-patch code passed the whole timeline suite, so the failure came from its own change. But the failure was intermittent: about 4 of 6 full runs failed, and shortened runs passed. Removing the test waits and widening the gap by 6 seconds did not reproduce it either.
- Chose: It kept a test fix, logged the likely cause in the backlog as likely but not proven, and started the full verification run. It said that run should take 30 to 45 minutes. It also planned to rerun the spread suite on a free port.
- Why: It said the slowness came from test suites taking minutes each, several reruns, and a mid-run rebuild that made it misreport a pass. It skipped another five-minute proof run because widening the gap had not reproduced the failure.
- Did not check: It never reproduced the failure on demand, so the race theory is unconfirmed. It also did not check whether the CORP headers on the daemon change how the app page renders, which it raised as a possibility.
