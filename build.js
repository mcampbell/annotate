// Inline every local <script src> and stylesheet into one HTML file that opens from file://.
const fs = require('node:fs');
const path = require('node:path');

const escape = (js) => js.replace(/<\/script/gi, '<\\/script');

// A data tag holds a file as inert text that the page reads by id. Its type sets the encoding:
// text/plain is the file text, application/gzip is the file bytes as base64. The tag keeps its type and id.
const inline = (html, read) =>
  html
    .replace(/<script src="([^"]+)"><\/script>/g, (_, src) => `<script>${escape(read(src))}</script>`)
    .replace(/<script (type="(text\/plain|application\/gzip)" id="[^"]+") src="([^"]+)"><\/script>/g, (_, attrs, type, src) =>
      `<script ${attrs}>${type === 'text/plain' ? escape(read(src, 'utf8')) : read(src, 'base64')}</script>`)
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => `<style>${read(href)}</style>`)
    .replace(/<script[^>]*\ssrc=[^>]*>|<link[^>]*stylesheet[^>]*>/i, (tag) => {
      throw new Error(`not inlined: ${tag}`);
    });

if (require.main === module) {
  const read = (p, encoding = 'utf8') => fs.readFileSync(path.join(__dirname, p), encoding);
  fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'dist/annotate.html'), inline(read('index.html'), read));
  console.log('built dist/annotate.html');
}

module.exports = { inline };
