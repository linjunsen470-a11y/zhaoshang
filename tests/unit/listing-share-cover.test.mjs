import assert from 'node:assert/strict';
import test from 'node:test';
import { loadMiniProgramModule } from '../helpers/load-cjs.mjs';

const { coverText } = loadMiniProgramModule('mp/utils/listingShareCover.js');
const title = '江西萍乡经开区某学校 · 校园食堂与生活配套整体经营';
test('the public Pingxiang listing produces the approved cover copy', () => {
  const project = { city: '江西萍乡经开区', locationLabel: '江西萍乡经开区某学校', title, status: 'online' };
  const text = coverText(project);
  assert.equal(text.region, '萍乡市 · 萍乡经开区');
  assert.equal(text.heading, '校园食堂与生活配套');
  assert.equal(text.status, '招商中');
  assert.equal(coverText({ ...project, city: '萍乡', district: '经开区' }).region, text.region);
});

test('other listings use their own public region, title and availability', () => {
  const project = { city: '广州', district: '天河', title: '办公楼咖啡铺', status: 'full' };
  const text = coverText(project);
  assert.equal(text.region, '广州 · 天河');
  assert.equal(text.heading, project.title);
  assert.equal(text.status, '已满/已转');
});
