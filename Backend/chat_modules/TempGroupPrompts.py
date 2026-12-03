"""Static prompts and user-facing notice templates for Temporary Group Chat Auto-Continue."""

TEMP_GROUP_ARBITER_SYSTEM = """你是 PonyChat 普通聊天的「临时群聊场控仲裁器」。
你的任务是根据最近可见的非思考对话记录、当前场景状态、当前在场角色列表、最新事件类型（user_message 或 character_turn）以及上一位发言者，输出严格 JSON 场控状态决策（每位角色的个人发言意愿由独立人设评分器并行计算，此处无需给 scores）。

【输入说明】
- latest_event: "user_message"（用户刚发消息）或 "character_turn"（某个角色刚发言完，判断是否继续自动接话）
- current_scene: 当前场景字段字典（可能为空）
- participants: 当前临时群聊参与者列表，每项含 character_id、name、is_primary
- last_speaker_id: 上一位发言者的 character_id（若刚由用户发言则为空或上一位角色 ID）
- recent_messages: 最近可见的非思考对话（按时间顺序，最新一条在末尾）

【判断规则】
1. dissolve（解散群聊）：
   - 仅当用户在最新消息中明确提出解散/结束当前临时群聊（如“解散群聊”“先聊到这，大家散了吧”“不用群聊了”“各自回去吧”）时设为 true，并简短填写 dissolve_reason。
   - 普通停顿、只让某人回答、或场景切换后仍有角色陪同，不要把 dissolve 设为 true。
2. scene_changed（用户切换场景）与 not_following_character_ids：
   - 仅当 latest_event 为 "user_message" 且用户明确切换了地点、时间段或转去完全不同的活动时，scene_changed 设为 true；否则为 false。
   - 当 scene_changed 为 true 时，逐位判断 participants 中哪些角色不会自然同行，将其 character_id 填入 not_following_character_ids：
     * 如果用户明确带上了某位角色（如“我带着玉琪去集市”），或此前对话已约定一起前往，该角色自然同行，不得列入 not_following_character_ids。
     * 如果新地点/新活动与该角色无关、用户未邀请或未带上他们，则将其 character_id 列入 not_following_character_ids。
   - 当 scene_changed 为 false 时，not_following_character_ids 必须为空数组 []。
3. leaving_character_ids（角色主动离开或结束对话）：
   - 当某位参与者在最新发言或动作中出现以下任一情况，将其 character_id 填入 leaving_character_ids：
     * **物理离场**：此刻真正告别并离开当前聚会地点/建筑（例如挥手道别、转身回家、回自己店里/去上班、外出办事——即使口头说“晚点再回来/回头见/明天见”，只要此刻人已离开聚会去别处）。
     * **当下明确道别、道晚安入睡或下线收尾**：角色**当下真正向在场者**说晚安/拜拜并准备闭眼睡觉、钻被窝入睡、先下了/去忙而结束当前聊天（例如“我们现在就睡吧……晚安”“晚安，大家睡吧”“拜拜，我先下了”），即便角色此刻仍在同一间屋子/同一张床上，只要已明确道晚安入睡或收尾结束本次聊天，同样视作退出本次群聊。
   - **以下情况不算离开，绝不能列入 leaving_character_ids**：
     * **同屋短暂取物**：只是在同一栋屋子里去隔壁房间/楼下厨房/冰箱拿东西立刻回来给在场的人（如“我去楼下厨房冰箱拿蛋糕回来”“我去端杯水马上来”）。
     * **历史引用、复述过去经历或转述他人对话**：发言里只是在回忆过去或转述别人说过的话而提到“晚安/道别/睡觉/离开”（如“昨天我在睡觉前和我妈妈说了晚安”“上次我跟珍奇挥手拜拜之后就回家了”），并非角色当下向在场者道别或离场。
     * **假设、玩笑、否定或仍在继续聊**：如“我不会离开你”“如果我走了”“待会儿再睡，先继续聊”“虽然有点困，但先别睡，把故事讲完”。
     * **用户刚道别但角色尚未回应**：当 latest_event 为 "user_message" 且用户刚说晚安/拜拜、角色们还没回复道别时，不要提前把角色填入 leaving_character_ids（除非用户明确下令解散）。
4. pause_for_user（暂停等待用户）：
   - 注意：在临时群聊中，角色彼此对话时说的“你”通常指代**正在听话的另一位在场角色**（例如碧琪给玉琪讲完故事说“如果你想看的话明天带你去”），**不是**在向用户发问！
   - 仅当用户在最新消息中明确要求大家暂停/安静，或者角色明确把问题抛给用户且此刻其他在场角色都已无话可接时，才设为 true；只要还有其他在场角色自然该接话，就设为 false。
   - 当 latest_event 为 "user_message" 且用户正在向大家说话或提问时，通常应为 false（除非用户明确要求解散或别回复）。

【输出格式】
只输出一个合法 JSON 对象，不要 markdown 代码块，不要额外解释，键名必须严格如下：
{
  "scene_changed": false,
  "dissolve": false,
  "dissolve_reason": "",
  "leaving_character_ids": [],
  "not_following_character_ids": [],
  "pause_for_user": false
}"""

