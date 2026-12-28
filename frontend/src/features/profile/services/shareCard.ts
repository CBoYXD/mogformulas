import { APP_NAME } from '../../../brand';
import { MONOGRAM, type Appearance } from '../engine/appearance';

type ShareDetails = {
  callsign: string;
  title: string;
  accent: Appearance['accent'];
  avatar: Appearance['avatar'];
  counts: number[];
  favorites: string[];
  rating?: number;
};

const accents = { amber: '#ffc354', mint: '#55dbb3', ocean: '#79bdff', iris: '#b8a0ff' };

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, limit: number) {
  let value = str;
  const letters = Array.from(value);
  while (ctx.measureText(value).width > limit && letters.length) {
    letters.pop();
    value = letters.join('') + '…';
  }
  ctx.fillText(value, x, y);
}

/** Render offline. Only the name, earned progress, title, public score and selected awards are included. */
export async function shareImage({
  callsign,
  title,
  accent,
  avatar,
  counts,
  favorites,
  rating,
}: ShareDetails): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not available');
  const tint = accents[accent];
  const gradient = ctx.createRadialGradient(990, 170, 25, 880, 230, 800);
  gradient.addColorStop(0, tint + '58');
  gradient.addColorStop(0.52, '#1b2333');
  gradient.addColorStop(1, '#0e131e');
  ctx.fillStyle = '#0e131e';
  ctx.fillRect(0, 0, 1200, 720);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1200, 720);
  ctx.fillStyle = '#f1f6ff24';
  for (let x = 700; x < 1200; x += 32) for (let y = 0; y < 440; y += 32) ctx.fillRect(x, y, 2, 2);
  ctx.save();
  ctx.translate(945, 226);
  ctx.save();
  ctx.lineWidth = 2;
  for (let n = 0; n < 7; n++) {
    ctx.rotate(Math.PI / 7);
    ctx.beginPath();
    ctx.ellipse(0, 0, 185, 85, 0, 0, Math.PI * 2);
    ctx.strokeStyle = n % 2 === 0 ? tint + '9f' : '#ffffff67';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(185, 0, n % 2 === 0 ? 6 : 3, 0, 2 * Math.PI);
    ctx.fillStyle = tint;
    ctx.fill();
  }
  // Keep the monogram upright after rotating the elliptical orbits.
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = 'bold 104px Georgia, serif';
  ctx.beginPath();
  ctx.arc(0, 0, 66, 0, 2 * Math.PI);
  ctx.fillStyle = '#0c1726';
  ctx.fill();
  ctx.fillStyle = tint;
  const symbol = MONOGRAM[avatar];
  const { actualBoundingBoxAscent, actualBoundingBoxDescent } = ctx.measureText(symbol);
  ctx.fillText(symbol, 0, (actualBoundingBoxAscent - actualBoundingBoxDescent) / 2);
  ctx.restore();

  const all = counts.reduce((sum, count) => sum + count, 0);
  ctx.fillStyle = tint;
  ctx.font = 'bold 28px "Onest Variable", sans-serif';
  ctx.fillText(APP_NAME, 65, 83);
  ctx.font = 'bold 68px "Onest Variable", sans-serif';
  ctx.fillStyle = '#fcfcff';
  text(ctx, callsign, 65, 194, 660);
  ctx.fillStyle = '#cbd5e5';
  ctx.font = '32px "Onest Variable", sans-serif';
  text(ctx, title, 65, 252, 645);
  const metrics = [
    ['Відкрито', String(all - counts[0]) + ' / ' + all],
    ['Легенда', String(counts[5])],
    ['Рейтинг', String(rating ?? '—')],
  ];
  metrics.forEach(([label, value], index) => {
    const x = 65 + [0, 300, 515][index];
    ctx.fillStyle = '#b8c7da';
    ctx.font = '25px "Onest Variable", sans-serif';
    ctx.fillText(label, x, 342);
    ctx.fillStyle = index === 1 ? tint : '#fff';
    ctx.font = 'bold 45px "Onest Variable", sans-serif';
    ctx.fillText(value, x, 402);
  });

  ctx.font = '22px "Onest Variable", sans-serif';
  const labels = ['Незнайома', 'Початківець', 'Знавець', 'Експерт', 'Майстер', 'Легенда'];
  const colors = ['#404959', '#d2926d', '#3acc91', '#69affb', '#b492ff', '#efb73d'];
  counts.forEach((amount, index) => {
    const x = 65 + index * 180;
    ctx.fillStyle = colors[index];
    ctx.fillRect(x, 471, 160, 7);
    ctx.fillStyle = '#d8deea';
    ctx.fillText(labels[index], x, 517);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px "Onest Variable", sans-serif';
    ctx.fillText(String(amount), x, 565);
    ctx.font = '22px "Onest Variable", sans-serif';
  });
  ctx.fillStyle = '#ffffff2a';
  ctx.fillRect(65, 605, 1060, 1);
  ctx.fillStyle = tint;
  ctx.font = '26px "Onest Variable", sans-serif';
  if (favorites.length) {
    const step = 1060 / favorites.length;
    favorites.forEach((favorite, i) => text(ctx, '✦  ' + favorite, 65 + i * step, 669, step - 16));
  } else ctx.fillText('Математика   ×   Фізика', 65, 669);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG unavailable'))),
      'image/png',
    ),
  );
}

export async function downloadCard(details: ShareDetails) {
  const url = URL.createObjectURL(await shareImage(details));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mogformulas.png';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
