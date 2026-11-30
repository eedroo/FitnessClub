/**
 * Link de recuperação de palavra-passe para UMA conta, sem email (para quando o Resend não está configurado ou a
 * pessoa não consegue entrar). Corre no GitHub Actions (workflow `reset-link`), com o segredo da base de dados.
 * O link vale 1 hora e serve uma só vez; vai para o resumo da execução (visível só a quem tem acesso ao repositório).
 * Também diz se a base responde e se a conta existe (ajuda a perceber porque é que ninguém consegue entrar).
 */
import { appendFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const args = process.argv.slice(2);
const arg = (name: string) => args[args.indexOf(`--${name}`) + 1] ?? '';
const email = arg('email').trim().toLowerCase();
const site = arg('site').trim().replace(/\/+$/, '');

function out(line: string) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n\n`);
}

async function main() {
  if (!email || !site.startsWith('http')) throw new Error('Uso: --email <email> --site https://o-teu-dominio');
  const db = new PrismaClient();
  const t0 = Date.now();
  await db.$queryRaw`SELECT 1`;
  out(`Base de dados: responde (${Date.now() - t0} ms).`);
  const user = await db.user.findUnique({ where: { email }, select: { id: true, isBot: true, lastActiveAt: true, sessionVersion: true } });
  if (!user || user.isBot) {
    out(`Não há nenhuma conta com o email ${email}.`);
    await db.$disconnect();
    return;
  }
  out(`Conta encontrada. Última actividade: ${user.lastActiveAt?.toISOString().slice(0, 10) ?? '—'}.`);
  const raw = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(raw).digest('hex');
  await db.$transaction([
    db.authToken.deleteMany({ where: { userId: user.id, type: 'PASSWORD_RESET' } }),
    db.authToken.create({ data: { userId: user.id, type: 'PASSWORD_RESET', tokenHash: hash, expiresAt: new Date(Date.now() + 3600_000) } }),
  ]);
  const link = `${site}/reset-password?token=${encodeURIComponent(raw)}`;
  console.log(`::add-mask::${raw}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**Link de recuperação (1 hora, uso único):**\n\n${link}\n`);
  else console.log(link);
  console.log('Link gerado: está no resumo desta execução (Summary).');
  await db.$disconnect();
}

main().catch((err) => {
  out(`Erro: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
