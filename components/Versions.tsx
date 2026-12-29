'use client'
import Link from 'next/link'
import { useState } from 'react'
import { ArrowRight, ChevronDown, Smartphone, CheckCircle, Info, Download } from 'lucide-react'
import type { Item, Build, FileInfo } from '@/lib/catalog'
import { useLocal } from './Browser'
import { abis, android, bestFile, match, shortDate, requirement, megabytes, compare } from '@/lib/find'
type Phone = { api: number; cpus: string[] }
function usePhone() {
  return useLocal<Phone>('phone', { api: 0, cpus: [] })
}
export function PhoneCheck({ build, focusFile }: { build: Build; focusFile?: FileInfo }) {
  const [phone, save] = usePhone()
  const { api, cpus } = phone
  const file = focusFile || bestFile(build, api, cpus) || build.variants[0]
  const { state, reason } = match(file, api, cpus)
  return (
    <section className="stack panel phone">
      <h2>
        <Smartphone size={21} />
        Check my phone
      </h2>
      <label>
        Android version
        <select value={api} onChange={(e) => save({ ...phone, api: Number(e.target.value) })}>
          <option value="0">I don’t know</option>
          {Object.entries(android)
            .reverse()
            .map(([k, v]) => (
              <option key={k} value={k}>
                Android {v}
              </option>
            ))}
        </select>
      </label>
      <fieldset>
        <legend>CPU architectures</legend>
        <div className="cpus">
          {[...abis, ''].map((abi) => (
            <label key={abi}>
              <input
                type="checkbox"
                checked={abi ? cpus.includes(abi) : cpus.length === 0}
                onChange={(e) =>
                  save({
                    api,
                    cpus: !abi ? [] : e.target.checked ? [...cpus, abi] : cpus.filter((x) => x !== abi),
                  })
                }
              />
              {abi || 'I don’t know'}
            </label>
          ))}
        </div>
      </fieldset>
      <div
        aria-live="polite"
        className={'notice ' + (state === 'Mismatch' ? 'warning' : state === 'Unknown' ? 'neutral' : '')}
      >
        <strong>
          {state === 'Matches selected specs' ? <CheckCircle size={17} /> : <Info size={17} />}
          {state}
        </strong>
        <span>{reason}</span>
      </div>
      <small>Saved on this device. Other requirements may still affect installation.</small>
    </section>
  )
}
export function Selector({ app: a }: { app: Item }) {
  const [selected, choose] = useState(a.releases[0].id)
  const [phone] = usePhone()
  const { api, cpus } = phone
  const r = a.releases.find((b) => b.id === selected) || a.releases[0],
    best = bestFile(r, api, cpus)
  return (
    <div className="columns">
      <div className="stack">
        <section className="panel stack">
          <h2>Choose a release</h2>
          <div className="options">
            {a.releases.map((b, i) => {
              const ok = bestFile(b, api, cpus),
                status = ok
                  ? 'Matches selected specs'
                  : b.variants.every((v) => match(v, api, cpus).state === 'Mismatch')
                    ? 'Mismatch'
                    : 'Unknown'
              return (
                <button key={b.id} aria-pressed={b.id === r.id} onClick={() => choose(b.id)}>
                  <span className="between">
                    <strong>v{b.version}</strong>
                    <small>{i ? 'Older' : 'Latest'}</small>
                  </span>
                  {b.updateDate && <small>{shortDate(b.updateDate)}</small>}
                  <small className={status === 'Mismatch' ? 'danger' : ''}>{status}</small>
                </button>
              )
            })}
          </div>
          {r.notes && <p>{r.notes}</p>}
        </section>
        <section className="panel stack">
          <h2>Files for v{r.version}</h2>
          {a.releases[0].id !== r.id && (
            <small>Older releases may lack recent fixes. Review changes before continuing.</small>
          )}
          {r.variants.map((v) => {
            const result = match(v, api, cpus)
            return (
              <div className="file-row" key={v.id}>
                <div>
                  <strong>
                    {v.abi} · {megabytes(v.size)}
                  </strong>
                  <small>
                    {v.format} · {requirement(v.minApi)}
                  </small>
                  {v === best ? (
                    <span className="badge">Recommended · smallest match</span>
                  ) : (
                    <small className={result.state === 'Mismatch' ? 'danger' : ''}>
                      {result.state} — {result.reason}
                    </small>
                  )}
                </div>
                <Link
                  href={'/app/' + a.slug + '/download/' + v.id}
                  className={v === best ? 'primary' : 'secondary'}
                >
                  Review file <ArrowRight size={16} />
                </Link>
              </div>
            )
          })}
        </section>
      </div>
      <PhoneCheck build={r} />
    </div>
  )
}
export function Comparison({ app: a, from, to }: { app: Item; from?: string; to?: string }) {
  const releases = a.releases
  const first = releases.find((r) => r.id === from) || releases[1],
    last =
      releases.find((r) => r.id === to && r.id !== first?.id) || releases.find((r) => r.id !== first?.id)
  if (!first || !last) return null
  const info = compare(first, last)
  const join = (arr: string[] | null) => (arr ? arr.join(', ') || 'None' : 'Unknown')
  return (
    <section className="panel stack" id="compare">
      <h2>Compare versions</h2>
      <form action="#compare" className="compare-form" key={first.id + last.id}>
        {(
          [
            ['from', first],
            ['to', last],
          ] as const
        ).map(([name, b]) => (
          <label key={name}>
            {name === 'from' ? 'From' : 'To'}
            <select name={name} defaultValue={b.id}>
              {releases.map((r) => (
                <option value={r.id} key={r.id}>
                  v{r.version}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button className="secondary">Compare</button>
      </form>
      {from && from === to ? (
        <p role="alert">Choose two different releases.</p>
      ) : (
        <>
          <p>
            v{first.version} → v{last.version} · {info.first?.abi ?? 'No matching architecture'}
            {info.first ? ' · ' + info.first.format : ''}
          </p>
          <dl className="facts">
            <div>
              <dt>File size</dt>
              <dd>
                {info.first && info.last
                  ? megabytes(info.first.size) +
                    ' → ' +
                    megabytes(info.last.size) +
                    ' (' +
                    (Number(info.difference) > 0 ? '+' : '') +
                    info.difference +
                    ' MB)'
                  : 'Unknown'}
              </dd>
            </div>
            <div>
              <dt>Minimum Android</dt>
              <dd>
                {requirement(info.first?.minApi ?? null)} → {requirement(info.last?.minApi ?? null)}
              </dd>
            </div>
            <div>
              <dt>Added permissions</dt>
              <dd>{join(info.added)}</dd>
            </div>
            <div>
              <dt>Removed permissions</dt>
              <dd>{join(info.removed)}</dd>
            </div>
            <div>
              <dt>v{first.version} changes</dt>
              <dd>{first.notes || 'Unknown'}</dd>
            </div>
            <div>
              <dt>v{last.version} changes</dt>
              <dd>{last.notes || 'Unknown'}</dd>
            </div>
          </dl>
          <small>Use the address bar to share this comparison after choosing Compare.</small>
        </>
      )}
    </section>
  )
}
export function MainAction({ app: a }: { app: Item }) {
  const r = a.releases[0],
    many = a.releases.length > 1 || r.variants.length > 1
  return (
    <Link
      className="primary main-action"
      href={'/app/' + a.slug + (many ? '/versions' : '/download/' + r.variants[0].id)}
    >
      {many ? (
        <>
          <Download size={18} />
          Choose version
          <ChevronDown size={16} />
        </>
      ) : (
        <>
          Review download
          <ArrowRight size={18} />
        </>
      )}
    </Link>
  )
}
