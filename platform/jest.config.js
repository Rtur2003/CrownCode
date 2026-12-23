const nextJest = require('next/jest')

const createJestConfig = nextJest({
  dir: './',
})

/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/.next/'],
}

module.exports = async () => ({
  ...(await createJestConfig(config)()),
  // The three.js add-ons are published as ES modules only.
  transformIgnorePatterns: ['/node_modules/(?!three/examples/jsm/)', '^.+\\.module\\.(css|sass|scss)$'],
})
