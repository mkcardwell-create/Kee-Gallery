import { defineField, defineType } from 'sanity'

// One per paid checkout, written by the Stripe webhook. Order ids have a dot
// in them (orders.<Stripe session id>), which keeps them private: Sanity only
// shows them in Studio or with a token, never on the public API, so buyers'
// names and addresses stay off the site. Only "Shipped" and "Notes" are yours to edit.
export const orderType = defineType({
  name: 'order',
  title: 'Order',
  type: 'document',
  liveEdit: true,
  fields: [
    defineField({ name: 'shipped', title: 'Shipped', type: 'boolean', initialValue: false }),
    defineField({ name: 'notes', title: 'Notes', type: 'text', rows: 3 }),
    defineField({
      name: 'needsCheck',
      title: 'Needs a check',
      description: 'Filled in when something about this sale looked off.',
      type: 'string',
      readOnly: true,
      hidden: ({ value }) => !value,
    }),
    defineField({ name: 'title', title: 'Print', type: 'string', readOnly: true }),
    defineField({
      name: 'edition',
      title: 'Kee Edition',
      type: 'reference',
      to: [{ type: 'keeEdition' }],
      weak: true,
      readOnly: true,
    }),
    defineField({ name: 'paidAt', title: 'Paid', type: 'datetime', readOnly: true }),
    defineField({ name: 'amountTotal', title: 'Total paid', type: 'number', readOnly: true }),
    defineField({ name: 'shippingCost', title: 'Shipping paid', type: 'number', readOnly: true }),
    defineField({ name: 'tax', title: 'Sales tax', type: 'number', readOnly: true }),
    defineField({ name: 'currency', title: 'Currency', type: 'string', readOnly: true }),
    defineField({ name: 'buyerName', title: 'Buyer', type: 'string', readOnly: true }),
    defineField({ name: 'email', title: 'Email', type: 'string', readOnly: true }),
    defineField({ name: 'phone', title: 'Phone', type: 'string', readOnly: true }),
    defineField({ name: 'shippingName', title: 'Ship to', type: 'string', readOnly: true }),
    defineField({
      name: 'shippingAddress',
      title: 'Shipping address',
      type: 'object',
      readOnly: true,
      fields: [
        defineField({ name: 'line1', title: 'Address', type: 'string' }),
        defineField({ name: 'line2', title: 'Address line 2', type: 'string' }),
        defineField({ name: 'city', title: 'City', type: 'string' }),
        defineField({ name: 'state', title: 'State', type: 'string' }),
        defineField({ name: 'postalCode', title: 'ZIP / postal code', type: 'string' }),
        defineField({ name: 'country', title: 'Country', type: 'string' }),
      ],
    }),
    defineField({ name: 'stripePaymentUrl', title: 'Payment in Stripe', type: 'url', readOnly: true }),
    defineField({ name: 'stripeSessionId', title: 'Stripe checkout id', type: 'string', readOnly: true }),
    defineField({
      name: 'mode',
      title: 'Mode',
      type: 'string',
      options: { list: ['live', 'test'] },
      readOnly: true,
    }),
  ],
  orderings: [{ title: 'Newest first', name: 'paidDesc', by: [{ field: 'paidAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'title', buyer: 'buyerName', amount: 'amountTotal', shipped: 'shipped', mode: 'mode' },
    prepare: ({ title, buyer, amount, shipped, mode }) => ({
      title: `${mode === 'test' ? '(test) ' : ''}${title || 'Kee Edition'}`,
      subtitle: [buyer, typeof amount === 'number' ? `$${amount}` : '', shipped ? 'Shipped' : 'To ship']
        .filter(Boolean)
        .join(' · '),
    }),
  },
})
