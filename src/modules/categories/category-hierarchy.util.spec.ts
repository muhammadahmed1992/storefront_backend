import { resolveCategoryAncestorHierarchy } from './category-hierarchy.util';

describe('resolveCategoryAncestorHierarchy', () => {
  it('returns root-first hierarchy for nested categories', async () => {
    const repository = {
      findById: jest.fn(async (id: number) => {
        if (id === 3) {
          return { id: 3, name: 'Sound Systems', slug: 'sound-systems', parent_id: 2 };
        }
        if (id === 2) {
          return { id: 2, name: 'Audio', slug: 'audio', parent_id: 1 };
        }
        if (id === 1) {
          return { id: 1, name: 'Electronics', slug: 'electronics', parent_id: null };
        }
        return undefined;
      }),
    };

    await expect(resolveCategoryAncestorHierarchy(repository as never, 3)).resolves.toEqual([
      { name: 'Electronics', slug: 'electronics' },
      { name: 'Audio', slug: 'audio' },
      { name: 'Sound Systems', slug: 'sound-systems' },
    ]);
  });

  it('returns an empty array when category id is missing', async () => {
    const repository = { findById: jest.fn() };
    await expect(resolveCategoryAncestorHierarchy(repository as never, null)).resolves.toEqual([]);
    expect(repository.findById).not.toHaveBeenCalled();
  });
});
