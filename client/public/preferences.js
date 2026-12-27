// Thème et langue appliqués avant le premier affichage, pour éviter un éclair blanc ou un texte à l'envers.
(function () {
  var racine = document.documentElement
  try {
    var theme = localStorage.getItem('theme') || 'auto'
    var sombre = theme === 'sombre' || (theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches)
    racine.setAttribute('data-theme', sombre ? 'sombre' : 'clair')
    // ?langue=en ou ar dans l'adresse (lien partagé, moteur de recherche) : la langue choisie, et retenue
    var demandee = new URLSearchParams(location.search).get('langue')
    if (demandee === 'fr' || demandee === 'en' || demandee === 'ar') localStorage.setItem('langue', demandee)
    var langue = localStorage.getItem('langue')
    if (langue === 'en' || langue === 'ar') {
      racine.lang = langue
      racine.dir = langue === 'ar' ? 'rtl' : 'ltr'
    }
  } catch { racine.setAttribute('data-theme', 'clair') }
})()
