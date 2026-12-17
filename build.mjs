import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import webpack from 'webpack';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');
const assetsDir = path.join(distDir, 'assets');

fs.mkdirSync(assetsDir, { recursive: true });

// 1. Bundle React JSX with Webpack + Babel (100% pure JS, zero native addons)
await new Promise((resolve, reject) => {
  webpack(
    {
      mode: 'production',
      entry: path.join(__dirname, 'src', 'main.jsx'),
      output: {
        path: assetsDir,
        filename: 'app.js',
      },
      resolve: {
        extensions: ['.js', '.jsx'],
      },
      module: {
        rules: [
          {
            test: /\.jsx?$/,
            exclude: /node_modules/,
            use: {
              loader: 'babel-loader',
              options: {
                presets: [['@babel/preset-react', { runtime: 'automatic' }]],
              },
            },
          },
          {
            test: /\.css$/,
            use: [],
          },
        ],
      },
      performance: { hints: false },
    },
    (err, stats) => {
      if (err) return reject(err);
      if (stats.hasErrors()) {
        return reject(new Error(stats.toString({ errors: true, chunks: false })));
      }
      resolve(stats);
    }
  );
});

// 2. Compile Tailwind CSS v3 + Autoprefixer (pure JS)
const cssInput = fs.readFileSync(path.join(__dirname, 'src', 'index.css'), 'utf8');
const cssResult = await postcss([
  tailwindcss(path.join(__dirname, 'tailwind.config.js')),
  autoprefixer(),
]).process(cssInput, {
  from: path.join(__dirname, 'src', 'index.css'),
  to: path.join(assetsDir, 'app.css'),
});

fs.writeFileSync(path.join(assetsDir, 'app.css'), cssResult.css, 'utf8');

// 3. Generate dist/index.html
const indexHtml = fs
  .readFileSync(path.join(__dirname, 'index.html'), 'utf8')
  .replace(
    '<script type="module" src="/src/main.jsx"></script>',
    '<link rel="stylesheet" href="/assets/app.css" />\n    <script defer src="/assets/app.js"></script>'
  );

fs.writeFileSync(path.join(distDir, 'index.html'), indexHtml, 'utf8');

console.log('Built dist/index.html, dist/assets/app.js, and dist/assets/app.css successfully!');
