import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'assets', 'fonts');
fs.mkdirSync(OUT_DIR, { recursive: true });

const FONTS = [
  ['@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf', 'Fraunces_600SemiBold.ttf'],
  ['@expo-google-fonts/fraunces/700Bold/Fraunces_700Bold.ttf', 'Fraunces_700Bold.ttf'],
  ['@expo-google-fonts/plus-jakarta-sans/400Regular/PlusJakartaSans_400Regular.ttf', 'PlusJakartaSans_400Regular.ttf'],
  ['@expo-google-fonts/plus-jakarta-sans/500Medium/PlusJakartaSans_500Medium.ttf', 'PlusJakartaSans_500Medium.ttf'],
  ['@expo-google-fonts/plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf', 'PlusJakartaSans_600SemiBold.ttf'],
  ['@expo-google-fonts/plus-jakarta-sans/700Bold/PlusJakartaSans_700Bold.ttf', 'PlusJakartaSans_700Bold.ttf'],
  ['@expo-google-fonts/jetbrains-mono/400Regular/JetBrainsMono_400Regular.ttf', 'JetBrainsMono_400Regular.ttf'],
  ['@expo-google-fonts/jetbrains-mono/600SemiBold/JetBrainsMono_600SemiBold.ttf', 'JetBrainsMono_600SemiBold.ttf'],
];

let copied = 0;
for (const [srcRel, destName] of FONTS) {
  const src = path.join(ROOT, 'node_modules', srcRel);
  const dest = path.join(OUT_DIR, destName);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    copied += 1;
    continue;
  }
  // Fallback lookup: some versions place .ttf directly inside package subfolder
  const pkgParts = srcRel.split('/');
  const pkgRoot = path.join(ROOT, 'node_modules', pkgParts[0], pkgParts[1]);
  const found = findFile(pkgRoot, destName);
  if (!found) {
    throw new Error(`No se encontró fuente requerida: ${destName} en ${pkgRoot}`);
  }
  fs.copyFileSync(found, dest);
  copied += 1;
}

console.log(`Fuentes copiadas correctamente: ${copied}/${FONTS.length} en assets/fonts/`);

function findFile(dir, targetName) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const hit = findFile(full, targetName);
      if (hit) return hit;
    } else if (entry.name === targetName) {
      return full;
    }
  }
  return null;
}
