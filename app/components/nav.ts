import { client } from '@/sanity/lib/client'
import { shopOpenQuery } from '@/sanity/lib/queries'
import { NAV, SHOP_NAV_ITEM } from './site'

/** The menu, with "Print Shop" added once there is something published to sell. */
export async function getNav() {
  const open = await client.fetch<boolean>(shopOpenQuery, {}, { next: { revalidate: 60 } }).catch(() => false)
  if (!open) return NAV
  const at = NAV.findIndex((item) => item.href === '/about')
  return [...NAV.slice(0, at), SHOP_NAV_ITEM, ...NAV.slice(at)]
}
