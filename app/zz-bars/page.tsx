'use client'
import { HydroCoreBar } from '@/components/AnnouncementBar'
import Navbar from '@/components/Navbar'
export default function P({ searchParams }: { searchParams: { v?: string } }) {
  const v = (searchParams.v || 'A') as 'A' | 'B' | 'C' | 'D'
  return <div id="cap"><HydroCoreBar variant={v} onDismiss={() => {}} /><Navbar /><div className="h-24 bg-gray-50 px-14 pt-6 text-3xl font-bold text-gray-900">Latest News</div></div>
}
