import { PrismaClient } from '@prisma/client';

// Singleton do PrismaClient — uma única conexão reutilizada pelo processo principal.
// A URL de conexão é lida da variável de ambiente DATABASE_URL (.env).
// Em dev: postgres local via Docker (localhost:5432)
// Em produção: URL do servidor PostgreSQL configurada no ambiente de deploy.

let prisma: PrismaClient | undefined;

export function getPrisma(): PrismaClient {
    if (!prisma) {
        prisma = new PrismaClient({
            log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
        });
    }
    return prisma;
}

export async function disconnectPrisma(): Promise<void> {
    if (prisma) {
        await prisma.$disconnect();
        prisma = undefined;
    }
}
