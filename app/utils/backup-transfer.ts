/**
 * The two backup transfers that are files, not JSON (16.7.0): the download (a plain link: the browser saves it as it
 * arrives, whatever its size) and the upload from the admin's computer (the file itself as the request body, with
 * its progress).
 */
const REQUESTED_WITH = 'lista-navidena'

export function buildBackupDownloadUrl(apiBase: string, id: string): string {
  return `${apiBase}/admin/backups/${encodeURIComponent(id)}/download`
}

/** Sends the file; resolves with the server's message, rejects with its error message (or a fallback). */
export function uploadBackupFile(apiBase: string, file: File, onProgress: (percent: number) => void, fallbackError: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `${apiBase}/admin/backups/upload`)
    request.withCredentials = true
    request.setRequestHeader('x-requested-with', REQUESTED_WITH)
    request.setRequestHeader('content-type', 'application/zip')
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.min(100, Math.round(event.loaded / event.total * 100)))
    }
    request.onload = () => {
      let message: string
      try {
        message = String((JSON.parse(request.responseText) as { message?: unknown }).message ?? '')
      }
      catch {
        message = ''
      }
      if (request.status >= 200 && request.status < 300) resolve(message)
      else reject(new Error(message || fallbackError))
    }
    request.onerror = () => reject(new Error(fallbackError))
    request.send(file)
  })
}
