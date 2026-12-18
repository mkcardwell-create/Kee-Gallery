import { defineArrayMember, defineField, defineType } from 'sanity'

// One document that holds the homepage photo, the About page and the Contact page photo.
export const siteSettingsType = defineType({
  name: 'siteSettings',
  title: 'Homepage & About',
  type: 'document',
  fields: [
    defineField({
      name: 'heroImage',
      title: 'Homepage photo',
      description:
        'The large photo on the homepage. If empty, the newest dispatch photo is used.',
      type: 'image',
      options: { hotspot: true },
      fields: [
        defineField({ name: 'alt', title: 'Short description of the photo', type: 'string' }),
      ],
    }),
    defineField({
      name: 'heroQuote',
      title: 'Homepage quote',
      type: 'text',
      rows: 2,
    }),
    defineField({
      name: 'portrait',
      title: 'About page photo',
      type: 'image',
      options: { hotspot: true },
    }),
    defineField({
      name: 'contactImage',
      title: 'Contact page photo',
      description: 'Shown above the contact form. If empty, the contact page has no photo.',
      type: 'image',
      options: { hotspot: true },
      fields: [
        defineField({ name: 'alt', title: 'Short description of the photo', type: 'string' }),
      ],
    }),
    defineField({
      name: 'bio',
      title: 'Bio (third person)',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'block',
          styles: [{ title: 'Normal', value: 'normal' }],
          lists: [],
        }),
      ],
    }),
    defineField({
      name: 'instagram',
      title: 'Instagram link',
      type: 'url',
    }),
    defineField({
      name: 'email',
      title: 'Contact email',
      type: 'string',
    }),
  ],
  preview: {
    prepare() {
      return { title: 'Homepage & About' }
    },
  },
})
