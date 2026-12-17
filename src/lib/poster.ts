import type { Tour } from './tour';
import { GENRES, type Genre } from './data';
import logo from '../assets/favicon.svg?inline';

export async function downloadPoster(route: Tour, genre: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d')!;
  const mark = new Image();
  mark.src = logo;
  await Promise.all([mark.decode(), document.fonts.ready]);
  ctx.fillStyle = '#100e20';
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.drawImage(mark, 64, 64, 62, 62);
  ctx.fillStyle = '#fff';
  ctx.font = '600 40px Unbounded';
  ctx.fillText('Звукорбита.', 145, 111);
  ctx.fillStyle = '#e5ff65';
  ctx.font = '600 72px Unbounded';
  ctx.fillText('План тура', 64, 234);
  ctx.font = '34px Arial';
  ctx.fillText(
    (GENRES[genre as Genre]?.[0] || 'Все жанры') + '   /   ' + route.km + ' км по прямой',
    64,
    300
  );
  const xs = route.stops.map((c) => c.lon);
  const ys = route.stops.map((c) => c.lat);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const scale = Math.min(800 / Math.max(maxX - minX, 1), 290 / Math.max(maxY - minY, 1));
  const points = route.stops.map((c) => ({
    x: 540 + (c.lon - (minX + maxX) / 2) * scale,
    y: 534 - (c.lat - (minY + maxY) / 2) * scale,
  }));
  ctx.strokeStyle = '#39354e';
  for (let x = 64; x < 1030; x += 32)
    for (let y = 360; y < 721; y += 32) ctx.strokeRect(x, y, 2, 2);
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = '#baaeff';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.font = 'bold 22px Arial';
  ctx.textAlign = 'center';
  points.forEach(({ x, y }, i) => {
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, 2 * Math.PI);
    ctx.fillStyle = '#e5ff65';
    ctx.fill();
    ctx.fillStyle = '#100e20';
    ctx.fillText(String(i + 1), x, y + 8);
  });
  ctx.textAlign = 'left';
  route.stops.forEach((city, i) => {
    const y = 808 + i * 64;
    ctx.fillStyle = '#baaeff';
    ctx.font = '28px monospace';
    ctx.fillText(String(i + 1).padStart(2, '0'), 66, y);
    ctx.fillStyle = '#fff';
    ctx.font = '600 35px Unbounded';
    ctx.fillText(city.name, 150, y, 840);
  });
  const link = document.createElement('a');
  link.download = 'zvukorbita-tour.png';
  link.href = canvas.toDataURL();
  link.click();
}
