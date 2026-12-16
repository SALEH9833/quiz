// Effet « projecteur » : une lueur suit la souris sur la carte survolée (.carte-dyn)
export function suivreSouris(e) {
  const carte = e.target.closest?.('.carte-dyn')
  if (!carte) return
  const r = carte.getBoundingClientRect()
  carte.style.setProperty('--x', `${e.clientX - r.left}px`)
  carte.style.setProperty('--y', `${e.clientY - r.top}px`)
}
