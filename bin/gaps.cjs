'use strict';
// Aggregate only paths explicitly named by the user. No Claude client or credentials.
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const E = require('../src/engine.js');
const R = require('../src/report.js');

function help() {
  return [
    'Usage: node bin/gaps.cjs [--json] [--zh] [--logged-only] <file-or-folder> [more paths ...]',
    'Scans only the paths you supply. Skips symbolic links and hidden children.',
    'Includes all imported subagent calls. Use --json for numeric totals.',
    'Use --logged-only to exclude estimated gaps from the reuse model only.',
    'See ttl.matrix for request vs. write counts and ttl.prior for 5–60 min gaps by prior TTL.',
    'Example: node bin/gaps.cjs examples/clocks'
  ].join('\n');
}

async function collectPaths(paths) {
  const seen = new Set(), files = [];
  async function add(p) {
    const file = path.resolve(p);
    if (seen.has(file)) return;
    seen.add(file);
    const stat = await fs.promises.lstat(file);
    if (stat.isSymbolicLink()) return;
    if (stat.isDirectory()) {
      for (const child of await fs.promises.readdir(file)) {
        if (!child.startsWith('.')) await add(path.join(file, child));
      }
    } else if (stat.isFile() && /\.jsonl$/i.test(file)) {
      files.push({
        name: path.basename(file),
        webkitRelativePath: file,
        size: stat.size,
        stream: () => Readable.toWeb(fs.createReadStream(file))
      });
    }
  }
  for (const file of paths) await add(file);
  return files;
}

async function main(argv) {
  let json = false, zh = false, loggedOnly = false, literal = false;
  const paths = [];
  for (const arg of argv) {
    if (literal) paths.push(arg);
    else if (arg === '--') literal = true;
    else if (arg === '--help' || arg === '-h') return console.log(help());
    else if (arg === '--json') json = true;
    else if (arg === '--zh') zh = true;
    else if (arg === '--logged-only') loggedOnly = true;
    else if (arg.startsWith('-')) throw new Error('Invalid option. Use --help.');
    else paths.push(arg);
  }
  if (!paths.length) throw new Error(help());
  const files = await collectPaths(paths);
  if (!files.length) throw new Error('No regular JSONL files found.');
  const {rows, stats} = await E.parseFiles(files);
  if (stats.mixedFixtures || stats.fixtures && stats.fixtures !== stats.files) {
    throw new Error('Keep synthetic fixtures separate from unmarked logs.');
  }
  if (!rows.length) throw new Error('No usable assistant usage records.');
  const sub = E.aggregate(rows).sub;
  const clocks = E.clockStats(rows,loggedOnly), gaps = E.pauseStats(rows,loggedOnly), model = E.scenario(rows,75,loggedOnly);
  const counts = {
    schema: 'branchlight/gaps-2',
    synthetic: stats.fixtures > 0,
    loggedOnly,
    subagentCalls: sub.calls,
    gaps5mOrLonger: gaps.gaps,
    gaps5mToUnder1h: gaps.underHour,
    gaps1hOrLonger: gaps.gaps - gaps.underHour,
    possibleRewrites: clocks.rewrites,
    possibleRewritesInWindow: gaps.flagged,
    clocks,
    ttl: E.ttlStats(rows),
    eligibleEvents: gaps.eligible,
    candidateWriteTokens: model.eligible,
    priced5mWriteTokens: model.w,
    modeledListPriceUSD: E.reuseBounds(model),
    trackGroups: E.trackSummary(rows,loggedOnly),
    unknownLifetimeOrRateWriteTokens: model.missing,
    coverage: {
      files: stats.files, malformed: stats.bad, oversize: stats.oversize,
      missingUsage: stats.noUsage, invalidTime: stats.invalidTime, ambiguousStarts: stats.ambiguousStarts, partial: stats.partial,
      inconsistent: stats.inconsistent, unkeyed: stats.unkeyed, duplicateRecords: stats.duplicates,
      missingChildLogs: stats.mainWithUnlinked, childOnlySessions: stats.sideOnly
    }
  };
  if (json) console.log(JSON.stringify(counts, null, 2));
  else process.stdout.write(R.gapNote(rows, counts.synthetic, zh ? 'zh' : 'en', true, false, loggedOnly));
  if (!sub.calls) console.error(zh ? '没有观察到子代理调用，请确认已导入子代理目录。' :
    'No subagent calls observed. Check whether subagent logs were included.');
  if (!json && clocks.missing) {
    console.error(zh ? '部分请求时间缺失，已从候选中排除。' :
      'Missing request starts. Those pairs cannot qualify for the model.');
  }
  if (!json && (stats.bad || stats.oversize || stats.noUsage || stats.invalidTime ||
    stats.ambiguousStarts || stats.partial || stats.inconsistent || stats.unkeyed || stats.mainWithUnlinked)) {
    console.error(zh ? '数据可能不全。用 --json 查看覆盖情况。' :
      'Some data may be incomplete. Use --json for coverage counts.');
  }
}

main(process.argv.slice(2)).catch(error => {
  // Avoid printing user paths from filesystem errors to a shared terminal.
  console.error(error.code ? 'Could not read inputs. Check local files and permissions.' : error.message);
  process.exitCode = 1;
});
