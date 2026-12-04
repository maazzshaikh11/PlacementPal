import { describe, expect, it } from 'vitest';
import { answerLabel } from './assessmentOptions';

describe('assessment answer labels', () => {
  it('displays generated object options by letter key', () => {
    expect(answerLabel('B', [{ key: 'A', text: 'Stack' }, { key: 'B', text: 'Queue' }])).toBe('Queue');
  });
  it('supports letter answers and numeric indexes in string options', () => {
    expect(answerLabel('B', ['Stack', 'Queue'])).toBe('Queue');
    expect(answerLabel(0, ['Stack', 'Queue'])).toBe('Stack');
  });
  it('preserves coding answers and unknown values', () => {
    expect(answerLabel('print(1)')).toBe('print(1)');
    expect(answerLabel('Z', ['Stack'])).toBe('Z');
  });
});
