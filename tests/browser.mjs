import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import path from "node:path";
const channel = process.argv[2] || "msedge";
await mkdir("packages", { recursive: true });
const c = await chromium.launchPersistentContext("", {
  channel,
  headless: true,
  viewport: { width: 1280, height: 800 },
  args: ["--enable-unsafe-extension-debugging", "--enable-extensions"],
  ignoreDefaultArgs: ["--disable-extensions"],
});
c.setDefaultTimeout(7000);
const errors = [];
c.on("page", (q) => q.on("pageerror", (e) => errors.push(String(e))));
try {
  const session = await c.browser().newBrowserCDPSession();
  const { id } = await session.send("Extensions.loadUnpacked", {
    path: path.resolve("extension"),
  });
  console.log(channel, c.browser().version());
  const worker =
    c.serviceWorkers()[0] || (await c.waitForEvent("serviceworker"));
  await worker.evaluate(() => chrome.runtime.getManifest().version);
  const p = c.pages()[0];
  const actual = await readFile(".samples/0.json", "utf8")
    .then(JSON.parse)
    .catch(() => null);
  const source =
    actual?.text ||
    "报名时间：即日起至2026年12月20日18:00。报名邮箱 jobs@example.org，邮件主题为“姓名-应聘财务”。报名表PDF格式；身份证复印件。";
  await p.route("https://jobs.example.org/**", (r) =>
    r.fulfill({
      contentType: "text/html; charset=utf-8",
      body:
        "<title>公告测试</title><article>" +
        source.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
        "</article>",
    }),
  );
  await p.goto("https://jobs.example.org/notice");
  const { targetInfos } = await session.send("Target.getTargets", {
    filter: [{ type: "tab" }],
  });
  const next = c.waitForEvent("page");
  await session.send("Extensions.triggerAction", {
    id,
    targetId: targetInfos.find((t) => t.url === p.url()).targetId,
  });
  const q = await next;
  await q.waitForSelector("#work");
  const click = (x) => q.locator("#" + x).click(),
    input = (x, v) => q.locator("#" + x).fill(v);
  const label = (x) => q.getByRole("button", { name: x, exact: true }).click();
  const value = (x) => q.locator("#" + x).inputValue();
  assert.equal(await q.innerText("#date"), "2026-12-20 18:00");
  assert.equal(await value("subject"), "姓名-应聘财务");
  assert.ok((await q.locator(".file").count()) >= 2);
  assert.ok(await q.isDisabled("#save"));
  await input("person", "陈林");
  assert.equal(await value("subject"), "陈林-应聘财务");
  await click("view");
  assert.ok((await q.innerText("pre")).includes("报名时间"));
  await click("close");
  q.on("dialog", (d) => d.accept());
  await click("demo");
  await input("person", "陈林");
  await input("job", "信息技术岗");
  await input("code", "A09");
  assert.equal(await value("subject"), "A09+陈林+信息技术岗");
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const data = Buffer.from(await pdf.save());
  const file = (name) => ({ name, mimeType: "application/pdf", buffer: data });
  const add = (files) => q.locator("#files").setInputFiles(files.map(file));
  await add([
    "报名表.pdf",
    "个人简历.docx",
    "身份证.pdf",
    "毕业证.pdf",
    "学位证.pdf",
    "未知.pdf",
  ]);
  assert.ok(await q.isVisible("text=格式不符"));
  assert.ok(await q.isDisabled("#save"));
  if(process.env.STORE_SHOTS) {
    await q.waitForSelector(".tag.good");
    await q.screenshot({path:"store/02.png"});
  }
  await q.locator("#unmatched button").click();
  await label("个人简历");
  await label("移除文件");
  await add(["个人简历.pdf"]);
  await q.waitForSelector("#count:has-text('5 / 7')");
  await q.screenshot({ path: "packages/" + channel + "-preview.png" });
  if(process.env.STORE_SHOTS) await q.screenshot({path:"store/01.png"});
  await q.setViewportSize({ width: 390, height: 830 });
  assert.ok(
    await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await q.setViewportSize({ width: 1280, height: 800 });
  for (const k of ["就业推荐表", "工作经历证明"]) {
    await label(k);
    await label("不适用");
  }
  await click("add");
  await q.locator("#modal input").first().fill("其他附件");
  await label("保存");
  const fc = q.waitForEvent("filechooser");
  await q
    .locator(".file")
    .last()
    .getByRole("button", { name: "选择文件" })
    .click();
  await (await fc).setFiles(file("个人简历.pdf"));
  await q.waitForSelector("#problem:has-text('重名')");
  await label("其他附件");
  await label("移除文件");
  await label("其他附件");
  await label("删除此项");
  await click("add");
  await q.locator("#modal input").first().fill("错误样本");
  await label("保存");
  await q
    .locator("#files")
    .setInputFiles({
      ...file("错误样本.pdf"),
      buffer: Buffer.from("not a pdf"),
    });
  await q.waitForSelector(".tag:has-text('文件头不符')");
  await label("错误样本");
  await label("移除文件");
  await label("错误样本");
  await label("删除此项");
  await input("limit", "0.001");
  await click("confirm");
  await click("save");
  await q.waitForSelector("#toast:has-text('超过')");
  await input("limit", "20");
  assert.ok(await q.isDisabled("#save"));
  await click("confirm");
  const d = q.waitForEvent("download");
  await click("save");
  const download = await d;
  assert.equal(download.suggestedFilename(), "陈林+A09.zip");
  const zip = await JSZip.loadAsync(await readFile(await download.path()), {
    checkCRC32: true,
  });
  assert.equal(Object.keys(zip.files).length, 5);
  assert.deepEqual(await zip.file("陈林报名表.pdf").async("nodebuffer"), data);
  await click("merge");
  await q
    .locator("#modal input[type=file]")
    .setInputFiles([
      file("证书.pdf"),
      {
        name: "照片.png",
        mimeType: "image/png",
        buffer: await readFile("extension/icons/128.png"),
      },
    ]);
  await q.locator(".queue li").last().getByText("上移").click();
  if(process.env.STORE_SHOTS) {
    await q.locator("#toast").waitFor({state:"hidden"});
    await q.screenshot({path:"store/03.png"});
  }
  const pdfDownload = q.waitForEvent("download");
  await label("下载 PDF");
  const result = await PDFDocument.load(
    await readFile(await (await pdfDownload).path()),
  );
  assert.equal(result.getPageCount(), 2);
  assert.equal(result.getPage(0).getWidth(), 595);
  await label("合并并加入清单");
  await q.waitForSelector("#modal", { state: "hidden" });
  assert.equal(await q.innerText("#count"), "6 / 6 已匹配");
  assert.deepEqual(errors, []);
  console.log("PASS", Object.keys(zip.files));
} finally {
  await c.close();
}
