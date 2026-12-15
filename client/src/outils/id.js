// Un identifiant unique côté navigateur. crypto.randomUUID n'existe que sur une page sécurisée (https, ou localhost) :
// en test sur le réseau local (http://192.168…), on le fabrique avec crypto.getRandomValues, disponible partout.
export function idUnique() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const o = crypto.getRandomValues(new Uint8Array(16))
  o[6] = (o[6] & 0x0f) | 0x40
  o[8] = (o[8] & 0x3f) | 0x80
  const h = [...o].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
