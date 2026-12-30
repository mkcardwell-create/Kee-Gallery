import { defineArrayMember, defineField, defineType } from 'sanity'

// One per Kee Edition (and per mode: test or live). Saves straight to the live
// document with no draft (liveEdit), so publishing an edit can never undo a sale.
// Checkout makes these by itself; change "Copies sold" by hand only after a
// refund or a sale made outside the site.
export const stockType = defineType({
  name: 'stock',
  title: 'Stock',
  type: 'document',
  liveEdit: true,
  fields: [
    defineField({
      name: 'edition',
      title: 'Kee Edition',
      type: 'reference',
      to: [{ type: 'keeEdition' }],
      weak: true,
      readOnly: true,
    }),
    defineField({
      name: 'mode',
      title: 'Mode',
      description: 'Test counts come from test checkouts only and never touch the live count.',
      type: 'string',
      options: { list: ['live', 'test'] },
      readOnly: true,
    }),
    defineField({
      name: 'sold',
      title: 'Copies sold',
      description:
        'Goes up by itself with each paid checkout. Change it by hand only after a refund or a sale made outside the site.',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'holds',
      title: 'Copies on hold',
      description:
        'Copies set aside while a buyer is on the payment page. Each ends by itself after 35 minutes, or when they pay.',
      type: 'array',
      readOnly: true,
      of: [
        defineArrayMember({
          type: 'object',
          name: 'hold',
          fields: [
            defineField({ name: 'holdId', title: 'Hold', type: 'string' }),
            defineField({ name: 'expiresAt', title: 'Ends', type: 'datetime' }),
          ],
          preview: { select: { title: 'expiresAt' }, prepare: ({ title }) => ({ title: `Held until ${title}` }) },
        }),
      ],
    }),
  ],
  preview: {
    select: { title: 'edition.title', mode: 'mode', sold: 'sold', size: 'edition.editionSize' },
    prepare: ({ title, mode, sold, size }) => ({
      title: `${title || 'Kee Edition'}${mode === 'test' ? ' (test)' : ''}`,
      subtitle: `${sold ?? 0}${size ? ` of ${size}` : ''} sold`,
    }),
  },
})
