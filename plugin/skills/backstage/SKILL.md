---
name: backstage
description: Start, stop, pause or resume Backstage capture for this workspace, check that it is set up correctly, turn the edit hold on or off, and show the viewer link. Only run when the user types /backstage.
disable-model-invocation: true
argument-hint: "[pair|browser|trails on|trails off|status|pause|resume|stop|diag|usage|hold on|hold off|hold-timeout MINUTES|jev on|jev off|checks on|checks off|design LINK|design off|url http://localhost:PORT/|allow HOST|release SCRIPT|release off]"
allowed-tools: Bash(sh "${CLAUDE_PLUGIN_ROOT}/scripts/backstage" *)
---

!`sh "${CLAUDE_PLUGIN_ROOT}/scripts/backstage" skill --project "${CLAUDE_PROJECT_DIR}" --session "${CLAUDE_SESSION_ID}" $ARGUMENTS`

If the output above ends with the line `Checking hooks...`, run this one command with the Bash tool:

```
sh "${CLAUDE_PLUGIN_ROOT}/scripts/backstage" hooks --project "${CLAUDE_PROJECT_DIR}" --session "${CLAUDE_SESSION_ID}"
```

Then show the user one code block: the output above without its `Checking hooks...` line, followed by the output of that command, both exactly as they are, including any link. If the output above does not end with that line, show it exactly as it is and run nothing.

Do not run anything else, do not add advice of your own, and do not change any files.
