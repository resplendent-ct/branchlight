# Branchlight

## Usage

[Download Branchlight.html](https://github.com/resplendent-ct/branchlight/releases/latest/download/Branchlight.html), open it in a browser and click **EN**. It runs offline. It leaves Claude Code settings alone.

1. Choose **Import logs → 305 s sample**. On call #2, the requests are 16 ms apart. The replies are 305 seconds apart. Click **Timing sources** to see the four timestamps and their line numbers.
2. Open **Cache → Clock differences**. Click either row to inspect it on the timeline. In the table above, click **2 / 3** to see all three pairs in the five-minute to one-hour range.
3. For your own logs, choose a project folder under `~/.claude/projects/` with its `subagents/` directory. Choose **Cache → All** to include every version and date. Use **Track group** to compare agents that ran continuously with those that paused.

![Timeline and inspector with the previous call on the same track](docs/timeline.png)

A `≈` means Branchlight estimated a request start from a user message or tool result. In the sample, **Exclude estimated gaps from model** cuts the candidate total from 48,000 to 24,000 tokens. The five possible rewrites stay in the log.

For the [same counts](examples/clocks/gaps.md) in a terminal, run these from the checkout with Node.js 22 or later. Replace `examples/clocks` with your project path.

```sh
node bin/gaps.cjs examples/clocks
node bin/gaps.cjs --logged-only --json examples/clocks
```

## Experiment log

In [Claude Code #120261](https://github.com/anthropics/claude-code/issues/120261), we asked if a slow reply could look like a pause. In the [first run](examples/issue-120261/cli-305s.txt), two requests arrived 30.1 ms apart. The replies were 305.039 s apart. The [control](examples/issue-120261/cli-short.txt) had a 20 ms reply gap.

We repeated the test on macOS with Claude Code 2.1.346 and moved the same delay from the HTTP response to the first `Read` hook. Each row covers the first two calls of one subagent.

| Where we waited | Arrivals at local server | Request starts in log | Replies in log | Tokens eligible for reuse |
| --- | ---: | ---: | ---: | ---: |
| [No delay](examples/clocks/control.txt) | 16.2 ms | 16 ms | 16 ms | 0 |
| [After request 2 arrived](examples/clocks/slow.txt) | 16.5 ms | 17 ms | 305.018 s | 0 |
| [Before request 2 was sent](examples/clocks/tool.txt) | 305.0802 s | 305.080 s | 305.080 s | 24,000 |

The stub reported a 24,000-token write and zero reads on call #2 in all three runs. All three met the token rule. Only the tool delay put the request starts at least five minutes and less than an hour apart. The CLI recorded those starts in `api-request` entries linked by `requestRef`.

A [second control](examples/clocks/repeat-control.txt), [slow reply](examples/clocks/repeat-slow.txt) and [slow tool](examples/clocks/repeat-tool.txt) gave the same classifications. The timestamps came from the CLI and the local server. We scripted the token counts, so these runs tell us nothing about actual cache eviction, billing or subscription limits.

![Two cases where request and reply gaps land on opposite sides of five minutes](docs/gaps.png)

To run the test yourself, install Claude Code, Node.js and Python 3.9+. The last two commands each wait 305 seconds. For an offline check without Claude Code, run `node tests/issue-120261.cjs`.

```sh
python3 -IBu tests/cache_loopback.py --loopback
python3 -IBu tests/cache_loopback.py --loopback --wait
python3 -IBu tests/cache_loopback.py --loopback --wait --tool
```

## Acknowledgments

Thanks to [viktor-milev](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8194175121) for the report and recount, [Marcello00921](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8255996387) for comparing all three clocks, [fortitude-omnis](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8062338498) for checking another workload, and [Tribute](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8177096144) for measuring uninterrupted runs.

The timeline draws on [Instruments](https://developer.apple.com/videos/play/wwdc2026/268/), [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve/edit) and [Impeccable](https://github.com/pbakaus/impeccable). Built with help from OpenAI Codex. [Lucide and Feather notices](src/notices.txt).