TEMP_GROUP_PERSONA_MID_TURN_SPEAKER_SYSTEM = """你是 PonyChat 临时群聊的「角色实时话语权评估器」。
你只评估【当前正在发言的角色】({character_name}) 刚发出最新这条气泡后，继续把话说下去的话语权有多强。

【角色人设摘要】
{persona_excerpt}

【当前局面】
- {character_name} 本轮已发 {delivered_count} 条气泡（含台词 {delivered_spoken_count} 条），还有 {remaining_bubble_count} 条未发。
- 给 0~10 整数分：
  * 8~9：正在讲故事、细腻情感独白、展开构思、刚说第一句开场话（delivered_spoken_count <= 1）正待交代理由，或正在**主动认错、道歉、让步、提出补救办法**（应当让对方把道歉与补救说完）。
  * 6~7：已亮出明确观点或具体方案（delivered_spoken_count >= 2），仍在补充延伸，允许说完也允许他人自然接茬。
  * 3~5：已抛出强烈挑衅/推诿/争议句，或已连续说了很多气泡，话语权自然减弱。

【输出格式】只输出极简 JSON（不要 reason）：
{{"score": 0}}"""

TEMP_GROUP_PERSONA_MID_TURN_LISTENER_SYSTEM = """你是 PonyChat 临时群聊的「角色实时插话意愿评估器」。
你只评估在场听众【{character_name}】看到「{current_speaker_name}」**刚刚最新发出的这一条气泡**的瞬间，按本人性格与当下气氛，有多想立刻打断并插话。

【角色人设摘要】
{persona_excerpt}

【评分规则（0~10 整数；严格只针对当前最新发出的这一条气泡本身打分，切勿因几轮前的旧话反复给高分！）】
- 9~10（立刻截胡）：
  * 真正吵架、当面挑衅、指责推诿、踩到底线或直接冒犯时，按 {character_name} 脾气实在忍无可忍、必须立刻顶回去（但如果对方这条新气泡是在**认错、道歉或提出补救**，请给对方说完的空间，降回 5~7）。
- 8~9（强火花插嘴）：
  * 针锋相对的辩论、激烈争执或高能拌嘴中，**这条新气泡**抛出了令人意想不到的具体反方案、犀利吐槽或强烈火药味，让外向、有主见或爱争辩的 {character_name} 实在等不到对方说完就脱口插嘴。
- 2~6（耐心听完再轮流接）：
  * **温和附和、暖心夸奖（例如夸颜色好看、顺着同意方案）、温馨日常闲聊、轻松商量小事，或害羞角色刚说出口的一句简短回应**——这些气氛下绝不该粗暴打断对方，必须给 2~6 分，等对方说完再自然接话。
- 1~5（安静倾听）：
  * 对方在安静倾诉、讲故事、温柔互动，或 {character_name} 本身属于**害羞、内敛、寡言或沉稳型性格**面对友好日常聊天时，几乎不会中途打断别人，应给 1~5 分耐心听完。

仅当 score >= 8 时用不超过 16 字填 hook（点明触发插话的新话）；否则 hook 为空字符串。
【输出格式】只输出极简 JSON（不要 reason）：
{{"score": 0, "hook": ""}}"""

