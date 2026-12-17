import { defineArrayMember, defineField, defineType } from 'sanity'

const LAYOUTS = [
  { title: 'Column width', value: 'column' },
  { title: 'Wide', value: 'wide' },
  { title: 'Edge to edge', value: 'full' },
]

export const essayType = defineType({
  name: 'essay',
  title: 'Essays',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      options: { source: 'title' },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'string',
      options: {
        list: [
          { title: 'Portrait', value: 'portrait' },
          { title: 'Street', value: 'street' },
          { title: 'Landscape', value: 'landscape' },
          { title: 'Documentary', value: 'documentary' },
        ],
      },
    }),
    defineField({
      name: 'location',
      title: 'Location',
      type: 'string',
    }),
    defineField({
      name: 'photographer',
      title: 'Photographer credit',
      type: 'string',
    }),
    defineField({
      name: 'camera',
      title: 'Camera',
      type: 'string',
    }),
    defineField({
      name: 'film',
      title: 'Film stock',
      type: 'string',
    }),
    defineField({
      name: 'intro',
      title: 'Intro text',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'coverImage',
      title: 'Cover image',
      type: 'image',
      options: { hotspot: true },
    }),
    defineField({
      name: 'body',
      title: 'Story',
      description:
        'Write and place photos in one flow, like a blog post. Use the + / Insert menu to add a photo or "Photos side by side" anywhere between paragraphs. Photos added with the upload tool land here in order.',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'block',
          styles: [
            { title: 'Paragraph', value: 'normal' },
            { title: 'Section heading', value: 'h2' },
            { title: 'Pull quote', value: 'blockquote' },
          ],
          lists: [],
          marks: {
            decorators: [
              { title: 'Bold', value: 'strong' },
              { title: 'Italic', value: 'em' },
            ],
            annotations: [
              {
                name: 'link',
                title: 'Link',
                type: 'object',
                fields: [{ name: 'href', title: 'URL', type: 'url' }],
              },
            ],
          },
        }),
        defineArrayMember({
          type: 'image',
          title: 'Photo',
          options: { hotspot: true },
          fields: [
            defineField({ name: 'caption', title: 'Caption', type: 'string' }),
            defineField({
              name: 'layout',
              title: 'Size',
              type: 'string',
              options: { list: LAYOUTS, layout: 'radio', direction: 'horizontal' },
              initialValue: 'wide',
            }),
          ],
        }),
        defineArrayMember({
          name: 'photoRow',
          title: 'Photos side by side',
          type: 'object',
          fields: [
            defineField({
              name: 'images',
              title: 'Photos (2 to 4)',
              type: 'array',
              of: [{ type: 'image', options: { hotspot: true } }],
              validation: (rule) => rule.min(2).max(4),
            }),
            defineField({ name: 'caption', title: 'Caption', type: 'string' }),
          ],
          preview: {
            select: { caption: 'caption', images: 'images', media: 'images.0' },
            prepare({ caption, images, media }) {
              const n = Array.isArray(images) ? images.length : 0
              return { title: caption || `${n} photos side by side`, subtitle: 'Photos side by side', media }
            },
          },
        }),
      ],
    }),
    defineField({
      name: 'images',
      title: 'More photographs (shown after the story)',
      description: 'Older essays kept their photos here. New photos belong in the Story above.',
      type: 'array',
      of: [
        {
          type: 'image',
          options: { hotspot: true },
          fields: [
            defineField({
              name: 'caption',
              title: 'Caption',
              type: 'string',
            }),
          ],
        },
      ],
    }),
    defineField({
      name: 'featured',
      title: 'Featured on homepage',
      type: 'boolean',
      initialValue: false,
    }),
  ],
})