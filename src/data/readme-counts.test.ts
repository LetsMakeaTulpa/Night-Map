import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import transit from './transit.json';
import { overnightStopCount } from './transit-service';

function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(path.join(process.cwd(), relativePath), 'utf8')) as T;
}

const readme = readFileSync(path.join(process.cwd(), 'README.md'), 'utf8');
const registry = readJson<{ dossiers: { coordinates: [number, number] | null }[] }>(
  'public/buildings/registry.json',
);
const calls = readJson<{ features: unknown[] }>('public/incidents/calls.json');
const cases311 = readJson<{ features: unknown[] }>('public/incidents/cases311.json');

interface CountCheck {
  label: string;
  expected: number;
  source: string;
  pattern: RegExp;
}

const checks: CountCheck[] = [
  {
    label: 'dossiers',
    expected: registry.dossiers.length,
    source: 'public/buildings/registry.json',
    pattern: /\*\*A building registry, plus a reported-vacancy map layer\.\*\* ([\d,]+) parcel dossiers are/,
  },
  {
    label: 'located parcels',
    expected: registry.dossiers.filter((dossier) => dossier.coordinates).length,
    source: 'public/buildings/registry.json',
    pattern: /([\d,]+) carry a position \(/,
  },
  {
    label: 'dispatched calls',
    expected: calls.features.length,
    source: 'public/incidents/calls.json',
    pattern: /([\d,]+) dispatched calls received within/,
  },
  {
    label: '311 requests',
    expected: cases311.features.length,
    source: 'public/incidents/cases311.json',
    pattern: /([\d,]+) recent 311 requests/,
  },
  {
    label: 'Muni stops',
    expected: transit.length,
    source: 'src/data/transit.json',
    pattern: /\*\*([\d,]+) Muni stops\*\*/,
  },
  {
    label: 'overnight stops',
    expected: overnightStopCount,
    source: 'src/data/transit-service.json',
    pattern: /\*\*([\d,]+) of [\d,]+ stops\*\* have\s+scheduled service/,
  },
];

function readmeCount(pattern: RegExp): number | null {
  const match = pattern.exec(readme);
  return match ? Number(match[1].replaceAll(',', '')) : null;
}

describe('README key counts', () => {
  for (const check of checks) {
    it(`${check.label} matches the shipped data`, () => {
      const actual = readmeCount(check.pattern);
      const actualText = actual === null ? 'not found' : actual.toLocaleString('en-US');
      expect(
        actual,
        `${check.label}: expected ${check.expected.toLocaleString('en-US')} from ${check.source}; README has ${actualText}`,
      ).toBe(check.expected);
    });
  }
});
