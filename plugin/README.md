# Backstage (M0 spike)

Backstage lets you watch a coding agent build UI. After each Edit or Write in a workspace you have opted in, it waits for the dev server to settle, takes a screenshot with your installed Google Chrome, joins the frame to what the agent said just before that tool call, samples the rendered styles, and shows it all in a viewer on 127.0.0.1 only.

Use `/backstage` in a project to opt it in, start capture and show the viewer link. Run it again any time to get the link back. `/backstage pause`, `/backstage resume` and `/backstage stop` do what they say. Hooks exit at once in any workspace that isn't opted in.

M0 is a spike: diagnostics go to a log in Backstage's own folder, and nothing leaves the machine.
