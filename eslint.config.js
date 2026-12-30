import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
export default [
  { ignores: ['**/dist/**', '**/uploads/**'] },
  {
    ...js.configs.recommended,
    plugins: { react },
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      ...js.configs.recommended.rules,
      'react/jsx-uses-vars': 'error',
      'react/jsx-no-undef': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
]
