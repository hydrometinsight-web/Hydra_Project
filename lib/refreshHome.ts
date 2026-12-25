import { revalidatePath } from 'next/cache'

/** Drops the cached home and news pages after an article is saved, published or removed. Route handlers only. */
export function refreshHome() {
  revalidatePath('/')
  revalidatePath('/news')
}
