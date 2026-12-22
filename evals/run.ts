import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { readConfig, type EvalConfig } from './config'
import { mapWithLimit, summarize, type Arm, type Row } from './report'
import { runTrial } from './trial'

const ARMS: Arm[] = ['tools', 'no-tools']

async function main() {
  const config = readConfig(process.env)
  const { model, cases, reps, concurrency } = config
  const trials = cases.flatMap((evalCase) =>
    ARMS.flatMap((arm) =>
      Array.from({ length: reps }, (_, rep) => ({ evalCase, arm, rep })),
    ),
  )
  process.stdout.write(
    `${model}: ${cases.length} cases x ${ARMS.length} arms x ${reps} reps\n`,
  )

  const finished: Row[] = []
  try {
    const rows = await mapWithLimit(trials, concurrency, async (trial) => {
      const row = await runTrial(config, trial)
      finished.push(row)
      return row
    })
    const summary = summarize(rows)
    process.stdout.write(`${summary.text}\n`)
    process.exitCode = summary.ok ? 0 : 1
  } finally {
    // Finished trials cost money, so keep them even if the run stops early
    if (finished.length > 0) await save(config, finished)
  }
}

async function save(config: EvalConfig, rows: Row[]) {
  const { provider, model, effort, reps } = config
  const directory = path.join(import.meta.dirname, 'results')
  const name = `${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  const file = path.join(directory, name)
  await mkdir(directory, { recursive: true })
  await writeFile(
    file,
    JSON.stringify({ provider, model, effort, reps, rows }, null, 2),
  )
  process.stdout.write(`\nTranscripts: ${file}\n`)
}

main().catch((error) => {
  console.error(
    'Evals stopped:',
    error instanceof Error ? error.message : error,
  )
  process.exit(1)
})
