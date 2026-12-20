import { fileCheck, parse, expand, guess, safeName } from "./rules.mjs";
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
function button(label, action, cls) {
  const b = el("button", label, cls);
  b.onclick = action;
  return b;
}
const sample = {
  title: "青禾研究院 · 信息技术岗公开招聘",
  demo: true,
  text: "报名时间：以用人单位通知为准。\n请将以下材料打包发送至报名邮箱 jobs@example.org，邮件主题为“岗位编号+姓名+应聘岗位”，压缩包名称为“姓名+岗位编号”，文件大小不超过20MB。\n1.《报名表》请本人签名后扫描为 PDF 格式，文件命名为“姓名报名表”；\n2. 个人简历，PDF 格式；\n3. 身份证正反面放在同一页，PDF 格式；\n4. 毕业证书和学位证书；\n5. 应届毕业生可提供就业推荐表；\n6. 如有相关工作经历，须提供工作经历证明。",
};
let raw,
  info,
  items = [],
  loose = [],
  pending = false,
  chosen = null,
  timer,
  busy = false;
const profile = () =>
  Object.fromEntries(
    ["person", "job", "code", "phone"].map((id) => [id, $(id).value]),
  );
const fileExt = (f) => f?.name.split(".").pop().toLowerCase();
const sizeText = (n) =>
  n >= 1048576 ? (n / 1048576).toFixed(2) + " MB" : Math.ceil(n / 1024) + " KB";
function msg(text) {
  clearTimeout(timer);
  $("toast").textContent = text;
  $("toast").hidden = false;
  timer = setTimeout(() => ($("toast").hidden = true), 4000);
}
function dialog(title, ...children) {
  $("caption").textContent = title;
  $("content").replaceChildren(...children);
  $("modal").showModal();
}
const close = () => $("modal").close();
$("close").onclick = close;
const row = (...cs) => {
  const div = el("div", null, "row");
  div.append(...cs);
  return div;
};
function list(id, values) {
  $(id).replaceChildren(...values.map((v) => el("li", v)));
}
function replaceSafe() {
  return (
    !busy && (!raw || confirm("更换公告会清空当前文件和编辑内容。继续吗？"))
  );
}
function start(n) {
  $("paste").value = "";
  $("content").replaceChildren();
  raw = n;
  info = parse(n.text);
  items = info.items;
  loose = [];
  pending = false;
  chosen = null;
  $("intro").hidden = true;
  $("work").hidden = false;
  $("source").textContent = n.demo
    ? "示例公告 · 虚构数据"
    : n.url
      ? (n.selected ? "选区 · " : "公告 · ") + new URL(n.url).hostname
      : "手动粘贴 · 请核对来源";
  $("title").textContent = n.title || "报名材料核对";
  for (const k in profile()) $(k).value = "";
  $("subject").dataset.template = info.subject;
  $("pack").dataset.template = info.pack || "报名材料";
  for (const k of ["subject", "pack"]) $(k).value = $(k).dataset.template;
  $("email").value =
    info.addresses.length === 1 &&
    info.addresses[0].score === 2 &&
    !/和用人学院邮箱|相应招聘单位电子邮箱/.test(n.text)
      ? info.addresses.find((x) => x.score === 2).value
      : "";
  $("emails").replaceChildren(
    ...info.addresses.map((x) => new Option(x.value, x.value)),
  );
  $("candidates").hidden = !info.addresses.length;
  list(
    "mailSources",
    info.addresses.map((x) => x.context),
  );
  $("channel").textContent = [
    info.officeHours ? "含线下办公时段，请核实最晚办理时间。" : "",
    info.online ? "涉及网上报名，请确认是否需要邮件。" : "",
    info.merge ? "有合并 PDF 要求，请按原文分组。" : "",
    info.addresses.length > 1 ? "发现多个邮箱，核实收件人。" : "",
    info.subjectOptions.length > 1
      ? "公告有不同主题要求，请先核实：" + info.subjectOptions.join(" / ")
      : info.subject
        ? "命名模板可编辑，注意替换未填字段。"
        : "未识别主题格式，请查阅公告。",
  ].join("");
  $("channel").classList.toggle(
    "warn",
    info.subjectOptions.length > 1 || info.addresses.length > 1,
  );
  $("limit").value = info.limit || "";
  $("rename").value = items.some((i) => i.name) ? "rule" : "keep";
  $("override").value = info.date;
  $("timeQuote").textContent =
    info.line || "未提取到明确时间，请在原文中核实。";
  list(
    "notes",
    info.warnings.length
      ? info.warnings
      : ["未提取到具体提示，请逐项对照原公告。"],
  );
  $("confirm").checked = false;
  render();
  scrollTo(0, 0);
}
function intro() {
  if (busy) return;
  $("work").hidden = true;
  $("intro").hidden = false;
  $("back").hidden = !raw;
  $("paste").value = raw?.text || "";
  $("paste").focus();
}
$("new").onclick = intro;
$("back").onclick = () => {
  $("intro").hidden = true;
  $("work").hidden = false;
};
$("parse").onclick = () => {
  const text = $("paste").value.trim();
  if (!text) return msg("请先粘贴公告内容");
  if (replaceSafe()) start({ text });
};
$("demo").onclick = $("preview").onclick = () => {
  if (replaceSafe()) start(sample);
};
$("view").onclick = () =>
  dialog(
    "公告原文",
    el("p", raw.url || raw.title || "粘贴的公告"),
    el("pre", raw.text),
    button("编辑文字并重新识别", () => {
      close();
      intro();
    }),
  );
