function inline(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (i % 2 ? <strong key={i}>{part.slice(2, -2)}</strong> : part))
}
export function Description({ text }: { text: string }) {
  const lines = text.split(/\r?\n/)
  const blocks = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('## ')) blocks.push(<h3 key={i}>{inline(line.slice(3))}</h3>)
    else if (line.startsWith('- ')) {
      const start = i
      const list = []
      while (lines[i]?.startsWith('- ')) {
        list.push(<li key={i}>{inline(lines[i].slice(2))}</li>)
        i++
      }
      i--
      blocks.push(
        <ul className="list-disc pl-5" key={start}>
          {list}
        </ul>,
      )
    } else if (line.trim()) blocks.push(<p key={i}>{inline(line)}</p>)
  }
  return <div className="stack article-body">{blocks}</div>
}
