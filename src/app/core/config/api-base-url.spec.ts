import { canChooseApi, normalizeApiBaseUrl } from './api-base-url';

describe('normalizeApiBaseUrl', () => {
  it.each([
    ['', ''],
    ['   ', ''],
    ['http://localhost:5080', 'http://localhost:5080'],
    ['http://localhost:5080/', 'http://localhost:5080'],
    ['http://127.0.0.1:5080', 'http://127.0.0.1:5080'],
    ['http://[::1]:5080', 'http://[::1]:5080'],
    ['https://api.example.test/billing/', 'https://api.example.test/billing'],
    ['  HTTPS://API.Example.test  ', 'https://api.example.test'],
  ])('normalizeApiBaseUrl_AcceptableValue_ReturnsNormalized "%s"', (input, expected) => {
    expect(normalizeApiBaseUrl(input)).toBe(expected);
  });

  it.each([
    'api.example.test',
    '//api.example.test',
    'ftp://api.example.test',
    'javascript:alert(1)',
    'http://api.example.test',
    'http://localhost.example.test',
    'https://someone@api.example.test',
    'https://api.example.test?x=1',
    'https://api.example.test#part',
    'https://',
  ])('normalizeApiBaseUrl_UnsafeValue_ReturnsNull "%s"', (input) => {
    expect(normalizeApiBaseUrl(input)).toBeNull();
  });
});

describe('canChooseApi', () => {
  it.each([
    ['localhost', true],
    ['127.0.0.1', true],
    ['facturacionqa.example.test', false],
    ['localhost.example.test', false],
  ])('canChooseApi_Host_OnlyOnALocalPortal %s', (host, expected) => {
    expect(canChooseApi(host)).toBe(expected);
  });
});
