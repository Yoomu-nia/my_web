/* =========================================================
   网站内容配置
   ---------------------------------------------------------
   以后想更新网站内容，只需要改这个文件，保存后刷新页面即可。
   注意：每一项后面的逗号、括号不要漏，文字都要用引号包起来。

   ========================================================= */

window.SITE_DATA = {

  /* ---------- 1. 个人信息（显示在「关于我」） ---------- */
  profile: {
    name: "つかさ",
    role: "动漫爱好者 · 网站开发初学者",
    avatar: "assets/avatar.webp",

    // 简介：一段写一个数组元素，会自动分段
    // 段落里可以用这几个符号给文字加效果（成对使用，符号要紧贴文字）：
    //   **加粗**    ==荧光笔高亮==    ~~删除线~~    {{渐变彩字}}    %%遮罩（鼠标移上去才显示）%%
    bio: [
      "萌系动画爱好者，喜欢看一切萌豚番， **MOE 即是正义！**",
      "看动画就是为了==美少女==",
      "%%わたしは ロリコン じゃない！%%"
    ],

    // 基本信息：左边是标签，右边是内容
    facts: [
      { k: "入坑", v: "孤独摇滚 别当欧尼酱了" },
      { k: "喜爱", v: "轻音少女 幸运星" },
      { k: "在看", v: "slow start" }
    ]
  },

  // 填用户名或 UID，留空时隐藏入口。改 Bangumi 后运行 node sync-bangumi.mjs
  accounts: { github: "Yoomu-nia", bangumi: "978084", bilibili: "553319288" },

  /* ---------- 3. 番剧推荐 ---------- */
  // 只是「看过之后想推荐」的清单，不记状态、不打分
  // cover 填封面图路径，图片放进 assets/covers/ 里
  anime: [
    {
      id: "k-on",
      title: "轻音少女",
      original: "けいおん！",
      year: "2009",
      cover: "assets/covers/kon.webp",
      tags: ["日常", "音乐", "校园"],
      oneLine: "放学后茶会"
    },
    {
      id: "saga",
      title: "佐贺偶像是传奇",
      original: "ゾンビランドサガ",
      year: "2018",
      cover: "assets/covers/saga.webp",
      tags: ["原创", "搞笑","偶像","种田"],
      oneLine: "偶像大尸"
    },
    {
      id: "onimai",
      title: "别当欧尼酱了！",
      original: "お兄ちゃんはおしまい！",
      year: "2023",
      cover: "assets/covers/onimai.webp",
      tags: ["萌系", "性转", "日常"],
      oneLine: "“老夫也好想变成女孩子和女孩子贴贴”"
    },
    {
      id: "penguin",
      title: "回转企鹅罐",
      original: "輪るピングドラム",
      year: "2011",
      cover: "assets/covers/penguin.webp",
      tags: ["原创", "超展开", "几原邦彦","生存战略"],
      oneLine: "所以，请为我驻足"
    },
    {
      id: "idolmaster",
      title: "偶像大师",
      original: "THE IDOLM@STER",
      year: "2011",
      cover: "assets/covers/idolmaster.webp",
      tags: ["偶像", "音乐","A-1 Pictures","励志"],
      oneLine: "偶像番最高的山，最长的河"
    },
    {
      id: "u149",
      title: "偶像大师 灰姑娘女孩 U149",
      original: "アイドルマスター シンデレラガールズ U149",
      year: "2023",
      cover: "assets/covers/u149.webp",
      tags: ["偶像", "loli","冈本学","可爱い"],
      oneLine: "____是可以成为我母亲的女性"
    }
  ],

  /* ---------- 4. 简评 ---------- */
  // 独立文章，可选 cover 和 rating。不填评分就不显示星级。
  //
  // rating 用 10 分制（0~10），显示成 5 颗星：
  //   10 分 = 5 颗，9 分 = 4.5 颗，8 分 = 4 颗，7.5 分 = 4 颗（四舍五入到半颗）
  //
  // 正文有两种放法，可以混着用：
  //   A. 短文章 → 直接写在本文件里：content: ["第一段", "第二段"]
  //   B. 长文章 → 每篇单独一个文件：posts/文章id.js，里面写
  //        window.POSTS.文章id = `……正文……`;
  //      然后在下面这条索引里写 file: "posts/文章id.js"
  //      （不写 file 的话，默认就去找 posts/文章id.js）
  //      模板见 posts/_template.js，复制一份改名就能用。
  //      长文用 B 的话，记得写一句 summary，列表卡片显示它。
  //
  // 正文里可以用的写法（详情页会解析，列表里的摘要会自动去掉这些符号）：
  //   [文字](https://example.com)       → 链接，新标签页打开
  //   ![图注](https://example.com/a.jpg) → 图片
  //        单独写成一段时显示成整块大图 + 下方图注；
  //        夹在文字中间时显示成行内小图。
  //        地址可以是图床链接，也可以直接写本站路径，比如 assets/covers/kon.webp
  //        地址里不要有空格或括号，否则解析会断
  //        （图床要能 https 访问，否则站点上了 https 后会被浏览器拦掉）
  //   **文字**                          → 加粗
  //   ## 小标题                          → 只对单独占一行的段落生效（长文用）
  reviews: [
          {
            id: "nhk",
            cover: "assets/illust/misaki.webp",
            title: "从天使到人——《欢迎加入NHK》中原岬浅析",
            date: "2026-12-12",
            tags: ["脱宅","中原岬","NEET"],
            summary: "小岬可爱捏",
            file: "posts/nhk.js"
          }

  ]
};
