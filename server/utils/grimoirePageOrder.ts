/**
 * Grimoire pages have no position: they load in id order. A page added to a
 * saved game gets a new, higher id, so a page inserted before a saved one
 * (Clone page) would load at the end, and the events' page numbers would point
 * at the wrong pages.
 *
 * So from the first page that breaks the id order, every page is saved as a
 * new row (its id is dropped; the old row is deleted by the save), and the
 * new ids follow the order again. Pages before it keep their rows. New pages
 * at the end need nothing: they are created in order.
 */
export function pagesInIdOrder<Page extends { id?: number | null }>(
  pages: Page[]
): Page[] {
  let lastId = -Infinity;
  let firstOutOfOrder = -1;
  for (let i = 0; i < pages.length; i++) {
    const id = pages[i].id;
    if (id && id > lastId) {
      lastId = id;
      continue;
    }
    firstOutOfOrder = i;
    break;
  }

  if (firstOutOfOrder === -1) return pages;
  if (!pages.slice(firstOutOfOrder).some((page) => !!page.id)) return pages;

  return pages.map((page, index) =>
    index < firstOutOfOrder ? page : { ...page, id: undefined }
  );
}
