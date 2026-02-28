import {
  ResponsiveContainer, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import type { HistoryEntry } from '../../types'

interface Props { data: HistoryEntry[] }

function fmt(v: number): string {
  if (v >= 1_000_000_000) return (v / 1_000_000_000).toFixed(1) + 'B'
  if (v >= 1_000_000)     return (v / 1_000_000).toFixed(1) + 'M'
  if (v >= 1_000)         return (v / 1_000).toFixed(0) + 'K'
  return String(v)
}

export default function VolumeChart({ data }: Props) {
  const points = data.filter(d => d.VOLUME != null).map(d => ({
    date:   d.TRADEDATE,
    volume: d.VOLUME!,
    isUp:   (d.CLOSE ?? 0) >= (d.OPEN ?? 0),
  }))

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} minTickGap={40} />
        <YAxis
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={55}
          tickFormatter={fmt}
        />
        <Tooltip
          contentStyle={{ background: '#21262d', border: '1px solid #30363d', borderRadius: 6 }}
          labelStyle={{ color: '#7d8590', fontSize: 12 }}
          itemStyle={{ color: '#e6edf3' }}
          formatter={(v: number) => [fmt(v), 'Объём']}
        />
        <Bar dataKey="volume" maxBarSize={12} isAnimationActive={false}>
          {points.map((p, i) => (
            <Cell key={i} fill={p.isUp ? '#3fb950' : '#f85149'} fillOpacity={0.8} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
