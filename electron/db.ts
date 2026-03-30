import { PrismaClient } from '@prisma/client';
import path from 'node:path';
import { app } from 'electron';

// Singleton do PrismaClient — uma única conexão reutilizada pelo processo principal
// Evita o problema de múltiplas instâncias e file-lock no SQLite embutido

let prisma: PrismaClient;

function getDbPath(): string {
    // Em produção, o banco fica na pasta de dados do usuário (userData)
    // Em desenvolvimento, fica na raiz do projeto (arquivo prisma/caixa.db)
    if (process.env.NODE_ENV === 'development') {
        return path.join(process.cwd(), 'prisma', 'caixa.db');
    }
    return path.join(app.getPath('userData'), 'caixa.db');
}

export function getPrisma(): PrismaClient {
    if (!prisma) {
        prisma = new PrismaClient({
            datasources: {
                db: {
                    url: `file:${getDbPath()}`,
                },
            },
        });
    }
    return prisma;
}

export async function disconnectPrisma(): Promise<void> {
    if (prisma) {
        await prisma.$disconnect();
    }
}
