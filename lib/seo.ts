export type SearchCopy = {
  name: string
  tagline: string
  seoTitle?: string | null
  seoDescription?: string | null
}
export function searchCopy(a: SearchCopy) {
  const title = a.seoTitle?.trim() || (a.name.trim() || 'Game name') + ' for Android'
  return { title, description: a.seoDescription?.trim() || a.tagline.trim() }
}

export function editorialTips(a: SearchCopy & { description: string }) {
  const copy = searchCopy(a)
  const tips: string[] = []
  if (a.name && !copy.title.toLowerCase().includes(a.name.trim().toLowerCase()))
    tips.push('Include the listing name in the title.')
  if (copy.title.length + ' | APK Fauji'.length > 65)
    tips.push('Put important words first. Longer titles may be shortened.')
  if (copy.description.length > 165)
    tips.push('Lead with the main benefit. Longer summaries may be shortened.')
  if (!copy.description || copy.description === a.name) tips.push('Explain what a player can do.')
  if (a.description.trim().length < 100 || a.description.trim() === copy.description)
    tips.push('Add original details about gameplay, features or device requirements.')
  if (a.description.length >= 500 && !/^## \S/m.test(a.description))
    tips.push('Break up the article with headings for gameplay, installation and device requirements.')
  if (
    a.name &&
    a.description.length >= 500 &&
    !a.description.slice(0, 300).toLowerCase().includes(a.name.trim().toLowerCase())
  )
    tips.push('Introduce the app by name and explain what it does in the opening paragraph.')
  return tips
}
