// Replace this source image to change the icon, then rerun this script.
const sharp = require("../functions/node_modules/sharp");
const path = require("node:path");
const fs = require("node:fs/promises");
const root = path.join(__dirname, "..");
const source = path.join(root, "assets/images/family-budget-source.png");
(async () => {
  await fs.mkdir(path.join(root, "public/icons"), { recursive: true });
  for (const [target, size] of [
    ["assets/images/icon.png", 1024],
    ["assets/images/brand-logo.png", 192],
    ["assets/images/splash-icon.png", 512],
    ["assets/images/favicon.png", 64],
    ["public/apple-touch-icon.png", 180],
    ["public/icons/icon-192.png", 192],
    ["public/icons/icon-512.png", 512],
  ])
    await sharp(source)
      .resize(size, size)
      .removeAlpha()
      .png()
      .toFile(path.join(root, target));
  // Padding protects the wallet from circular Android launcher masks.
  const foreground = await sharp(source).resize(768, 768).png().toBuffer();
  await sharp({
    create: {
      width: 1024,
      height: 1024,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: foreground, left: 128, top: 128 }])
    .png()
    .toFile(path.join(root, "assets/images/android-icon-foreground.png"));
  console.log("Family Budget icons prepared for web, iOS, Android and splash.");
})().catch(() => {
  console.error(
    "Could not prepare app icons. Check the source image and installed Functions dependencies.",
  );
  process.exitCode = 1;
});
