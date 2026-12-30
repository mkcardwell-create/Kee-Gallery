import type {StructureResolver} from 'sanity/structure'

// Today's date where the Studio is open (YYYY-MM-DD), for splitting scheduled from live dispatches.
const localToday = () => new Date().toLocaleDateString('en-CA')

export const structure: StructureResolver = (S) => {
  const dispatchList = (title: string, filter: string, direction: 'asc' | 'desc') =>
    S.documentList()
      .title(title)
      .schemaType('dispatch')
      .filter(`_type == "dispatch" && ${filter}`)
      .params({today: localToday()})
      .defaultOrdering([{field: 'date', direction}])

  return S.list()
    .title('Kee Gallery')
    .items([
      S.listItem()
        .title('Homepage & About')
        .id('siteSettings')
        .child(S.document().schemaType('siteSettings').documentId('siteSettings')),
      S.divider(),
      S.documentTypeListItem('essay').title('Essays'),
      S.listItem()
        .title('Dispatch')
        .id('dispatch')
        .schemaType('dispatch')
        .child(
          S.list()
            .title('Dispatch')
            .items([
              S.listItem()
                .title('Up next (scheduled)')
                .id('dispatch-upcoming')
                .child(dispatchList('Up next', 'date > $today', 'asc')),
              S.listItem()
                .title('On the site')
                .id('dispatch-live')
                .child(dispatchList('On the site', 'date <= $today', 'desc')),
              S.listItem()
                .title('Needs a thought')
                .id('dispatch-no-thought')
                .child(dispatchList('Needs a thought', '(!defined(thought) || thought == "")', 'asc')),
              S.divider(),
              S.listItem()
                .title('All dispatches')
                .id('dispatch-all')
                .child(dispatchList('All dispatches', 'true', 'desc')),
            ]),
        ),
      S.documentTypeListItem('print').title('Print Shop'),
      S.documentTypeListItem('keeEdition').title('Kee Edition'),
      S.listItem()
        .title('Orders')
        .id('orders')
        .schemaType('order')
        .child(
          // Made only by checkout, so there's no "new order" button here.
          S.documentList()
            .title('Orders')
            .schemaType('order')
            .filter('_type == "order"')
            .defaultOrdering([{field: 'paidAt', direction: 'desc'}])
            .initialValueTemplates([]),
        ),
      S.listItem()
        .title('Stock')
        .id('stock')
        .schemaType('stock')
        .child(
          S.documentList()
            .title('Stock')
            .schemaType('stock')
            .filter('_type == "stock"')
            .initialValueTemplates([]),
        ),
      S.documentTypeListItem('drop').title('$1 More Drops'),
      S.documentTypeListItem('artist').title('Artists'),
      S.documentTypeListItem('project').title('Projects'),
    ])
}
