// What a framework or a helper adds to your page while you develop is not your app. It is left out of every
// picture Backstage takes (so it can never look like a change), and the canvas has a button to hide it while you look.
// One list, used by the camera (daemon.mjs) and by the script in your page (live.mjs). To cover another tool, add its
// outermost element here: a tag name or a CSS selector that reaches it from the page, not from inside a shadow root.

/** The outermost elements of each tool, from what each one's own source or docs say it renders. */
export const DEV_TOOLS = [
  // Next.js's development overlay and its badge (a custom element holding a shadow root).
  'nextjs-portal',
  // Agentation's toolbar. Version 3 wraps everything it draws in `data-agentation-root`; `data-agentation-toolbar`
  // is the toolbar itself, and the other two are a portal host with a shadow root inside it.
  '[data-agentation-root]', '[data-agentation-toolbar]', '[data-agentation-portal]', 'agentation-toolbar',
];

/** What shows a tool is reporting an error, which is wanted in the picture and is never hidden. */
export const ERROR_MARKS = '[data-nextjs-dialog], [data-nextjs-dialog-overlay], [data-nextjs-error-overlay-nav], .nextjs-container-errors-header';
