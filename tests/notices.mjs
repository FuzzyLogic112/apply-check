import assert from "node:assert/strict";
import fs from "node:fs";
import { parse } from "../extension/rules.mjs";
// Individually checked deadlines. Use the email window where on-site registration is later.
const expected = {
  0: "2026-12-20 18:00",
  1: "2025-12-05",
  2: "2026-12-31",
  3: "2024-06-07 18:00",
  5: "2026-09-04 17:00",
  6: "2026-12-31",
  7: "2026-07-31",
  8: "2026-08-30",
  10: "2026-09-08",
  12: "2026-10-08",
  13: "2026-08-06",
  14: "2026-05-20",
  15: "2026-06-12",
  16: "2026-05-22",
  18: "2026-12-27",
  19: "2026-12-11",
  21: "2026-11-03",
  23: "2026-07-09 17:00",
  25: "2026-09-12 17:00",
  26: "2026-03-17 18:00",
  27: "2026-12-29",
  28: "2026-11-02 24:00",
  29: "",
  30: "2025-08-05 18:00",
  31: "2025-06-10 17:30",
  33: "2025-08-22 24:00",
  34: "2025-04-29",
  36: "2026-06-25 16:00",
  38: "2024-12-16 11:00",
  39: "2025-12-29 14:00",
  40: "2025-07-25",
  41: "2025-09-23 24:00",
  46: "2025-08-07 17:30",
  48: "2025-08-08 16:00",
  49: "2025-04-27 16:00",
  50: "2025-04-14 17:00",
  51: "2025-03-21 17:00",
  52: "2025-03-14 17:00",
  53: "2025-04-22 08:00",
};
const specific = {
  0: {
    subject: "姓名-应聘财务",
    pack: "姓名报名资料",
    labels: [
      "报名表",
      "身份证",
      "毕业证",
      "学位证",
      "报名统计表",
      "学籍验证报告",
      "学历电子备案表",
      "社保证明或工作证明",
      "资格证书",
    ],
  },
  1: {
    subject: "报考岗位编号+姓名+报名材料",
    labels: ["诚信承诺书", "报名表", "在读证明"],
  },
  2: { subject: "姓名+性别+职称+应聘岗位+毕业高校和专业名称", merge: true },
  3: { subject: "姓名+联系方式" },
  6: { subject: "岗位名称+姓名+手机号" },
  7: { subject: "姓名+应聘岗位" },
  18: {
    subject: "姓名+应聘国际中文教育专职教师岗",
    pdfName: "国际中文教育专职教师岗+姓名",
    labels: ["报名表", "报名统计表", "诚信承诺书"],
  },
  21: { pack: "姓名+应聘研究生院管理岗位", merge: true },
  23: { limit: 10 },
  25: { subject: "应聘部门-应聘岗位-姓名-最高学历-所学专业-毕业学校" },
  27: { subject: "应聘岗位编号+用人单位+岗位名称+姓名" },
  30: { subject: "岗位编号+姓名+岗位名称" },
  33: {
    limit: 20,
    merge: true,
    pack: "岗位代码+姓名+手机号码",
    labels: ["证件照", "报名表"],
  },
  40: { labels: ["生活照", "无犯罪记录证明", "报名表"], merge: true },
  49: { subject: "报考岗位+姓名+个人电话" },
  51: { labels: ["报名统计表", "报名表"] },
  52: { subject: "报考单位+岗位名称+姓名" },
};
let checks = 0;
const lines = [
  "# 招聘公告回放记录",
  "",
  "以下是从公开网页提取正文后在本地运行的回归测试。部分公告采用相似模板，且样本参与了规则调试。不能用通过率预测新公告准确率。部分岗位已过期，请勿直接用于报名。",
  "",
  "每一行均比对截止日期和原文明确给出的时间。网上与现场时间并列时取网上或邮件报名时间。招满即止且无固定日期的场景要求留空。附加断言按行列出，材料项只核验指定项目存在，不代表所有材料均无漏项。",
  "",
  "|公告来源|截止时间（北京时间）|附加断言|",
  "|---|---|---|",
];
const fieldNames = {
  subject: "主题",
  pack: "压缩包名",
  limit: "大小限制",
  pdfName: "合并件名",
  merge: "合并提示",
};
const ids = Object.keys(expected);
for (const i of ids) {
  const source = JSON.parse(fs.readFileSync(".samples/" + i + ".json", "utf8"));
  const a = parse(source.text);
  assert.equal(a.date, expected[i], i + " " + a.line);
  let fields = [];
  for (const [k, v] of Object.entries(specific[i] || {})) {
    if (k === "labels") {
      for (const l of v) {
        assert(
          a.items.some((x) => x.label === l),
          i + l,
        );
        checks++;
      }
      fields.push(v.length + " 项材料");
    } else {
      assert.equal(a[k], v, i + " " + k);
      fields.push(fieldNames[k]);
      checks++;
    }
  }
  lines.push(
    "|[" +
      source.title
        .replace(/[\[\]|\r\n]/g, " ")
        .trim()
        .slice(0, 48) +
      "](" +
      source.url +
      ")|" +
      (a.date || "无固定日期") +
      "|" +
      (fields.join("、") || "—") +
      "|",
  );
}
lines.splice(
  2,
  0,
  ids.length +
    " 份公告的截止时间核对通过，另有 " +
    checks +
    " 项附加断言通过。",
  "",
);

