#!/usr/bin/env node
/**
 * filter-features.mjs
 * ====================
 * Filtra el feature_list.json por tags, estado, ID, nombre y más.
 * Compatible con Node.js en cualquier SO (Windows, Linux, macOS).
 *
 * Uso:
 *   node scripts/filter-features.mjs [--file RUTA] [OPCIONES]
 *
 * OPCIONES DE FILTRO:
 *   --tags, -t TAG,TAG     Filtra por etiquetas (AND por defecto; usa --tag-mode or para OR)
 *   --tag-mode MODE        Modo de coincidencia: and (default) | or
 *   --status, -s EST,EST   Filtra por estado(s): not-started, in-progress, blocked, in-review, done
 *   --id ID                Filtra por ID (expresion regular o lista separada por comas)
 *   --name, -n TEXTO       Filtra por nombre (subcadena, case-insensitive)
 *   --search TEXTO         Busca en nombre + descripcion (subcadena, case-insensitive)
 *   --not-started          Atajo para --status not-started
 *   --in-progress          Atajo para --status in-progress
 *   --blocked              Atajo para --status blocked
 *   --in-review            Atajo para --status in-review
 *   --done                 Atajo para --status done
 *   --deps-of ID           Muestra features que dependen de ID
 *   --deps ID              Muestra dependencias de ID
 *
 * OPCIONES DE SALIDA:
 *   --json                 Salida como JSON (objeto { features: [...], total, filtered })
 *   --ids                  Solo lista de IDs (útil para tuberías)
 *   --count                Solo el número de resultados
 *   --markdown, --md       Tabla Markdown
 *   --sort CAMPO           Ordenar por: id, name, status, tags (default: id)
 *   --reverse, -r          Invertir orden
 *
 * EJEMPLOS:
 *   node scripts/filter-features.mjs
 *   node scripts/filter-features.mjs --tags feature
 *   node scripts/filter-features.mjs --tags bug,urgent --tag-mode or
 *   node scripts/filter-features.mjs --status in-progress,blocked
 *   node scripts/filter-features.mjs --in-progress --json
 *   node scripts/filter-features.mjs --search login --markdown
 *   node scripts/filter-features.mjs --deps-of feat-002
 *   node scripts/filter-features.mjs --tags testing --ids
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';

// ─── Argumentos ──────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = { _: [], tagMode: 'and', sort: 'id', reverse: false };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--') && !token.startsWith('-')) {
      args._.push(token);
      continue;
    }
    const isLong = token.startsWith('--');
    const rawKey = isLong ? token.slice(2) : token.slice(1);
    const eqIdx = rawKey.indexOf('=');
    const key = eqIdx >= 0 ? rawKey.slice(0, eqIdx) : rawKey;
    const inlineVal = eqIdx >= 0 ? rawKey.slice(eqIdx + 1) : undefined;

    // Mapa de alias
    const alias = {
      t: 'tags',
      s: 'status',
      n: 'name',
      r: 'reverse',
      md: 'markdown'
    };
    const resolvedKey = alias[key] || key;
    const camelKey = resolvedKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

    if (inlineVal !== undefined) {
      args[camelKey] = inlineVal;
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith('-')) {
      args[camelKey] = argv[i + 1];
      i++;
    } else {
      args[camelKey] = true;
    }
  }
  return args;
}

// ─── Carga del archivo ───────────────────────────────────────────────────────

async function findFeatureFile(targetDir) {
  for (const name of ['feature_list.json', 'feature-list.json']) {
    const fullPath = path.join(targetDir, name);
    try {
      const content = await readFile(fullPath, 'utf8');
      return { path: fullPath, data: JSON.parse(content) };
    } catch {
      // intentar siguiente
    }
  }
  return null;
}

async function loadFeatureFile(filePath) {
  const content = await readFile(filePath, 'utf8');
  return { path: filePath, data: JSON.parse(content) };
}

// ─── Filtros ─────────────────────────────────────────────────────────────────

function filterByTags(feature, tags, mode) {
  if (!tags || tags.length === 0) return true;
  const featureTags = feature.tags || [];
  if (mode === 'or') {
    return tags.some((tag) => featureTags.includes(tag));
  }
  // and (default)
  return tags.every((tag) => featureTags.includes(tag));
}

function filterByStatus(feature, statuses) {
  if (!statuses || statuses.length === 0) return true;
  return statuses.includes(feature.status);
}

function filterById(feature, idPattern) {
  if (!idPattern) return true;
  const patterns = idPattern.split(',').map((s) => s.trim()).filter(Boolean);
  return patterns.some((p) => {
    try {
      return new RegExp(p, 'i').test(feature.id);
    } catch {
      return feature.id === p || feature.id.includes(p);
    }
  });
}

function filterByName(feature, nameQuery) {
  if (!nameQuery) return true;
  return feature.name.toLowerCase().includes(nameQuery.toLowerCase());
}

function filterBySearch(feature, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return feature.name.toLowerCase().includes(q)
    || (feature.description || '').toLowerCase().includes(q);
}

function findDependents(features, featureId) {
  return features.filter((f) => (f.dependencies || []).includes(featureId));
}

function findDependencies(features, featureId) {
  const feature = features.find((f) => f.id === featureId);
  if (!feature) return [];
  return (feature.dependencies || [])
    .map((depId) => features.find((f) => f.id === depId))
    .filter(Boolean);
}

// ─── Ordenamiento ────────────────────────────────────────────────────────────

function sortFeatures(features, sortField, reverse) {
  const sorted = [...features].sort((a, b) => {
    let cmp = 0;
    switch (sortField) {
      case 'id':
        cmp = a.id.localeCompare(b.id, undefined, { numeric: true });
        break;
      case 'name':
        cmp = a.name.localeCompare(b.name);
        break;
      case 'status': {
        const order = ['not-started', 'in-progress', 'blocked', 'in-review', 'done'];
        cmp = order.indexOf(a.status) - order.indexOf(b.status);
        break;
      }
      case 'tags': {
        const aTags = (a.tags || []).join(',');
        const bTags = (b.tags || []).join(',');
        cmp = aTags.localeCompare(bTags);
        break;
      }
      default:
        cmp = 0;
    }
    return reverse ? -cmp : cmp;
  });
  return sorted;
}

// ─── Formateo de salida ──────────────────────────────────────────────────────

const STATUS_ICON = {
  'not-started': '○',
  'in-progress': '◉',
  blocked: '⊗',
  'in-review': '⚑',
  done: '✓'
};

function formatHuman(features) {
  if (features.length === 0) return 'No se encontraron features.';
  const lines = [];
  for (const f of features) {
    const icon = STATUS_ICON[f.status] || '?';
    const tags = (f.tags || []).length ? ` [${(f.tags || []).join(', ')}]` : '';
    const deps = (f.dependencies || []).length ? ` ← ${f.dependencies.join(', ')}` : '';
    lines.push(`  ${icon} ${f.id}: ${f.name}${tags}${deps}`);
    lines.push(`       Estado: ${f.status}${f.evidence ? ' — ' + f.evidence : ''}`);
  }
  lines.push(`\n  Total: ${features.length} feature(s)`);
  return lines.join('\n');
}

function formatMarkdown(features) {
  if (features.length === 0) return '| | |\n|---|---|\n| *No se encontraron features.* |';
  const rows = ['| Estado | ID | Nombre | Tags | Dependencias |', '|--------|----|--------|------|--------------|'];
  for (const f of features) {
    const icon = STATUS_ICON[f.status] || '?';
    const tags = (f.tags || []).join(', ') || '—';
    const deps = (f.dependencies || []).join(', ') || '—';
    rows.push(`| ${icon} ${f.status} | \`${f.id}\` | ${f.name} | ${tags} | ${deps} |`);
  }
  rows.push(`\n**Total: ${features.length} feature(s)**`);
  return rows.join('\n');
}

function formatIds(features) {
  return features.map((f) => f.id).join('\n');
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs(process.argv.slice(2));

  // ── Cargar archivo ──────────────────────────────────────────────────────
  let featureData;
  if (args.file) {
    featureData = await loadFeatureFile(path.resolve(args.file));
  } else if (args._.length > 0) {
    featureData = await loadFeatureFile(path.resolve(args._[0]));
  } else {
    const found = await findFeatureFile(process.cwd());
    if (!found) {
      console.error('Error: No se encontró feature_list.json ni feature-list.json en el directorio actual.');
      console.error('Usa --file RUTA para especificar la ubicación.');
      process.exit(1);
    }
    featureData = found;
  }

  let features = featureData.data.features;
  if (!Array.isArray(features)) {
    console.error('Error: El archivo JSON no contiene un array "features".');
    process.exit(1);
  }

  const totalFeatures = features.length;

  // ── Aplicar filtros ─────────────────────────────────────────────────────
  // Tags
  if (args.tags) {
    const tags = args.tags.split(',').map((s) => s.trim()).filter(Boolean);
    const mode = (args.tagMode || 'and').toLowerCase();
    features = features.filter((f) => filterByTags(f, tags, mode));
  }

  // Status
  if (args.status) {
    const statuses = args.status.split(',').map((s) => s.trim()).filter(Boolean);
    features = features.filter((f) => filterByStatus(f, statuses));
  }

  // Shorthands de status
  for (const st of ['not-started', 'in-progress', 'blocked', 'in-review', 'done']) {
    if (args[st]) {
      features = features.filter((f) => filterByStatus(f, [st]));
    }
  }

  // ID
  if (args.id) {
    features = features.filter((f) => filterById(f, args.id));
  }

  // Name
  if (args.name) {
    features = features.filter((f) => filterByName(f, args.name));
  }

  // Search
  if (args.search) {
    features = features.filter((f) => filterBySearch(f, args.search));
  }

  // ── Operaciones de dependencias ─────────────────────────────────────────
  if (args.depsOf) {
    features = findDependents(featureData.data.features, args.depsOf);
  }

  if (args.deps) {
    features = findDependencies(featureData.data.features, args.deps);
  }

  // ── Ordenar ─────────────────────────────────────────────────────────────
  const sortField = args.sort || 'id';
  features = sortFeatures(features, sortField, !!args.reverse);

  // ── Salida ──────────────────────────────────────────────────────────────
  if (args.json) {
    console.log(JSON.stringify({ features, total: totalFeatures, filtered: features.length }, null, 2));
  } else if (args.ids) {
    console.log(formatIds(features));
  } else if (args.count) {
    console.log(String(features.length));
  } else if (args.markdown) {
    console.log(formatMarkdown(features));
  } else {
    console.log(formatHuman(features));
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});