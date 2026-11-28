import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { SITE_URL } from '@/lib/site'

// GET /api/podcast - elenco pubblico dei podcast, dal più recente
export async function GET() {
  try {
    const items = await prisma.podcast.findMany({ orderBy: { id: 'asc' }, take: 500 })
    // Numero della puntata: quello scelto, altrimenti la posizione per ordine di caricamento
    const out = items.map((p, i) => ({ ...p, num: p.episode ?? i + 1 }))
    out.sort((a, b) => a.num - b.num || a.id - b.id)
    return NextResponse.json(out)
  } catch {
    return NextResponse.json([])
  }
}

// POST /api/podcast { title, description?, url, share? } - solo admin. share = pubblica anche un post nella community.
export async function POST(request: NextRequest) {
  const { user, error } = await requireAdmin()
  if (error || !user) return error ?? NextResponse.json({ error: 'Accesso richiesto' }, { status: 401 })
  try {
    const b = await request.json()
    const title = typeof b.title === 'string' ? b.title.trim().slice(0, 150) : ''
    const description = typeof b.description === 'string' && b.description.trim() ? b.description.trim().slice(0, 3000) : null
    const url = typeof b.url === 'string' ? b.url : ''
    if (title.length < 2) return NextResponse.json({ error: 'Scrivi un titolo' }, { status: 400 })
    if (!/^https:\/\/[^\s"<>]+$/i.test(url)) return NextResponse.json({ error: 'File audio non valido' }, { status: 400 })
    const all = await prisma.podcast.findMany({ select: { episode: true } })
    const asked = Math.round(Number(b.episode))
    const episode = asked >= 1 && asked <= 9999 ? asked : Math.max(all.length, ...all.map(x => x.episode ?? 0)) + 1
    const p = await prisma.podcast.create({ data: { title, description, audioUrl: url, episode, authorId: user.id } })
    if (b.share) await sharePost(p, user.id)
    return NextResponse.json(p)
  } catch {
    return NextResponse.json({ error: 'Errore' }, { status: 500 })
  }
}

async function sharePost(p: { title: string; description: string | null; audioUrl: string; episode?: number | null }, authorId: number) {
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  const content = `\u{1F399}️ Nuovo podcast${p.episode ? ` \u2014 puntata ${p.episode}` : ''}: ${p.title}${p.description ? `\n\n${p.description}` : ''}\n<audio src="${esc(p.audioUrl)}" controls></audio>\n<a href="${SITE_URL}/podcast">Tutti i podcast</a>`
  await prisma.post.create({ data: { title: '', content, authorId, category: 'generale' } })
}

// PATCH /api/podcast { id } - solo admin: pubblica un podcast già caricato anche come post nella community
export async function PATCH(request: NextRequest) {
  const { user, error } = await requireAdmin()
  if (error || !user) return error ?? NextResponse.json({ error: 'Accesso richiesto' }, { status: 401 })
  try {
    const { id } = await request.json()
    const p = await prisma.podcast.findUnique({ where: { id: Number(id) } })
    if (!p) return NextResponse.json({ error: 'Podcast non trovato' }, { status: 404 })
    await sharePost(p, user.id)
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Errore' }, { status: 500 })
  }
}

// DELETE /api/podcast?id= - solo admin
export async function DELETE(request: NextRequest) {
  const { error } = await requireAdmin()
  if (error) return error
  try {
    const id = parseInt(new URL(request.url).searchParams.get('id') || '0')
    await prisma.podcast.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Errore' }, { status: 500 })
  }
}
