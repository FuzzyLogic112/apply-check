// Keep source evidence beside each suggestion. No remote requests.
const materials = [
  [
    "报名表",
    /报名(?:登记|信息|审核|申请)?表|应聘申请表|教师申请表|应聘(?:人员)?(?:信息|申请|登记|人员信息采集)表|信息采集表/,
  ],
  ["报名统计表", /报名(?:人员|信息)?(?:统计|汇总)表|情况信息表/],
  ["无犯罪记录证明", /无犯罪记录证明/],
  ["生活照", /生活照/],
  ["荣誉证书", /荣誉证书/],
  ["个人简历", /个人简历|简历表|应聘简历|简历[（(、，；。]/],
  ["身份证", /身份证(?!号|明材料编号)/],
  ["毕业证", /毕业证|学历(?:、?学位)?证|学历证/],
  ["学位证", /学位证|学位证明/],
  ["学历电子备案表", /学历证书电子注册备案表|学历电子备案表|学历备案表/],
  ["学籍验证报告", /学籍在线验证报告|学籍验证报告/],
  ["学历学位认证书", /学历学位认证|国外学历认证|留服认证/],
  ["在读证明", /在读证明|在学证明|学籍证明|应届毕业生证明/],
  ["成绩单", /成绩单/],
  ["就业推荐表", /就业推荐表|毕业生推荐表/],
  ["诚信承诺书", /诚信承诺|报考承诺书|应聘承诺书|本人承诺书/],
  ["工作经历证明", /工作(?:经历|年限|经验)?(?:的)?证明|工作经历佐证/],
  ["社保证明", /社保证明|社保缴(?:纳|费)|社会保险缴费/],
  ["同意报考证明", /同意(?:应聘|报考|报名)的?证明/],
  ["职称证书", /职称证/],
  [
    "资格证书",
    /资格证书|执业证|专业技术资格证|教师资格证|国际中文教师证书|职业资格证/,
  ],
  ["外语证书", /英语等级证书|四六级证书|外语证书/],
  ["证件照", /电子照片|数码照片|电子版照片|免冠照片|证件照/],
  ["其他证明材料", /其他(?:相关)?(?:证明|佐证)材料|岗位要求的其他材料/],
];
const clause = /[^。；;！？]{1,280}/g;
const manual =
  /手写|签名|签字|签章|盖章|公章|正反面|亲笔|贴上|原件|选发|选报|加盖|彩色|同一面|按顺序|拼接|合并|回执|回复邮件/;
function dateInfo(s) {
  const updated = s.search(
    /调整后(?:的)?(?:报名)?截止时间|报名(?:截止)?时间延长至|报名截止时间调整为/,
  );
  if (updated >= 0) s = s.slice(updated);
  const key =
    /调整后(?:的)?(?:报名)?截止时间|报名(?:截止)?时间延长至|报名截止时间调整为|报名有效期至|报名及材料上传时间|网络报名[。:]|报名自公告发布之日|报名时间|报名日期|报名期限|报名时限|报名起止时间|报名截止时间|报名截止日期[：:]|报名截至|报名截止至|报名受理时间|网上报名[：:]|接收简历时间|简历投递时间|投递截止|应聘材料截止时间|即日起至|报名安排|报名时段/g;
  for (const m of s.matchAll(key)) {
    const line = s
      .slice(m.index, m.index + 115)
      .replace(/(20\d\d)[.\/-](\d{1,2})[.\/-](\d{1,2})/g, "$1年$2月$3日")
      .split(
        /[；;]|。(?!\d{4}年|即日|自|应聘人员请于)|查询时间|现场报名时间|现场报名地点|资格初审时间|笔试时间|面试时间|缴费时间/,
      )[0];
    if (/(?:公告|信息)发布时间[:：]?20\d\d年/.test(line)) continue;
    const ds = [
      ...line.matchAll(
        /(?:(20\d\d)年)?(?:(\d{1,2})月)?(\d{1,2})日(?:[（(][^()（）]{1,6}[）)])?(上午|下午|晚上)?(?:(\d{1,2})(?:[:：时点])(\d{1,2})?分?)?/g,
      ),
    ];
    if (!ds.length) continue;
    const a = ds[0],
      b = ds.at(-1);
    if (ds.length === 1 && !/至|止|截|前|结束|以前|到|限/.test(line)) continue;
    let year = Number(b[1] || a[1]);
    const month = Number(b[2] || a[2]);
    if (!year || !(b[2] || a[2])) continue;
    // A range such as “2026年12月30日至1月5日” crosses into the next year.
    if (!b[1] && month < Number(a[2])) {
      const between = line.slice(a.index + a[0].length, b.index);
      if (!/至|到|[-—–~～]/.test(between)) return { date: "", line };
      year++;
    }
    const day = Number(b[3]);
    const minute = Number(b[6] || 0);
    let hour = Number(b[5] || 0);
    if (/下午|晚上/.test(b[4]) && hour < 12) hour += 12;
    if (
      month < 1 || month > 12 ||
      day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate() ||
      hour > 24 || minute > 59 || (hour === 24 && minute !== 0)
    ) return { date: "", line };
    // Daily office hours are not a single timestamp for email applications.
    const officeHours =
      /上午.{1,14}[-至].{1,16}下午|线下报名时间|工作日上午/.test(line);
    const pad = (x) => String(x).padStart(2, "0");
    return {
      date:
        year +
        "-" +
        pad(month) +
        "-" +
        pad(day) +
        (!officeHours && b[5] ? " " + pad(hour) + ":" + pad(minute) : ""),
      line,
      officeHours,
    };
  }
  return { date: "", line: "" };
}
function naming(s, key) {
  const suffix = /^[“"‘「《]?([^,，。；;()（）“”"’」》]{2,70})/;
  for (const m of s.matchAll(key)) {
    const rest = s.slice(m.index + m[0].length, m.index + m[0].length + 115);
    const quoted = rest.match(/^[^。；“]{0,25}[“「"]([^”」"。；]{2,70})[”」"]/);
    const plain = rest
      .replace(
        /^(?:的|填写|备注|如下|统一|均|为|格式|命名|请|须|应(?=为|以|按)|按|写成|以|注明|[：:])+/,
        "",
      )
      .match(suffix);
    const v = (quoted || plain)?.[1] || "";
    if (/姓名|名字|岗位|职位|姓名拼音/.test(v))
      return v.replace(/(?:的格式)?命名$/, "");
  }
  return "";
}
export function parse(text) {
  const normalized = text.slice(0, 60000).normalize("NFKC");
  const s = normalized.replace(/\s+/g, "");
  const mailText = normalized
    .split(/友情链接|网站地图|网站标识码/)[0]
    .replace(/\s*@\s*/g, "@")
    .replace(/\s*\.\s*(?=[a-zA-Z])/g, ".")
    .replace(/\s+/g, " ");
  const { date, line, officeHours } = dateInfo(s);
  const emails = [];
  for (const m of mailText.matchAll(
    /[a-zA-Z0-9_.%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  )) {
    const context = mailText.slice(
      Math.max(0, m.index - 45),
      m.index + m[0].length + 15,
    );
    const score = /监督|举报|投诉|纪检|意见或建议|处长信箱/.test(
      mailText
        .slice(Math.max(0, m.index - 22), m.index)
        .split(/[。;；]/)
        .at(-1),
    )
      ? -1
      : /报名邮箱|发送至|投递至|发送到|报名电子|邮件发送|应聘邮箱|邮箱地址|联系邮箱|发送.*邮箱/.test(
            context,
          )
        ? 2
        : 0;
    emails.push({ value: m[0], context, score });
  }
  emails.sort((a, b) => b.score - a.score);
  const addresses = emails.filter(
    (a, i) => emails.findIndex((b) => a.value === b.value) === i,
  );
  const subjectKey =
    /邮件[“"]?(?:发件主题|主题|标题|名称|名)[”"]?|邮件[及和]附件名称|邮件请以以下格式命名|报名邮件统一命名/g;
  const subjectOptions = [
    ...new Set(
      (s.match(/[^。；;！？]{1,280}/g) || [])
        .map((line) => naming(line, subjectKey))
        .filter((v) => v && !/未注明|需要|处及/.test(v)),
    ),
  ];
  let subject = subjectOptions[0] || "";
  let pack = naming(
    s,
    /(?:压缩包|文件夹)(?:名称|名|标题|命名)|压缩为一个文件夹|附件名称为|压缩包以/g,
  );
  if (
    !pack &&
    /压缩包.{0,8}邮件(?:标题|主题)|压缩包.{0,8}与邮件主题一致/.test(s)
  )
    pack = subject;
  if (/邮件主题同压缩包名/.test(s)) {
    pack = naming(s, /压缩包[,，]?(?:文件)?名称为/g);
    subject = pack;
  }
  if (/未注明|需要|处及/.test(subject)) subject = "";
  if (!subject && /邮件主题处及压缩包文件名称/.test(s)) {
    subject = pack =
      s.match(/邮件主题处及压缩包文件名称.{0,25}?\(如:([^)]{1,65})\)/)?.[1] ||
      "";
  }
  if (!pack && /与邮件主题命名一致的报名材料压缩/.test(s)) pack = subject;
  subject = subject.replace(/^(及附件请注明|主题词格式为:)/, "");
  if (subjectOptions.length > 1) subject = "";
  const pdfName = naming(s, /一个PDF文件[,，]?(?:文件)?名称为/gi);
  const start = s.search(
    /报名方式|报名资料:|报名流程及面试|报名时间|报名材料|报名办法|应聘方式|应聘材料|报名所需|提交材料|报名程序|报名及|报名要求/,
  );
  const region = s
    .slice(Math.max(0, start))
    .split(
      /(?:[三四五六七八九]、|[（(][三四五六七八九][）)])(?:笔试|面试|体检|考试安排|考核方式|考试方式|考察)/,
    )[0];
  const chunks = region.match(clause) || [];
  const items = [];
  for (const [label, re] of materials) {
    const candidates = chunks.filter((x) =>
      re.test(
        label === "毕业证" ? x.replace(/学历证书电子注册备案表/g, "") : x,
      ),
    );
    if (
      label === "证件照" &&
      candidates.every((x) => /粘贴|贴上|简历.{0,8}含|附照片/.test(x))
    )
      continue;
    const evidence =
      candidates.find((x) => /提交|扫描|复印|格式|上传|附件|提供/.test(x)) ||
      candidates[0];
    if (!evidence) continue;
    if (label === "社保证明" && /社保.{0,12}或工作证明/.test(evidence))
      continue;
    if (label === "工作经历证明" && /社保.{0,12}或工作证明/.test(evidence)) {
      items.push({
        label: "社保证明或工作证明",
        evidence,
        order: region.indexOf(evidence),
      });
      continue;
    }
    const optional =
      /选发|选报|如有|若有|境外|国\(境\)外|应届|尚未|在职|或户籍|符合|相应|其他|岗位要求|未取得/.test(
        evidence,
      ) || /其他|认证书|在读证明|同意报考/.test(label);
    const format =
      /word/i.test(evidence) && /报名表/.test(label)
        ? "doc,docx"
        : /pdf/i.test(evidence) && !/jpg|jpeg|png|word/i.test(evidence)
          ? "pdf"
          : "";
    const rule =
      !/一个PDF|压缩包|一个文件夹/i.test(evidence) &&
      evidence.match(/文件(?:名|名称|命名)为[:：]?[“"]([^”"]+)[”"]/);
    items.push({
      label,
      evidence,
      optional,
      format,
      name: rule?.[1] || "",
      order: region.indexOf(evidence),
    });
  }
  const warnings = [
    ...new Set(
      chunks.filter(
        (x) =>
          manual.test(x) ||
          /邮件主题|压缩包|文件大小|不超过\d+[mMkK]|邮件标题|附件名称|合成|命名为|网上报名|报名系统|报名平台/.test(
            x,
          ),
      ),
    ),
  ];
  const limit = s.match(
    /(?:大小|压缩包|总容量|附件|文件)[^。；]{0,20}?(?:不超过|小于|不得超过|控制在)(\d+(?:\.\d+)?)([MK])B?/i,
  );
  return {
    pdfName,
    officeHours,
    subjectOptions,
    items: items.sort((a, b) => a.order - b.order),
    date,
    line,
    addresses,
    subject,
    pack,
    warnings,
    limit: limit
      ? +limit[1] * (limit[2].toLowerCase() === "k" ? 1 / 1024 : 1)
      : 0,
    merge: /拼接|合成.{0,6}PDF|合并.{0,6}PDF|一个PDF|同一[个份]?PDF/i.test(
      region,
    ),
    online: /报名系统|在线报名|网上报名|报名平台/.test(region),
  };
}
export function expand(pattern, data) {
  return pattern.replace(
    /(?:应聘者|应聘人员|本人|考生)?姓名|(?:拟应聘|报考|应聘)?岗位(?:编号|代码|编码|序号)|(?:拟应聘|报考|应聘|招聘)?岗位(?:名称)?(?![一-龥])|手机号码?|手机号|联系方式|联系电话|个人电话/g,
    (k) => {
      const key = /姓名/.test(k)
        ? "person"
        : /编号|代码|编码|序号/.test(k)
          ? "code"
          : /岗位/.test(k)
            ? "job"
            : "phone";
      return data[key]?.trim() || k;
    },
  );
}
export function safeName(s) {
  return s
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/^\.+|[. ]+$/g, "")
    .slice(0, 145);
}
export function guess(file, items) {
  const name = file.name.replace(/\.[^.]+$/, "");
  const matches = items.filter(
    (i) =>
      i.label &&
      (i.label.split("或").some((x) => name.includes(x)) ||
        materials
          .find(([l]) => l === i.label)?.[1]
          .test(
            i.label === "毕业证"
              ? name.replace(/学历证书电子注册备案表/g, "")
              : name,
          )),
  );
  return matches.length === 1 ? matches[0] : null;
}

export async function fileCheck(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  const magic = {
    pdf: [37, 80, 68, 70, 45],
    png: [137, 80, 78, 71, 13, 10, 26, 10],
    jpg: [255, 216, 255],
    jpeg: [255, 216, 255],
    docx: [80, 75, 3, 4],
    xlsx: [80, 75, 3, 4],
    pptx: [80, 75, 3, 4],
  };
  if (!file.size) return "空文件";
  if (!Object.hasOwn(magic, ext)) return "";
  try {
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    return magic[ext].every((b, i) => bytes[i] === b) ? "" : "文件头不符";
  } catch {
    return "无法读取";
  }
}
