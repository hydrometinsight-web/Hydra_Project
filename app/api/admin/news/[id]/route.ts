import { refreshHome } from '@/lib/refreshHome'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sanitizeString, sanitizeSlug, sanitizeHtml, validateUrl } from '@/lib/validation'
import { verifyAdminRequest } from '@/lib/adminAuth'


const verifyToken = verifyAdminRequest

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const news = await prisma.news.findUnique({
      where: { id: params.id },
      include: {
        category: true,
        author: true,
        tags: {
          include: {
            tag: true,
          },
        },
      },
    })

    if (!news) {
      return NextResponse.json({ error: 'News not found' }, { status: 404 })
    }

    return NextResponse.json(news)
  } catch (error) {
    console.error('Error fetching news:', error)
    return NextResponse.json({ error: 'Failed to fetch news' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { title, slug, content, excerpt, imageUrl, heroImageUrl, published, categoryId, tagIds, publishAt, sourceCode } = body
    // Scheduling: a future publishAt keeps the article unpublished until then
    const scheduleAt = publishAt ? new Date(publishAt) : null
    if (scheduleAt && (isNaN(scheduleAt.getTime()) || scheduleAt.getTime() < Date.now() - 60_000)) {
      return NextResponse.json({ error: 'Scheduled time must be in the future' }, { status: 400 })
    }
    const isPublished = published === true && !scheduleAt

    // Validate required fields
    if (!title || !slug || !content) {
      return NextResponse.json({ error: 'Title, slug, and content are required' }, { status: 400 })
    }

    // Validate ID format (basic check)
    if (typeof params.id !== 'string' || params.id.length === 0 || params.id.length > 100) {
      return NextResponse.json({ error: 'Invalid news ID' }, { status: 400 })
    }

    // Sanitize and validate inputs
    const sanitizedTitle = sanitizeString(title, 500)
    const sanitizedSlug = sanitizeSlug(slug)
    const sanitizedContent = sanitizeHtml(content)
    const sanitizedExcerpt = excerpt ? sanitizeString(excerpt, 1000) : null
    // Handle imageUrl: trim whitespace, validate if not empty
    const trimmedImageUrl = imageUrl && typeof imageUrl === 'string' ? imageUrl.trim() : ''
    const sanitizedImageUrl = trimmedImageUrl ? (validateUrl(trimmedImageUrl) ? trimmedImageUrl : null) : null
    
    // Debug log in development
    if (process.env.NODE_ENV === 'development') {
      console.log('Image URL validation:', {
        original: imageUrl,
        trimmed: trimmedImageUrl,
        isValid: trimmedImageUrl ? validateUrl(trimmedImageUrl) : false,
        sanitized: sanitizedImageUrl
      })
    }

    // Validate lengths
    if (sanitizedTitle.length === 0 || sanitizedTitle.length > 500) {
      return NextResponse.json({ error: 'Title must be between 1 and 500 characters' }, { status: 400 })
    }

    if (sanitizedSlug.length === 0 || sanitizedSlug.length > 100) {
      return NextResponse.json({ error: 'Invalid slug format' }, { status: 400 })
    }

    if (sanitizedContent.length === 0 || sanitizedContent.length > 50000) {
      return NextResponse.json({ error: 'Content must be between 1 and 50000 characters' }, { status: 400 })
    }

    // Validate categoryId if provided
    if (categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
      })
      if (!category) {
        return NextResponse.json({ error: 'Invalid category' }, { status: 400 })
      }
    }

    // Validate tagIds if provided
    if (tagIds && Array.isArray(tagIds) && tagIds.length > 0) {
      const tags = await prisma.tag.findMany({
        where: { id: { in: tagIds } },
      })
      if (tags.length !== tagIds.length) {
        return NextResponse.json({ error: 'One or more tags are invalid' }, { status: 400 })
      }
    }

    // Update tags relationship
    if (tagIds !== undefined) {
      // Delete existing tags
      await prisma.newsTag.deleteMany({
        where: { newsId: params.id },
      })
      
      // Create new tags if provided
      if (Array.isArray(tagIds) && tagIds.length > 0) {
        await prisma.newsTag.createMany({
          data: tagIds.map((tagId: string) => ({
            newsId: params.id,
            tagId,
          })),
        })
      }
    }

    const news = await prisma.news.update({
      where: { id: params.id },
      data: {
        title: sanitizedTitle,
        slug: sanitizedSlug,
        content: sanitizedContent,
        excerpt: sanitizedExcerpt,
        imageUrl: sanitizedImageUrl,
        // Only touch the headline image when the request includes it
        ...(heroImageUrl !== undefined
          ? {
              heroImageUrl:
                typeof heroImageUrl === 'string' && heroImageUrl.trim() && validateUrl(heroImageUrl.trim())
                  ? heroImageUrl.trim()
                  : null,
            }
          : {}),
        published: isPublished,
        ...(publishAt !== undefined || published === true ? { publishAt: isPublished ? null : scheduleAt } : {}),
        ...(typeof sourceCode === 'string' ? { sourceCode: sourceCode.trim().slice(0, 40) || null } : {}),
        categoryId: categoryId || null,
      },
      include: {
        category: true,
        author: true,
        tags: {
          include: {
            tag: true,
          },
        },
      },
    })

    refreshHome()
    return NextResponse.json(news)
  } catch (error: any) {
    console.error('Error updating news:', error)
    // Don't expose internal error details in production
    if (process.env.NODE_ENV === 'development') {
      console.error('Full error:', error)
    }
    
    if (error.code === 'P2025') {
      return NextResponse.json({ error: 'News not found' }, { status: 404 })
    }
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'News with this slug already exists' }, { status: 400 })
    }
    
    return NextResponse.json(
      { error: 'Failed to update news' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await verifyToken(request)
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Validate ID format
    if (typeof params.id !== 'string' || params.id.length === 0 || params.id.length > 100) {
      return NextResponse.json({ error: 'Invalid news ID' }, { status: 400 })
    }

    await prisma.news.delete({
      where: { id: params.id },
    })

    refreshHome()
    return NextResponse.json({ message: 'News deleted successfully' })
  } catch (error: any) {
    console.error('Error deleting news:', error)
    // Don't expose internal error details in production
    if (process.env.NODE_ENV === 'development') {
      console.error('Full error:', error)
    }
    
    if (error.code === 'P2025') {
      return NextResponse.json({ error: 'News not found' }, { status: 404 })
    }
    
    return NextResponse.json(
      { error: 'Failed to delete news' },
      { status: 500 }
    )
  }
}

