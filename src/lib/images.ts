import imageCompression from 'browser-image-compression'
import { useEffect, useState } from 'react'
import { db } from '@/storage/localDb'

export async function compressForStorage(file: File | Blob) {
  const f = file instanceof File ? file : new File([file], 'img.jpg', { type: file.type || 'image/jpeg' })
  const blob = await imageCompression(f, { maxWidthOrHeight: 1600, maxSizeMB: 0.6, fileType: 'image/jpeg', useWebWorker: true })
  const thumb = await imageCompression(f, { maxWidthOrHeight: 480, maxSizeMB: 0.08, fileType: 'image/jpeg', useWebWorker: true })
  return { blob, thumb }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}

/** URL di un'immagine salvata (thumb o piena), revocato allo smontaggio */
export function useImageUrl(imageId: string | undefined, kind: 'thumb' | 'blob' = 'thumb') {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let u: string | undefined
    let alive = true
    if (!imageId) {
      setUrl(undefined)
      return
    }
    db.images.get(imageId).then((img) => {
      if (!alive || !img) return
      u = URL.createObjectURL(img[kind])
      setUrl(u)
    })
    return () => {
      alive = false
      if (u) URL.revokeObjectURL(u)
    }
  }, [imageId, kind])
  return url
}
