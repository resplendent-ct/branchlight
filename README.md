# Branchlight

## Usage

[Download Branchlight.html](https://github.com/resplendent-ct/branchlight/releases/latest/download/Branchlight.html), open it in a browser and click **EN**. It works offline and leaves Claude Code settings alone.

**Check an agent edit.** Choose **Import logs → TTL sample → Launch pairs**. In this synthetic example, the first three agents share input `T001` and request five minutes. The next one launches 30 ms later on `T002` and requests an hour. **TTL changes** shows just that pair. Click a track to find its log lines, or **Note** to copy a redacted comparison.

![Three pairs of new subagents grouped by parent input](docs/ttl.png)

For your own logs, import a project folder under `~/.claude/projects/`, including `subagents/`. Open **Cache → All → TTL check** and choose an agent type. The rows show what the client requested. The columns show what `cache_creation` recorded. **No write** means zero tokens were written.

**Watch a running project.** [Download the watcher](https://github.com/resplendent-ct/branchlight/releases/latest/download/branchlight-watch.cjs) or choose **Cache → Gaps & cost → Terminal alerts → Save script**. Run this with Node.js 22 or later from the download folder, using the path to one project’s logs.

~~~sh
node branchlight-watch.cjs --logged-only "/path/to/project-logs"
~~~

The watcher skips existing calls. It prints a warning when the token counts suggest a rewrite and the requests started at least five minutes apart. Press Ctrl+C to stop. Use `--once` to check history, `--locate` to show filenames locally, or omit `--logged-only` to include estimates marked `≈`.

**Check a long reply.** Open **Import logs → 305 s sample → Timing sources**. The second reply came 305 seconds after the first. The requests started only 16 ms apart. **Cache → Clock differences** shows both cases where the two clocks disagree.

![Request and reply gaps on opposite sides of five minutes](docs/gaps.png)

From a source checkout, run the [same check](examples/clocks/alerts.ndjson) or get the [TTL counts](examples/ttl/gaps.md) without a browser.

~~~sh
node bin/watch.cjs --once --logged-only --json examples/clocks
node bin/gaps.cjs --json examples/ttl
~~~

## Experiment log

### When did the agent file take effect?

[Two new agents still wrote five-minute cache](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8077188708) 4 and 67 seconds after an edit. I tried the same timings on macOS with Claude Code CLI 2.1.354 and 2.1.358. I added [nested `experimental.cacheTtl`](https://code.claude.com/docs/en/sub-agents#supported-frontmatter-fields) to `.claude/agents/cache-probe.md`, set it to `1h` and changed a word in its body from A to B. Each launch used a new child.

| How the parent launched the agents | Runs | +4 s | +67 s | Next input, same session |
| --- | ---: | --- | --- | --- |
| One input, interactive terminal or streaming `-p` | 24 | A / 5m | A / 5m | B / 1h |
| Same, but the parent read back B before each launch, with no earlier child | 24 | A / 5m | A / 5m | B / 1h |
| Separate inputs, interactive terminal | 12 | B / 1h | B / 1h | — |
| Separate inputs, streaming `-p` | 12 | A / 5m | B / 1h | — |
| One input, only `subagentPromptCacheTtl` changed in user settings | 24 | A / 1h | A / 1h | A / 1h |

These are selected results from two sets of 116 trials. All 520 pairs matched on every recorded field except elapsed time. Both sets also covered user-level agent files and edits that only changed the TTL.

In eight of the `-p` trials I held the parent in a `Read` hook. Even at +305 s the child sent A / 5m. For example, in one 2.1.354 run I saw A / 5m at +305.048 s and B / 1h on the next input at +305.077 s.

Sending a new prompt immediately can still miss the edit. In [six separate short trials](examples/ttl/short.csv), the next input at +2.036 to +2.050 s still produced A / 5m in streaming `-p`. A fresh process already sent B / 1h. To reproduce, omit `--wait` from the read-back command below.

I used `requestRef` to link each reply to its `api-request` and checked both against the outgoing HTTP request. Each child’s first user entry supplied the parent prompt ID.

The CLI used a dummy key and a local HTTP stub. A / B came from the outgoing system prompt. Each request had three bare `ephemeral` markers ([5m](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) or three explicit `ttl: "1h"` markers. The stub returned zero writes. These runs only test CLI requests. Desktop, subscription policy, actual cache lifetime and quota use remain untested.

[First 520 requests](examples/ttl/requests.csv) · [Counts](examples/ttl/results.txt) · [Repeat](examples/ttl/repeat.csv) · [Repeat counts](examples/ttl/repeat.txt) · [Script](tests/ttl_loopback.py)

The first command compares both runs offline. The second runs one read-back trial with the installed CLI in about 70 seconds. Use Python 3.9+ and Node.js 22+. To repeat the full set on Apple Silicon, give [ttl_matrix.py](tests/ttl_matrix.py) both CLI paths. It creates temporary projects and isolated test terminals. With `--jobs 10` the repeat took about 20 minutes.

~~~sh
python3 -IB tests/ttl_results.py --compare examples/ttl/repeat.csv
python3 -IBu tests/ttl_loopback.py --loopback --wait --mode read-first --check-engine
python3 -IBu tests/ttl_matrix.py --loopback --jobs 10 --cli-354 /path/to/354/claude --cli-358 /path/to/358/claude > rerun.csv
python3 -IB tests/ttl_results.py rerun.csv
~~~

### Which delay triggered the warning?

I ran the [watcher](bin/watch.cjs) during six CLI sessions. In each one the stub reported 24,000 tokens written and none read on the second call. Here are the first two calls in each [log](examples/clocks/watch.csv). The two numbers in each cell are for 2.1.354 and 2.1.358, in that order.

| Where the 305 seconds went | Request gap (ms) | Reply gap (ms) | Warnings |
| --- | ---: | ---: | ---: |
| No delay | 20 / 21 | 21 / 20 | 0 / 0 |
| After the second request arrived | 25 / 23 | 305,039 / 305,037 | 0 / 0 |
| Before the first `Read` | 305,099 / 305,098 | 305,102 / 305,101 | 1 / 1 |

The slow reply pushed the **third** request past five minutes. That call read back 23,750 tokens and wrote 250, so it triggered no warning either.

Both clients retried when I first held back the HTTP headers. I discarded those two incomplete runs and repeated them with SSE pings until the reply. Earlier runs on 2.1.346 include the [control](examples/clocks/control.txt), [slow reply](examples/clocks/slow.txt) and [slow tool](examples/clocks/tool.txt) cases.

~~~sh
python3 -IBu tests/cache_loopback.py --loopback --watch
python3 -IBu tests/cache_loopback.py --loopback --wait --pings --watch
python3 -IBu tests/cache_loopback.py --loopback --wait --tool --watch
~~~

## Acknowledgments

Thanks to [viktor-milev](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8194175121) for the report and recount, [Marcello00921](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8255996387) for comparing all three clocks, [fortitude-omnis](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8062338498) for checking another workload, and [Tribute](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8177096144) for measuring uninterrupted runs.

The timeline draws on [Instruments](https://developer.apple.com/videos/play/wwdc2026/268/), [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve/edit) and [Impeccable](https://github.com/pbakaus/impeccable). Built with help from OpenAI Codex. [Lucide and Feather notices](src/notices.txt).
