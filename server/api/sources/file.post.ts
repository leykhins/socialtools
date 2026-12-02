import { extractText, getDocumentProxy } from 'unpdf'
import mammoth from 'mammoth'

const MAX_BYTES = 20 * 1024 * 1024

/** Extracts text from an uploaded PDF, Word or text file and saves it to the client's content library. */
export default defineEventHandler(async (event) => {
  const { db } = await requireUser(event)
  const parts = await readMultipartFormData(event)
  const clientId = parts?.find(p => p.name === 'clientId')?.data.toString()
  const file = parts?.find(p => p.name === 'file' && p.filename)
  if (!clientId || !file?.filename) throw createError({ statusCode: 400, statusMessage: 'Choose a file to upload.' })
  if (file.data.length > MAX_BYTES) throw createError({ statusCode: 413, statusMessage: 'Files can be up to 20 MB.' })

  const name = file.filename
  const ext = name.split('.').pop()?.toLowerCase()
  let text = ''
  try {
    if (ext === 'pdf') {
      const pdf = await getDocumentProxy(new Uint8Array(file.data))
      const { text: pages } = await extractText(pdf, { mergePages: true })
      text = pages
    }
    else if (ext === 'docx') {
      text = (await mammoth.extractRawText({ buffer: file.data })).value
    }
    else if (ext === 'txt' || ext === 'md') {
      text = file.data.toString('utf8')
    }
    else {
      throw createError({ statusCode: 415, statusMessage: 'Upload a PDF, Word (.docx), text or Markdown file.' })
    }
  }
  catch (e) {
    if ((e as { statusCode?: number }).statusCode) throw e
    throw createError({ statusCode: 422, statusMessage: 'Couldn\'t read that file. If it\'s a scanned PDF, it may have no text to extract.' })
  }

  text = cleanText(text)
  if (text.length < 50) throw createError({ statusCode: 422, statusMessage: 'That file has almost no text. Scanned PDFs need to be converted first.' })
  const body = text.slice(0, MAX_SOURCE_CHARS)
  const { data, error } = await db.from('sources').insert({
    client_id: clientId,
    kind: 'file',
    title: name.replace(/\.[^.]+$/, '').slice(0, 200),
    file_name: name,
    body,
    word_count: body.split(/\s+/).length,
  }).select('id, title, kind, url, word_count, created_at').single()
  if (error) throw createError({ statusCode: 403, statusMessage: error.message })
  return data
})
