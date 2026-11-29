import fs from 'fs';
import path from 'path';

function getActualCase(dir, targetName) {
  try {
    const entries = fs.readdirSync(dir);
    return entries.find((e) => e.toLowerCase() === targetName.toLowerCase()) || null;
  } catch {
    return null;
  }
}

let mismatches = 0;

function checkPathSegments(baseDir, relativePath, sourceFile) {
  const segments = relativePath.split(/[/\\]/);
  let currentDir = baseDir;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    if (segment === '.' || segment === '..') {
      currentDir = path.resolve(currentDir, segment);
      continue;
    }

    // Last segment might have omitted extension
    let target = segment;
    let actual = getActualCase(currentDir, target);

    if (!actual && i === segments.length - 1) {
      for (const ext of ['.js', '.jsx', '.json']) {
        const candidate = target + ext;
        const found = getActualCase(currentDir, candidate);
        if (found) {
          actual = found;
          target = candidate;
          break;
        }
      }
    }

    if (actual && actual !== target) {
      console.log(`CASING MISMATCH in ${sourceFile}:`);
      console.log(`  Import: "${relativePath}"`);
      console.log(`  Segment "${target}" !== actual "${actual}"`);
      mismatches++;
    }

    currentDir = path.join(currentDir, actual || segment);
  }
}

function checkFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const importRegex = /(?:import|export)\s+.*?from\s+['"](\.[^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const importPath = match[1];
    checkPathSegments(path.dirname(filePath), importPath, filePath);
  }
}

function scanDir(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDir(fullPath);
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.jsx')) {
      checkFile(fullPath);
    }
  }
}

console.log('Running comprehensive case-sensitivity audit...');
scanDir('server');
scanDir('client');
console.log(`\nAudit complete. Found ${mismatches} casing mismatches.`);
