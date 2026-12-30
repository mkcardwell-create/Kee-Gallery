import { type SchemaTypeDefinition } from 'sanity'
import { essayType } from './essayType'
import { dispatchType } from './dispatchType'
import { printType } from './printType'
import { keeEditionType } from './keeEditionType'
import { dropType } from './dropType'
import { artistType } from './artistType'
import { projectType } from './projectType'
import { siteSettingsType } from './siteSettingsType'
import { stockType } from './stockType'
import { orderType } from './orderType'

export const schema: { types: SchemaTypeDefinition[] } = {
  types: [
    essayType,
    dispatchType,
    printType,
    keeEditionType,
    dropType,
    artistType,
    projectType,
    siteSettingsType,
    stockType,
    orderType,
  ],
}