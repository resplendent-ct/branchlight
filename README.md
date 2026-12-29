# Branchlight

## Usage

1. [Download Branchlight.html](https://github.com/resplendent-ct/branchlight/releases/latest/download/Branchlight.html) and open it in a browser. Click **EN** in the top right. The sample runs offline.
2. Click **Import logs** and choose a project under `~/.claude/projects/`, including its `subagents/` folder.
3. Open **Cache → All → All long gaps**. Click a row to compare the two calls. In the inspector, click the filename to see the recorded `message.usage` fields.

![A subagent’s cache reads and writes before and after a five-minute gap](docs/timeline.png)

To get the same counts in a terminal, run `node bin/gaps.cjs examples/issue-120261` from the checkout with Node.js 22+. Replace the example path with your project directory. The command prints totals and leaves the transcripts on your machine.

## Experiment log

[anthropics/claude-code#120261](https://github.com/anthropics/claude-code/issues/120261) raised a question about writes after a pause. Can two assistant timestamps tell us how long a subagent waited **before sending** its next request?

On macOS, Claude Code CLI 2.1.346 ran one subagent against a local HTTP stub. The stub recorded when each request arrived. In the second run it held the second response for 305 seconds **after** receiving the request.

| Run | Time between requests at the stub | Time between assistant records | Flagged |
| --- | ---: | ---: | ---: |
| [Control](examples/issue-120261/cli-short.txt) | 19.4 ms | 20 ms | No |
| [Delayed response](examples/issue-120261/cli-305s.txt) | 30.1 ms | 305,039 ms | Yes |

The five-minute gap included response time. The CLI wrote the timestamps. Both runs used the same scripted counters, so the test can’t establish a real cache miss or a change in billing.

```sh
python3 -IBu tests/cache_loopback.py --loopback
python3 -IBu tests/cache_loopback.py --loopback --wait
```

These commands require the installed CLI and Node.js. For a [seven-row synthetic test](examples/issue-120261/agent-cache-check.jsonl) without Claude, run `node tests/issue-120261.cjs`. [Three of four gaps](examples/issue-120261/gaps.md) from five minutes to under an hour match the heuristic. Two have enough lifetime data to [estimate reuse](docs/gaps.png).

## Acknowledgments

Thanks to [viktor-milev](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8077188708) for the report and follow-up, [fortitude-omnis](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8062338498) for checking a second workload, and [Marcello00921](https://github.com/anthropics/claude-code/issues/120261#issuecomment-8140560680) for asking how many gaps fell between five minutes and an hour.

The timeline draws on [Instruments](https://developer.apple.com/videos/play/wwdc2026/268/), [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve/edit) and [Impeccable](https://github.com/pbakaus/impeccable). Built with help from OpenAI Codex. [Lucide and Feather notices](src/notices.txt).
