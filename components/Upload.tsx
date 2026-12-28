'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
export function Upload({ id }: { id: string }) {
  const [message, set] = useState(''),
    [pending, setPending] = useState(false)
  const router = useRouter()
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const file = new FormData(e.currentTarget).get('apk')
        if (!(file instanceof File)) return
        setPending(true)
        try {
          const res = await fetch('/api/upload/' + id, {
            method: 'POST',
            headers: {
              'X-Filename': encodeURIComponent(file.name),
              'Content-Type': 'application/octet-stream',
            },
            body: file,
          })
          set(await res.text())
          if (res.ok) router.refresh()
        } catch {
          set('Upload failed. Review the variant before retrying.')
        } finally {
          setPending(false)
        }
      }}
    >
      <label>
        Standalone APK (up to 200 MiB)
        <input required type="file" name="apk" accept=".apk" />
      </label>
      <button className="secondary" disabled={pending}>
        {pending ? 'Uploading…' : 'Send to quarantine'}
      </button>
      <small role="status">{message}</small>
    </form>
  )
}
