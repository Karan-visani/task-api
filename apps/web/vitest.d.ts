import type matchers from '@testing-library/jest-dom/matchers';

/* eslint-disable @typescript-eslint/no-empty-object-type */
declare module 'vitest' {
  interface Assertion<R, T> extends matchers.TestingLibraryMatchers<T, R> {}
  interface AsymmetricMatchersContaining extends matchers.TestingLibraryMatchers<
    unknown,
    unknown
  > {}
}
