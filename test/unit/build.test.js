const test = require('node:test');
const assert = require('node:assert/strict');
const { inline } = require('../../build.js');

const files = { 'a.js': 'var a = "</script>";', 'b.css': 'body{}' };
const read = (p) => files[p];

test('inline replaces script src with file contents', () => {
  const out = inline('<script src="a.js"></script>', read);
  assert.equal(out, '<script>var a = "<\\/script>";</script>');
});

test('inline replaces stylesheet link', () =>
  assert.equal(inline('<link rel="stylesheet" href="b.css">', read), '<style>body{}</style>'));

test('inline leaves other markup alone', () =>
  assert.equal(inline('<p>hi</p><script>x()</script>', read), '<p>hi</p><script>x()</script>'));

test('inline fails loud on a local script it cannot inline', () =>
  assert.throws(() => inline('<script src="a.js" defer></script>', read), /not inlined/));

// Data tags hold a file as inert text for the page to read. `type` sets the encoding.
const recorder = (result) => {
  const calls = [];
  return { calls, read: (p, encoding) => (calls.push([p, encoding]), result) };
};

test('inline keeps a text data tag and escapes its text', () => {
  const { calls, read } = recorder('var a = "</script>";');
  const out = inline('<script type="text/plain" id="w" src="a.js"></script>', read);
  assert.equal(out, '<script type="text/plain" id="w">var a = "<\\/script>";</script>');
  assert.deepEqual(calls, [['a.js', 'utf8']]);
});

test('inline reads a gzip data tag as base64', () => {
  const { calls, read } = recorder('H4sIAAAA');
  const out = inline('<script type="application/gzip" id="d" src="d.gz"></script>', read);
  assert.equal(out, '<script type="application/gzip" id="d">H4sIAAAA</script>');
  assert.deepEqual(calls, [['d.gz', 'base64']]);
});

test('inline fails loud on a data tag it cannot inline', () => {
  assert.throws(() => inline('<script type="text/plain" id="w" src="a.js" async></script>', read), /not inlined/);
  assert.throws(() => inline('<script type="text/html" id="w" src="a.js"></script>', read), /not inlined/);
});
