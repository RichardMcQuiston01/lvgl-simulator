/**
 * Packs the library exactly as npm would publish it, installs the tarball into
 * a throwaway project, and checks what a consumer would see: the right files
 * in the tarball, every runtime export importable under Node, and the shipped
 * type declarations compiling under strict TypeScript.
 *
 * Run `npm run build` first; the build output is what gets packed.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
const packageName = packageJson.name;

/** Runtime exports a consumer must always find, as a floor under the full comparison below. */
const REQUIRED_EXPORTS = [
  'createSimulator',
  'loadScreen',
  'createNavigator',
  'SCENE_SCHEMA_VERSION',
  'Button',
  'Label',
  'Chart',
  'Canvas',
  'Table',
  'Calendar',
];

/** Files that must be in the tarball. */
const REQUIRED_FILES = ['package.json', 'README.md', 'LICENSE', 'dist/index.js', 'dist/index.d.ts'];

/** Substrings that must appear in no packed path: sources, tests and tooling stay out of the package. */
const FORBIDDEN_PATH_PARTS = ['.test.', '/testing/', 'src/', 'e2e/', 'playground/', 'docs/'];

/** A consumer file that exercises the public types under strict compiler settings. */
const CONSUMER_SOURCE = `
import {
  Button,
  Chart,
  createSimulator,
  loadScreen,
  type Scene,
  type SceneNode,
} from '${packageName}';

const scene: Scene = {
  version: 1,
  width: 100,
  height: 100,
  children: [{ type: 'chart', width: 80, height: 40, series: [{ values: [1, 2, 3] }] }],
};
const node: SceneNode = { type: 'button', width: 40, height: 20, text: 'OK' };
const root = loadScreen(scene);
const chart = new Chart({ width: 80, height: 40 });
chart.addSeries({ values: [1, 2, 3] });
const button = new Button({ width: 40, height: 20, text: node.type });
export { button, createSimulator, root };
`;

/** Runs `command`, returning its standard output and failing with its output if it exits non-zero. */
function run(command, args, options = {}) {
  try {
    return execFileSync(command, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options,
    });
  } catch (error) {
    const output = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
    throw new Error(`\`${command} ${args.join(' ')}\` failed:\n${output}`, { cause: error });
  }
}

/** Throws with a descriptive message when `condition` is false. */
function check(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const workDir = mkdtempSync(path.join(tmpdir(), 'lvgl-simulator-smoke-'));
try {
  // 1. Pack, and look at what is inside.
  const [packed] = JSON.parse(
    run('npm', ['pack', '--json', '--pack-destination', workDir, '--ignore-scripts'], {
      cwd: repoRoot,
    }),
  );
  const packedPaths = packed.files.map((file) => file.path);
  for (const required of REQUIRED_FILES) {
    check(packedPaths.includes(required), `The tarball is missing ${required}.`);
  }
  for (const packedPath of packedPaths) {
    const forbidden = FORBIDDEN_PATH_PARTS.find((part) => packedPath.includes(part));
    check(
      forbidden === undefined,
      `The tarball contains ${packedPath}, which matches "${forbidden}".`,
    );
  }
  console.log(`Tarball ${packed.filename}: ${packedPaths.length} files, ${packed.size} bytes.`);

  // 2. Install it into an empty project.
  const consumerDir = path.join(workDir, 'consumer');
  mkdirSync(consumerDir);
  writeFileSync(
    path.join(consumerDir, 'package.json'),
    JSON.stringify({ name: 'smoke-consumer', version: '1.0.0', private: true, type: 'module' }),
  );
  run(
    'npm',
    ['install', '--ignore-scripts', '--no-audit', '--no-fund', path.join(workDir, packed.filename)],
    {
      cwd: consumerDir,
    },
  );

  // 3. Import it under Node and compare against the build output.
  const installed = await import(
    pathToFileURL(path.join(consumerDir, 'node_modules', packageName, 'dist', 'index.js')).href
  );
  const built = await import(pathToFileURL(path.join(repoRoot, 'dist', 'index.js')).href);
  const installedNames = Object.keys(installed).sort();
  const builtNames = Object.keys(built).sort();
  check(installedNames.length > 0, 'The installed package exports nothing.');
  check(
    JSON.stringify(installedNames) === JSON.stringify(builtNames),
    `The installed exports differ from dist/index.js: ${builtNames.filter((name) => !installedNames.includes(name)).join(', ')}`,
  );
  for (const name of REQUIRED_EXPORTS) {
    check(name in installed, `The installed package does not export ${name}.`);
  }
  console.log(`Import under Node: ${installedNames.length} runtime exports.`);

  // 4. Compile a consumer against the shipped declarations.
  writeFileSync(path.join(consumerDir, 'consumer.ts'), CONSUMER_SOURCE);
  writeFileSync(
    path.join(consumerDir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        lib: ['ES2022', 'DOM'],
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        strict: true,
        noEmit: true,
        skipLibCheck: false,
        types: [],
      },
      files: ['consumer.ts'],
    }),
  );
  run(path.join(repoRoot, 'node_modules', '.bin', 'tsc'), ['-p', consumerDir]);
  console.log('Type declarations compile under strict TypeScript.');

  console.log('Smoke test passed.');
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
