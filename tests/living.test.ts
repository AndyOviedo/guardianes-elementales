import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/ui/common', () => ({ art: () => '' }));
import { livingRatio } from '../src/ui/living';
import { ELEMENTS } from '../src/data/characters';

describe('ilustraciones del menú', () => {
  it('hay una para cada personaje', () => { for (const e of ELEMENTS) expect(livingRatio(e)).toBeGreaterThan(0.4); });
});
