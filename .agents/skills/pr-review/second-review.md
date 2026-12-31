# Second review

A review of a PR this session already reviewed. The steps, stops and report of
[the review](SKILL.md) still apply, with these changes:

- **Numbers are permanent.** Each earlier finding keeps its number and is marked `fixed in <commit>`
  or `open`. New findings take the next unused numbers. List them all in number order.
- **Read what changed** since the last reviewed commit: `git diff --stat <last> <head>`, then
  `git diff <last> <head> -- <path>` per file. Read the whole PR again when
  `git merge-base --is-ancestor <last> <head>` fails, as after a rebase.
- **Reuse frame evidence:** skip the frame check when no file affecting the issue's frames changed
  since `<last>`. When it does rerun, open only new or changed images; never reopen
  an identical image already inspected in this session.
