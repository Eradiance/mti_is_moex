import { useEffect, useState, useRef, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { fetchSecurities, fetchHistory, type HistoryParams } from '../api/moex'
import type { SecurityInfo, HistoryEntry } from '../types'
import PriceChart       from '../components/charts/PriceChart'
import VolumeChart      from '../components/charts/VolumeChart'
import ChangeChart      from '../components/charts/ChangeChart'

export const PALETTE = [
  '#58a6ff', '#3fb950', '#e3b341', '#f85149',
  '#bc8cff', '#ff9800', '#00bcd4', '#e91e63',
  '#ff5722', '#4fc3f7', '#aed581',
]

export interface SecurityDataset {
  security: SecurityInfo
  data: HistoryEntry[]
  color: string
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}
function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

export default function DashboardPage() {
  const { token, userId, signOut } = useAuth()

  const [securities, setSecurities] = useState<SecurityInfo[]>([])
  const [secError,   setSecError]   = useState<string | null>(null)
  const [selected,   setSelected]   = useState<Set<string>>(new Set())

  const [from, setFrom] = useState(daysAgo(180))
  const [till, setTill] = useState(today())

  const [datasets,  setDatasets]  = useState<SecurityDataset[]>([])
  const [loading,   setLoading]   = useState(false)
  const [histError, setHistError] = useState<string | null>(null)
  const [loaded,    setLoaded]    = useState(false)
  const [pdfLoading, setPdfLoading] = useState(false)

  const chartsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!token) return
    fetchSecurities(token)
      .then(setSecurities)
      .catch(e => setSecError(e.message))
  }, [token])

  function secColor(sec: SecurityInfo): string {
    const idx = securities.indexOf(sec)
    return PALETTE[idx % PALETTE.length]
  }

  function toggleSec(secid: string) {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(secid) ? next.delete(secid) : next.add(secid)
      return next
    })
  }

  async function load(e?: FormEvent) {
    e?.preventDefault()
    if (!token || selected.size === 0) return
    setLoading(true)
    setHistError(null)

    const list = securities.filter(s => selected.has(s.secid))
    try {
      const results = await Promise.all(
        list.map(async sec => {
          const params: HistoryParams = {
            secid: sec.secid, engine: sec.engine,
            market: sec.market, boardid: sec.boardid, from, till,
          }
          const data = await fetchHistory(token, params)
          return { security: sec, data, color: secColor(sec) } satisfies SecurityDataset
        })
      )
      setDatasets(results)
      setLoaded(true)
    } catch (err) {
      setHistError(err instanceof Error ? err.message : 'Ошибка загрузки')
    } finally {
      setLoading(false)
    }
  }

  async function exportPdf() {
    if (!chartsRef.current) return
    setPdfLoading(true)
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      const canvas = await html2canvas(chartsRef.current, {
        backgroundColor: '#0d1117',
        scale: 2,
        useCORS: true,
        logging: false,
      })
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: 'a4' })
      const pageW = pdf.internal.pageSize.getWidth()
      const pageH = pdf.internal.pageSize.getHeight()
      const ratio = Math.min(pageW / canvas.width, pageH / canvas.height)
      const w = canvas.width * ratio
      const h = canvas.height * ratio
      pdf.addImage(imgData, 'PNG', (pageW - w) / 2, (pageH - h) / 2, w, h)
      const tickers = datasets.map(d => d.security.secid).join('_')
      pdf.save(`moex_${tickers}_${from}_${till}.pdf`)
    } catch (e) {
      console.error('PDF export error:', e)
    } finally {
      setPdfLoading(false)
    }
  }

  const primary = datasets[0] ?? null

  // Stats per security
  function stats(ds: SecurityDataset) {
    const d = ds.data.filter(x => x.CLOSE != null)
    if (d.length === 0) return null
    const first = d[0].CLOSE!
    const last  = d[d.length - 1].CLOSE!
    const pct   = ((last - first) / first * 100)
    return { last, pct }
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <span className="logo">MOEX Dashboard</span>
        <div className="user-info">
          <span>ID {userId}</span>
          {loaded && (
            <button
              className="btn-pdf"
              onClick={exportPdf}
              disabled={pdfLoading}
              title="Скачать графики в PDF"
            >
              {pdfLoading ? '...' : '↓ PDF'}
            </button>
          )}
          <button className="btn-logout" onClick={signOut}>Выйти</button>
        </div>
      </header>

      <main className="dashboard-body">

        {/* Controls */}
        <form className="controls-bar" onSubmit={load}>

          {/* Security pills */}
          <div className="control-group" style={{ flex: '1 1 100%' }}>
            <label>Инструменты (выберите один или несколько)</label>
            {secError ? (
              <span style={{ color: 'var(--red)', fontSize: 13 }}>{secError}</span>
            ) : securities.length === 0 ? (
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Загрузка...</span>
            ) : (
              <div className="securities-grid">
                {securities.map(sec => {
                  const isSelected = selected.has(sec.secid)
                  const color = secColor(sec)
                  return (
                    <button
                      key={sec.secid}
                      type="button"
                      className={`sec-pill${isSelected ? ' selected' : ''}`}
                      style={isSelected ? { borderColor: color, color } : {}}
                      onClick={() => toggleSec(sec.secid)}
                    >
                      <span className="pill-secid">{sec.secid}</span>
                      <span className="pill-shortname">{sec.shortname}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Date range */}
          <div className="control-group">
            <label>С</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} max={till} />
          </div>
          <div className="control-group">
            <label>По</label>
            <input type="date" value={till} onChange={e => setTill(e.target.value)} min={from} max={today()} />
          </div>

          {/* Quick ranges */}
          <div style={{ display: 'flex', gap: 6, alignSelf: 'flex-end', flexWrap: 'wrap' }}>
            {[30, 90, 180, 365].map(d => (
              <button
                key={d} type="button"
                style={{ padding: '7px 10px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}
                onClick={() => { setFrom(daysAgo(d)); setTill(today()) }}
              >
                {d}д
              </button>
            ))}
          </div>

          <button type="submit" className="btn-load" disabled={loading || selected.size === 0} style={{ alignSelf: 'flex-end' }}>
            {loading ? 'Загрузка...' : `Показать (${selected.size})`}
          </button>
        </form>

        {histError && <div className="error-msg" style={{ marginBottom: 16 }}>{histError}</div>}

        {/* Stats strip */}
        {loaded && datasets.length > 0 && (
          <div className="multi-stats-strip">
            {datasets.map(ds => {
              const s = stats(ds)
              if (!s) return null
              return (
                <div key={ds.security.secid} className="stat-card" style={{ borderLeftColor: ds.color }}>
                  <div className="stat-secid" style={{ color: ds.color }}>{ds.security.secid}</div>
                  <div className="stat-price">{s.last.toFixed(2)} ₽</div>
                  <div className={`stat-pct ${s.pct >= 0 ? 'up' : 'down'}`}>
                    {s.pct >= 0 ? '+' : ''}{s.pct.toFixed(2)}%
                  </div>
                  <div className="stat-label">{ds.security.shortname}</div>
                </div>
              )
            })}
          </div>
        )}

        {/* States */}
        {!loaded && !loading && (
          <div className="state-box">Выберите инструменты и нажмите «Показать»</div>
        )}
        {loading && (
          <div className="state-box">
            <div className="spinner" />
            Загрузка {selected.size} инструмент{selected.size > 1 ? 'ов' : 'а'}...
          </div>
        )}
        {loaded && !loading && datasets.every(d => d.data.length === 0) && (
          <div className="state-box">Нет данных за выбранный период</div>
        )}

        {/* Charts */}
        {loaded && !loading && datasets.length > 0 && (
          <div className="charts-grid" ref={chartsRef}>
            <div className="chart-card chart-card-wide">
              <h3>Сравнение цен · % от начала периода</h3>
              <PriceChart datasets={datasets} />
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Дневное изменение, %</h3>
              <ChangeChart datasets={datasets} />
            </div>

            {primary && (
              <div className="chart-card chart-card-wide">
                <h3>Объём торгов · <span style={{ color: primary.color }}>{primary.security.secid}</span></h3>
                <VolumeChart data={primary.data} />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
