'use client'
import { useState } from 'react'
import { FileSpreadsheet, Download, CloudUpload, CheckCircle2 } from 'lucide-react'
import { readSheetFile, template, type SheetRow } from '@/lib/import-sheet'
import { searchCopy } from '@/lib/seo'
import { Snippet, useFormReady } from './SeoFields'

type Check = { errors: string[]; tips: string[] }
type Result = { slug: string; name: string; id: string; file: string }
export function BulkImport({ base, hosting }: { base: string; hosting: boolean }) {
  const ready = useFormReady()
  const [rows, setRows] = useState<SheetRow[]>([])
  const [checks, setChecks] = useState<Check[]>([])
  const [created, setCreated] = useState<Result[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')
  const [uploads, setUploads] = useState<Record<string, string>>({})
  const [filename, setFilename] = useState('')
  const invalid = checks.filter((c) => c.errors.length).length
  const missing = rows.filter((r) => r.apkFile && !files.some((f) => f.name === r.apkFile))
  async function review(batch: SheetRow[], action: 'review' | 'save') {
    setBusy(action === 'review' ? 'Checking listings…' : 'Creating drafts…')
    setMessage('')
    try {
      const response = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, rows: batch }),
      })
      const data = await response.json()
      if (!response.ok) throw Error(data.error)
      if (data.checks) {
        setChecks(data.checks)
        return
      }
      setCreated(data.created)
      for (const item of data.created as Result[]) {
        if (!item.file) continue
        const file = files.find((f) => f.name === item.file)
        if (!file) continue
        setBusy('Uploading ' + file.name)
        let status = 'Upload failed. Retry from the draft.'
        try {
          const res = await fetch('/api/upload/' + item.id, {
            method: 'POST',
            body: file,
            headers: {
              'X-Filename': encodeURIComponent(file.name),
              'Content-Type': 'application/octet-stream',
            },
          })
          if (res.ok) status = 'In quarantine. Awaiting scan.'
        } catch {
          /* The draft remains available for a manual retry. */
        }
        setUploads((prev) => ({ ...prev, [item.id]: status }))
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Check the catalog before retrying.')
    } finally {
      setBusy('')
    }
  }
  async function choose(file: File) {
    setFilename(file.name)
    setRows([])
    setChecks([])
    setMessage('')
    setBusy('Reading spreadsheet…')
    try {
      const batch = await readSheetFile(file)
      setRows(batch)
      await review(batch, 'review')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not read spreadsheet.')
      setBusy('')
    }
  }
  return (
    <details className="panel imports">
      <summary>Bulk import games and apps</summary>
      <div className="stack">
        {created.length ? (
          <>
            <h2 className="flex gap-2 items-center">
              <CheckCircle2 size={21} />
              {created.length} drafts saved
            </h2>
            <p>
              Open each draft to add images and review its search preview. Publish the file first, then
              publish the listing.
            </p>
            {created.map((item) => (
              <div className="between wrap" key={item.id}>
                <a className="green underline" href={'/admin?app=' + item.slug}>
                  {item.name}
                </a>
                <small>{uploads[item.id] || 'Draft'}</small>
              </div>
            ))}
            {!busy && (
              <a className="secondary" href="/admin">
                Return to catalog
              </a>
            )}
          </>
        ) : (
          <>
            <div className="between wrap">
              <div>
                <h2>Import a spreadsheet</h2>
                <small>CSV or Excel (.xlsx) · First sheet · Up to 100 drafts</small>
              </div>
              <a
                className="secondary"
                href={'data:text/csv;charset=utf-8,' + encodeURIComponent(template)}
                download="apk-fauji-template.csv"
              >
                <Download size={17} />
                Download template
              </a>
            </div>
            <div className="import-grid">
              <label className="sheet-drop">
                <FileSpreadsheet size={28} />
                <strong>{filename || 'Choose spreadsheet'}</strong>
                <small>Select a CSV or XLSX file</small>
                <input
                  type="file"
                  aria-label="Choose spreadsheet"
                  accept=".csv,.xlsx"
                  disabled={!ready || !!busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void choose(file)
                  }}
                />
              </label>
              <div className="sheet-info">
                <strong>One game or app per row</strong>
                <p>
                  Fill name through description. For a download, add version, code, sizeMB and an
                  official sourceUrl. Keep versions as text. Leave release fields blank to add a source
                  later.
                </p>
                <p>
                  Type defaults to Games. Enter Apps in kind for apps. Leave slug, seoTitle and
                  seoDescription blank for automatic suggestions.
                </p>
                <small>
                  Dates use YYYY-MM-DD. Set price to 0 for free or add a paid price and currency.
                  Separate tags with commas. Use yes for ratingsEnabled or trackClicks.
                </small>
              </div>
            </div>
            {hosting ? (
              <label className="sheet-attachments">
                <CloudUpload size={18} />
                Match up to five APK files to apkFile names. Include permissionRef and expectedSigner and
                leave sourceUrl blank.
                <input
                  type="file"
                  multiple
                  accept=".apk"
                  disabled={!ready || !!busy}
                  onChange={(e) => setFiles(Array.from(e.target.files || []))}
                />
              </label>
            ) : (
              <small>
                Direct APK hosting is off. Import official links now. APK batches require private storage
                and a scanning worker.
              </small>
            )}
            {checks.length > 0 && (
              <>
                <div className="between wrap">
                  <h2>
                    Review {rows.length} {rows.length === 1 ? 'listing' : 'listings'}
                  </h2>
                  <strong>{invalid ? invalid + ' need corrections' : 'Ready for drafts'}</strong>
                </div>
                <p>
                  Expand a row for search preview and release details. Correct errors in your spreadsheet
                  and choose the file again. Existing listings stay unchanged.
                </p>
                <div className="import-list">
                  {rows.map((row, i) => {
                    const { errors, tips } = checks[i]
                    return (
                      <details key={i} className="import-row">
                        <summary>
                          {i + 1}. {row.name || 'Missing name'} <small>{row.packageId}</small>{' '}
                          <span className={errors.length ? 'issue' : 'green'}>
                            {errors.length ? 'Check row' : tips.length ? 'Review copy' : 'Ready'}
                          </span>
                        </summary>
                        {errors.map((x) => (
                          <p className="issue" key={x}>
                            {x}
                          </p>
                        ))}
                        <Snippet {...searchCopy(row)} url={base + '/app/' + row.slug} />
                        <p>
                          {row.publisher} · {row.category}
                          {row.version && ' · v' + row.version + ' · ' + row.sizeMB + ' MB'}
                          {row.minApi && ' · API ' + row.minApi}
                        </p>
                        <p>{row.description}</p>
                        <small>{row.sourceUrl || row.apkFile || 'Add download later'}</small>
                        {row.tags && <p>Tags · {row.tags}</p>}
                        {row.price && (
                          <p>{Number(row.price) === 0 ? 'Free' : row.currency + ' ' + row.price}</p>
                        )}
                        {row.videoUrl && <p>{row.videoUrl}</p>}
                        {tips.length > 0 && (
                          <ul className="copy-tips">
                            {tips.map((x) => (
                              <li key={x}>{x}</li>
                            ))}
                          </ul>
                        )}
                      </details>
                    )
                  })}
                </div>
                {hosting && missing.length > 0 && (
                  <p className="issue">Missing files · {missing.map((x) => x.apkFile).join(', ')}</p>
                )}
                <div className="between wrap">
                  <small>Nothing goes live until you publish.</small>
                  <button
                    className="primary"
                    disabled={!!busy || !!invalid || !!missing.length}
                    onClick={() => review(rows, 'save')}
                  >
                    Create {rows.length} {rows.length === 1 ? 'draft' : 'drafts'}
                  </button>
                </div>
              </>
            )}
          </>
        )}
        {busy && <p role="status">{busy}</p>}
        {message && (
          <p className="issue" role="alert">
            {message}
          </p>
        )}
      </div>
    </details>
  )
}
