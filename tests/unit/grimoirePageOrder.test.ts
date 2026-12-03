import { test } from "node:test";
import assert from "node:assert/strict";
import { pagesInIdOrder } from "../../server/utils/grimoirePageOrder";

const ids = (pages: { id?: number | null }[]) => pages.map((page) => page.id);

test("saved pages in order, or new pages at the end, keep their rows", () => {
  assert.deepEqual(ids(pagesInIdOrder([{ id: 4 }, { id: 7 }, { id: 9 }])), [4, 7, 9]);
  assert.deepEqual(ids(pagesInIdOrder([{ id: 4 }, { id: 7 }, {}, {}])), [4, 7, undefined, undefined]);
  assert.deepEqual(ids(pagesInIdOrder([{}, {}])), [undefined, undefined]);
});

test("a page cloned before a saved page makes it and every later page new", () => {
  const pages = [
    { id: 4, title: "Night 1" },
    { id: 7, title: "Day 1" },
    { title: "Day 1 - cloned" },
    { id: 9, title: "Night 2" },
    { id: 12, title: "Day 2" },
  ];
  const saved = pagesInIdOrder(pages);
  assert.deepEqual(ids(saved), [4, 7, undefined, undefined, undefined]);
  // The order and the content stay as they were sent.
  assert.deepEqual(
    saved.map((page) => page.title),
    pages.map((page) => page.title)
  );
});

test("a page cloned before the first page makes every page new", () => {
  assert.deepEqual(
    ids(pagesInIdOrder([{}, { id: 4 }, { id: 7 }])),
    [undefined, undefined, undefined]
  );
});

test("saved pages out of id order are saved as new rows from the first one out of place", () => {
  assert.deepEqual(
    ids(pagesInIdOrder([{ id: 4 }, { id: 9 }, { id: 7 }, { id: 12 }])),
    [4, 9, undefined, undefined]
  );
});
