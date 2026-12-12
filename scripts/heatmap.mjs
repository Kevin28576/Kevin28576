import { writeFileSync, mkdirSync } from 'node:fs'

const user = process.env.HEATMAP_USER || 'Kevin28576'
const token = process.env.GITHUB_TOKEN
if (!token) throw new Error('GITHUB_TOKEN is required')

const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{
  totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}}}}`

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-heatmap' },
  body: JSON.stringify({ query, variables: { login: user } }),
})
const json = await res.json()
if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors || json))
const cal = json.data.user.contributionsCollection.contributionCalendar

const themes = {
  light: { text: '#57606a', cells: ['#ebedf0', '#bae6fd', '#7dd3fc', '#38bdf8', '#0284c7'] },
  dark: { text: '#8b949e', cells: ['#161b22', '#0c4a6e', '#0369a1', '#0ea5e9', '#7dd3fc'] },
}
const levels = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 }
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const cell = 10
const gap = 3
const left = 30
const top = 20
const weeks = cal.weeks
const width = left + weeks.length * (cell + gap) + 4
const legendY = top + 7 * (cell + gap) + 8
const height = legendY + cell + 6

function render(t) {
  const out = []
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${cal.totalContributions} contributions in the last year">`,
  )
  out.push(
    `<style>text{font:10px -apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif;fill:${t.text}}</style>`,
  )
  let lastMonth = -1
  weeks.forEach((w, i) => {
    const first = w.contributionDays[0]
    const m = new Date(first.date + 'T00:00:00Z').getUTCMonth()
    if (m !== lastMonth && i < weeks.length - 2) {
      if (lastMonth !== -1 || new Date(first.date + 'T00:00:00Z').getUTCDate() <= 7) {
        out.push(`<text x="${left + i * (cell + gap)}" y="${top - 7}">${months[m]}</text>`)
      }
      lastMonth = m
    }
  })
  ;[
    ['Mon', 1],
    ['Wed', 3],
    ['Fri', 5],
  ].forEach(([label, d]) => out.push(`<text x="0" y="${top + d * (cell + gap) + 9}">${label}</text>`))
  weeks.forEach((w, i) => {
    for (const d of w.contributionDays) {
      const x = left + i * (cell + gap)
      const y = top + d.weekday * (cell + gap)
      const c = t.cells[levels[d.contributionLevel] ?? 0]
      out.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${c}"><title>${d.date}: ${d.contributionCount}</title></rect>`,
      )
    }
  })
  const lx = width - 4 - 5 * (cell + gap) - 30
  out.push(`<text x="${lx - 30}" y="${legendY + 9}">Less</text>`)
  t.cells.forEach((c, i) =>
    out.push(`<rect x="${lx + i * (cell + gap)}" y="${legendY}" width="${cell}" height="${cell}" rx="2" fill="${c}"/>`),
  )
  out.push(`<text x="${lx + 5 * (cell + gap) + 2}" y="${legendY + 9}">More</text>`)
  out.push(`<text x="${left}" y="${legendY + 9}">${cal.totalContributions} contributions in the last year</text>`)
  out.push('</svg>')
  return out.join('\n') + '\n'
}

mkdirSync('assets', { recursive: true })
for (const [name, t] of Object.entries(themes)) writeFileSync(`assets/heatmap-${name}.svg`, render(t))
console.log(`${cal.totalContributions} contributions`)
