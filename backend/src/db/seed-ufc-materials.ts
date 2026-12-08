import 'dotenv/config';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

type MaterialType = 'prova' | 'resumo';

interface SeedCandidate {
  filePath: string;
  disciplineId: string;
  type: MaterialType;
  title: string;
  fileKind: string;
  mimeType: string;
  note: string;
  sizeBytes: number;
}

const MAX_FILE_BYTES = 25 * 1024 * 1024;

const FOLDER_TO_DISCIPLINE_ID: Record<string, string> = {
  '1s/introduction_software_engineering': 'introducao-a-engenharia-de-software',
  '2s/computer_architecture': 'arquitetura-de-computadores',
  '2s/differential_integral_calculus': 'calculo-diferencial-e-integral-i',
  '2s/discrete_mathematics': 'matematica-discreta',
  '2s/probability_statistics': 'probabilidade-e-estatistica',
  '3s/database_fundamentals': 'fundamentos-de-banco-de-dados',
  '3s/data_structures': 'estrutura-de-dados',
  '3s/mobile_development': 'desenvolvimento-de-software-para-dispositivos-moveis',
  '3s/operating_systems': 'sistemas-operacionais',
  '3s/progamming_languages': 'linguagens-de-programacao',
  '3s/software_requirements': 'requisitos-de-software',
  '4s/algorithms_analysis_project': 'projeto-e-analise-de-algoritmos',
  '4s/computer_logic': 'logica-para-computacao',
  '4s/computer_networks': 'redes-de-computadores',
  '4s/configuration_management': 'gerencia-de-configuracao',
  '4s/data_mining': 'mineracao-de-dados',
  '4s/detailed_software_project': 'projeto-detalhado-de-software',
  '4s/web2_development': 'desenvolvimento-de-software-para-a-web-2',
  '5s/machine_learning': 'aprendizado-de-maquina',
};

const ALLOWED_EXT_MIME: Record<string, { fileKind: string; mimeType: string }> = {
  '.pdf': { fileKind: 'PDF', mimeType: 'application/pdf' },
  '.png': { fileKind: 'PNG', mimeType: 'image/png' },
  '.jpg': { fileKind: 'JPG', mimeType: 'image/jpeg' },
  '.jpeg': { fileKind: 'JPEG', mimeType: 'image/jpeg' },
  '.webp': { fileKind: 'WEBP', mimeType: 'image/webp' },
};

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'build', '__pycache__']);

function parseArgs(argv: string[]) {
  const getFlag = (name: string) => {
    const prefix = `--${name}=`;
    const eq = argv.find((a) => a.startsWith(prefix));
    if (eq) return eq.slice(prefix.length);
    const idx = argv.indexOf(`--${name}`);
    if (idx !== -1 && argv[idx + 1] && !argv[idx + 1].startsWith('--')) return argv[idx + 1];
    return undefined;
  };

  return {
    dryRun: argv.includes('--dry-run'),
    apiUrl: (getFlag('api-url') ?? process.env.API_URL ?? 'http://localhost:4000')
      .replace(/\/+$/, '')
      .replace(/\/api$/, ''),
    sourceDir: path.resolve(getFlag('source') ?? process.env.UFC_REPO_DIR ?? '/home/warley/ufc'),
    email: getFlag('email') ?? process.env.SEED_ADMIN_EMAIL ?? '',
    password: getFlag('password') ?? process.env.SEED_ADMIN_PASSWORD ?? '',
    anonymous: getFlag('anonymous') !== 'false',
  };
}

