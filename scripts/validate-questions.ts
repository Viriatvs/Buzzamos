import { readFileSync } from 'node:fs'
import { Ajv } from 'ajv'
import { readBank } from '../server/content'

const path = process.argv[2] ?? 'data/questions/questions.json'
const schema = JSON.parse(readFileSync(new URL('../data/questions/question.schema.json', import.meta.url), 'utf8'))
const validate = new Ajv({ allErrors: true }).compile(schema)

// Match superficial variants of the same question even if its options were shuffled.
// Keep symbols such as +, − and % significant when comparing arithmetic questions.
function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[\u200B-\u200D\uFEFF]/gu, '')
    .replace(/[“”«»]/gu, '"').replace(/[‘’]/gu, "'").trim().replace(/\s+/gu, ' ')
}

function check() {
  const data = JSON.parse(readFileSync(path, 'utf8'))
  if (!validate(data)) {
    for (const error of (validate.errors ?? []).slice(0, 20)) {
      console.error(error.instancePath || '/', error.message, error.params)
    }
    throw new Error('Question bank failed JSON Schema validation.')
  }

  // Also exercise the actual game loader's choice checks and ID constraints.
  const bank = readBank(path)
  const seen = new Map<string, string>()
  const inventory: Record<string, Record<string, number>> = {}
  for (const q of bank.values()) {
    if(q.alsoIn?.includes(q.category))throw Error(q.id+' repeats its main category.')
    for(const category of [q.category,...q.alsoIn??[]]){
      const group = inventory[category] ??= { easy: 0, medium: 0, hard: 0 }
      group[q.difficulty]++
    }
    for (const [locale, translation] of Object.entries(q.translations)) {
      const where = q.id + ' (' + locale + ')'
      const names = new Set(translation.options.map(o => normalize(o.text)))
      const key = locale + ':' + normalize(translation.prompt).replace(/[.!?]+$/u, '').trim()
      if (names.size !== 4 || names.has('')) throw new Error(where + ' needs four distinct visible answers.')
      if (key === locale + ':' || !normalize(translation.explanation)) throw new Error(where + ' needs visible text.')
      const previous = seen.get(key)
      if (previous) throw new Error(where + ' repeats the prompt in ' + previous + '.')
      seen.set(key, q.id)
    }
  }
  console.table(inventory)
  console.log('Validated ' + bank.size + ' bilingual questions in ' + Object.keys(inventory).length + ' categories.')
}

try {
  check()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
