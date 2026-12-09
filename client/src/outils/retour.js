// Lit ?retour=/une/page en refusant les adresses externes (« //site-pirate.com », « https://… »)
// Sinon, un lien piégé pourrait renvoyer l'utilisateur vers un faux site après la connexion.
export function adresseDeRetour(recherche) {
  const retour = new URLSearchParams(recherche).get('retour')
  return retour && /^\/(?![/\\])/.test(retour) ? retour : '/'
}
