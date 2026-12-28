/* ============================================================
   心跳 Token — 社畜作息表（v3.10）
   7 天 = 一周：周一（DAY 1）→ 周日（DAY 7）
   - 工作日（周一至周五）：17:30 下班，18:10 回到 Agent 公寓 4 楼 404 号室；晚上时间有限
       · 每日额度 15 Token（入职日 20）
       · 第③幕单独拜访名额 1 位
   - 双休日（周六、周日）：全天在家，时间充裕
       · 每日额度 30 Token
       · 第③幕单独拜访名额 2 位（可串两扇门）
       · 房间解锁「周末加时」台词（见 rooms.js 的 weekend）
   只改作息、额度、名额与文案；不改 22 结局阈值、第 3 日七选一与第 6 日 key flag。
   ============================================================ */
(function () {
  const DAYS = {
    1: { day: 1, dow: '周一', jp: '月曜日', en: 'MON', kind: 'work', allowance: 20, visits: 1, time: '17:30 下班 · 18:10 到家', note: '入职日 · 下班后' },
    2: { day: 2, dow: '周二', jp: '火曜日', en: 'TUE', kind: 'work', allowance: 15, visits: 1, time: '17:30 下班 · 18:10 到家', note: '下班后' },
    3: { day: 3, dow: '周三', jp: '水曜日', en: 'WED', kind: 'work', allowance: 15, visits: 1, time: '17:30 下班 · 18:10 到家', note: '下班后 · 暴雨夜' },
    4: { day: 4, dow: '周四', jp: '木曜日', en: 'THU', kind: 'work', allowance: 15, visits: 1, time: '17:30 下班 · 18:10 到家', note: '下班后' },
    5: { day: 5, dow: '周五', jp: '金曜日', en: 'FRI', kind: 'work', allowance: 15, visits: 1, time: '17:30 下班 · 18:10 到家', note: '周五 · 下班后 · 明天双休' },
    6: { day: 6, dow: '周六', jp: '土曜日', en: 'SAT', kind: 'off', allowance: 30, visits: 2, time: '双休日 · 全天在家', note: '双休日 · 全天自由时间' },
    7: { day: 7, dow: '周日', jp: '日曜日', en: 'SUN', kind: 'off', allowance: 30, visits: 2, time: '双休日 · 全天在家', note: '双休日 · 最终审查日' }
  };
  const ORDER = [1, 2, 3, 4, 5, 6, 7];
  function get(day) { return DAYS[day] || DAYS[1]; }
  function isWeekend(day) { return get(day).kind === 'off'; }
  function visitSlots(day) { return get(day).visits; }
  function allowance(day) { return get(day).allowance; }
  function dow(day) { return get(day).dow; }
  function short(day) { return get(day).dow + (isWeekend(day) ? ' · 休息日' : ' · 下班后'); }
  function hubKicker(day) { const d = get(day); return `DAY ${day} / 7 · ${d.en} · ${d.kind === 'off' ? 'DAY OFF' : 'AFTER WORK'}`; }
  function hubTitle(day) { return isWeekend(day) ? '休息日 · 全天自由时间' : '下班后的自由时间'; }
  function hubJp(day) { return isWeekend(day) ? '休日の自由時間 · おうちタイム' : '退勤後の自由時間 · おうちタイム'; }
  function hallKicker(day) { const d = get(day); return `DAY ${day} / 7 · ${d.en} · 4F CORRIDOR · ${d.kind === 'off' ? 'WEEKEND ENCOUNTER' : 'AFTER-WORK ENCOUNTER'}`; }
  function hallTitle(day) { return isWeekend(day) ? '四楼走廊 · 休息日偶遇' : '四楼走廊 · 下班偶遇'; }
  function allowanceText(day, paid) {
    if (!paid) return '今日额度已领取';
    if (day === 1) return `入职日额度 +${paid} Token 已到账（周一下班后入住）`;
    if (isWeekend(day)) return `双休日额度 +${paid} Token 已到账（全天在家）`;
    return `今日下班额度 +${paid} Token 已到账（17:30 下班打卡）`;
  }
  function dayLine(day) {
    const d = get(day);
    if (isWeekend(day)) return `${d.dow} · 休息日 · 全天在家 · 拜访名额 ${d.visits} 位 · 周末加时台词`;
    return `${d.dow} · 下班后 · 17:30 下班 · 18:10 到家 · 拜访名额 ${d.visits} 位`;
  }
  function visitLabel(day) { const d = get(day); return d.kind === 'off' ? `双休日 ${d.visits} 个拜访名额` : '下班后只能拜访 1 位'; }
  window.HBSchedule = { DAYS, ORDER, get, isWeekend, visitSlots, allowance, dow, short, hubKicker, hubTitle, hubJp, hallKicker, hallTitle, allowanceText, dayLine, visitLabel };
})();
