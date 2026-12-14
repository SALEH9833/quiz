// Copier un texte. navigator.clipboard n'existe que sur une page sécurisée (https, localhost) :
// sur le réseau local en http, on passe par une zone de texte cachée (ancienne méthode, partout disponible).
export function copierTexte(texte) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(texte)
  return new Promise((ok, echec) => {
    const zone = document.createElement('textarea')
    zone.value = texte
    zone.setAttribute('readonly', '')
    zone.style.position = 'fixed'
    zone.style.opacity = '0'
    document.body.appendChild(zone)
    zone.select()
    const reussi = document.execCommand('copy')
    zone.remove()
    if (reussi) ok()
    else echec(new Error('Copie impossible'))
  })
}
