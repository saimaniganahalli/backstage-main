// Git chores (commit, push, pull request, merge, deploy) are plumbing, not design or code work, so they stay
// out of the request menu and out of release notes. A request that changed a file is never a chore.
export const GIT_ASK = /\b(pull request|(create|open|raise|make) (a |the )?pr|merge (it |this |these )?(to|into|with)|push (to|all|it|these|this|up|the (changes|branch|code))|commit( and| all| the| these| this| it|$)|rebase|git (push|pull|commit|merge))\b|^\s*(please |can you |we need to |let'?s )*(deploy|publish|ship|merge)\b/i;
export const GIT_RUN = /\b(git\s+(push|commit|merge|pull|rebase|tag)|gh\s+(pr|release|repo))\b/;

export const isChore = (text, rows) => {
  if (rows.some(r => r.type === 'edit')) return false;
  return GIT_ASK.test(String(text || '')) || rows.some(r => r.type === 'tool' && r.tool === 'Bash' && GIT_RUN.test(r.label || ''));
};
