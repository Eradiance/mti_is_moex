import {
  ResponsiveContainer, ComposedChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts'
import type { SecurityDataset } from '../../pages/DashboardPage'

interface Props { datasets: SecurityDataset[] }

type Point = Record<string, unknown> & { date: string }

function buildPoints(datasets: SecurityDataset[]): Point[] {
  const allDates = new Set<string>()

  const series = datasets.map(({ security, data }) => {
    const clean = data.filter(d => d.CLOSE != null)
    const base  = clean[0]?.CLOSE ?? 1
    const map   = new Map(
      clean.map(d => [d.TRADEDATE, +((d.CLOSE! / base - 1) * 100).toFixed(2)])
    )
    clean.forEach(d => allDates.add(d.TRADEDATE))
    return { secid: security.secid, map }
  })

  return Array.from(allDates)
    .sort()
    .map(date => {
      const p: Point = { date }
      series.forEach(({ secid, map }) => {
        if (map.has(date)) p[secid] = map.get(date)
      })
      return p
    })
}

export default function PriceChart({ datasets }: Props) {
  const points = buildPoints(datasets)

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} minTickGap={50} />
        <YAxis
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={v => `${v > 0 ? '+' : ''}${v}%`}
        />
        <Tooltip
          contentStyle={{ background: '#21262d', border: '1px solid #30363d', borderRadius: 6 }}
          labelStyle={{ color: '#7d8590', fontSize: 12 }}
          formatter={(v: number, name: string) => [
            `${v > 0 ? '+' : ''}${v.toFixed(2)}%`, name,
          ]}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <ReferenceLine y={0} stroke="#30363d" strokeDasharray="4 2" />
        {datasets.map(({ security, color }) => (
          <Line
            key={security.secid}
            type="monotone"
            dataKey={security.secid}
            name={security.secid}
            stroke={color}
            strokeWidth={1.8}
            dot={false}
            connectNulls
            activeDot={{ r: 4 }}
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  )
}
