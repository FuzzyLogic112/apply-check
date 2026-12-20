// Read only user-selected files, in the order shown in the dialog.
export async function mergeFiles(files) {
  if (!files.length) throw Error("请至少选择一个文件");
  if (files.reduce((sum, f) => sum + f.size, 0) > 100 * 1024 * 1024)
    throw Error("合并上限为 100 MB，请减少文件大小");
  const { PDFDocument } = await import("./vendor/pdf-lib.mjs");
  const out = await PDFDocument.create();
  for (const file of files) {
    try {
      const data = await file.arrayBuffer();
      if (/\.pdf$/i.test(file.name)) {
        const src = await PDFDocument.load(data);
        const pages = await out.copyPages(src, src.getPageIndices());
        if (!pages.length) throw Error();
        for (const page of pages) out.addPage(page);
      } else {
        const img = /\.png$/i.test(file.name)
          ? await out.embedPng(data)
          : await out.embedJpg(data);
        const page = out.addPage(
          img.width > img.height ? [842, 595] : [595, 842],
        );
        const scale = Math.min(
          (page.getWidth() - 32) / img.width,
          (page.getHeight() - 32) / img.height,
        );
        const { width, height } = img.scale(scale);
        page.drawImage(img, {
          width,
          height,
          x: (page.getWidth() - width) / 2,
          y: (page.getHeight() - height) / 2,
        });
      }
    } catch {
      throw Error(
        "无法处理 " + file.name + "，请检查文件格式、损坏或加密状态。",
      );
    }
  }
  return new Blob([await out.save()], { type: "application/pdf" });
}
export function saveBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
