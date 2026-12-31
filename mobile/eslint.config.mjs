import eslint from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import expoConfig from 'eslint-config-expo/flat.js'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import { neostandard, resolveIgnoresFromGitignore } from 'neostandard'
import { plugin as tseslintPlugin } from 'typescript-eslint'

// expo e neostandard trazem cópias diferentes do plugin, e o ESLint recusa
// duas com o mesmo nome: todos usam a do projeto
const comPluginUnico = (configs) =>
  configs.map((config) =>
    config.plugins?.['@typescript-eslint']
      ? {
          ...config,
          plugins: { ...config.plugins, '@typescript-eslint': tseslintPlugin },
        }
      : config,
  )

const eslintConfig = defineConfig([
  globalIgnores([
    '.expo/**',
    'dist/**',
    'web-build/**',
    'ios/**',
    'android/**',
    'expo-env.d.ts',
    ...resolveIgnoresFromGitignore(),
  ]),
  ...comPluginUnico(expoConfig),
  eslint.configs.recommended,
  ...comPluginUnico(
    neostandard({
      ignores: [],
      ts: true,
    }),
  ),
  {
    plugins: {
      '@typescript-eslint': tseslintPlugin,
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'simple-import-sort/imports': 'error',
      'no-useless-constructor': 'off',
      '@stylistic/space-before-function-paren': [
        'error',
        {
          anonymous: 'always',
          asyncArrow: 'always',
          named: 'never',
        },
      ],
      '@stylistic/jsx-quotes': ['error', 'prefer-double'],
      '@stylistic/comma-dangle': ['error', 'always-multiline'],
      '@stylistic/multiline-ternary': 'off',
      'react/jsx-handler-names': 'off',
      'react-hooks/rules-of-hooks': 'off',
    },
    // ponytail: o 'detect' do eslint-plugin-react 7.37 chama context.getFilename,
    // removido no ESLint 10; voltar para 'detect' quando o plugin suportar o 10
    settings: {
      react: { version: '19.3' },
    },
    languageOptions: {
      globals: {
        React: 'readonly',
      },
      parserOptions: {
        projectService: {
          allowDefaultProject: ['eslint.config.mjs'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
])

export default eslintConfig
