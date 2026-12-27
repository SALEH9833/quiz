// Thème et langue appliqués avant le premier affichage, pour éviter un éclair blanc ou un texte à l'envers.
(function () {
  var racine = document.documentElement
  try {
    var theme = localStorage.getItem('theme') || 'auto'
    var sombre = theme === 'sombre' || (theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches)
    racine.setAttribute('data-theme', sombre ? 'sombre' : 'clair')
    var langue = localStorage.getItem('langue')
    if (langue === 'en' || langue === 'ar') {
      racine.lang = langue
      racine.dir = langue === 'ar' ? 'rtl' : 'ltr'
    }
  } catch (e) { racine.setAttribute('data-theme', 'clair') }
})()
