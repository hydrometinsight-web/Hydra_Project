'use client'

import dynamic from 'next/dynamic'
import type { ComponentProps } from 'react'
import type DrawingApp from './DrawingApp'
import Boot from '../../Boot'

// Browser only: the user's own symbols are registered in the tab and must not reach other users on the server
const App = dynamic(() => import('./DrawingApp'), { ssr: false, loading: () => <Boot /> })
export default function DrawingLoader(p: ComponentProps<typeof DrawingApp>) { return <App {...p} /> }
