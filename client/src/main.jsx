import '@fontsource-variable/nunito'
import './index.css'
import { chargerLangue } from './outils/langue.js'
import { suivreTheme } from './outils/theme.js'

// D'abord le thème et la langue (avec son dictionnaire), ensuite l'application
suivreTheme()
chargerLangue()
  .then(() => import('./application.jsx'))
  .then(({ demarrer }) => demarrer())
