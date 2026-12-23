"""未定事件簿解析规则的离线自检：python themis/selftest.py

用 fixtures/ 里的真实抓取结果（资讯栏 50 条 + 公告栏 45 条，2026-09-25 抓，含正文）
断言 parse.py 的每条规则。不联网、不写数据文件（**会读**数据文件逐字比对既有条目）。

重点盯四件事，前三件错了会在下一轮静默插重复条目或改坏日期：
- **标题**：它是去重主键（keys.event_key），得与数据文件里的既有条目对得上。
- **类型**：不在主键里（活动类的身份是标题 + 开始日期），判错不插重复但会一直显示错。
- **日期口径**：终点 `04:00`（未定的游戏日边界）减一天，起点不减；
  `00:00` / `23:59`（中秋、教师节）两个端点都照抄。
- **标签**：不进主键，但会随条目写进数据文件，所以逐条与手工数据交叉验证（test_tags）。
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from common import keys, yaml_io  # noqa: E402
from themis import parse, pipeline, rules  # noqa: E402

FIXTURES = Path(__file__).parent / "fixtures"
GAME = rules.GAME

_FAILS: list[str] = []
_CHECKS = 0


def load(name: str):
    with open(FIXTURES / f"{name}.json", encoding="utf-8") as f:
        return json.load(f)


def check(label: str, got, want):
    global _CHECKS
    _CHECKS += 1
    if got != want:
        _FAILS.append(f"{label}\n      实际 {got!r}\n      期望 {want!r}")


NEWS = load("tea_news")                 # 资讯栏 50 条（含正文，2026-09-25 11:00 的快照）
VERSION_POSTS = load("tea_version_posts")   # 公告栏 45 条（只有标题与发布时间）
# 快照之后才出现的四篇，单独放：夹具保持「同一时刻的窗口」
#   - 商城上架（主题是往期复刻，内容是礼包）→ 第三关丢
#   - 语音电话（莫弈生日）→ 语音电话判据丢（2026-10-02 裁定）
#   - 服饰/家装上新折扣（专属甜心）→ 标题名单丢（2026-10-26 裁定）
#   - 常驻功能上线（恋念集思）→ 标题名单丢（2026-11-04 裁定）
SHOP = load("tea_shop_reprint")
VOICE = load("tea_voice_call")
SWEET = load("tea_sweet_shop")
FEATURE = load("tea_feature_intro")
# 生日预告：卡池与活动写在同一篇里（2026-11-27 起自动拆出卡池）
BIRTHDAY_MOYI = load("tea_birthday_preview_moyi")
BIRTHDAY_XIA = load("tea_birthday_preview")
BODY = {str(p["post_id"]): p["text"] for p in NEWS}
POST = {p["subject"]: p for p in NEWS}


def body_of(post_id):
    """collect 的注入口：只从 fixtures 取正文，不联网。"""
    return BODY.get(str(post_id), ""), []


# ─── 第一道闸：标题负向名单 ───────────────────────────────

def test_title_skip():
    kept = parse.find_news(NEWS)
    dropped = [p for p in NEWS if p not in kept]
    check("过闸条数", len(kept), 31)
    check("拦下条数", len(dropped), 19)

    # 名单里唯一「带完整时段仍要排除」的一类：累充。第二道闸拦不住它（有日期），
    # 只能靠名单 —— 所以这条同时断言「它确实有完整时段」，否则这条断言会失真。
    lc = "岁悦同欢·莫弈篇丨限时累充活动预告 累计充值得丰厚奖励"
    check("限时累充有完整时段（所以必须靠名单挡）",
          parse.parse_period(POST[lc]["text"]), ("2026-09-20", "2026-09-29"))
    check("限时累充被名单挡下", [p["subject"] for p in kept].count(lc), 0)

    # 服饰/家装上新折扣：主题与子标题都不叫「商城上新」（写的是「上线」），但正文
    # 只有商城-外观商店上架与折扣——同属纯商城内容，按「限时折扣」挡。同样有完整
    # 时段，第二道闸拦不住，所以也要断言这一点。
    check("服饰上新折扣有完整时段（所以必须靠名单挡）",
          parse.parse_period(SWEET["text"]), ("2026-10-27", "2026-11-05"))
    check("服饰上新折扣被名单挡下", parse.find_news([SWEET]), [])

    # 常驻功能上线：正文里唯一的完整时段属于同篇顺带提到的「纷彩心意」福利活动
    # （已单独录入），第二道闸会把功能名配上别人的日期，所以靠标题的「全新功能丨」挡。
    check("功能上线有完整时段（所以必须靠名单挡）",
          parse.parse_period(FEATURE["text"]), ("2026-11-05", "2026-11-11"))
    check("功能上线被名单挡下", parse.find_news([FEATURE]), [])

    # 节日福利帖**不**在名单里（`快乐丨` 没进名单）：中秋/教师节都带游戏内登录奖励
    check("中秋快乐过闸", "中秋快乐丨佳节长相伴，今宵共团圆" in [p["subject"] for p in kept], True)
    check("教师节快乐过闸", "教师节快乐丨春风化雨，桃李芬芳" in [p["subject"] for p in kept], True)

    # 抽查几条各类非游戏内内容
    for s in ("未定事件簿OST11：暗涌无终丨谜影重重，何人生还？",
              "捐赠证书丨「绘景溯时」公益金额公示",
              "《未定事件簿》×TOPTOY「甜心奇遇」解压键帽盲盒贩售开启",
              "插画分享丨夜阑梦隐，晨光可期"):
        check(f"名单命中 {s[:14]}", s in [p["subject"] for p in kept], False)


# ─── 时间口径 ────────────────────────────────────────────

# (标题前缀, 起, 止)。全部来自正文里的 ▶活动时间
PERIODS = [
    ("中秋快乐", "2026-09-25", "2026-09-27"),          # 00:00 ~ 23:59 两端都照抄
    ("教师节快乐", "2026-09-10", "2026-09-12"),        # 同上，且没有「▶活动时间」字样
    ("邮轮之旅前音", "2026-09-24", "2026-10-17"),       # 终点 04:00 → 减一天
    ("轮替女神之影更新", "2026-09-18", "2026-10-02"),   # 终点 11:00 → 照抄
    ("往期复刻丨「心有所欲」", "2026-09-15", "2026-09-19"),
    ("全新绮思", "2026-09-10", "2026-10-14"),
    ("星航寻梦", "2026-09-10", "2026-09-16"),
    ("爱的未定式·夏彦篇", "2026-09-03", "2026-09-09"),
    ("往期复刻丨「濯影拾辉」", "2026-08-27", "2026-08-31"),
    ("青葱寄愿", "2026-08-27", "2026-09-05"),
    ("NXX特别调查", "2026-08-27", "2026-09-15"),
]


def test_period():
    for prefix, start, end in PERIODS:
        p = next(p for s, p in POST.items() if s.startswith(prefix))
        check(f"日期 {prefix[:14]}", parse.parse_period(p["text"]), (start, end))

    # 起点写成「更新后」：日期部分照抄（本窗口内只有 NXX 预告帖这么写，且它没有终点）
    check("更新后-起点照抄",
          parse.parse_period("▶活动时间：2026年9月30日更新后-10月18日04:00"),
          ("2026-09-30", "2026-10-17"))

    # `至` 不做分隔符：实测 95 篇里 3 次命中全是假阳性，故只认 - – —
    check("不以 至 为分隔符",
          parse.parse_period("将于 1月6日10:30 左右进行更新"), (None, None))
    check("不以 至 为分隔符（摆放至）",
          parse.parse_period("拖动拼图碎片摆放至正确的位置"), (None, None))

    # 终点省略年份、月份回绕 → 跨年
    check("跨年补年份",
          parse.parse_period("活动时间：2026年12月30日11:00-1月5日04:00"),
          ("2026-12-30", "2027-01-04"))


# ─── 分类 ────────────────────────────────────────────────

# (标题, 期望类型)。None = 丢弃
CLASSIFY = [
    # 卡池：信号在主题里的（轮替返场）与在子标题里的（活动女神之影开启）
    ("轮替女神之影更新丨夏彦SSR【夏花永隽】限时返场", "卡池"),
    ("轮替女神之影丨莫弈SSR【莫负良辰】限时返场", "卡池"),
    ("换日线丨活动女神之影开启 夏彦SSR【换日线】概率提升", "卡池"),
    # 复刻二分：女神之影 → 卡池；活动系列 / 礼包 / 商城上架 → 丢弃
    ("往期复刻丨「NXX-冰原上的审判」活动女神之影限时复刻", "卡池"),
    # 复刻的卡池信号只在正文里（子标题是「莫弈生日系列限时复刻」）—— 正文通篇女神之影
    ("往期复刻丨莫弈生日系列限时复刻", "卡池"),
    ("往期复刻丨「NXX-冰原上的审判」活动系列限时复刻", None),
    ("往期复刻丨「濯影拾辉」活动限时复刻", "常规活动"),
    ("往期复刻丨「心有所欲」活动限时复刻", "常规活动"),
    # 大月卡 / 登录福利 / 常规活动
    ("全新绮思丨「秋颂绮思」正式上线，解锁绮思获得丰厚奖励", "大月卡"),
    ("邮轮之旅前音丨限时签到预告 累签可得【女神之泪·限时】×10", "登录福利"),
    ("青葱寄愿丨限时活动开启 签到领取甜心家装图纸及【女神之泪】", "常规活动"),
    # 节日福利：主题以「快乐」结尾 + 正文说登录领邮件（不建节日名单）
    ("中秋快乐丨佳节长相伴，今宵共团圆", "登录福利"),
    ("教师节快乐丨春风化雨，桃李芬芳", "登录福利"),
    # 复合标签 → 版本大活动（标签在正文里）
    ("NXX-非常假日丨全新活动玩法，共度荒岛时光", "版本大活动"),
    ("NXX-非常假日丨活动限定陆景和SSR思绪【我心遥遥】", "版本大活动"),
]


def test_classify():
    for subject, want in CLASSIFY:
        p = POST.get(subject)
        check(f"分类 {subject[:16]}", parse.classify(subject, p["text"] if p else ""), want)

    # 商城上架：`往期复刻丨往期绮思限定甜心服饰常驻上架短笺兑换所`（9/30~10/17）
    # 主题是往期复刻、所以躲过了 `商城上新` 那道标题名单；正文通篇礼包上架与兑换所，
    # 没有玩法。它有完整时段 ⇒ 第二道闸拦不住，只能靠子标题的 `上架` 判据。
    check("商城上架帖丢弃", parse.classify(SHOP["subject"], SHOP["text"]), None)
    check("商城上架帖有完整时段（所以必须靠判据挡）",
          parse.parse_period(SHOP["text"]), ("2026-09-30", "2026-10-17"))

    # 语音电话：`岁悦同欢丨莫弈生日专属语音电话`（9/26~10/3）。登录即领一通电话，
    # 游戏里没有可参与的内容 ⇒ 不录（2026-10-02 裁定）。同样有完整时段，第二道闸拦不住。
    check("语音电话帖丢弃", parse.classify(VOICE["subject"], VOICE["text"]), None)
    check("语音电话帖有完整时段（所以必须靠判据挡）",
          parse.parse_period(VOICE["text"]), ("2026-09-26", "2026-10-03"))
    # 同类的七夕帖（8/19~8/21，已从数据文件里删掉）：判据只看标题，**不必取正文**
    # —— 它主题也以「快乐」结尾，但语音电话这一票否决排在节日福利归类之前。
    check("七夕语音电话帖丢弃（不取正文也能判）",
          parse.classify("七夕快乐丨登录接收来自他的特别语音电话", ""), None)

    # 标签判据本身：`◯◯主题活动「◯◯」` 命中，`限时活动「◯◯」` / `◯◯生日活动「◯◯」` 不命中
    check("复合标签命中", parse.big_event_label(
        "✨9月30日更新后，海岛主题活动「NXX-非常假日」正式上线！"), "NXX-非常假日")
    check("限时活动不算版本大活动", parse.big_event_label(
        "「心跳低喃时」限时活动即将开启"), None)
    check("生日活动不算版本大活动", parse.big_event_label(
        "莫弈生日活动「岁悦同欢·莫弈篇」即将开启"), None)


# ─── 标题 ────────────────────────────────────────────────

TITLES = [
    # 与数据文件逐字一致的四类
    ("换日线丨活动女神之影开启 夏彦SSR【换日线】概率提升", "卡池", "夏彦SSR【换日线】"),
    ("全新绮思丨「秋颂绮思」正式上线，解锁绮思获得丰厚奖励", "大月卡", "「秋颂绮思」"),
    ("爱的未定式·夏彦篇丨限时活动预告 全新动态Q版邀请函限时上架", "常规活动",
     "「爱的未定式·夏彦篇」"),
    ("青葱寄愿丨限时活动开启 签到领取甜心家装图纸及【女神之泪】", "常规活动", "「青葱寄愿」"),
    # 复刻 / 返场：统一收成「活动名 + 限时复刻」，后缀接在引号外面，官方套话先收掉（裁定 32）
    ("往期复刻丨「濯影拾辉」活动限时复刻", "常规活动", "「濯影拾辉」限时复刻"),
    ("往期复刻丨「心有所欲」活动限时复刻", "常规活动", "「心有所欲」限时复刻"),
    ("往期复刻丨「NXX-冰原上的审判」活动女神之影限时复刻", "卡池",
     "「NXX-冰原上的审判」限时复刻"),
    # 轮替返场也走复刻分支，所以不会取成「轮替女神之影更新」那个栏目名
    ("轮替女神之影更新丨夏彦SSR【夏花永隽】限时返场", "卡池", "夏彦SSR【夏花永隽】限时复刻"),
    # 子标题里既无「…」也无套话：收不出活动名，直接接后缀
    ("往期复刻丨莫弈生日系列限时复刻", "卡池", "莫弈生日系列限时复刻"),
    # 靠主题兜底的：子标题里没有「…」
    ("中秋快乐丨佳节长相伴，今宵共团圆", "登录福利", "「中秋快乐」"),
    # 同一期活动的两篇帖子（§4.2 的区分后缀）：子标题含 `生日拼图` 的加后缀，
    # 生日活动本体那篇不加 —— 后缀是逐例名单，不命中的照旧只用主题
    ("岁悦同欢·莫弈篇丨生日拼图限时活动预告", "常规活动", "「岁悦同欢·莫弈篇」生日拼图"),
    ("岁悦同欢·莫弈篇丨免费获取多重生日限定福利", "常规活动", "「岁悦同欢·莫弈篇」"),
]


def test_is_reprint():
    # 两个复刻栏目 + 子标题里的 `限时返场`
    check("往期复刻栏目", parse.is_reprint("往期复刻", "「心有所欲」活动限时复刻"), True)
    check("轮替栏目", parse.is_reprint("轮替女神之影", "莫弈SSR【莫负良辰】限时返场"), True)
    # ⚠️ `限时返场` 这一支目前没有单独的样本：窗口内两篇带它的帖子，栏目也已经命中。
    # 留着是因为它才是「返场」的字面信号（栏目改叫别的名字时还得靠它）。
    # 首开帖一律不算：栏目就是活动名，子标题里没有复刻 / 返场字样
    for topic, sub in (("青葱寄愿", "限时活动开启 签到领取甜心家装图纸及【女神之泪】"),
                       ("岁悦同欢·莫弈篇", "免费获取多重生日限定福利"),
                       ("星航寻梦", "限时活动预告 左然MR【幻航】开放获取"),
                       ("换日线", "活动女神之影开启 夏彦SSR【换日线】概率提升")):
        check(f"首开不算复刻 {topic[:8]}", parse.is_reprint(topic, sub), False)


def test_titles():
    for subject, etype, want in TITLES:
        check(f"标题 {subject[:16]}", parse.title_of(subject, "", etype), want)


# ─── 标签 ────────────────────────────────────────────────

# (标题, 期望标签)。正文取自 fixtures 里的真实帖子
TAGS = [
    # 标题命中就不看正文：轮替返场帖的正文把整个轮替池列了一遍
    # （正文里 夏彦/左然/莫弈/陆景和 与 SR 都有，只有标题才指向当期那一个）
    ("轮替女神之影丨莫弈SSR【莫负良辰】限时返场", ["莫弈", "SSR"]),
    ("轮替女神之影更新丨夏彦SSR【夏花永隽】限时返场", ["夏彦", "SSR"]),
    # 活动名在标题里、名字与稀有度拖在子标题（`… 左然MR【幻航】开放获取`）
    ("星航寻梦丨限时活动预告 左然MR【幻航】开放获取", ["左然", "MR"]),
    ("爱的未定式·夏彦篇丨限时活动预告 全新动态Q版邀请函限时上架", ["夏彦"]),
    # 标题认不出 → 退到正文：复刻帖标题只有活动名，左然 MR 只在正文里
    ("往期复刻丨「濯影拾辉」活动限时复刻", ["左然", "MR"]),
    ("往期复刻丨「NXX-冰原上的审判」活动女神之影限时复刻",
     ["夏彦", "左然", "莫弈", "陆景和", "SSR"]),
    # 标题里有名字，正文里的 SSR 就不算 —— 手工数据里 `「爱的未定式·夏彦篇」`
    # 正文写着 SSR（description 就是它）而 tags 只有 `夏彦`，所以标题命中即整条不看正文
    ("往期复刻丨莫弈生日系列限时复刻", ["莫弈"]),
    # 两个来源都认不出 → 没有标签
    ("青葱寄愿丨限时活动开启 签到领取甜心家装图纸及【女神之泪】", []),
    ("NXX特别调查丨限时活动预告 全新拼图【春知】开放获取", []),
]


def test_tags():
    for subject, want in TAGS:
        p = POST[subject]
        check(f"标签 {subject[:16]}", parse.detect_tags(subject, p["text"]), want)

    # 合成的边界：多人按官方顺序（与输入顺序无关）、稀有度排在名字后、联动
    check("多人按官方顺序",
          parse.detect_tags("陆景和 莫弈 夏彦 左然", ""),
          ["夏彦", "左然", "莫弈", "陆景和"])
    check("SR 不误命中 SSR", parse.detect_tags("左然SSR【幻航】", ""), ["左然", "SSR"])
    check("联动", parse.detect_tags("阿加莎联动活动「何人生还」", ""), ["联动"])
    check("正文兜底也认不出就不给标签", parse.detect_tags("青葱寄愿", "签到领图纸"), [])

    # 同一活动多篇帖子合成一条时，标签取并集（「逍遥游」四张 MR 卡各一篇）
    check("合并标签按官方顺序去重",
          parse.merge_tags(["陆景和", "MR"], ["莫弈", "MR"], ["左然", "MR"], ["夏彦", "MR"]),
          ["夏彦", "左然", "莫弈", "陆景和", "MR"])
    check("合并标签去重", parse.merge_tags(["陆景和"], ["陆景和", "MR"], None),
          ["陆景和", "MR"])
    four = [{"title": "「逍遥游」", "type": "常规活动", "start_date": "2026-12-24",
             "end_date": "2026-12-30", "tags": [h, "MR"]}
            for h in ("陆景和", "莫弈", "左然", "夏彦")]
    check("同活动多篇合成一条并合并标签",
          [(e["title"], e.get("tags")) for e in pipeline._merge(four)],
          [("「逍遥游」", ["夏彦", "左然", "莫弈", "陆景和", "MR"])])

    # 与手工数据交叉验证：标题能对上的条目，标签集合必须相同（手工缺 tags = 无标签）。
    # ⚠️ 只比集合不比顺序：手工的 3 条旧条目是「稀有度在前」的旧惯例（`['MR','左然']`），
    # 与最新的 3 条（名字在前）不一致。顺序一律名字在前 —— 与卡池标题
    # （`左然MR【幻航】`）的写法一致，由上面的 TAGS 表断言。
    existing = yaml_io.load_events(GAME)
    by_title: dict = {}
    for e in existing:
        by_title.setdefault(e["title"], e)
    evs = pipeline.collect(NEWS, VERSION_POSTS, body_of)
    # 判据是**存在性**不是条数：数据文件每落盘一轮就多几条，把「对上了几条」写成期望值
    # 等于把某一轮的快照钉进自检（落盘一次就得改一遍数字）。这里问「有没有对不上的」
    check("候选标题都能在数据文件里找到",
          [e["title"] for e in evs if e["title"] not in by_title], [])
    for e in evs:
        m = by_title.get(e["title"])
        if not m:
            continue
        check(f"标签与手工一致 {e['title'][:14]}",
              sorted(e["tags"]), sorted(m.get("tags") or []))


# ─── 公告栏：版本停服公告 ─────────────────────────────────

def test_version_notes():
    notes = parse.parse_version_notes(VERSION_POSTS)
    check("停服公告条数", len(notes), 5)
    check("版本序列", [n["version"] for n in notes], ["6.0", "5.9", "5.8", "5.7", "5.6"])
    check("开服日", [n["date"] for n in notes],
          ["2026-08-20", "2026-07-09", "2026-04-30", "2026-03-19", "2026-02-10"])
    # 只发最新那一版：窗口里躺着 5 份，全发等于回填 4 个历史版本（裁定 14）
    evs = pipeline._version_events(VERSION_POSTS)
    check("只发最新版本", [(e["title"], e["start_date"]) for e in evs],
          [("《未定事件簿》6.0 版本停服更新", "2026-08-20")])

    # 标题里的日期没有年份，年份取自发布日；跨年（12 月发 1 月的公告）要 +1 年
    jan = parse.parse_version_notes([
        {"subject": "7.0版本更新丨1月8日08:00停服更新公告", "post_id": "x",
         "created_at": 1798675200},   # 2026-12-31
    ])
    check("跨年公告补年份", jan[0]["date"], "2027-01-08")

    # 日常更新公告 / 内容清单不是停服公告，不进版本条目
    check("日常更新公告不入选", parse.parse_version_notes([
        {"subject": "《未定事件簿》9月17日游戏日常更新公告", "post_id": "y",
         "created_at": 0}]), [])


# ─── 端到端：collect（离线，fixtures 的 50 + 45 条）───────────

# 落盘候选全表。顺序 = 版本更新在前，其余按发布时间倒序（fixtures 的顺序）
EXPECTED = [
    ("《未定事件簿》6.0 版本停服更新", "版本更新", "2026-08-20", "2026-08-20"),
    ("「中秋快乐」", "登录福利", "2026-09-25", "2026-09-27"),
    ("「邮轮之旅前音」", "登录福利", "2026-09-24", "2026-10-17"),
    ("夏彦SSR【夏花永隽】限时复刻", "卡池", "2026-09-18", "2026-10-02"),
    ("「岁悦同欢·莫弈篇」", "常规活动", "2026-09-20", "2026-09-29"),
    # 同一篇生日预告里内嵌的卡池段（2026-11-27 起自动拆出）
    ("莫弈SSR【挚礼】", "卡池", "2026-09-20", "2026-09-29"),
    # 生日系列复刻：正文通篇女神之影（两段不同时段的卡池），子标题没有任何卡池字样
    ("莫弈生日系列限时复刻", "卡池", "2026-09-17", "2026-09-19"),   # 收不出活动名，后缀照接
    # 生日拼图：主题兜底 + 子标题里的区分后缀（§4.2），与手工那条逐字相同
    ("「岁悦同欢·莫弈篇」生日拼图", "常规活动", "2026-09-17", "2026-09-24"),
    ("「心有所欲」限时复刻", "常规活动", "2026-09-15", "2026-09-19"),
    ("「教师节快乐」", "登录福利", "2026-09-10", "2026-09-12"),
    ("「秋颂绮思」", "大月卡", "2026-09-10", "2026-10-14"),
    ("「星航寻梦」", "常规活动", "2026-09-10", "2026-09-16"),
    ("莫弈SSR【莫负良辰】限时复刻", "卡池", "2026-09-04", "2026-09-18"),
    ("「爱的未定式·夏彦篇」", "常规活动", "2026-09-03", "2026-09-09"),
    ("夏彦SSR【换日线】", "卡池", "2026-09-03", "2026-09-09"),
    ("「NXX-冰原上的审判」限时复刻", "卡池", "2026-08-27", "2026-09-05"),
    ("「濯影拾辉」限时复刻", "常规活动", "2026-08-27", "2026-08-31"),
    ("「青葱寄愿」", "常规活动", "2026-08-27", "2026-09-05"),
    ("「NXX特别调查」", "常规活动", "2026-08-27", "2026-09-15"),
]


def test_collect():
    evs = pipeline.collect(NEWS, VERSION_POSTS, body_of)
    got = [(e["title"], e["type"], e["start_date"], e["end_date"]) for e in evs]
    check("候选条数", len(got), 19)
    check("候选全表", got, EXPECTED)

    # 去重：三篇「岁悦同欢·莫弈篇」合出两条（生日拼图 9/17、生日活动 9/20，两条名字
    # 已由后缀区分），两篇「爱的未定式·夏彦篇」合出一条
    titles = [t for t, *_ in got]
    check("岁悦同欢合出两条", len([t for t in titles if "岁悦同欢" in t]), 2)

    # 漏斗记账：候选 / 丢弃 / 排除各自有据（日志与 dry-run 都靠 DECISIONS）
    v = [d["verdict"] for d in pipeline.DECISIONS]
    check("判定表条数", len(v), 32)   # 31 篇帖子 + 1 条内嵌卡池
    check("判定表覆盖过闸条数",
          len({d["subject"] for d in pipeline.DECISIONS}), 31)
    check("候选 + 丢弃 + 排除 覆盖过闸条数",
          len({d["subject"] for d in pipeline.DECISIONS
               if d["verdict"] in ("候选", "丢弃", "排除")}), 31)
    # 20 条候选 note（19 篇帖子 + 1 条内嵌卡池），其中 1 组被 _merge 并成 1 条（→ 19 条）
    check("候选条数", v.count("候选"), 20)
    # 日志的「跳过（日期不完整）」只报「丢弃」那一类。判据主动排除的（语音电话 / 礼包复刻）
    # 必须落在「排除」上，否则会混进日期缺口栏——另三端从不报判据主动排除的东西
    check("排除的 why 必是那两条判据",
          [d["why"] for d in pipeline.DECISIONS
           if d["verdict"] == "排除" and "不上日历" not in d["why"]], [])
    check("丢弃里没有判据排除的",
          [d["why"] for d in pipeline.DECISIONS
           if d["verdict"] == "丢弃" and "不上日历" in d["why"]], [])

    # 没有完整时段的一律不落盘 —— NXX-非常假日 这一期在窗口内没有任何带结束日的帖子
    check("无时段不落盘", [t for t, *_ in got if "非常假日" in t], [])


# ─── 预筛：已录入的帖子不取正文 ───────────────────────────

def test_pre_screen():
    # 「已录入」靠帖子 id 认（RULES §4.3）：两种来源都要认得出。这两条用手写条目测，
    # 不读数据文件 —— 读文件就是拿某一轮的快照当期望值（落盘一次要改一遍数字）
    check("认 post_id 字段", keys.post_id_of({"post_id": 77934380}), "77934380")
    check("认 source_url 里的 id",
          keys.post_id_of({"source_url": "https://www.miyoushe.com/wd/article/77934380"}),
          "77934380")
    check("两样都没有就不认", keys.post_id_of({"title": "「青葱寄愿」"}), None)

    existing = yaml_io.load_events(GAME)
    recorded = {pid for e in existing if (pid := keys.post_id_of(e))}
    pid_of_subject = {p["subject"]: str(p["post_id"]) for p in NEWS}

    fetched = []

    def recording_body_of(post_id):
        fetched.append(str(post_id))
        return body_of(post_id)

    evs = pipeline.collect(NEWS, VERSION_POSTS, recording_body_of, existing)
    skipped = [d for d in pipeline.DECISIONS if d["verdict"] == "跳过"]
    # 判据一律是**性质**（每一篇都…）与**关系**（两边加起来等于…），不写「跳过几篇 /
    # 抓几篇」这类绝对值：那几个数由数据文件决定，每落盘一轮就变（2026-09-25 落盘前是
    # 2 篇 / 29 篇，落盘后 9 篇 / 22 篇 —— 判据没动，数字自己会跑）
    check("跳过的每一篇都是已录入的",
          [d["subject"] for d in skipped
           if pid_of_subject.get(d["subject"]) not in recorded], [])
    check("跳过原因", {d["why"] for d in skipped}, {"已录入"})
    check("已录入的帖子不再取正文", [p for p in fetched if p in recorded], [])
    check("跳过 + 取正文 == 过闸条数", len(skipped) + len(fetched), 31)
    # 预筛省的**不只是请求** —— 已录入那条若只有一篇帖子，它的候选就不再产出
    # （`夏彦SSR【换日线】` 就是：它已经录过了，`apply_events` 本来也会跳过，
    #  所以**落盘结果不变**）
    check("少的正是已录入那条",
          "夏彦SSR【换日线】" not in [e["title"] for e in evs], True)

    # 代价说清楚：那篇帖子若**唯一**对应这条活动，它的候选就不再产出 —— 与
    # apply_events 的「已存在就跳过」等价（条目已经在数据文件里了）
    for pid in ("77934380", "77910710"):
        check(f"已录入帖唯一对应的候选不再产出 {pid}",
              pipeline.collect([p for p in NEWS if str(p["post_id"]) == pid], [],
                               body_of, existing), [])
    check("同活动另一篇帖子照旧产出",
          [e["title"] for e in pipeline.collect(
              [p for p in NEWS if str(p["post_id"]) == "77933880"], [], body_of, existing)],
          ["「爱的未定式·夏彦篇」"])


# ─── 身份（主键）：未定卡池带日期、日期兜底取精确口径 ────────

def test_identity():
    card = {"type": "卡池", "title": "夏彦SSR【换日线】", "start_date": "2026-09-03",
            "end_date": "2026-09-09"}
    check("未定卡池主键带日期", keys.event_key(card, GAME),
          ("卡池", "夏彦SSR【换日线】", "2026-09-03"))
    # 另三端不受影响：不给 game 时卡池主键照旧不含日期
    check("三端卡池主键不变", keys.event_key(card), ("卡池", "夏彦SSR【换日线】"))

    # 返场：同一思绪两期，标题逐字相同 → 靠日期区分（不清日期就会静默丢掉新一期）
    rep = {**card, "start_date": "2026-09-18", "end_date": "2026-10-02"}
    check("返场另一期不算重复", keys.find_duplicate(rep, [card], GAME), None)
    check("同其一期能认出", keys.find_duplicate({**card}, [card], GAME)["start_date"],
          "2026-09-03")

    # 日期兜底的**日期**那一支按端点分（keys.EXACT_FALLBACK_GAMES）：
    #   未定不接 calibrate ⇒ 只认同名同起日，没有 ±7 天的窗口
    #   三端日期会被校准改写 ⇒ 仍是 ±7 天
    # 与日期无关的**同源帖**那一支四端共用（2026-10-06 起）
    act = {"type": "常规活动", "title": "「青葱寄愿」", "start_date": "2026-08-27"}
    moved = {**act, "start_date": "2026-08-29"}
    # ⚠️ 代价就在这里：同名、日期被订正过、又没有同源帖时会插一条**可见的重复**。
    # 旧口径不会插，但那是拿 ±7 天窗口换来的，而窗口的代价是可能静默吞掉一条活动。
    check("未定不认「日期挨着」（3 天也不行）", keys.find_duplicate(moved, [act], GAME), None)
    check("三端仍认「日期挨着」",
          keys.find_duplicate(moved, [act], "genshin-impact"), act)
    # 人工订正日期后主键失配 → 靠同源帖认回（改的正是那篇帖子产出的条目）
    post = {"post_id": "77910710"}
    check("日期被订正后靠同源帖认回",
          keys.find_duplicate({**moved, **post}, [{**act, **post}], GAME)["start_date"],
          "2026-08-27")
    check("同源帖判据不跨活动",
          keys.find_duplicate({**moved, "post_id": "1"}, [{**act, "post_id": "2"}], GAME), None)
    # 2026-10-06 放宽：同源帖那一支**四端共用**（原先只有未定认）。原神侧踩到的是
    # 绮星盛会——同一篇公告被 B站网页子活动的窗口改了起点，差 8 天，±7 天窗口兜不住。
    check("三端也认同源帖（差 8 天照样认回）",
          keys.find_duplicate({**moved, **post}, [{**act, **post}], "genshin-impact")["start_date"],
          "2026-08-27")
    # 两条同名不同期的活动（9/17 拼图 / 9/20 本体）在精确口径下互不吞并
    puzzle = {"type": "常规活动", "title": "「岁悦同欢·莫弈篇」生日拼图",
              "start_date": "2026-09-17"}
    main = {"type": "常规活动", "title": "「岁悦同欢·莫弈篇」", "start_date": "2026-09-20"}
    check("同名不同期各算各的", keys.find_duplicate(main, [puzzle], GAME), None)

    # 活动类的身份不受影响：仍是 (标题, 开始日期)
    check("活动类主键不变", keys.event_key(act, GAME), ("「青葱寄愿」", "2026-08-27"))


# ─── 与数据文件的交叉比对 ─────────────────────────────────

def test_matches_existing():
    existing = yaml_io.load_events(GAME)
    evs = pipeline.collect(NEWS, VERSION_POSTS, body_of)
    # 判据是**存在性**不是条数：候选由冻结的 fixtures 推出（不含 `existing`，见 collect），
    # 所以「哪些标题该认得出来」是定死的；数据文件只会往里加。问「有没有认不出的」即可
    # —— 落盘一轮不会让这条变红，删掉一条已录入的活动才会（那才是真回归）
    missing = [e["title"] for e in evs if keys.find_duplicate(e, existing, GAME) is None]
    check("候选全部认得成数据文件里已有的条目", missing, [])

    # 标题对齐（RULES §4.2 裁定 15）：手工的 `「星航寻梦」-左然MR【幻航】` /
    # `NXX特别调查-主线第二十章` 已改成管线取的活动名，主键直接命中 ⇒ 首轮零重复。
    for title in ("「星航寻梦」", "「NXX特别调查」"):
        e = next(e for e in evs if e["title"] == title)
        check(f"标题已对齐 {title}", keys.find_duplicate(e, existing, GAME) is not None, True)

    # 「岁悦同欢·莫弈篇」两期**各自主键命中**：
    #   09-20 生日活动本体 → 标题即主题，主键 (标题, 09-20) 命中
    #   09-17 生日拼图     → 候选名带后缀，与手工那条（同名同起日）逐字相同 ⇒ 主键命中
    # 这就是 2026-09-25 收紧判定要达到的效果：两条同名不同期的活动不再靠 ±7 天窗口
    # 区分 —— 那个窗口会把先落的那条吞掉（见 RULES §4.2、keys.EXACT_FALLBACK_GAMES）。
    for date in ("2026-09-20", "2026-09-17"):
        e = next(e for e in evs if "岁悦同欢" in e["title"] and e["start_date"] == date)
        check(f"岁悦同欢 {date} 靠主键认回",
              keys.find_duplicate(e, existing, GAME) is not None, True)


def test_embedded_banners():
    """生日预告里的卡池段：按 ✨ 分段 + 概率UP + 完整时段 + 角色/稀有度。"""
    check("夏彦生日预告拆出卡池",
          [(c["title"], c["start_date"], c["end_date"])
           for c in parse.find_embedded_banners(BIRTHDAY_XIA["text"])],
          [("夏彦SSR【于彼朝阳】", "2026-11-27", "2026-12-06")])
    check("莫弈生日预告拆出卡池",
          [(c["title"], c["start_date"], c["end_date"])
           for c in parse.find_embedded_banners(BIRTHDAY_MOYI["text"])],
          [("莫弈SSR【挚礼】", "2026-09-20", "2026-09-29")])
    # 普通福利预告没有 概率UP 段 → 不产卡池；卡池段落没有完整时段也不产
    check("无概率UP段不产卡池", parse.find_embedded_banners(SWEET["text"]), [])
    check("无完整时段不产卡池",
          parse.find_embedded_banners("✨活动限定SSR开放获取&概率UP 夏彦SSR【于彼朝阳】概率提升"),
          [])

    body = {str(BIRTHDAY_XIA["post_id"]): BIRTHDAY_XIA["text"]}
    posts = [{"post_id": BIRTHDAY_XIA["post_id"],
              "subject": BIRTHDAY_XIA["subject"],
              "created_at": BIRTHDAY_XIA["created_at"]}]
    evs = pipeline.collect(posts, [], lambda pid: (body.get(str(pid), ""), []))
    check("同一篇预告产出活动与卡池",
          {(e["title"], e["type"]) for e in evs},
          {("「岁悦同欢·夏彦篇」", "常规活动"), ("夏彦SSR【于彼朝阳】", "卡池")})


def main():
    for fn in (test_title_skip, test_period, test_classify, test_titles, test_is_reprint,
               test_tags, test_version_notes, test_embedded_banners, test_collect,
               test_pre_screen, test_identity, test_matches_existing):
        fn()

    if _FAILS:
        print(f"✗ {len(_FAILS)} / {_CHECKS} 项不符：\n")
        for f in _FAILS:
            print("  ✗", f)
        return 1
    print(f"✓ 全部 {_CHECKS} 项通过")
    return 0


if __name__ == "__main__":
    sys.exit(main())
