const options = require('../config/commercial.js');
const { projectText } = require('./publicText.js');
const PUBLIC = ['online', 'coming', 'full'];
function sceneOf(p) {
  return p.businessScene || '';
}
function withinScope(p) {
  return options.scenes.some(scene => scene.value === sceneOf(p)) && p.projectType !== '校外临校铺位';
}
function rangeText(min, max, unit) {
  if (typeof min !== 'number' || typeof max !== 'number') return '';
  return (min === max ? String(min) : `${min}—${max}`) + unit;
}
function formatAmount(value) {
  const [whole, fraction] = String(value).split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? '.' + fraction : '');
}
function feeBreakdown(text, hasRent) {
  const items = [];
  const rest = [];
  String(text || '').split(/[；;\n]/).map(value => value.trim()).filter(Boolean).forEach(part => {
    const match = part.match(/^(进场费|入场费|押金|物业费|管理费|转让费)[：:\s]*(.+)$/);
    if (match && !/[、，,]/.test(match[2])) items.push({ label: match[1], value: match[2] });
    else if (!hasRent || !/^(基础租金|基础月租|月租|租金)\s*[：:]?\s*[\d,.—–~至-]+\s*元\s*\/\s*月$/.test(part)) rest.push(part);
  });
  return { items, remainder: rest.join('；') };
}
function campusLabel(p) {
  const place = `${p.city || ''}${p.district || ''}`;
  return place ? `${place}某学校` : '某学校';
}
function schoolNames(p) {
  return [p.schoolName, p.schoolAlias].map(value => String(value || '').trim()).filter(value => value.length >= 2).sort((left, right) => right.length - left.length);
}
function scrubText(value, names, label) {
  return names.reduce((current, name) => String(current || '').split(name).join(label), String(value || ''));
}
function contains(text, part) {
  const value = String(part || '').trim();
  return Boolean(value) && String(text || '').includes(value);
}
function summaryPlace(title, label, city, district) {
  const place = String(label || '').trim();
  const titled = String(title || '');
  const extra = [city, district]
    .map(part => String(part || '').trim())
    .filter(part => part && !contains(titled, part) && !contains(place, part));
  if (place && !contains(titled, place)) return extra.concat(place).join(' · ');
  return extra.join(' · ');
}
function detailPlace(scene, label, city, district) {
  if (scene === 'campus') return String(label || '').trim();
  const parts = [];
  [city, district, label].forEach(part => {
    const text = String(part || '').trim();
    if (!text || parts.some(item => item === text || item.includes(text) || text.includes(item))) return;
    parts.push(text);
  });
  return parts.join(' · ');
}
function decorate(p) {
  if (p.city === '其他') p = { ...p, city: p.outsideRegion || '省外', district: '', regionGroup: '其他' };
  const businessScene = sceneOf(p);
  const campusName = campusLabel(p);
  const names = schoolNames(p);
  const rewrite = value => projectText(names.length ? scrubText(value, names, campusName) : value);
  const label = businessScene === 'campus' ? campusName : rewrite(p.venueName || p.district || '');
  const title = rewrite(p.title);
  const feeText = rewrite(p.feeText);
  const rentText = rangeText(p.monthlyRentMin, p.monthlyRentMax, '元/月');
  const priceText = rentText || feeText || '面议';
  const priceAmount = rentText ? (p.monthlyRentMin === p.monthlyRentMax ? formatAmount(p.monthlyRentMin) : `${formatAmount(p.monthlyRentMin)}—${formatAmount(p.monthlyRentMax)}`) : '';
  const fees = feeBreakdown(feeText, Boolean(rentText));
  const highlights = Array.isArray(p.highlights) ? p.highlights.map(rewrite) : p.highlights;
  const transferInfo = p.transferInfo && typeof p.transferInfo === 'object' ? Object.keys(p.transferInfo).reduce((info, key) => {
    info[key] = typeof p.transferInfo[key] === 'string' ? rewrite(p.transferInfo[key]) : p.transferInfo[key];
    return info;
  }, {}) : p.transferInfo;
  const parent = p.parentProject && typeof p.parentProject === 'object' ? { ...p.parentProject, title: rewrite(p.parentProject.title) } : p.parentProject;
  return { ...p, businessScene, listingKind: p.listingKind || 'unit',
    isDemoImage: [p.coverImage, ...(Array.isArray(p.images) ? p.images : [])].some(url => /^\/images\/(demo\/|shop-demo-)/.test(url || '') || /\/tencent-demo-/.test(url || '')),
    sceneLabel: (options.scenes.find(s => s.value === businessScene) || {}).label || '待分类',
    kindLabel: p.listingKind === 'project' ? '项目招商' : '具体铺位',
    spaceLabel: p.listingKind === 'project' ? '项目招商' : p.projectType === '食堂档口' ? '饭堂档口' : p.projectType === '校园服务点' ? '配套服务点' : '商铺',
    locationLabel: label,
    placeText: summaryPlace(title, label, p.city, p.district),
    placeDetail: detailPlace(businessScene, label, p.city, p.district),
    title,
    addressText: rewrite(p.addressText),
    customerInfo: rewrite(p.customerInfo),
    introduction: rewrite(p.introduction),
    operatingRequirements: rewrite(p.operatingRequirements),
    venueName: businessScene === 'campus' ? '' : rewrite(p.venueName),
    showVenue: businessScene !== 'campus' && Boolean(rewrite(p.venueName)) && !detailPlace(businessScene, label, p.city, p.district).includes(rewrite(p.venueName)),
    unitLocation: rewrite(p.unitLocation),
    premisesConditions: rewrite(p.premisesConditions),
    cooperationMode: rewrite(p.cooperationMode),
    viewingTimeText: rewrite(p.viewingTimeText),
    feeText,
    feeItems: fees.items,
    feeRemainder: fees.remainder,
    priceAmount,
    priceUnit: priceAmount ? '元/月' : '',
    priceSummary: /面议/.test(feeText) && !rentText ? '面议' : priceText,
    priceText,
    priceLabel: rentText ? '基础月租' : '费用',
    areaText: rewrite(p.areaText),
    highlights,
    transferInfo,
    parentProject: parent,
    schoolName: '',
    schoolAlias: '',
    showFullSchoolName: false,
    areaRangeText: rangeText(p.areaMin, p.areaMax, '㎡') || rewrite(p.areaText),
    monthlyRentText: rentText,
  };
}
function parentId(p) { return p.parentProject && typeof p.parentProject === 'object' ? p.parentProject.id : p.parentProject; }
function publicRecord(p, all) {
  if (!p || p.emergencyHidden || !PUBLIC.includes(p.status) || !withinScope(p)) return false;
  if (!parentId(p)) return true;
  const parent = all.find(item => String(item.id) === String(parentId(p)));
  return Boolean(parent && !parent.emergencyHidden && parent.listingKind === 'project' && PUBLIC.includes(parent.status) && withinScope(parent));
}
function overlaps(p, min, max, range) {
  return typeof p[min] === 'number' && typeof p[max] === 'number'
    && p[max] >= range.min && (range.max === null || p[min] < range.max);
}
function queryLocal(all, params) {
  const group = params.sceneGroup && params.sceneGroup !== '全部' ? options.browseGroups.find(item => item.value === params.sceneGroup) : null;
  if (params.sceneGroup && params.sceneGroup !== '全部' && !group) throw new Error('sceneGroup 筛选无效');
  let docs = all.filter(p => publicRecord(p, all)).map(p => {
    const parent = all.find(item => String(item.id) === String(parentId(p)));
    return decorate({ ...p, parentProject: parent ? { id: parent.id, title: parent.title, status: parent.status } : null });
  });
  if (params.available === true || params.available === 'true') docs = docs.filter(p => p.status !== 'full');
  if (group) docs = docs.filter(p => group.scenes.includes(p.businessScene));
  ['city', 'projectType', 'status', 'opportunityType', 'businessScene', 'listingKind'].forEach(key => {
    if (params[key] && params[key] !== '全部') docs = docs.filter(p => (key === 'city' ? p.regionGroup || p.city : p[key]) === params[key]);
  });
  if (params.parentProject) docs = docs.filter(p => String(parentId(p)) === String(params.parentProject));
  if (params.recommended === true || params.recommended === 'true') docs = docs.filter(p => p.isRecommended);
  if (params.ids !== undefined) { const ids = String(params.ids).split(','); docs = docs.filter(p => ids.includes(String(p.id))); }
  if (params.business && params.business !== '全部') docs = docs.filter(p => (p.suitableBusiness || []).includes(params.business));
  if (params.q) { const q = params.q.toLowerCase().trim(); docs = docs.filter(p => [p.title, p.venueName, p.locationLabel, p.city, p.district, p.addressText, ...(p.suitableBusiness || [])].some(v => String(v || '').toLowerCase().includes(q))); }
  [['area', options.areas, 'areaMin', 'areaMax'], ['rent', options.rents, 'monthlyRentMin', 'monthlyRentMax']].forEach(([key, ranges, min, max]) => {
    if (!params[key] || params[key] === '全部') return;
    const range = ranges.find(r => r.value === params[key]);
    if (!range) throw new Error('筛选无效');
    docs = docs.filter(p => (key === 'area' && p[min] == null && p[max] == null) || overlaps(p, min, max, range));
  });
  const timestamp = value => typeof value === 'number' ? value : Date.parse(value) || 0;
  docs.sort((a, b) => (params.sort === 'latest' ? 0 : (b.sort || 0) - (a.sort || 0)) || timestamp(b.createdAt) - timestamp(a.createdAt) || String(b.id).localeCompare(String(a.id)));
  const page = Math.max(1, Math.floor(Number(params.page) || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(params.limit) || 20)));
  const totalDocs = docs.length;
  const totalPages = Math.ceil(totalDocs / limit);
  docs = docs.slice((page - 1) * limit, page * limit);
  return { docs, page, totalDocs, totalPages, hasNextPage: page < totalPages };
}
function scrubKnownText(value, project) {
  if (!project) return String(value || '');
  const names = schoolNames(project);
  return names.length ? scrubText(value, names, campusLabel(project)) : String(value || '');
}
module.exports = { options, sceneOf, withinScope, decorate, publicRecord, overlaps, queryLocal, scrubKnownText };
