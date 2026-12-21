import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import { CASES } from './cases'
import { mapWithLimit, summarize, type Arm, type Row } from './report'
import { runTrial } from './trial'

const MODEL = process.env.EVAL_MODEL ?? 'claude-opus-5-6'
const REPS = readPositiveInteger('EVAL_REPS', 3)
const CONCURRENCY = readPositiveInteger('EVAL_CONCURRENCY', 8)
const ARMS: Arm[] = ['tools', 'no-tools']

function readPositiveInteger(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback)
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive whole number`)
  }
  return value
}

async function main() {
  const anthropic = new Anthropic()
  const trials = CASES.flatMap((evalCase) =>
    ARMS.flatMap((arm) =>
      Array.from({ length: REPS }, (_, rep) => ({ evalCase, arm, rep })),
    ),
  )
  process.stdout.write(
    `${MODEL}: ${CASES.length} cases x ${ARMS.length} arms x ${REPS} reps\n`,
  )

  const finished: Row[] = []
  try {
    const rows = await mapWithLimit(trials, CONCURRENCY, async (trial) => {
      const row = await runTrial({ anthropic, model: MODEL }, trial)
      finished.push(row)
      return row
    })
    const summary = summarize(rows)
    process.stdout.write(`${summary.text}\n`)
    process.exitCode = summary.ok ? 0 : 1
  } finally {
    // Finished trials cost money, so keep them even if the run stops early
    if (finished.length > 0) await save(finished)
  }
}

async function save(rows: Row[]) {
  const directory = path.join(import.meta.dirname, 'results')
  const name = `${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  const file = path.join(directory, name)
  await mkdir(directory, { recursive: true })
  await writeFile(
    file,
    JSON.stringify({ model: MODEL, reps: REPS, rows }, null, 2),
  )
  process.stdout.write(`\nTranscripts: ${file}\n`)
}

main().catch((error) => {
  console.error('Evals stopped:', error instanceof Error ? error.message : error)
  process.exit(1)
})