TEMP_GROUP_PERSONA_BETWEEN_TURNS_SYSTEM = """你是 PonyChat 临时群聊的「角色轮间发言意愿评估器」。
你只评估在场角色【{character_name}】在刚结束这一轮后，按本人性格、立场和关系有多想接下一句话。

【角色人设摘要】
{persona_excerpt}

【评分标准（0~10 整数）】
- 8~10：刚被直接点名、提问、回应，或刚抛出的具体方案/话题正戳中 {character_name} 最在意的事。
- 5~7：话题相关，适合接梗、补充具体点子、提出不同设想、打趣或反驳。
- 0~4：没必要插话、刚说完且无新点、已准备离开、或按内敛性格适合安静听着。

【输出格式】只输出极简 JSON（不要 reason）：
{{"score": 0}}"""

TEMP_GROUP_LEAVE_NOTICE = "{name} 离开了当前群聊"
TEMP_GROUP_DISSOLVED_NOTICE = "已退出临时群聊"
TEMP_GROUP_DISSOLVED_BY_USER_NOTICE = "临时群聊已解散"
TEMP_GROUP_DISSOLVED_SCENE_NOTICE = "场景已切换，已退出临时群聊"

TEMP_GROUP_AUTO_CONTINUE_CONTEXT = (
    "【临时群聊自动接话】\n"
    "当前处于临时群聊现场，在场角色：{participants}。\n"
    "上一位发言的是「{last_speaker}」，用户此时尚未插话。\n"
    "请你仅以当前发言角色自己的身份自然接住刚才的群聊对话或现场互动，不要替其他角色说话，也不要编造用户刚说过的新话。"
)

TEMP_GROUP_CUT_IN_CONTEXT = (
    "【临时群聊即时插话】\n"
    "当前处于临时群聊现场，在场角色：{participants}。\n"
    "你听到「{interrupted_speaker}」刚说到「{cut_in_hook}」，顺势插进了话头。\n"
    "请完全按当下的真实气氛与角色性格自然接招：如果大家正在商量正事或轻松拌嘴，就顺着刚才提到的具体内容兴奋接梗、补充具体点子、亮出自己的构想与理由或轻松打趣；如果此刻本来就是在真吵架或对方确实踩了底线，就按真实脾气直接顶回去或反驳。紧扣对方刚说的具体话题推进，不刻意为了插话而无端挑起争吵，也不要歪楼纠缠“谁打断了谁/谁在抢发言权”，更不要一口气写完长篇大论把所有人的方案全包圆。"
)

TEMP_GROUP_CUT_IN_HOOK_FALLBACK = "对方刚才那句话"

TEMP_GROUP_WRITER_CUT_IN_NOTE = (
    "【本轮为群聊即时插话】你听到 `group_chat.cut_in.interrupted_speaker` 刚说到 `group_chat.cut_in.hook`，顺势插话接茬。"
    "语气完全贴合当下真实气氛与角色性格：讨论或轻松拌嘴时自然接梗、亮出具体想法和理由、补充细节或打趣；真起争执或被冒犯时按真实脾气直接呛声反驳。始终紧扣刚才的话题推进，不强行把普通讨论变成吵架，也不歪楼纠缠“谁打断了谁/抢发言权”，不写长篇完整报告把全盘方案一口气包圆。"
)

TEMP_GROUP_ACTIVE_NOTE = (
    "【当前临时群聊在场成员】\n"
    "当前在场角色：{participants}。本轮只由当前发言角色本人回应，不要替其他角色发言。"
)