const extra = {
  102: "2026-06-24 17:00",
  103: "2026-12-31",
  105: "2026-10-20",
  106: "2026-11-30",
  107: "2026-12-31",
  108: "2026-12-31",
  109: "2026-10-21",
  110: "2026-05-08 17:00",
  111: "2026-10-26 17:00",
  112: "2026-11-27 18:00",
  113: "2026-11-27 18:00",
};
lines.push(
  "",
  "## 第二批公告",
  "",
  "在规则初版完成后另选 11 个可读取的招聘公告页面。首轮按原文比对截止时间，9 份符合预期，1 份漏识别，1 份误用上班时间。修订后对同一组内容复测，下表列出初次结果和当前回放值。不以此推断新公告表现。两个入口日期不同的永泰公告分别处理，插件不会自动查找补充或替代公告。",
  "",
  "|来源|首次提取|复测与预期|",
  "|---|---|---|",
);
for (const [i, date] of Object.entries(extra)) {
  const source = JSON.parse(fs.readFileSync(".samples/" + i + ".json", "utf8"));
  const a = parse(source.text);
  assert.equal(a.date, date, source.url);
  if (["105", "109"].includes(i)) assert.equal(a.officeHours, true);
  if (i === "110") {
    assert.equal(a.subject, "");
    assert.equal(a.subjectOptions.length, 2);
  }
  const initial =
    i === "105" ? "未识别" : i === "109" ? "2026-10-21 08:00（误取）" : date;
  const label = source.title
    .replace(/[\s|]+/g, " ")
    .trim()
    .slice(0, 50);
  lines.push(
    "|[" +
      label +
      "](" +
      source.url +
      ")|" +
      initial +
      "|" +
      date +
      (a.officeHours ? "（核实时段）" : "") +
      "|",
  );
}
lines.push(
  "",
  "乐山市心身医院公告中，邮件标题示例和后文备注的格式不同。复测确认插件提示核实，未替用户选定其中一种。",
  "",
  "测试方法为 Scrapling 提取的公开页面文字回放。浏览器端另用天河公告正文在隔离测试页面验证扩展入口，使用模拟材料测试 ZIP 和合并流程。未向任何单位投递、未用真实身份证件测试，也没有开展真人试用。",
);
fs.writeFileSync("公告测试记录.md", lines.join("\n") + "\n");
console.log(
  ids.length + Object.keys(extra).length,
  "deadline checks;",
  checks,
  "first batch extra assertions; office hours + conflicting subjects OK",
);
