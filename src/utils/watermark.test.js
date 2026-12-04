const assert = require('assert');
const sharp = require('sharp');
const { watermarkBuffer, normalizeSettings, prepareLogo } = require('./watermark');

async function solidPng({ width, height, r, g, b, alpha = 1 }) {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r, g, b, alpha },
    },
  })
    .png()
    .toBuffer();
}

async function solidJpeg({ width, height, r, g, b }) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r, g, b },
    },
  })
    .jpeg()
    .toBuffer();
}

async function pinkishRatio(buffer) {
  const { data, info } = await sharp(buffer).raw().toBuffer({ resolveWithObject: true });
  let count = 0;
  const pixels = data.length / info.channels;
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i] > 150 && data[i + 1] < 90 && data[i + 2] > 80) count += 1;
  }
  return count / pixels;
}

(async () => {
  const settings = normalizeSettings({
    text: 'Punto Directo Media',
    pattern: 'nope',
    texture: 'ghost',
    design: 'logo',
    logoBuffer: Buffer.from('x'),
  });
  assert.strictEqual(settings.pattern, 'diagonal');
  assert.strictEqual(settings.texture, 'strong');
  assert.strictEqual(settings.design, 'logo');
  assert.ok(settings.logoBuffer);

  const logo = await solidPng({ width: 400, height: 220, r: 255, g: 0, b: 180 });
  const prepared = await prepareLogo(logo, 180, 180);
  const preparedMeta = await sharp(prepared).metadata();
  assert.ok(preparedMeta.width <= 180);
  assert.ok(preparedMeta.height <= 180);
  assert.ok(preparedMeta.width >= 100);

  const photo = await solidJpeg({ width: 900, height: 560, r: 86, g: 78, b: 70 });

  const logoOnly = await watermarkBuffer(photo, {
    text: 'Punto Directo Media',
    pattern: 'tile',
    texture: 'outline',
    design: 'logo',
    logoBuffer: logo,
  });
  const logoRatio = await pinkishRatio(logoOnly);
  assert.ok(logoRatio > 0.15, `el logo solo debería cubrir la foto, ratio=${logoRatio}`);

  const both = await watermarkBuffer(photo, {
    text: 'Punto Directo Media',
    pattern: 'tile',
    texture: 'outline',
    design: 'both',
    logoBuffer: logo,
  });
  const bothRatio = await pinkishRatio(both);
  assert.ok(bothRatio > 0.05, `logo + texto tiene que usar el logo, ratio=${bothRatio}`);

  const jpegLogo = await solidJpeg({ width: 300, height: 180, r: 255, g: 0, b: 180 });
  const fromJpeg = await watermarkBuffer(photo, {
    text: 'Punto Directo Media',
    pattern: 'tile',
    texture: 'strong',
    design: 'logo',
    logoBuffer: jpegLogo,
  });
  const jpegRatio = await pinkishRatio(fromJpeg);
  assert.ok(jpegRatio > 0.15, `un logo JPG también tiene que aplicarse, ratio=${jpegRatio}`);

  const tinyLogo = await solidPng({ width: 32, height: 18, r: 255, g: 0, b: 180 });
  const enlarged = await watermarkBuffer(photo, {
    text: 'Punto Directo Media',
    pattern: 'center',
    texture: 'strong',
    design: 'logo',
    logoBuffer: tinyLogo,
  });
  const enlargedRatio = await pinkishRatio(enlarged);
  assert.ok(enlargedRatio > 0.15, `un logo chico tiene que agrandarse al centro, ratio=${enlargedRatio}`);

  const squareLogo = await solidPng({ width: 400, height: 400, r: 255, g: 0, b: 180 });
  const centered = await watermarkBuffer(photo, {
    text: 'Punto Directo Media',
    pattern: 'center',
    texture: 'strong',
    design: 'logo',
    logoBuffer: squareLogo,
  });
  const centeredRatio = await pinkishRatio(centered);
  assert.ok(centeredRatio > 0.2, `al centro el logo tiene que verse grande, ratio=${centeredRatio}`);

  console.log('watermark.test.js ok', {
    logoRatio: Number(logoRatio.toFixed(3)),
    bothRatio: Number(bothRatio.toFixed(3)),
    enlargedRatio: Number(enlargedRatio.toFixed(3)),
    jpegRatio: Number(jpegRatio.toFixed(3)),
    centeredRatio: Number(centeredRatio.toFixed(3)),
  });
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