function invalidate() {
  $("confirm").checked = false;
}
function change() {
  invalidate();
  render();
}
for (const id in profile())
  $(id).oninput = () => {
    for (const k of ["pack", "subject"])
      if ($(k).dataset.template)
        $(k).value = expand($(k).dataset.template, profile());
    change();
  };
for (const k of ["limit", "email", "override", "pack", "subject", "rename"])
  $(k).oninput = () => {
    if (k === "pack" || k === "subject") $(k).dataset.template = "";
    change();
  };
$("confirm").onchange = summary;
$("all").onclick = () => {
  pending = false;
  render();
};
$("pending").onclick = () => {
  pending = true;
  render();
};
const clipboard = async (text) => {
  if (!text.trim()) return msg("请先填写内容");
  try {
    await navigator.clipboard.writeText(text);
    msg("已复制到剪贴板");
  } catch {
    msg("请选中文字手动复制");
  }
};
$("copy").onclick = () => {
  const text = $("subject").value;
  if (
    /姓名|岗位名称|岗位编号|岗位代码|岗位序号|毕业学校|手机号码?|联系方式|应聘岗位|联系电话|身份证号|用人单位|毕业院校|最高学历|所学专业|专业代码|岗位类别|用人学院/.test(
      text,
    ) &&
    !confirm("主题里可能还有占位词，请检查后再发送。仍然复制？")
  )
    return;
  return clipboard(text);
};
$("letter").onclick = () => {
  const p = profile(),
    a = el("textarea");
  a.value =
    "您好！\n\n本人" +
    (p.person || "【姓名】") +
    "，申请" +
    (p.job || "【岗位】") +
    (p.code ? "（" + p.code + "）" : "") +
    "。随信附上报名材料，烦请查收。如需补充材料，请与我联系。\n\n谢谢！\n" +
    (p.person || "【姓名】") +
    (p.phone ? "\n" + p.phone : "");
  dialog(
    "邮件正文",
    a,
    button(
      "复制正文",
      async () => {
        await clipboard(a.value);
        close();
      },
      "primary",
    ),
  );
};
function field(label, value) {
  const l = el("label", label);
  const f = el("input");
  f.value = value || "";
  l.append(f);
  return [l, f];
}
function edit(item) {
  const [label, l] = field("材料名称", item?.label);
  const [formats, f] = field(
    "允许的后缀（英文逗号分隔，留空不限）",
    item?.format,
  );
  const [pattern, p] = field(
    "文件名模板（不含后缀，可用姓名、岗位编号等）",
    item?.name,
  );
  const active = button(
    "保存",
    () => {
      if (!l.value.trim()) return l.focus();
      const data = {
        label: l.value.trim(),
        format: f.value
          .toLowerCase()
          .split(/[,，、\s/]+/)
          .map((x) => x.replace(/^\./, ""))
          .filter(Boolean)
          .join(","),
        name: p.value.trim(),
      };
      if (!item) {
        items.push(data);
        pending = false;
      } else Object.assign(item, data);
      if (data.name) $("rename").value = "rule";
      close();
      change();
    },
    "primary",
  );
  const actions = row(active);
  if (item) {
    actions.append(
      button(item.skip ? "恢复核对" : "不适用", () => {
        item.skip = !item.skip;
        if (item.skip && item.file) {
          loose.push(item.file);
          item.file = null;
        }
        close();
        change();
      }),
    );
    if (item.file)
      actions.append(
        button("移除文件", () => {
          item.file = null;
          close();
          change();
        }),
      );
    actions.append(
      button("删除此项", () => {
        if (item.file) loose.push(item.file);
        items.splice(items.indexOf(item), 1);
        close();
        change();
      }),
    );
  }
  dialog(
    item ? "核对材料" : "添加材料",
    el("p", item?.evidence || "手工补充项，请依据原文核对格式要求。"),
    label,
    formats,
    pattern,
    actions,
  );
}
$("add").onclick = () => edit();
function select(item = null) {
  chosen = item;
  $("files").multiple = !item;
  $("files").value = "";
  $("files").click();
}
$("drop").onclick = () => select();
$("files").onchange = (e) => receive([...e.target.files], chosen);
const checks = new WeakMap();
function receive(files, target = null) {
  $("files").value = "";
  chosen = null;
  if (busy) return;
  const source = raw;
  for (const file of files) {
    checks.set(file, "检查中");
    fileCheck(file).then((error) => {
      checks.set(file, error);
      if (source === raw) render();
    });
  }
  for (const file of files) {
    const dest = target || guess(file, items);
    if (dest && !dest.skip && (!dest.file || target)) dest.file = file;
    else loose.push(file);
  }
  change();
}
const drop = $("drop");
drop.ondragover = (e) => {
  e.preventDefault();
  drop.classList.add("over");
};
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = (e) => {
  e.preventDefault();
  drop.classList.remove("over");
  receive([...e.dataTransfer.files]);
};
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());
function outputName(i) {
  const f = i.file;
  if (!f) return "";
  const mode = $("rename").value;
  const stem =
    mode === "seq"
      ? [
          String(items.filter((x) => !x.skip).indexOf(i) + 1).padStart(2, "0"),
          profile().person,
          i.label,
        ]
          .filter(Boolean)
          .join("-")
      : mode === "rule" && i.name
        ? expand(i.name, profile())
        : "";
  return stem ? safeName(stem) + "." + fileExt(f) : f.name;
}
function problem(i) {
  if (i.skip) return "";
  if (!i.file) return "待添加";
  if (!i.file.size) return "空文件";
  if (i.format && !i.format.split(",").includes(fileExt(i.file)))
    return "格式不符";
  if (checks.get(i.file)) return checks.get(i.file);
  if (
    !/^[^<>:"/\\|?*\u0000-\u001f]+$/.test(outputName(i)) ||
    /^\./.test(outputName(i))
  )
    return "名称无效";
  if (
    i.name &&
    outputName(i) !==
      safeName(expand(i.name, profile())) + "." + fileExt(i.file)
  )
    return "命名不符";
  return "";
}
function render() {
  $("all").classList.toggle("active", !pending);
  $("pending").classList.toggle("active", pending);
  const box = $("list");
  box.replaceChildren();
  const un = $("unmatched");
  un.replaceChildren();
  if (loose.length)
    un.append(
      el("p", "以下文件尚未分配，不会打包。请指定用途或移除。", "warn"),
    );
  loose.forEach((file, n) => {
    const s = el("select");
    s.add(new Option("分配到…", ""));
    items.forEach((i, k) => {
      if (!i.skip && !i.file) s.add(new Option(i.label, String(k)));
    });
    s.onchange = () => {
      if (s.value !== "") {
        items[+s.value].file = file;
        loose.splice(n, 1);
        change();
      }
    };
    const r = el("p");
    r.append(
      el("span", file.name, "grow"),
      s,
      button("移除", () => {
        loose.splice(n, 1);
        change();
      }),
    );
    un.append(r);
  });
  items.forEach((i, k) => {
    const error = problem(i);
    if (pending && !error) return;
    const r = el("div", null, "file"),
      main = el("div", null, "grow");
    const title = button(i.label, () => edit(i), "link");
    title.title = i.evidence || "编辑";
    main.append(title);
    const output = outputName(i);
    main.append(
      el(
        "em",
        [
          i.file
            ? i.file.name + (output !== i.file.name ? " → " + output : "")
            : i.optional
              ? "按个人情况确认"
              : "",
          i.format?.toUpperCase(),
          i.name ? "命名 " + i.name : "",
        ]
          .filter(Boolean)
          .join("  ·  ") || "格式请查原文",
      ),
    );
    r.append(
      el("span", String(k + 1).padStart(2, "0"), "idx"),
      main,
      el(
        "span",
        i.skip ? "已排除" : error || "已匹配",
        "tag " + (i.skip ? "" : error ? "warn" : "good"),
      ),
      button(i.skip ? "恢复" : i.file ? "更换" : "选择文件", () => {
        if (i.skip) {
          i.skip = false;
          change();
        } else select(i);
      }),
    );
    box.append(r);
  });
  if (!box.children.length)
    box.append(
      el(
        "p",
        items.length
          ? "当前没有待处理的清单项。"
          : "未识别材料，请点「添加材料」补充，或重新选取报名段落。",
      ),
    );
  summary();
}
function summary() {
  const date = $("override").value.trim();
  $("date").textContent = date || "请核对原文";
  const timestamp = Date.parse(
    date.replace(" ", "T") + (date.length === 10 ? "T23:59:59" : "") + "+08:00",
  );
  $("timeState").textContent = !isFinite(timestamp)
    ? "待确认"
    : timestamp < Date.now()
      ? "已过期"
      : info.officeHours && date === info.date
        ? "请核实时段"
        : Math.ceil((timestamp - Date.now()) / 86400000) + " 天内";
  const active = items.filter((i) => !i.skip),
    done = active.filter((i) => !problem(i)).length;
  $("count").textContent = done + " / " + active.length + " 已匹配";
  $("progress").style.width = (100 * done) / (active.length || 1) + "%";
  const bytes = active.reduce((v, i) => v + (i.file?.size || 0), 0);
  $("size").textContent =
    "原文件合计 " + sizeText(bytes) + " · 核对后缀、常见文件头与命名";
  const names = active.map((i) => outputName(i).toLowerCase());
  const placeholders =
    /姓名|岗位编号|岗位编码|岗位代码|手机号码?|应聘岗位|联系方式|毕业院校|所学专业|岗位名称|最高学历|身份证号/;
  const err = !active.length
    ? "请添加需要提交的材料"
    : done !== active.length
      ? "还有 " + (active.length - done) + " 项待处理"
      : loose.length
        ? "请先处理未分配文件"
        : new Set(names).size !== names.length
          ? "存在重名文件，请先改名"
          : !safeName($("pack").value.replace(/\.zip$/i, ""))
            ? "请填写压缩包名称"
            : bytes > 150 * 1048576
              ? "超过本机打包上限 150 MB"
              : +$("limit").value < 0
                ? "请核实大小上限"
                : active.some((i) => i.name && placeholders.test(outputName(i)))
                  ? "请补全文件名中的姓名或岗位信息"
                  : placeholders.test($("pack").value)
                    ? "压缩包名仍有未替换字段"
                    : "";
  $("problem").textContent = err;
  $("save").disabled = busy || !!err || !$("confirm").checked;
}
$("save").onclick = async () => {
  if ($("save").disabled) return;
  const zip = new JSZip(),
    name = safeName($("pack").value.replace(/\.zip$/i, "")) + ".zip",
    limit = +$("limit").value;
  for (const i of items) if (!i.skip) zip.file(outputName(i), i.file);
  busy = true;
  summary();
  $("save").textContent = "正在生成…";
  $("work").inert = true;
  try {
    const blob = await zip.generateAsync({
      type: "blob",
      compression: "DEFLATE",
      compressionOptions: { level: 3 },
    });
    if (limit && blob.size > limit * 1048576)
      return msg(
        "压缩后 " + sizeText(blob.size) + "，超过设定上限。请压缩原件后重试。",
      );
    saveBlob(blob, name);
    msg("已生成 " + name + " · " + sizeText(blob.size));
  } catch {
    msg("打包失败，请检查原文件是否仍可读取。");
  } finally {
    busy = false;
    $("work").inert = false;
    $("save").textContent = "生成报名 ZIP ↓";
    summary();
  }
};
const key = location.hash.slice(1);
let n;
if (key && globalThis.chrome?.storage?.session) {
  n = (await chrome.storage.session.get(key))[key];
  await chrome.storage.session.remove(key);
  history.replaceState(null, "", location.pathname);
}
if (n?.text) start(n);
else intro();

import { mergeFiles, saveBlob } from "./merge.mjs";
$("merge").onclick = () => {
  let queue = [];
  const supported = (f) => /\.(pdf|png|jpe?g)$/i.test(f.name);
  const picker = el("input");
  picker.type = "file";
  picker.accept = ".pdf,.png,.jpg,.jpeg";
  picker.multiple = true;
  const table = el("ol", null, "queue");
  const hint = el(
    "p",
    "请按公告顺序排列 PDF、JPG 或 PNG。合并后请检查页码和方向，电子签名、交互表单可能失效。",
  );
  const [label, name] = field(
    "合并文件名（不含 .pdf）",
    expand(info.pdfName || "证明材料", profile()),
  );
  const feedback = el("p", "", "warn");
  const renderQueue = () => {
    table.replaceChildren(
      ...queue.map((f, i) => {
        const li = el("li");
        const move = (delta) => {
          const j = i + delta;
          [queue[i], queue[j]] = [queue[j], queue[i]];
          renderQueue();
        };
        const up = button("上移", () => move(-1)),
          down = button("下移", () => move(1));
        up.disabled = !i;
        down.disabled = i === queue.length - 1;
        li.append(
          el("span", i + 1 + ". " + f.name, "grow"),
          up,
          down,
          button("移除", () => {
            queue.splice(i, 1);
            renderQueue();
          }),
        );
        return li;
      }),
    );
    feedback.textContent = queue.length
      ? "共 " +
        queue.length +
        " 个文件，" +
        sizeText(queue.reduce((n, f) => n + f.size, 0))
      : "先选择文件，或从清单导入。";
  };
  picker.onchange = () => {
    queue.push(...picker.files);
    picker.value = "";
    renderQueue();
  };
  const load = button("导入清单中的 PDF 和图片", () => {
    for (const i of items)
      if (i.file && !i.skip && supported(i.file) && !queue.includes(i.file))
        queue.push(i.file);
    renderQueue();
  });
  const process = async (include) => {
    const base = safeName(name.value.replace(/\.pdf$/i, ""));
    if (!base || /姓名|岗位编号|岗位代码/.test(base)) {
      feedback.textContent = "请填写完整文件名";
      return;
    }
    if (queue.some((f) => !supported(f))) {
      feedback.textContent = "仅支持 PDF、JPG 和 PNG";
      return;
    }
    const dlg = $("modal");
    dlg.inert = true;
    dlg.oncancel = (e) => e.preventDefault();
    feedback.textContent = "正在合并…";
    try {
      const blob = await mergeFiles(queue);
      if (include) {
        const entries = items.filter((i) => queue.includes(i.file));
        for (const i of entries) i.skip = true;
        items.push({
          label: base,
          file: new File([blob], base + ".pdf", { type: blob.type }),
          format: "pdf",
          evidence: "由 " + queue.map((f) => f.name).join("、") + " 合并",
        });
        pending = false;
        change();
        close();
        msg("合并件已加入清单，对应原件已排除，可手动恢复。");
      } else {
        saveBlob(blob, base + ".pdf");
        feedback.textContent =
          "已生成 " + sizeText(blob.size) + "，请打开下载文件复核。";
      }
    } catch (e) {
      feedback.textContent = e.message;
    } finally {
      dlg.inert = false;
      dlg.oncancel = null;
    }
  };
  dialog(
    "按顺序合并 PDF",
    hint,
    picker,
    row(load),
    table,
    label,
    feedback,
    row(
      button("下载 PDF", () => process(false), "primary"),
      button("合并并加入清单", () => process(true)),
    ),
    el(
      "p",
      "加入清单时，将排除从清单导入的原件。直接选择的文件不会自动对应原清单项。",
    ),
  );
  renderQueue();
};
