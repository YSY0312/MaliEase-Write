import type { Unit } from '../lib/types'

/** 六年级上册单元习作（对标统编版语文），第 1 单元为当前解锁单元 */
export const units: Unit[] = [
  { id: 'transformation', no: '01', title: '变形记', type: '想象作文', grade: '六年级', status: 'current' },
  { id: 'colorful-activity', no: '02', title: '多彩的活动', type: '记事作文', grade: '六年级', status: 'unlocked' },
  { id: 'better-life', no: '03', title: '____让生活更美好', type: '半命题作文', grade: '六年级', status: 'locked' },
  { id: 'penned-story', no: '04', title: '笔尖流出的故事', type: '虚构故事', grade: '六年级', status: 'locked' },
  { id: 'central-meaning', no: '05', title: '围绕中心意思写', type: '围绕中心', grade: '六年级', status: 'locked' },
  { id: 'proposal', no: '06', title: '学写倡议书', type: '应用文', grade: '六年级', status: 'locked' },
  { id: 'my-specialty', no: '07', title: '我的拿手好戏', type: '记事作文', grade: '六年级', status: 'locked' },
  { id: 'with-you', no: '08', title: '有你，真好', type: '写人抒情', grade: '六年级', status: 'locked' },
]
