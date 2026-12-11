import {
  buildDeterministicMockEmbedding,
  EMBEDDING_DIMENSION,
  normalizeAndPadVector,
} from './llm.service';

function dot(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

describe('LlmService vector helpers', () => {
  it('pads smaller normalized vectors to 1536 dims while preserving cosine similarity', () => {
    const rawA = [3, 4, 0, 5];
    const rawB = [1, 2, 7, 1];

    const normA = Math.sqrt(rawA.reduce((s, x) => s + x * x, 0));
    const normB = Math.sqrt(rawB.reduce((s, x) => s + x * x, 0));
    const expectedCosine =
      rawA.reduce((s, x, i) => s + x * rawB[i], 0) / (normA * normB);

    const paddedA = normalizeAndPadVector(rawA);
    const paddedB = normalizeAndPadVector(rawB);

    expect(paddedA).toHaveLength(EMBEDDING_DIMENSION);
    expect(paddedB).toHaveLength(EMBEDDING_DIMENSION);
    expect(dot(paddedA, paddedB)).toBeCloseTo(expectedCosine, 6);
  });

  it('produces higher similarity for related text in mock embeddings', () => {
    const v1 = buildDeterministicMockEmbedding('termination notice period 30 days');
    const v2 = buildDeterministicMockEmbedding('notice period for termination is 30 days');
    const v3 = buildDeterministicMockEmbedding('chocolate cake baking temperature');

    expect(dot(v1, v2)).toBeGreaterThan(dot(v1, v3));
  });
});