async function walkFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walkFiles(full)));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function classifyFile(relPath: string): { type: MaterialType; note: string } | null {
  const normalized = relPath.replace(/\\/g, '/');
  const ext = path.extname(normalized).toLowerCase();
  if (!ALLOWED_EXT_MIME[ext]) return null;

  const base = path.basename(normalized, ext);
  const lower = normalized.toLowerCase();
  const baseLower = base.toLowerCase();

  // Exclude slide decks / project reports / complementary reading / raw figure exports
  if (lower.includes('/slides/') && !lower.includes('/slides/exercises/')) return null;
  if (lower.includes('/complementar/') || /^slides?[\s_\-]/i.test(baseLower)) return null;
  if (lower.includes('/books/') || lower.includes('/project/')) return null;
  if (/^(projeto|trabalho)\d*/i.test(base)) return null;

  const isListaName =
    /(lista|exerc[ií]cio|exercise|quest[oõ]es|question[aá]rio|pr[aá]tica|atividade|atv\d+)/i.test(baseLower);

  const isInExamsDir = lower.includes('/exams/');
  const isExamFileName =
    /(^|[\s_\-[\]])(ap[123]|af|prova|avalia[cç][aã]o|simulado)([\s_\-.\]]|$)/i.test(baseLower) ||
    /^revisao_ap\d+_(prova|gabarito)$/i.test(baseLower);

  // Listas explicitly mentioning AP (e.g. "Lista de Exercícios para a AP2") belong to resumo/listas, not prova.
  if (isInExamsDir) {
    return { type: 'prova', note: 'Prova / AP importada do repositório UFC' };
  }

  if (isExamFileName && !/lista|exerc[ií]cio/i.test(baseLower)) {
    return { type: 'prova', note: 'Avaliação / AP importada do repositório UFC' };
  }

  if (ext === '.pdf' && (lower.includes('/exercises/') || lower.includes('/past_materials/')) && isListaName) {
    return { type: 'resumo', note: 'Lista de exercícios importada do repositório UFC' };
  }

  return null;
}

function formatTitle(relPath: string, examImageIndex: Map<string, number>): string {
  const normalized = relPath.replace(/\\/g, '/');
  const ext = path.extname(normalized);
  const base = path.basename(normalized, ext);

  if (/^WhatsApp Image /i.test(base)) {
    const dir = path.dirname(normalized);
    const nextIdx = (examImageIndex.get(dir) ?? 0) + 1;
    examImageIndex.set(dir, nextIdx);
    const label = dir.includes('computer_networks')
      ? 'Prova de Redes de Computadores'
      : dir.includes('detailed_software_project')
        ? 'Prova de Projeto Detalhado de Software'
        : 'Prova';
    return `${label} - Página ${nextIdx}`;
  }

  const revisaoMatch = base.match(/^revisao_ap(\d+)_(\d+)_(prova|gabarito)$/i);
  if (revisaoMatch) {
    const [, ap, num, kind] = revisaoMatch;
    const kindLabel = kind.toLowerCase() === 'gabarito' ? 'Gabarito' : 'Prova';
    return `Revisão AP${ap} (${num}) - ${kindLabel}`;
  }

  return base
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*\(Fase de [^)]+\)/gi, '')
    .replace(/\s*\(Encerrado\)/gi, '')
    .trim();
}

async function collectCandidates(sourceDir: string): Promise<SeedCandidate[]> {
  const candidates: SeedCandidate[] = [];
  const examImageIndex = new Map<string, number>();

  for (const [folder, disciplineId] of Object.entries(FOLDER_TO_DISCIPLINE_ID)) {
    const folderPath = path.join(sourceDir, folder);
    let files: string[];
    try {
      files = (await walkFiles(folderPath)).sort();
    } catch {
      continue;
    }

    for (const filePath of files) {
      const relPath = path.relative(sourceDir, filePath);
      const classification = classifyFile(relPath);
      if (!classification) continue;

      const info = await stat(filePath);
      if (info.size === 0 || info.size > MAX_FILE_BYTES) {
        console.warn(`[skip] ${relPath} (${(info.size / 1024 / 1024).toFixed(2)} MB — fora do limite)`);
        continue;
      }

      const ext = path.extname(filePath).toLowerCase();
      const meta = ALLOWED_EXT_MIME[ext];
      candidates.push({
        filePath,
        disciplineId,
        type: classification.type,
        title: formatTitle(relPath, examImageIndex),
        fileKind: meta.fileKind,
        mimeType: meta.mimeType,
        note: classification.note,
        sizeBytes: info.size,
      });
    }
  }

  return candidates;
}

