import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    // t() traduit les textes : une variable locale nommée t le cacherait et ferait planter la page
    files: ['src/pages/**/*.{js,jsx}', 'src/composants/**/*.{js,jsx}', 'src/application.jsx'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: ':function > Identifier.params[name="t"]', message: 'Ne nommez pas une variable t : cela cache la fonction de traduction t().' },
        { selector: ':function > ArrayPattern.params > Identifier[name="t"]', message: 'Ne nommez pas une variable t : cela cache la fonction de traduction t().' },
        { selector: ':function > ObjectPattern.params > Property > Identifier.value[name="t"]', message: 'Ne nommez pas une variable t : cela cache la fonction de traduction t().' },
        { selector: 'VariableDeclarator > Identifier.id[name="t"]', message: 'Ne nommez pas une variable t : cela cache la fonction de traduction t().' },
      ],
    },
  },
])
