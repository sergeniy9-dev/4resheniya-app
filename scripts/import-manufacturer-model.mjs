// Импорт заводской модели изделия в каталог VISION.
//
// Заводские выгрузки приходят архивами (.7z/.rar/.zip) с OBJ внутри, иногда
// вместе с .max и 4K-текстурами TIF на десятки мегабайт. Скрипт забирает из
// архива только OBJ и MTL, приводит модель к glTF и кладёт готовый файл в
// public/models/catalog. Замер меша сравнивается с габаритами карточки:
// расхождение — это сигнал, а не то, что можно замолчать.
//
// Использование:
//   node scripts/import-manufacturer-model.mjs --archive model.7z --article MOD303PL-01CFL2 \
//     --width-mm 95 --height-mm 2000 --depth-mm 95

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  const token = process.argv[index];
  if (!token.startsWith('--')) continue;
  const [key, inline] = token.slice(2).split('=');
  args.set(key, inline ?? process.argv[index + 1] ?? '');
  if (inline === undefined) index += 1;
}

const archive = args.get('archive');
const article = args.get('article');
const brand = args.get('brand');
const slugArg = args.get('out');
if (!archive || !article) {
  console.error('Нужны --archive <файл> и --article <артикул изделия>.');
  process.exit(1);
}
if (!existsSync(archive)) {
  console.error(`Архив не найден: ${archive}`);
  process.exit(1);
}

const card = {
  width: Number(args.get('width-mm')) || null,
  height: Number(args.get('height-mm')) || null,
  depth: Number(args.get('depth-mm')) || null,
};

const slugify = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const slug = slugify(slugArg || [brand, article].filter(Boolean).join('-'));
const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const targetDirectory = join(projectRoot, 'public', 'models', 'catalog');
const workDirectory = join(tmpdir(), `vision-catalog-import-${Date.now()}`);

function sevenZip() {
  const candidates = [
    process.env.SEVEN_ZIP,
    'C:/Program Files/7-Zip/7z.exe',
    'C:/Program Files (x86)/7-Zip/7z.exe',
    join(process.env.LOCALAPPDATA || '', 'Programs', '7-Zip', '7z.exe'),
  ].filter(Boolean);
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  const found = spawnSync('7z', ['i'], { encoding: 'utf8' });
  return found.status === 0 ? '7z' : null;
}

function measureObj(path) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let vertices = 0;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line.startsWith('v ')) continue;
    const parts = line.split(/\s+/);
    for (let axis = 0; axis < 3; axis += 1) {
      const value = Number(parts[axis + 1]);
      if (!Number.isFinite(value)) return null;
      if (value < min[axis]) min[axis] = value;
      if (value > max[axis]) max[axis] = value;
    }
    vertices += 1;
  }
  if (!vertices) return null;
  return { vertices, min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
}

const tool = sevenZip();
if (!tool) {
  console.error('Не найден 7-Zip: распаковка архива невозможна. Укажите путь в переменной SEVEN_ZIP.');
  process.exit(1);
}

mkdirSync(workDirectory, { recursive: true });
mkdirSync(targetDirectory, { recursive: true });

const extract = spawnSync(tool, ['e', archive, `-o${workDirectory}`, '-r', '*.obj', '*.mtl', '-y'], { encoding: 'utf8' });
if (extract.status !== 0) {
  console.error(`Не удалось распаковать архив: ${extract.stderr || extract.stdout}`);
  process.exit(1);
}

const objFile = readdirSync(workDirectory).find(name => name.toLowerCase().endsWith('.obj'));if (!objFile) {
  console.error('В архиве не найден OBJ. Проверьте формат выгрузки производителя.');
  process.exit(1);
}
const objPath = join(workDirectory, objFile);
const measured = measureObj(objPath);
if (!measured) {
  console.error('OBJ не содержит вершин: модель непригодна.');
  process.exit(1);
}

const glbPath = join(targetDirectory, `${slug}.glb`);
// npx запускается одной строкой команды: передача массива аргументов вместе с
// shell на Windows небезопасна и помечена предупреждением в Node.
const convert = spawnSync(`npx --yes obj2gltf -i "${objPath}" -o "${glbPath}" -b`, { encoding: 'utf8', shell: true });
if (convert.status !== 0 || !existsSync(glbPath)) {
  console.error(`Конвертация в glTF не удалась: ${convert.stderr || convert.stdout}`);
  process.exit(1);
}

console.log(`Артикул: ${article}`);
console.log(`Архив: ${basename(archive)} (${Math.round(statSync(archive).size / 1024)} КБ)`);
console.log(`Модель: ${glbPath.replace(projectRoot, '')} (${Math.round(statSync(glbPath).size / 1024)} КБ)`);
console.log(`Вершин: ${measured.vertices}`);
console.log(`Замер меша: ${measured.size.map(value => value.toFixed(1)).join(' × ')} (единицы как в файле)`);

if (card.width && card.height && card.depth) {
  const axes = ['ширина', 'высота', 'глубина'];
  const cardValues = [card.width, card.height, card.depth];
  const unitScale = measured.size[1] > card.height * 2 ? 0.001 : 1;
  console.log(`Габарит карточки: ${cardValues.join(' × ')} мм (единицы модели приведены как ${unitScale === 0.001 ? 'мм' : 'м'})`);
  axes.forEach((axis, index) => {
    const meshValue = measured.size[index] * unitScale;
    const difference = meshValue - cardValues[index];
    if (difference > cardValues[index] * 0.03) {
      console.log(`  ! ${axis}: модель ${meshValue.toFixed(1)} мм больше карточки ${cardValues[index]} мм. Проверьте артикул и единицы.`);
    } else if (index === 1 && Math.abs(difference) > cardValues[index] * 0.1) {
      console.log(`  · высота: модель ${meshValue.toFixed(1)} мм меньше габарита ${cardValues[index]} мм — обычно это гибкая часть: подвес, шланг, кабель.`);
    } else if (Math.abs(difference) > cardValues[index] * 0.1) {
      console.log(`  · ${axis}: модель ${meshValue.toFixed(1)} мм, габарит карточки ${cardValues[index]} мм — проверьте, та ли это часть изделия.`);
    }
  });
}

const bodyHeightMm = card.height && Math.abs(measured.size[1] - card.height) > 1
  ? measured.size[1]
  : null;

console.log('\nГотовый фрагмент записи каталога:');
console.log(`    visual: {
      family: '<семейство>',
      media: 'gltf',
      gltf: '/models/catalog/${slug}.glb',${bodyHeightMm ? `\n      bodyHeightMm: ${Number(bodyHeightMm.toFixed(1))},` : ''}
      source: { url: '<ссылка на карточку>', checkedAt: '<ГГГГ-ММ-ДД>', kind: 'manufacturer', title: 'Заводская 3D-модель изделия' },
    },`);

rmSync(workDirectory, { recursive: true, force: true });
