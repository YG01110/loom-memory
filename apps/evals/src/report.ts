import type { MetricsSummary as Summary } from "./metrics.js";
import type { EvalDataset } from "./types.js";

export type FailedCaseSummary = {
  id: string;
  question: string;
  expectedAnswer: string | null;
  answer: string;
  abstained: boolean;
  reason?: string;
};

function percentage(value: number | null) {
  return value === null ? "n/a" : `${(value * 100).toFixed(1)}%`;
}

function higherWins(
  label: string,
  vector: number | null,
  loom-memory: number | null,
  lowerIsBetter = false,
): string | null {
  if (vector === null || loom-memory === null) return null;
  if (vector === loom-memory) return null;
  const loom-memoryWins = lowerIsBetter ? loom-memory < vector : loom-memory > vector;
  const winner = loom-memoryWins ? "Loom Memory" : "Vector-RAG";
  const delta = lowerIsBetter ? vector - loom-memory : loom-memory - vector;
  const formatted = label.includes("latency") || label.includes("tokens")
    ? `${Math.round(Math.abs(delta))}${label.includes("latency") ? "ms" : ""}`
    : `${(Math.abs(delta) * 100).toFixed(1)}pp`;
  return `- **${label}:** ${winner} (+${formatted})`;
}

function renderHeadline(vectorRag: Summary, loom-memory: Summary): string[] {
  const results = [
    higherWins("Accuracy", vectorRag.accuracy, loom-memory.accuracy),
    higherWins("Temporal accuracy", vectorRag.temporalAccuracy, loom-memory.temporalAccuracy),
    higherWins("Revision accuracy", vectorRag.revisionAccuracy, loom-memory.revisionAccuracy),
    higherWins("Abstention accuracy", vectorRag.abstentionAccuracy, loom-memory.abstentionAccuracy),
    higherWins("Read tokens", vectorRag.readTokens, loom-memory.readTokens, true),
    higherWins("p50 retrieval latency", vectorRag.p50LatencyMs, loom-memory.p50LatencyMs, true),
  ];
  const wins: string[] = [];
  for (const line of results) if (line) wins.push(line);

  // The metric label is bold Markdown (`**Accuracy:**`), so the winner is
  // preceded by `:**`, not a plain colon. Match the rendered winner token.
  const loom-memoryTrack03 = wins.filter((line) => line.includes("** Loom Memory ("));
  const vectorOps = wins.filter((line) => line.includes("** Vector-RAG ("));

  return [
    "## Track 03 headline",
    "",
    "Metrics the hackathon brief cares about (accuracy, chronology, revisions, abstention):",
    "",
    ...(loom-memoryTrack03.length ? loom-memoryTrack03 : ["- Loom Memory did not lead on scored accuracy dimensions in this run."]),
    "",
    "Expected tradeoffs (Vector-RAG has no extraction layer):",
    "",
    ...(vectorOps.length ? vectorOps : ["- No operational wins for Vector-RAG in this sample."]),
    "",
  ];
}

export function renderComparisonReport(input: {
  dataset: EvalDataset;
  vectorRag: Summary;
  loom-memory: Summary;
  vectorRagFailures?: FailedCaseSummary[];
  loom-memoryFailures?: FailedCaseSummary[];
  vectorRagErrors?: FailedCaseSummary[];
  loom-memoryErrors?: FailedCaseSummary[];
}): string {
  const rows = [
    ["Accuracy", percentage(input.vectorRag.accuracy), percentage(input.loom-memory.accuracy)],
    ["Temporal accuracy", percentage(input.vectorRag.temporalAccuracy), percentage(input.loom-memory.temporalAccuracy)],
    ["Revision accuracy", percentage(input.vectorRag.revisionAccuracy), percentage(input.loom-memory.revisionAccuracy)],
    ["Abstention accuracy", percentage(input.vectorRag.abstentionAccuracy), percentage(input.loom-memory.abstentionAccuracy)],
    ["Eval errors", String(input.vectorRag.evalErrors), String(input.loom-memory.evalErrors)],
    ["Cases scored", String(input.vectorRag.casesScored), String(input.loom-memory.casesScored)],
    ["Write tokens", String(input.vectorRag.writeTokens), String(input.loom-memory.writeTokens)],
    ["Read tokens", String(input.vectorRag.readTokens), String(input.loom-memory.readTokens)],
    ["p50 retrieval latency", `${input.vectorRag.p50LatencyMs}ms`, `${input.loom-memory.p50LatencyMs}ms`],
    ["p95 retrieval latency", `${input.vectorRag.p95LatencyMs}ms`, `${input.loom-memory.p95LatencyMs}ms`],
  ];
  const failures = (strategy: string, items: FailedCaseSummary[]) => [
    `## ${strategy} failed-case summaries`,
    "",
    ...(items.length
      ? items.map((item) => `- \`${item.id}\`: expected ${JSON.stringify(item.expectedAnswer)}; got ${JSON.stringify(item.answer)}${item.abstained ? " (NOT_FOUND)" : ""}${item.reason ? `; retrieval: ${item.reason}` : ""}. Question: ${item.question}`)
      : ["- None."]),
  ];
  const errors = (strategy: string, items: FailedCaseSummary[]) => [
    `## ${strategy} eval-error summaries`,
    "",
    ...(items.length
      ? items.map((item) => `- \`${item.id}\`: ${item.reason ?? "unknown error"}. Question: ${item.question}`)
      : ["- None."]),
  ];

  return [
    `# Loom Memory Track 03 evaluation: ${input.dataset}`,
    "",
    "| Metric | Vector-RAG | Loom Memory |",
    "| --- | ---: | ---: |",
    ...rows.map((row) => `| ${row.join(" | ")} |`),
    "",
    "Both strategies use the same answer model. The vector baseline is deterministic hashed-vector retrieval.",
    "Accuracy excludes EVAL_ERROR cases; see eval-error summaries below.",
    "",
    ...renderHeadline(input.vectorRag, input.loom-memory),
    ...failures("Vector-RAG", input.vectorRagFailures ?? []),
    "",
    ...failures("Loom Memory", input.loom-memoryFailures ?? []),
    "",
    ...errors("Vector-RAG", input.vectorRagErrors ?? []),
    "",
    ...errors("Loom Memory", input.loom-memoryErrors ?? []),
  ].join("\n");
}
