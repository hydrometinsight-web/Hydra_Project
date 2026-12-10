import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD || ''
  const name = (process.env.ADMIN_NAME || 'Admin').trim() || 'Admin'

  if (!email || !password) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment, then re-run.')
    process.exit(1)
  }
  if (password.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters.')
    process.exit(1)
  }

  console.log('--- HydroMetInsight Admin Creation ---')
  console.log('Checking whether that admin email already exists...')

  const existingUser = await prisma.user.findUnique({ where: { email } })
  if (existingUser) {
    console.log('Admin user already exists for that email.')
    return
  }

  const hashedPassword = await bcrypt.hash(password, 12)
  await prisma.user.create({
    data: { email, password: hashedPassword, name, role: 'admin' },
  })

  console.log('Admin user created successfully. Sign in at /admin with the email you set.')
  console.log('---------------------------')
}

main()
  .catch((e) => {
    console.error('Error creating admin:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
