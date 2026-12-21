// Préparer une image avant l'envoi : réduite (1280 px au plus) et compressée (WebP, sinon JPEG),
// pour rester sous 1 Mo et s'afficher vite sur les téléphones des élèves.
const COTE_MAX = 1280
const TAILLE_MAX = 1024 * 1024

const versBlob = (canvas, type, qualite) => new Promise((ok) => canvas.toBlob(ok, type, qualite))

export async function preparerImage(fichier) {
  if (!/^image\/(png|jpeg|webp|gif|heic|heif|avif|bmp)$/.test(fichier.type) && !/\.(png|jpe?g|webp|gif|heic|heif|avif|bmp)$/i.test(fichier.name)) {
    throw new Error('Choisissez une image (photo, PNG, JPEG ou WebP)')
  }
  if (fichier.size > 25 * 1024 * 1024) throw new Error('Image trop lourde (25 Mo au plus avant réduction)')
  let bitmap
  try {
    bitmap = await createImageBitmap(fichier)
  } catch {
    throw new Error('Ce navigateur ne sait pas lire cette image : essayez en JPEG ou PNG')
  }
  const echelle = Math.min(1, COTE_MAX / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * echelle))
  canvas.height = Math.max(1, Math.round(bitmap.height * echelle))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'                       // le fond transparent d'un PNG devient blanc en JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  for (const [type, qualite] of [['image/webp', 0.82], ['image/webp', 0.6], ['image/jpeg', 0.8], ['image/jpeg', 0.6]]) {
    const blob = await versBlob(canvas, type, qualite)
    // Un navigateur sans WebP renvoie un PNG : on passe alors au JPEG
    if (blob && blob.type === type && blob.size <= TAILLE_MAX) return blob
  }
  throw new Error('Image impossible à réduire sous 1 Mo')
}

// La photo de profil : recadrée au centre en carré de 320 px (assez pour un rond net sur téléphone)
export async function preparerPhoto(fichier) {
  if (!/^image\//.test(fichier.type) && !/\.(png|jpe?g|webp|gif|heic|heif|avif|bmp)$/i.test(fichier.name)) {
    throw new Error('Choisissez une photo (JPEG, PNG ou WebP)')
  }
  if (fichier.size > 25 * 1024 * 1024) throw new Error('Photo trop lourde (25 Mo au plus)')
  let bitmap
  try {
    bitmap = await createImageBitmap(fichier)
  } catch {
    throw new Error('Ce navigateur ne sait pas lire cette photo : essayez en JPEG ou PNG')
  }
  const cote = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 320, 320)
  ctx.drawImage(bitmap, (bitmap.width - cote) / 2, (bitmap.height - cote) / 2, cote, cote, 0, 0, 320, 320)
  bitmap.close?.()
  for (const [type, qualite] of [['image/webp', 0.85], ['image/jpeg', 0.85]]) {
    const blob = await versBlob(canvas, type, qualite)
    if (blob && blob.type === type) return blob
  }
  throw new Error('Photo impossible à préparer')
}
