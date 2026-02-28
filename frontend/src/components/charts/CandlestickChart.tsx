import {
  ResponsiveContainer, ComposedChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import type { HistoryEntry } from '../../types'

interface Props { data: HistoryEntry[] }

interface Candle {
  date: string
  open: number
  high: number
  low: number
  close: number
  isUp: boolean
}

// Custom candlestick bar shape
const CandleShape = (props: Record<string, unknown>) => {
  const { x, width, payload, yAxis } = props as {
    x: number
    width: number
    payload: Candle
    yAxis: { scale: (v: number) => number }
  }

  if (!yAxis?.scale) return null

  const { open, high, low, close, isUp } = payload
  const scale = yAxis.scale
  const color  = isUp ? '#3fb950' : '#f85149'

  const highY  = scale(high)
  const lowY   = scale(low)
  const openY  = scale(open)
  const closeY = scale(close)

  const bodyTop    = Math.min(openY, closeY)
  const bodyHeight = Math.max(Math.abs(openY - closeY), 1)
  const wickX      = x + width / 2
  const bodyW      = Math.max(width - 4, 2)

  return (
    <g>
      <line x1={wickX} y1={highY} x2={wickX} y2={lowY} stroke={color} strokeWidth={1} />
      <rect x={x + 2} y={bodyTop} width={bodyW} height={bodyHeight} fill={color} />
    </g>
  )
}

export default function CandlestickChart({ data }: Props) {
  const candles: Candle[] = data
    .filter(d => d.OPEN != null && d.HIGH != null && d.LOW != null && d.CLOSE != null)
    .map(d => ({
      date:  d.TRADEDATE,
      open:  d.OPEN!,
      high:  d.HIGH!,
      low:   d.LOW!,
      close: d.CLOSE!,
      isUp:  d.CLOSE! >= d.OPEN!,
    }))

  if (candles.length === 0) return <div className="state-box">Нет данных</div>

  const allPrices = candles.flatMap(c => [c.high, c.low])
  const minP = Math.min(...allPrices)
  const maxP = Math.max(...allPrices)
  const pad  = (maxP - minP) * 0.05

  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={candles} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} minTickGap={40} />
        <YAxis
          domain={[minP - pad, maxP + pad]}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={60}
          tickFormatter={v => v.toFixed(0)}
        />
        <Tooltip
          contentStyle={{ background: '#21262d', border: '1px solid #30363d', borderRadius: 6 }}
          labelStyle={{ color: '#7d8590', fontSize: 12 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const c = payload[0].payload as Candle
            return (
              <div style={{ background: '#21262d', border: '1px solid #30363d', borderRadius: 6, padding: '8px 12px', fontSize: 12 }}>
                <div style={{ color: '#7d8590', marginBottom: 6 }}>{c.date}</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                  <span style={{ color: '#7d8590' }}>Open</span>  <span>{c.open.toFixed(2)}</span>
                  <span style={{ color: '#7d8590' }}>High</span>  <span style={{ color: '#3fb950' }}>{c.high.toFixed(2)}</span>
                  <span style={{ color: '#7d8590' }}>Low</span>   <span style={{ color: '#f85149' }}>{c.low.toFixed(2)}</span>
                  <span style={{ color: '#7d8590' }}>Close</span> <span style={{ color: c.isUp ? '#3fb950' : '#f85149' }}>{c.close.toFixed(2)}</span>
                </div>
              </div>
            )
          }}
        />
        <Bar dataKey="high" shape={<CandleShape />} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
