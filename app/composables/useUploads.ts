function imageSize(file: File): Promise<{ width: number, height: number } | null> {
  if (!file.type.startsWith('image/')) return Promise.resolve(null)
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { resolve({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(url) }
    img.onerror = () => { resolve(null); URL.revokeObjectURL(url) }
    img.src = url
  })
}

const ext = (name: string) => (name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')

/** Uploads an image to the client's folder and records it in the asset library. */
export async function uploadAsset(clientId: string, file: File, kind: 'image' | 'logo' = 'image') {
  const db = useDb()
  const path = `${clientId}/${kind}s/${crypto.randomUUID()}.${ext(file.name)}`
  const { error: upErr } = await db.storage.from('brand').upload(path, file, { contentType: file.type, upsert: false })
  if (upErr) throw upErr
  const size = await imageSize(file)
  const { data, error } = await db.from('assets').insert({
    client_id: clientId,
    kind,
    name: file.name.replace(/\.[^.]+$/, ''),
    path,
    mime: file.type,
    width: size?.width ?? null,
    height: size?.height ?? null,
  }).select().single()
  if (error) throw error
  return data
}

export async function deleteAsset(asset: { id: string, path: string }) {
  const db = useDb()
  await db.storage.from('brand').remove([asset.path])
  const { error } = await db.from('assets').delete().eq('id', asset.id)
  if (error) throw error
}

/** Uploads a font file and adds (or extends) the client's font family. */
export async function uploadFont(clientId: string, file: File, family: string, weight: number) {
  const db = useDb()
  const path = `${clientId}/fonts/${crypto.randomUUID()}.${ext(file.name)}`
  const { error: upErr } = await db.storage.from('brand').upload(path, file, { contentType: file.type || 'font/woff2' })
  if (upErr) throw upErr
  const { data: existing } = await db.from('fonts').select('*').eq('client_id', clientId).eq('family', family).maybeSingle()
  const files = { ...((existing?.files ?? {}) as Record<string, string>), [String(weight)]: path }
  const weights = [...new Set([...(existing?.weights ?? []), weight])].sort((a, b) => a - b)
  const { error } = existing
    ? await db.from('fonts').update({ files, weights, source: 'upload' }).eq('id', existing.id)
    : await db.from('fonts').insert({ client_id: clientId, family, source: 'upload', weights, files, category: 'custom' })
  if (error) throw error
}
