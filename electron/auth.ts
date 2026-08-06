import crypto from 'node:crypto';
import { getPrisma } from './db';

const JWT_SECRET = process.env.JWT_SECRET || 'pdv-petshop-jwt-secret-zero-trust-2026';

export function hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
}

export function verifyPassword(password: string, hashed: string): boolean {
    try {
        const [salt, originalHash] = hashed.split(':');
        if (!salt || !originalHash) return false;
        const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
        return hash === originalHash;
    } catch {
        return false;
    }
}

export function generateToken(payload: any): string {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const exp = Math.floor(Date.now() / 1000) + (24 * 60 * 60); // 24h
    const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
    const signature = crypto
        .createHmac('sha256', JWT_SECRET)
        .update(`${header}.${body}`)
        .digest('base64url');
    return `${header}.${body}.${signature}`;
}

export function verifyToken(token: string): any {
    try {
        const [header, body, signature] = token.split('.');
        if (!header || !body || !signature) return null;
        const expectedSignature = crypto
            .createHmac('sha256', JWT_SECRET)
            .update(`${header}.${body}`)
            .digest('base64url');
        if (signature !== expectedSignature) return null;
        const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
        if (payload.exp && Date.now() / 1000 > payload.exp) {
            return null; // Expired
        }
        return payload;
    } catch {
        return null;
    }
}

export async function seedUsers() {
    const db = getPrisma();
    const count = await db.user.count();
    if (count === 0) {
        console.log('Seeding default users (gestor / operador)...');
        await db.user.createMany({
            data: [
                {
                    username: 'gestor',
                    password: hashPassword('gestor123'),
                    role: 'GESTOR',
                },
                {
                    username: 'operador',
                    password: hashPassword('operador123'),
                    role: 'OPERADOR',
                }
            ]
        });
        console.log('Users seeded successfully!');
    }
}
