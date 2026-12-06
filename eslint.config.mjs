// Flat ESLint configuration: type aware rules for TypeScript, accessibility rules for templates
import eslint from '@eslint/js';
import angular from 'angular-eslint';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist/', 'coverage/', '.angular/', 'e2e/.artifacts/']),
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      angular.configs.tsRecommended,
      prettier,
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      // Angular classes are often empty and Validators.required is meant to be passed around
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/unbound-method': ['error', { ignoreStatic: true }],
      // Calls such as http.put<void>() are the Angular idiom for empty answers
      '@typescript-eslint/no-invalid-void-type': 'off',
      // The platform key must never reach logs or persistent storage
      'no-console': 'error',
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'The portal only uses sessionStorage.' },
      ],
      // The rule above misses window.localStorage, globalThis['localStorage'] and destructuring
      'no-restricted-syntax': [
        'error',
        ...[
          'MemberExpression[property.name="localStorage"]',
          'MemberExpression[property.value="localStorage"]',
          'ObjectPattern > Property[key.name="localStorage"]',
        ].map((selector) => ({ selector, message: 'The portal only uses sessionStorage.' })),
      ],
    },
  },
  {
    files: ['**/*.spec.ts', 'src/testing/**/*.ts'],
    rules: {
      '@typescript-eslint/unbound-method': 'off',
      // Tests hand partial objects to guards and other framework functions
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility, prettier],
  },
  {
    files: ['**/*.mjs'],
    extends: [eslint.configs.recommended, prettier],
    languageOptions: { globals: { console: 'readonly', process: 'readonly', URL: 'readonly' } },
  },
  {
    // The E2E suite runs on Node and evaluates some callbacks inside the browser page
    files: ['e2e/**/*.mjs'],
    languageOptions: {
      globals: {
        AbortSignal: 'readonly',
        Buffer: 'readonly',
        fetch: 'readonly',
        localStorage: 'readonly',
        navigator: 'readonly',
        performance: 'readonly',
        sessionStorage: 'readonly',
        setTimeout: 'readonly',
      },
    },
  },
]);
