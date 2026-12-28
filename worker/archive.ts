import { open, type Entry } from 'yauzl'
export async function inspectArchive(path: string) {
  return new Promise<string[]>((resolve, reject) => {
    open(path, { lazyEntries: true, strictFileNames: true, validateEntrySizes: true }, (err, zip) => {
      if (err || !zip) return reject(Error('Unreadable archive'))
      let total = 0
      const entries = new Set<string>(),
        native = new Set<string>()
      function fail() {
        zip.close()
        reject(Error('Unsafe, oversized or unsupported APK archive'))
      }
      if (zip.entryCount > 30000) return fail()
      zip.on('error', fail)
      zip.on('entry', (entry: Entry) => {
        const name = entry.fileName
        total += entry.uncompressedSize
        if (
          entries.has(name) ||
          entry.isEncrypted() ||
          !Number.isSafeInteger(total) ||
          total > 450 * 1024 * 1024 ||
          ![0, 8].includes(entry.compressionMethod) ||
          /\.([ax]?apk|apks|obb)$/i.test(name) ||
          name.includes('\0') ||
          entry.uncompressedSize > Math.max(1, entry.compressedSize) * 250
        )
          return fail()
        entries.add(name)
        const abi = /^lib\/([^/]+)\/[^/]+\.so$/.exec(name)
        if (abi) native.add(abi[1])
        zip.readEntry()
      })
      zip.once('end', () =>
        entries.has('AndroidManifest.xml')
          ? resolve([...native])
          : reject(Error('Missing AndroidManifest.xml')),
      )
      zip.readEntry()
    })
  })
}
export function inspectMetadata(
  output: string,
  expected: { packageId: string; code: number; version: string; minApi: number | null; abi: string },
  native: string[],
) {
  const pkg = output.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/m)
  const api = output.match(/^sdkVersion:'(\d+)'/m)
  if (
    !pkg ||
    !api ||
    pkg[1] !== expected.packageId ||
    Number(pkg[2]) !== expected.code ||
    pkg[3] !== expected.version ||
    Number(api[1]) !== expected.minApi ||
    /\bsplit=|^uses-split|^application-debuggable/m.test(output)
  )
    throw Error('Package, variant or version mismatch')
  // A native-free APK is universally applicable for the ABI check. Require a single ABI otherwise.
  if (
    native.length === 0
      ? expected.abi !== 'universal'
      : native.length !== 1 || native[0] !== expected.abi
  )
    throw Error('Unconfirmed CPU architecture')
}
export function inspectSignature(output: string, trusted: string) {
  const signers = [...output.matchAll(/^Signer #\d+ certificate SHA-256 digest: ([0-9a-f]{64})\s*$/gim)]
  if (signers.length !== 1 || signers[0][1].toLowerCase() !== trusted)
    throw Error('Publisher signer mismatch')
  return trusted
}
