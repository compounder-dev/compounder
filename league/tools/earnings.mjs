import { company, listed } from '../api/earnings.mjs'
import { writeFileSync } from 'node:fs'
let index = 0
const bank = {}
await Promise.all(
  [0, 1].map(async () => {
    while (index < listed.length) {
      const id = listed[index++]
      try {
        const data = await company(id)
        console.log(id, 'quarters', data.rows.length, Object.values(data.rows[0]).join(' / '))
        bank[id] = data
      } catch (e) {
        console.log(id, e.message)
      }
    }
  }),
)
writeFileSync(
  'cache/reports.json',
  JSON.stringify(Object.fromEntries(listed.filter((k) => bank[k]).map((k) => [k, bank[k]])), null, 2),
)
