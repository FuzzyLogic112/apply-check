import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fileCheck,
  parse,
  guess,
  expand,
  safeName,
} from "../extension/rules.mjs";
test("延期通知优先取调整后时间", () =>
  assert.equal(
    parse(
      "延长报名时间的公告 发布时间：2026-02-05 原截止时间：2026年2月6日 调整后截止时间：2026年2月9日",
    ).date,
    "2026-02-09",
  ));
test("报名与查询分开", () =>
  assert.equal(
    parse(
      "报名时间：2026年8月4日09:00至8月8日16:00查询时间：2026年8月4日11:00至8月9日16:00",
    ).date,
    "2026-08-08 16:00",
  ));
test("开放式报名不猜日期", () =>
  assert.equal(
    parse("报名时间：自即日起至岗位招满为止。面试时间：2025年12月1日。").date,
    "",
  ));
test("只用明确目的的邮箱", () => {
  const x = parse(
    "监督邮箱：report@example.com。请发送至报名邮箱 jobs @ example.org。",
  );
  assert.equal(x.addresses[0].value, "jobs@example.org");
  assert.equal(x.addresses[1].score, -1);
});
test("分开识别名字模板", () => {
  const x = parse(
    "打包压缩为一个文件夹，命名为“姓名报名资料”。邮件主题为“岗位编号+姓名”。报名表PDF格式，文件命名为“姓名报名表”。",
  );
  assert.equal(x.items[0].name, "姓名报名表");
  assert.equal(expand(x.subject, { code: "001", person: "李明" }), "001+李明");
  assert.equal(x.pack, "姓名报名资料");
});
test("忽略不确定的文件名，避免错配", () => {
  const x = parse("报名材料：报名表；身份证正反面；毕业证；个人简历。");
  assert.equal(guess({ name: "毕业证身份证.pdf" }, x.items), null);
  assert.equal(guess({ name: "2025-报名表.pdf" }, x.items)?.label, "报名表");
  assert.equal(safeName("../资料:一"), "_资料_一");
});

test("无效 PDF 和空白图片应拦截", async () => {
  assert.equal(
    await fileCheck(new File(["this is text"], "报名表.pdf")),
    "文件头不符",
  );
  assert.equal(await fileCheck(new File([], "证件照.jpg")), "空文件");
});
