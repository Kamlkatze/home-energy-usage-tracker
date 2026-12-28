import { describe, expect, it } from 'vitest';
import { cn } from '../lib/utils';

describe('cn', () => {
  it('merges conditional classes and resolves spacing conflicts', () => {
    expect(cn('px-2 py-1', false, undefined, 'px-4')).toBe('py-1 px-4');
  });

  it('keeps the font color when the font size changes', () => {
    expect(cn('text-sm text-muted-foreground', 'text-lg')).toBe(
      'text-muted-foreground text-lg',
    );
  });

  it('keeps variant classes when the base class changes', () => {
    expect(cn('bg-background hover:bg-accent', 'bg-muted')).toBe(
      'hover:bg-accent bg-muted',
    );
  });

  it('resolves radius and padding conflicts together', () => {
    expect(cn('rounded-sm px-2', 'rounded-lg px-4')).toBe(
      'rounded-lg px-4',
    );
  });
});