async function loginAdmin(apiUrl: string, email: string, password: string): Promise<string> {
  const res = await fetch(`${apiUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Falha no login (${res.status}): ${body}`);
  }

  const setCookie = res.headers.get('set-cookie') ?? '';
  const match = setCookie.match(/quixhub_token=([^;]+)/);
  if (!match) {
    throw new Error('Login respondeu 200 mas não retornou cookie quixhub_token.');
  }
  return match[1];
}

async function fetchExistingKeys(apiUrl: string): Promise<Set<string>> {
  const res = await fetch(`${apiUrl}/api/materials`);
  if (!res.ok) {
    throw new Error(`Falha ao listar materiais existentes (${res.status})`);
  }
  const data = (await res.json()) as { materials: Array<{ disciplineId: string; title: string }> };
  return new Set(data.materials.map((m) => `${m.disciplineId}::${m.title.toLowerCase()}`));
}

async function uploadMaterial(apiUrl: string, token: string, item: SeedCandidate, anonymous: boolean) {
  const buffer = await readFile(item.filePath);
  const form = new FormData();
  form.append('disciplineId', item.disciplineId);
  form.append('type', item.type);
  form.append('title', item.title);
  form.append('fileKind', item.fileKind);
  form.append('note', item.note);
  form.append('anonymous', String(anonymous));
  form.append('autoApprove', 'true');
  form.append('file', new Blob([buffer], { type: item.mimeType }), path.basename(item.filePath));

  const res = await fetch(`${apiUrl}/api/materials`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Upload falhou (${res.status}): ${body}`);
  }

  const { material } = (await res.json()) as { material: { id: string; status: string } };

  // Fallback for servers that don't yet support autoApprove=true
  if (material.status !== 'published') {
    const approveRes = await fetch(`${apiUrl}/api/materials/${material.id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!approveRes.ok) {
      const body = await approveRes.text();
      throw new Error(`Approve falhou (${approveRes.status}): ${body}`);
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const candidates = await collectCandidates(args.sourceDir);

  const provas = candidates.filter((c) => c.type === 'prova').length;
  const listas = candidates.filter((c) => c.type === 'resumo').length;
  const totalMb = (candidates.reduce((acc, c) => acc + c.sizeBytes, 0) / 1024 / 1024).toFixed(2);

  console.log(`Encontrados ${candidates.length} arquivos (${provas} provas/APs, ${listas} listas) — ${totalMb} MB no total.`);

  if (args.dryRun) {
    for (const c of candidates) {
      console.log(`[${c.type}] ${c.disciplineId} | ${c.title} (${c.fileKind}, ${(c.sizeBytes / 1024).toFixed(0)} KB) <- ${c.filePath}`);
    }
    return;
  }

  if (!args.email || !args.password) {
    throw new Error('Defina SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD (ou passe --email / --password).');
  }

  console.log(`Conectando em ${args.apiUrl} como ${args.email}...`);
  const token = await loginAdmin(args.apiUrl, args.email, args.password);
  const existing = await fetchExistingKeys(args.apiUrl);

  let uploaded = 0;
  let skipped = 0;
  let failed = 0;

  for (const item of candidates) {
    const key = `${item.disciplineId}::${item.title.toLowerCase()}`;
    if (existing.has(key)) {
      skipped++;
      continue;
    }

    try {
      await uploadMaterial(args.apiUrl, token, item, args.anonymous);
      existing.add(key);
      uploaded++;
      console.log(`[ok ${uploaded}] [${item.type}] ${item.disciplineId} — ${item.title}`);
    } catch (err) {
      failed++;
      console.error(`[erro] ${item.disciplineId} — ${item.title}:`, err instanceof Error ? err.message : err);
    }
  }

  console.log(`Concluído: ${uploaded} enviados, ${skipped} já existiam, ${failed} falharam.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  const cause = err instanceof Error && 'cause' in err && err.cause ? ` (${String(err.cause)})` : '';
  console.error((err instanceof Error ? err.message : String(err)) + cause);
  process.exit(1);
});
