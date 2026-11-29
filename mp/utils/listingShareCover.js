const WIDTH = 1000;
const HEIGHT = 800;
const PLACEHOLDER = '/images/listing-placeholder.jpg';
const STATUS = { online: '招商中', coming: '即将开放', full: '已满/已转' };

function coverText(project) {
  const { city = '', district = '', title = '', locationLabel = '' } = project;
  const region = [city, district].filter(Boolean).join(' · ');
  // Outside-region listings can carry the whole public location in the city field.
  const pingxiangZone = /^(江西省?)?萍乡市?(?:萍乡)?经开区$/.test(city + district);
  let heading = title;
  if (locationLabel && heading.startsWith(locationLabel)) heading = heading.slice(locationLabel.length);
  heading = heading.replace(/^[\s·｜|：:—-]+/, '').replace(/整体经营$/, '').trim();
  return {
    region: pingxiangZone ? '萍乡市 · 萍乡经开区' : region,
    status: STATUS[project.status] || '',
    heading: heading || project.unitLocation || title || '商铺'
  };
}

function fitText(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  const chars = Array.from(text);
  while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
  return chars.join('') + '…';
}

function drawCover(canvas, project, image, placeholder) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const { region, status, heading } = coverText(project);
  ctx.fillStyle = '#f7f2e6';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#214735';
  ctx.font = '34px sans-serif';
  ctx.fillText(fitText(ctx, region, 740), 40, 72);
  ctx.textAlign = 'right';
  ctx.font = '30px sans-serif';
  ctx.fillText(status, 960, 72);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b8c1af';
  ctx.fillRect(40, 102, 920, 2);
  ctx.fillStyle = '#214735';
  ctx.font = 'bold 66px sans-serif';
  if (ctx.measureText(heading).width > 920) ctx.font = 'bold 52px sans-serif';
  ctx.fillText(fitText(ctx, heading, 920), 40, 170);

  const scale = placeholder ? Math.min(920 / image.width, 524 / image.height)
    : Math.max(920 / image.width, 524 / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(40, 236, 920, 524);
  ctx.clip();
  ctx.drawImage(image, 40 + (920 - w) / 2, 236 + (placeholder ? (524 - h) / 2 : 0), w, h);
  ctx.restore();
}

function loadImage(canvas, url) {
  return new Promise((resolve, reject) => {
    const image = canvas.createImage();
    const timer = setTimeout(() => reject(new Error('房源图片加载超时')), 5000);
    image.onload = () => { clearTimeout(timer); resolve(image); };
    image.onerror = error => { clearTimeout(timer); reject(error); };
    image.src = url;
  });
}

async function generateCover(page, project) {
  const canvas = await new Promise((resolve, reject) => {
    wx.createSelectorQuery().in(page).select('#listing-share-canvas').node().exec(nodes => {
      const node = nodes && nodes[0] && nodes[0].node;
      if (node) resolve(node);
      else reject(new Error('分享画布未就绪'));
    });
  });
  const photos = [...new Set([project.coverImage, ...(project.images || [])].filter(Boolean))];
  let image;
  for (const url of photos.slice(0, 2)) {
    try { image = await loadImage(canvas, url); break; } catch (_) {}
  }
  const placeholder = !image;
  if (placeholder) image = await loadImage(canvas, PLACEHOLDER);
  drawCover(canvas, project, image, placeholder);
  return new Promise((resolve, reject) => wx.canvasToTempFilePath({
    canvas, destWidth: WIDTH, destHeight: HEIGHT, fileType: 'jpg', quality: 0.9,
    success: result => resolve(result.tempFilePath), fail: reject
  }, page));
}

module.exports = { generateCover, drawCover, coverText };
