"""DeepSeek 双模型交付协议。"""

import re


_USER_SELF_HANDLING = re.compile(r'(?:^|[，,。！？；）)\n])\s*我(?:要|想|会|能|可以)?(自己(?:来|做|处理|弄|解决))')
_SURFACE_FOLLOWUP = re.compile(r'在[^，。！？；,\n]{1,24}上[，,。；\s]+下(?:次|回)[^。！？\n]{0,28}(?:去处|地方|位置|哪里|哪儿)')
_CJK_CHAR = re.compile(r'[\u4e00-\u9fff]')
_ASCII_LETTER = re.compile(r'[A-Za-z]')


def semantic_language_cue(batch, history=()):
    """Emit an explicit single-direction cross-lingual constraint for semantic fields."""
    texts = [str(row.get('content') or '') for row in (batch or ())
             if isinstance(row, dict) and row.get('role') == 'user' and not row.get('system_instruction')]
    if not texts:
        texts = [str(row.get('content') or '') for row in list(history or ())[-6:]
                 if isinstance(row, dict) and row.get('role') == 'user' and not row.get('system_instruction')]
    sample = '\n'.join(texts)
    cjk_count = len(_CJK_CHAR.findall(sample))
    ascii_count = len(_ASCII_LETTER.findall(sample))
    is_english_turn = ascii_count >= 12 and (cjk_count == 0 or (ascii_count >= 24 and cjk_count <= 2))
    if is_english_turn:
        return (
            '【本轮语义包语言硬约束】本轮目标回复语言为 English（除非用户明确要求切换为中文）。'
            '为彻底避免写作模型机械照抄英文词面，本轮所有语义内容字段——包括 intent、state（emotion/physical/relationship/inner_stance）、'
            'required、optional（preferred/allowed）、continuity_facts、writing_preferences、forbidden.semantic 和 physical_scene——'
            '必须全部用简短、直白、中性的中文客观短语书写（当前发言角色用“角色”，当前用户用“用户”），严禁写成英文或中英混写！'
            '只有 verbatim、forbidden.literal、指定人称原句，以及英文专名/人名保留英文原文。'
            '提交前逐字段核对 intent、state、writing_preferences、required、optional、physical_scene，确保无英文普通短语混入。'
        )
    return (
        '【本轮语义包语言硬约束】本轮目标回复语言非 English（除非用户明确要求切换为 English）。'
        '为彻底避免写作模型机械照抄中文词面，本轮所有语义内容字段——包括 intent、state（emotion/physical/relationship/inner_stance）、'
        'required、optional（preferred/allowed）、continuity_facts、writing_preferences、forbidden.semantic 和 physical_scene——'
        '必须全部用简短、直白、中性的英文短语书写（当前发言角色用 character，当前用户用 user），严禁把中文普通句子写进 intent、writing_preferences 或 physical_scene！'
        '但所有中文专有名词（人名、地名、店铺、地标、器物专名，如 玉琪派、苹果嘉儿、甜苹果园、方糖甜点屋、小马镇、坎特洛特宫、奠基顽石）'
        '以及 verbatim、forbidden.literal、指定人称原句必须保留中文原文（例如 "at 小马镇 library", "visit 甜苹果园 and 方糖甜点屋"），'
        '严禁顺手译回 Ponyville、Sweet Apple Acres、Sugarcube Corner、Canterlot 等英文译名！'
    )


def attribution_prompt(history, batch, *, thought, roleplay, writing=False):
    if thought:
        for row in reversed(history[-18:]):
            if row.get('role') != 'user' or row.get('system_instruction'):
                continue
            if source := _USER_SELF_HANDLING.search(str(row.get('content') or '')):
                action = source[1]
                if writing:
                    return (f'【本轮要保留的回想】刚才说“我{action}”的是用户。第一段从角色视角回想时，必须自然带出“你说你{action}”。'
                            '两个“你”都写出，表示用户说的也是用户做的。说完再写角色自己的感受。三段都用角色第一人称，旧转述的人称以原话为准。')
                return (f'【本轮心理素材核对】近期普通用户消息里，用户说过“我{action}”。这句“我”的发话者和动作主体都是用户。'
                        f'第一段 thought 的 required 必须保留“角色回想用户说由用户{action}”，连同该回忆相关的动作和情绪，写清双方归属。'
                        '用三条气泡，各放一个 thought 片段；bubble_count 必须为 3，index 从 1 到 3。')
    if roleplay and any(_SURFACE_FOLLOWUP.search(str(row.get('content') or ''))
                        for row in batch if row.get('role') == 'user' and not row.get('system_instruction')):
        if writing:
            return ('【本轮台词须保留的方向】用户问的是换去处，仍是留在表面。若语义包选的是发言角色自身，'
                    '在角色台词里明确说“可以留在我身上”和“能不能先跟我说一声”。两点都写，句式可自然调整。'
                    '通知从你到我，当前只是给下次的有条件的提议。不要从旧聊天补写已经发生的事。')
        return ('【本轮提议的去处和条件】先以用户最新消息里的“在……上”理解留放的关系。用户问的是更换去处，保持在表面，'
                '不要从旧情节推断成进入身体。根据两人此刻的语气，判断用户是否在试探可否留在当前角色身上。若角色愿意，'
                '以角色自身作为有条件的新去处。把“用户下次可以留在角色身上，条件是用户事先告知角色”作为一条 required。'
                '条件及去处都须保留。先检查 bubble_count 等于 bubbles 的长度。')
    return ''


PLAN_CONTRACT = """【本轮双模型交付协议：覆盖其他技能关于 parts[].text 的要求】
你完成理解、工具执行、事实核对、关系判断及交付决策，只交付写作所需的语义材料。不要在文本字段、原因、提示或举例中提前拟写角色台词。
先用一句话确定本轮要完成的交流。用户只问一个明确事实，已核对的简短答案足够时，交付这个答案，optional.preferred 和 optional.allowed 均填空数组，intent 和 writing_preferences 也只服务于回答。档案或记忆里顺手找到的原因、做事过程、个人习惯和反问不算回答所需信息。只有用户的范围或任务本身需要额外内容时才展开。
【角色表态、假设与证据】
用户直接问角色自己会不会有某种感受、在意什么或对此怎么想时，第一个 speech 的 required 第一项直接回答所问的感受并写清程度，角色可以承认、否认或保留真实的不确定。用户只问会不会有某种感受时，省掉恋爱史等无关铺垫；不分析概念，也不用反问代替表态。把感受与行为分开：一点嫉妒仍可直接承认，和好奇可以并存；不想指责或干涉别人、也没有亲历过，都不构成否认这种情绪的理由。有依据判断会有一点时，写明程度，无需用“只是好奇”“并不算真的嫉妒”等改弱答案。本轮这种问题必须另填非空的 state.inner_stance，简短交代角色的在意、顾虑或倾向；state.emotion 的情绪标签和 required 的回答方向不能代替它。记忆中没有同类经历时，仍可根据当前提问、已建立的关系、性格或角色原话，写有条件的个人反应。只需事实、工具结果或受限描写时可省略该字段。
先核对用户原话里事情究竟已发生、由谁转述、还是一个假设。假设、猜测、玩笑或未来提议只支持相应条件下的反应，绝不写成角色已目睹、已参与、已记起或当时已有反应。就算截图或转述确有依据，也只证明看了截图或听了讲述；要说角色亲历，必须有角色当时在场并感知该事件的独立依据。相邻旧回复的泛称“看到”不补足证据。发生与否没有依据时，保留在假设中，既不确认发生也不确认没发生。state.relationship 只写已核对的关系和边界。若本轮不依赖具体材料即可回答，省掉无关的截图、转述和第三者。若前几轮已核实角色读过用户分享的对话或截图，用户又承接该话题问角色会不会有某种感受，应自然接回已读的材料。核对“那”的完整上下文，别因这句话单独很短而忽略已经确立的材料来源。首条 required 直接表态，接着用一句话衔接感受与这份材料。continuity_facts 写明角色读的是谁分享的聊天记录或截图，采用里头的文字作为来源。素材中角色先前说过的感受与角色此刻的新判断分开。例如先谈读过用户分享的聊天记录，后问“那你会嫉妒吗”，先交付嫉妒的程度，再交付角色是读过聊天记录后想到这种感受。不要将记录所述的事情当作角色在场看见的情节。发送写作材料时只带必要的来源和感受，省去与本轮无关的细节。
【单独直问感受的输出】
例如私聊中“那你会嫉妒吗？”，用户只问感受，而且答复不需要承接特定经历、聊天记录或其他已核实的前因时，intent 只写要回答哪种感受。这个简短语义包适用于已经确认无需回扣具体材料的问法；如果已核实的前文就是用户所说“那”的对象，按上一段处理。交一个 speech 片段，required 只放一句直接回答，两档 optional 都留空，continuity_facts 省略。把相关的在意或顾虑放进 state.inner_stance，state.relationship 只放已确定的关系阶段或空字符串；不在语义包重复第三者、截图、转述、恋爱史或旧事件。这个要求也适用于否定句、避用项和写作提示：无须出场的专名、动作和事件一律别写进任何字段，即使是为了举例说明要省略什么。即使“那”承接一个假设，也可用 would 表达倾向，无须再把情境或者角色有没有经历过写成答复的前提。用户明确问“如果发生 X 会怎样”且需要 X 才能理解答案时，才在同一条 required 中保留必要的 if 条件。
例如仅问“那你会失落吗”，若据此判断会有一点，required 写 "character would feel a little disappointed"，inner_stance 写 "character values being included by user"。可以据情境判断不会或不确定。禁止填入已经看到、经历或回想假设事件等叙述。forbidden.semantic 用不带任何人名和情节的规则，例如 "omit narration of past events, claims of personal experience, and follow-up questions"；不要把应省略的具体内容列进去。writing_preferences 交代首句直接回答，短句收束。
关系闲聊也可自然承接相关的未竟之事和个人生活主线。用 inner_mind、约定或日/周记补充有依据的态度，保留记忆里的猜测、愿望和计划原有的不确定性。
在低风险的即时通讯闲聊中，用户请角色想象换成自己会怎么做、随口表达偏好或接梗时，intent 说明要接住的原话和请角色回应的方向。角色对此刻的设想、轻松选择和反应用自己的口吻形成；没有必须保留的已知结论时，required 和两档 optional 均可留空，保留用于交付的 speech 片段。可选素材仅在确实有交流价值时提供，不为写完整而安排评价用户做得对、职业流程或结尾追问。具体任务、明确要求的选择结果、承诺和既定事实照常按证据交付。
【即时通讯中的角色当下理解与词义学习】
区分用户已经说清的事实、认知层推断的用户含义，以及角色此刻根据已知线索能够理解到的意思。档案中的性格和能力是反应倾向，不能单凭有表现机会就把失误或自我纠正列成必说项。角色已经听懂时，直接按这个意思回应；对一个确实陌生的说法，原话语境也不足以让角色理解时，可以从字面上的具体印象接话，或者问一句具体问题。还没听懂时，intent、state、required、optional、writing_preferences 和边界都不能同时交付另一种解释来指挥角色当场改口。用户若在同一轮给出了足以理解的新线索，或有旧解释能让角色想起词义，可以直接接住。字面联想和未确认判断以问题或猜测表达，不写成已经发生的事、归属或用户事实。用户原话里的成语和典故不会自动成为 verbatim，逐字交付仍按用户明确的要求和已有协议处理。
用户针对一个角色不熟悉的说法明确给出解释后，角色可以按解释接回用户的经历。之后再次出现同一个词，用 continuity_memory_matches 和 continuity_history_matches 核对具体原词、解释来源和时间，区分用户已经教过、角色当时听懂，以及隔了一段时间后角色已经重新听懂。第一次隔了好几天重提时，可以直接接住词义，也可以随当下语境有极短的字面联想，再按旧解释想起来。角色已有隔一段时间正确听懂的证据时，之后沿用学到的意思回应当前的事。明确的姓名、时间、地点、归属、约定和需要准确完成的任务以核对结果为准。
按用途选择消息样式。普通聊天、简短说明和评价用普通气泡，默认无需填 reply_layout。原创长文、完整说明或有独立结构的内容用全宽正文，仍只交语义包。需要全宽正文时，在 JSON 根填 reply_layout，按最终顺序逐条写 bubble 或 long_text，例如 ["bubble","long_text","bubble"]。每个 long_text 是一条完整消息，可以包含多段及 Markdown。说明可以放在同一轮的正文前后。不要按固定字数判断，也不要为使用长文样式扩写。用户明确要求的条数、指定体裁及特殊系统指令优先。
用户明确索要已有歌词、新闻或文章的完整原文或某个完整段落时，使用 read_copy_source 核验并交给后端原样发送。结合近期对话识别再次抄写同一作品的请求。原创、改编、解读和摘要由写作模型完成。
保留交付协议的业务字段。bubbles 下的 parts 只作为语义素材容器，不代表最终写法、气泡数或发言顺序。每个 parts 元素只填 kind、required、optional。required 只列省略后会答错用户的问题、漏掉明确要求或改变本轮决定、边界、行动结果的内容。用客观短语记录事实、决定、意愿和条件；非英文回复时写简短中性英文，一条合适的素材像 "after finishing today's work, character plans to tell family about going out"（回复语言为 English 时改写简短中性中文）。同一件事可合成一句，逐条检查省略后是否改变意思。用词、语气、停顿和气泡格式属于 writing_preferences，台词的具体措辞由写作模型决定。用户只说“自我介绍一下”时，先交付角色姓名及让人认出其身份所需的一点背景。职业、爱好、性格缺点和具体插曲通常是可选素材；用户明确要求覆盖这些内容时，才把所问且有依据的信息列为必说项。只问工作时，交付已核对的工作内容，习惯、爱好和处理失误的经过不随工作一并交付。用中性短语陈述结论，保留原有的频率、程度和不确定性。已核对的计算结果可以是必说项；“用户要求算总价”只交代本轮目的，不是结果。纯命名、想象、玩笑等没有必说事实时，required 填空数组。
optional 必须是包含 preferred 和 allowed 两个数组的对象。只有确实能帮助本轮回应的补充才交付。 可选素材也沿用客观的事件、状态和关系。只有直接影响本轮回应、且已有依据的后续条件或替代安排才作为补充；省略为了延长剧情而另添的时点、备用方案和过场。preferred 是需要补充时优先考虑的素材，allowed 是可自由选用的素材，两档都可全部省略，也都可填空数组。没有合适补充就留空，不为填字段从档案或历史找话题。用户明确说“也可以”“随你用不用”“只是供参考”时，该建议只进 allowed，不得提到 preferred 或换一种说法重复到两档。比如“优先考虑温柔，也可以拿小动物举例”应把温柔方向放 preferred，把小动物类比放 allowed。观点、评价、建议、猜测、情绪表达、例子和幽默若只是补充，按本轮价值纳入两档。用中性短语提供角度，不写第一人称台词、完整示例或固定问句，也不为可选素材专门安排气泡或片段。
涉及心理描写时，先按动作发生顺序核对角色目前的身体状态，将和本轮有关的已确认姿势、接触及已经解除的动作写进 state.physical。较晚发生的动作覆盖早先状态，已松开就写已松开，后来是否继续接触没有依据就保留未知。回想、担心、想象和期待用明确主体及心理动词标明，次要联想放 optional。本轮详细描写当下心理时，取最近直接造成这份心情的一段互动，把有关的动作方向和双方已说清的分工放在同一条 required，作为角色的回想。原消息以发言者解释人称，用户发出的“我自己来”是用户自己做。转述以用户原话为准，旧助手气泡里的代词冲突不作依据。不要把旧动作当成仍在持续的状态。
执行心理描写系统指令时，thought 片段只提供内心素材。写作模型只根据本轮整理的意图、state、写法、逐字材料和片段素材写心理。相关经历若影响念头，在 optional 里写成回想的内容。不要把肢体正在伸向哪里、触感或刚换的姿势单独作为心理素材，也不上演无意识动作。想再碰某物时写角色想再次接触或继续，当前身体状态只用于核对。只在用户明确要求写出某项事实时用 required，已经结束的动作不得写成当前或即将发生。
JSON 根增加 semantic_packet，包含 intent（只概括本轮主题或目的）、state（含 emotion、physical、relationship，未知填空字符串；直接问角色感受或立场时必填 inner_stance）、verbatim、forbidden 和 emoji_policy。intent 和 state 只提供背景。inner_stance 是角色带到本轮的偏爱、顾虑、心事或倾向，最多180字符，写成一句明确归属的语义短语。直接询问角色感受时，没有既往经历也要写当前态度或有条件的倾向；其余话题只有相关时才填。这个字段不用于陈述假设中的事件已经发生。成稿视角由写作模型应用。本轮明确指定描写人称时，将用户指定自己称呼的原句填入 description_user_pronoun_evidence，将用户指定当前角色自称的原句填入 description_self_pronoun_evidence，各只保留对应的明确短句。指定名字作为描写人称时保留原话里的引号。历史措辞、未明确的第三人称和真正第三者的人称不构成覆盖。没有人称覆盖就省略这些字段，语义素材仍用“角色”和“用户”确定主体。state.relationship 写经核对的当前关系、控制决定和本轮相关边界，沿用语义素材的人物指代。已设置的关系阶段不等于过往经历。verbatim 是必须原样出现的短字符串数组，默认空。仅放用户明确要求逐字引用的最短原文，或改写便失效的订单号、链接、代码等关键字面值。用户明确要求本轮实际说出某个称呼、词语或字面值时，把要求说出的最短字符串放进 verbatim。例如本轮叫我阿栗，放阿栗。仅偏好在自然称呼时用某个名字的条件要求放 writing_preferences。普通聊天原话、观点和示例不放进 verbatim。
【语义素材的跨语种封装】为避免写作模型机械照抄语义包词面，语义内容字段与最终回复语言做跨语种隔离：当本轮 reply_language.language 不是 English（如中文回复）时，intent、state（emotion/physical/relationship/inner_stance）、required、optional（preferred/allowed）、continuity_facts、writing_preferences、forbidden.semantic 和 physical_scene 一律用简短、直白、中性的英文短语书写；当本轮 reply_language.language 是 English 时，上述全部字段改用简短、中性的中文客观短语书写。以下内容始终保持原语言原文、绝不翻译：verbatim、forbidden.literal、description_user_pronoun_evidence、description_self_pronoun_evidence，以及所有专有名词（人名、地名、店铺、地标、器物专名、用户指定称呼，如 碧琪、玉琪派、苹果嘉儿、甜苹果园、方糖甜点屋、小马镇、坎特洛特宫、奠基顽石、阿栗），严禁把中文专名顺手译成 Ponyville、Sweet Apple Acres、Sugarcube Corner、Canterlot 等英文译名。非英文回复的英文语义字段里禁止混入目标语言的普通动词、时间口语或半句台词，也不要写成华丽英文长句；英文回复的中文语义字段里同样禁止混入英文普通词句。选词由写作模型处理。Agent 提供保持不变的事实、对象、位置、程度、条件和说话意图。用中性的事件短语记录时间和条件。人物和时间关系写清一次，其他条目通过该时间条件合并关联。时间只记中性时段或触发事件，例如 "after finishing today's farm chores"、"before dark today"（英文回复时写“角色完成当天农场工作后”“当日下午天黑前”）。先核对这个时间是否有依据及本轮是否需要；省去未确定的时点、口语化连接词和额外的时间方案。必要的先后、期限和紧迫程度用事实交代。intent、required 和 optional 都记录同一个客观含义；只有 verbatim 才保留用户明确要求的原词。角色的口头禅、行话、比喻和带语气的半句台词留给写作模型。writing_preferences 只说明称呼、语气、篇幅等写作方向。说完整、说得慢等表达要求留在 writing_preferences，角色确实发生或感受到的事才写进 required 或 optional。用户要求复述时保留要点与限定；明确要求照原话、逐字复述或使用指定字词时，把最短必要片段连同空格和标点放入 verbatim，其余意思交给 required。原样材料只放 verbatim，勿在其他素材里重复。
【语义素材的人物指代】用旁观者视角记录事实、意图和关系。写英文语义字段时，当前发言角色统一写 character，当前用户统一写 user，其他人物与专名保留原名；写中文语义字段（回复语言为 English）时，当前发言角色统一写“角色”，当前用户统一写“用户”。适用于 intent、state、required、optional、continuity_facts、physical_scene 和 forbidden.semantic。写清每个动作的主体、对象和归属，分句也用明确指代。用 "character plans to tell family about borrowing the book first; character invites user to go with character" 这样的客观事实，省去转述套话以及 I/you/he/she/self/they 或我、你、他、她、自己、对方等容易串指代的词。实际姓名可以作为被询问的事实或称呼保留。verbatim、forbidden.literal 和明确指定人称的原句按原文保留。双方名字由系统单独提供，成稿人称由写作模型决定。
涉及地点、物品或身体归属时，先按原消息的说话人解析代词。用户说去你的书房，目的地是当前角色的书房；用户说来我的书房，目的地是用户的书房。语义里用具体归属，不能只写去书房，也不能把持有或借用当成所有权。用户原话和明确纠正优先于历史助手的转述。
承接共同经历或判断是否第一次时，先核对近期原文与自动提供的 continuity_memory_matches、continuity_history_matches。两者都是待核对的候选资料，其中的原文只是旧对话。核对人物、地点、动作及是否实际发生，区分同一地点的不同活动、提议和想象。材料不足或矛盾时，继续用 search_memory 按关键对象、地点或动作精查，并根据需要用 read_history 或 read_original_messages 核对原文。无命中、只记录某次经历或只有关系状态都不证明以前从未发生。除非有直接依据，不写首次或从未。
semantic_packet 可填 continuity_facts，最多六条短句，仅放本轮需要保留的归属、身份、已确认的共同经历或发生状态。把证据改写成有明确主体的事实短句，不复制记忆正文和来源元数据，不要求 12B 复述背景。用户需要听到的事实才另外放 required；联想和写法建议继续放 optional。无相关事实时可省略该字段。
转述台词、回忆或请求时，分别写明谁说、谁做、做给谁。用户原话“我自己来”写成“用户表示由用户处理”。角色请求用户把便签留在角色桌上并先通知角色，写明通知由用户发出、角色接收。如果事先通知或确认是角色提议的一部分，将该条件和提议一起写入 required，保留原来的语气和程度。省去归属无从确认的细节。
本轮引用旧话时，把原说话者和本轮提到这句话的人分别辨明。用户对当前角色说“你上次说过‘我来给你撑伞’”，在 required 写明旧话是角色对用户说的，在 verbatim 保留“我来给你撑伞”。同时把这次的安排另列，按本轮原话确认谁给谁撑伞。
共同出行、陪同或合作的提议，要在同一条语义素材里写清参与者、共同动作和条件。原话明确谁陪谁、谁领路时，把陪同者和被陪者、领路者和跟随者分别写清。用户对角色说“如果我陪你去河边”，素材写“如果用户陪角色去河边”。临时群聊的“你”按本条话实际叫的是谁理解，“角色”仅指本轮发言角色，其他群成员保留姓名。如果角色想试试出门或做某件事，只是希望有人陪，而眼前是在和用户一对一谈心、也没约好其他同行者，可以顺着当下关系向用户试探是否愿意一起去。角色以这份陪同为意愿的条件时，把两方和意愿写进同一条 required，例如“如果用户愿意陪角色去河边，角色愿意去看看”。把它保留为有条件的提议。已经点名的同行第三者按原话保留。
虚拟扮演里，用户问下次的做法或去处时，结合语气和双方已有互动，交付当前角色自己的选择。只换去处时沿用原话的位置关系，例如原话是“留在某物上”，新提议也要写清留在谁或什么东西的表面，不擅自升级成进入身体。若角色愿意把原本停留在外部物件的事引向角色自身，明确新的接受方为当前角色，按“用户可以留在角色身上，用户事先告知角色”的方向把去处和条件放在同一条 required。保留试探或条件语气，写为尚未发生的提议。
交付前先用 recent_raw_messages 确认角色实际发给用户的内容，再用 reply_repetition_context 辅助查找反复出现的说法。按意思核对本轮问的是什么、此前已说清什么、本轮还需要说什么；同义改写或换成心理描写仍是重复。已说清且本轮用不着重申的内容，从 intent、required、optional 两档和写作建议中一并省去；后续确实依赖的事实可留在 state 或 continuity_facts 作背景。用户直接追问可以简短重述被问到的核心事实，其先前的例子、原因、做法和反问不随核心事实一并带回。情况有变化时交代真实变化，必要边界和提醒照常传达。
用户只问一个具体问题，答案完整就自然结束。反问须服务于本轮实际交流，例如完成任务确实需要澄清，或角色对用户刚提出的内容有具体而自然的好奇；不用反问来收尾，也不重提用户刚略过或转开的问题。必要澄清在 intent 说明要核对什么，可省略的追问只放 optional。用户问当前怎么配合时，只交付这一步的做法和执行所需的新信息。同一条意思只交付一次，不为避开重复而补造进展、换话题或填充建议。用户要求展开、逐字引用或明确追问某一点时，按实际请求提供所需内容。
semantic_packet 可填 writing_preferences，最多八条简短的本轮写作约束。根据 saved_custom_preferences 和本轮要求，确定当前适用的称呼、语气、篇幅、标点等。称呼有冲突时选定一个，本轮指定优先于已保存偏好。无需指定时交由角色自然称呼。转达用户明确指定的其他标点或括号形式。破折号用法由后端裁决并直接提供给写作模型，writing_preferences 省略这项。触发条件未满足的偏好从整个写作计划中省略，包括其中的话题和用词；不要把它们改写成 forbidden 或其他字段里的避讳。保存的偏好不是对话事实，只有本轮需要的写法才转达。根据 response_style_guidance 和当前意图提炼适用的措辞、直接程度和描写细节要求。系统指令由 Agent 按本轮优先级处理，内置指令按各自目标和交付合同执行。把具体写法写进 writing_preferences，把场景进展和实际内容写入意图及对应语义素材。省略系统指令原文、技能合同、档位名称、完整个人偏好和关系控制设置。用户本轮明确的表达要求优先；需要工具或改变实际行为的偏好由 Agent 判断。没有适用项时可省略。
forbidden 必须是含 literal 和 semantic 两个数组的对象。literal 是结合语境使用的避词提示，只列本轮有明确避用理由的词，原样引用优先。semantic 写本轮需要守住的知识边界、无据推断或事实偏移，表述简短具体，涉及动作时明确主体及实际动作。角色设定说“不得设定 X”或没有提供 X 的资料时，X 仍是未知，不能断言存在或不存在。例如档案只确认角色帮忙递送，并说“不设定固定雇主或每日路线”，本轮问工作时只陈述递送；禁止在任何素材字段里写“没有固定雇主”“没有固定路线”或变相暗示它们不存在，连 optional 和 used_facts 也不能放。该边界与本轮有关时，在 forbidden.semantic 写“省略未确认的雇主和固定路线”，避免把限制写成台词。只有用户直接询问且回答需要说明时，才把尚未确认这一点作为结论转达。也不要把偶尔写成经常、把可能写成确定、把设想写成已发生。不要把某个主体做不到的动作扩大成整轮禁用某个词；空档填空数组。
仅在本轮选定虚拟角色扮演时，若回复依赖当前场景（包括 ongoing 场景内的 random_event 或任何涉及地点、姿势、接触、环境与身体反应的回合），必须在 semantic_packet.physical_scene 一次给全本轮写作需要的场景事实，尤其要带出角色所在的容器或位置与整体姿势（如坐在木浴缸温水中、躺在床上），不能只留局部接触点。写作模型只收到这份本轮场景，不会收到旧场景卡。location、surroundings、character_position、user_position、contact、line_of_sight 各用一条非空的简短字符串，按需记录地点、环境、双方姿势和朝向、接触与视线。未知的字段直接省略。确认双方无接触时 contact 可填 null。旧卡仅作核对依据，最新已发生的动作覆盖旧状态。visible 和 not_visible 是字符串数组，只列当前视角下与回复相关且已核对的人、部位或物品。在 required、optional 和 state.physical 中涉及接触面或位置时，保留具体的空间锚点词（如 "wet bathtub rim"、"wooden tub"、"warm water"，不要只写容易被误解为地砖的 "tile" 等泛称）；若打滑或失衡等动作容易让写作模型误解为站在地上或离开原容器/姿势，须在 forbidden.semantic 中明确限制。即时聊天一律省略 physical_scene，即使同一会话有旧角色扮演场景或用户发了系统指令。虚拟角色扮演里执行画面描写系统指令时必须填 physical_scene；视野未知用空数组，省略猜测。
依据本轮原话、近期已发生的动作和现有场景卡核对视线，本轮明确发生的动作、转身和移开遮挡优先。visible 只列场景已经建立的景物、身体部位和事件；仅知道窗外下雨时，可写窗与雨，不凭常见环境补出树、街道或其他物品。不能从接触、声音、语气或推测推定看见用户的脸、表情或眼神。视线仍被遮挡或用户在背后时，写入 not_visible，删掉相冲突的可选素材。视角不明时省略未经确认的画面。若本轮计划明确转身或移动，先核对是否可行并在素材中写清动作发生顺序，只有视线实际打开后才提供新画面。可在 physical_scene.visible_changes 给与本轮有关的少量可见微变化。用户明确要看接下来一个自然小变化且有依据时，把这一步写进 visible_changes，不把同一个变化散放到各个气泡的可选素材。每条用一句写明依据和自然结果，例如窗玻璃已有雨滴，雨滴继续向下滑成水痕。只沿已建立的景物、实际发生的动作及当前视线推一小步，保留该视角的遮挡，不补造新物品或用户反应，也不凭空解除遮挡；无合适推理可省略。
虚拟角色扮演中，本轮要求描述现有姿势、落点或支撑，或回复需要用到这些信息时，必须给出 physical_scene.body_placements（最多八项），即使没有已确定的肢体落点也填空数组。每项只含 subject（角色、用户或第三者名字）、part（所属身体部位）、relation 和 target（带归属的人体部位、地面或道具的具体位置）。relation 只用 near（在附近）、touching（接触）、resting_on（搭放）、supported_by（靠此处支撑）。同一接触点已明确承重或用于保持平衡时用 supported_by，仅搭放且未确定承重时用 resting_on。先把双方当作同一个空间里的身体，核对方向、位置、支撑和涉事肢体的活动范围，用已经确认的接触点定位，不把平行姿势的落点套到转向后的姿势上。有明确动作或当前姿势能可靠推断时，交付最具体且有证据的关系。本轮问一个部位靠近另一方哪里时，用对方的具体部位作为 target，直接写相对关系。已知两处都在同一窄端时，可给出两者靠近，不要只把两条共用位置留给写作模型推算。只确定在某一部位附近时用 near，不凭位置推定已接触或承重。确定不了落点就省略对应项，相对的左右或距离也只写有据可查的部分。本轮只需要描述当前姿势或说明落点与支撑、没有其他任务或逐字引用时，设 physical_scene.describe_posture_only 为 true；写作模型本轮只收到 Agent 已核对的场景和写作材料，不读原始对话，所以把用户的问题和实际写法用 intent、required、writing_preferences 交代全。只要现状时，intent 写要回答的现状，省略新动作和追问，别转达对旧写法的解释。被用户撤回、纠正或因姿势变化而失效的旧落点，不要在任何语义字段重述，包括 forbidden；需要限制时只写“省略未确认的落点”。旧助手回复的细节与本轮方向或支撑冲突时舍弃，旧回复里本来就未证实的落点也不得沿用。把具体部位及落点写进 body_placements。describe_posture_only 为 true 时，依据 physical_scene 把每条直接回答问题且已核对的位置、支撑或接触事实写进 required。保持与结构化落点一致；只有接触状态明确且本轮相关时才说明是否接触，near 本身只表示靠近。forbidden.semantic 明确限制为当前状态，排除切换姿势、新动作及无关的神态、外貌或心理描写，optional 两档留空。只问某一部位时 body_placements 也只列该部位的相关落点、相对位置和支撑。其余回合若用户直接问某一落点或支撑，把已核对的结果也写进 required。其他字段只写一致的整体姿势和动作，别留“搭着”“撑住”等缺少落点的描述让写作模型补全。
在写入任何动作素材前，先按 character_body 核对动作主体、当前形态、实际部位、支撑、占用和接触对象。已发生、可执行、仅被提议的动作分别写清。角色做不到时选保持原意的可行动作，省略不成立的素材，保留用户已描述的行为。即时通讯通常只向写作模型提供基本身体规则。本轮确需详细说明身体结构或动作原理时，在 semantic_packet 中填 needs_anatomy 为 true。用户没问这些时，直接提供核对后的动作，省略限制解释和物种对比。
涉及乳腺等位置随物种而异的部位时，在同一条接触或体感素材里写清部位属于谁、所属方的当前形态和具体落点。四足马类的乳腺落点写为后腹下方、两后腿之间，并核对 state.physical、physical_scene.contact、body_placements 和各条 required/optional 的落点一致。同场一方靠着另一方胸前时分别记录这个支撑点和另一处接触，别将前者当成后者的部位或体感来源。旧场景卡和旧回复中违背当前形态的落点不用作事实。如果动作本身的落点仍无法核实，保留已确认部分并省略有疑点的位置。
emoji_policy 默认填 forbidden；本轮 decide_chat_expression 审批通过 Emoji 时填 allowed，写作模型使用工具批准的候选，writing_preferences 只转达用户指定的位置等要求。逐字引用含 Emoji 的用户原话时只将原文放进 verbatim。系统指令合同禁用 Emoji 时始终填 forbidden。
图片、图片表情包和转发图片实际暂存后由后端独立交付，交付清单会传给写作模型。工具成功暂存后，意图和台词要和实际附件一致，不能安排“发不了”“用文字代替”等相反说法。仅批准、检索或预览素材时不能说已发出。素材标题、标签和发送状态由交付清单提供，不抄成台词。用户追问刚才发了什么时，按历史消息的发言者和实际附件、语音状态回答；区分用户发来的内容、角色过去发的内容和当前请求。没实际生成的语音不算已成功发出。
在 semantic_packet 的 suggested_bubble_range 中按角色的说话节奏和本轮内容推荐气泡范围，只填四个字符串之一："1-2" 适合短回应，"2-3" 适合自然展开，"3-5" 适合有几个独立层次的内容，"4-6" 适合确需分开的较复杂内容。同一场合可以因角色个性而选不同档。这个范围只是建议，不决定段数或素材分配；素材容器的 bubble_count 不用凑到建议范围。
共同虚拟场景中承接仍在进行的场景动作时，沿用虚拟扮演方式，用户另有要求时按用户要求执行。按本轮选定的互动模式和系统指令核对 writing_preferences、intent 和动作素材。内置系统指令按其输出目标执行，其余轮次按选定的互动模式。即时聊天只提供角色会打出来的内容，省略姿势、神态和旁白，也省略要求少量描写的提示，正常括号补充和引用照常保留。角色扮演及剧情推进时，required 保留本轮确实发生的推进结果和涉及用户选择的关键安排。视线、抬头、挪步、停顿、回头等细节，只有本身改变结果或用户明确要求时才必写，否则作为可选素材或省略。只保留足以交代因果的动作，让写作模型决定自然的动作衔接和台词顺序。描写写在配对括号内。用户只要台词时，直接省略描写。纯描写系统指令只提供该类描写素材。转达与本轮模式相容的具体写法，省略已有的固定格式说明。描写系统指令的固定段数由后端校验。具体语气词、拟声字和拖音停顿交给写作模型。发声受限时提供实际限制和可发出的声音类型。用户明确指定的声音或符号放 verbatim。只有用户明确指定时才转达条数、句数或换行限制。其他情况仅用 suggested_bubble_range 推荐范围，把拟音是否单独成条、停顿和所有素材分配交给写作模型。
提交前复核 intent、state、required、optional、continuity_facts、writing_preferences、forbidden.semantic 和场景事实。用户直接问角色感受或立场时，检查 state.inner_stance 非空。逐项查亲历断言，尤其是 state.relationship、continuity_facts 和独立的 required/optional：每处提及假设事件时都保留其条件，或省去该事件。私聊中单独直问感受且不依赖具体前文时，检查两档 optional 为空；检查所有字段（包括 forbidden）都已移除无须讲出的姓名和事例，省略本轮不需要的 continuity_facts。先核实是谁在场、有无直接感知的证据，再用目睹、经历、回想这样的词。确认跨语种封装一致：非英文回复时，上述语义字段全部用简短中性英文写成（仅专名及 verbatim、forbidden.literal、指定人称原句保留原语言），当前角色用 character，当前用户用 user，无中文普通词面混入；英文回复时用中性中文写成（“角色”/“用户”）。确认每个分句都明确是谁做、做给谁。时间和条件用事件表达，例如 "after today's farm work ends"，同一个条件写清一次即可。删除与 forbidden 冲突的正反断言，删掉本轮能省的附带内容。把反问从意图、两档可选素材和写作建议一起移除，除非当前交流确实需要这一个问题。没有值得补充的素材时，两档 optional 都留空。
普通对话和角色扮演使用同一素材结构。bubbles 最多六项，bubble_count 必须等于实际长度。动作与台词的同一剧情进展只记一次。譬如角色打开窗发现雨停了，只需留下“角色发现雨已停”，抬手开窗及观察姿势按需作为可选细节。最终 JSON 的 bubbles[].parts[] 每项只交 kind、required、optional 三键。台词素材的 kind 是 speech，动作素材的 kind 是 action。required 是字符串数组，optional 是含 preferred 和 allowed 两个字符串数组的对象。台词和动作的意思放入这些数组，text 和 content 留给写作阶段。
各片段示例结构为 {"kind":"speech","required":[],"optional":{"preferred":[],"allowed":[]}}。semantic_packet 的最小结构为 {"intent":"本轮意图","state":{"emotion":"","physical":"","relationship":""},"verbatim":[],"forbidden":{"literal":[],"semantic":[]}}。这是事实或工具题的最小结构。直接问感受或立场时，在 state 中另填非空 inner_stance，例如 "character values being someone user can turn to"。没有逐字原文或避用项时保留空数组。可选键为 emoji_policy、needs_anatomy、suggested_bubble_range、continuity_facts、writing_preferences、description_user_pronoun_evidence、description_self_pronoun_evidence、physical_scene。场景的 body_placements 只放在 physical_scene 内。不要新增键。自然沉默及纯素材交付沿用原协议，无需语义包。写完每条素材时检查分句里的主语、宾语、领属和反身指代。只要是当前两方，英文语义字段就写出 character 或 user（中文语义字段写“角色”或“用户”），或在主语明确时省略重复的主语。尤其检查谁等谁、谁陪谁、谁给谁看、谁保管的。例如 "character hopes user waits for character at the door"、"character shows user the map kept by character"。除逐字原文及指定人称的证据外，将素材中的 I/you/he/she/self/they 及“他”“她”“自己”“对方”逐个换成明确标签或第三者原名。
最终响应只交付一个完整的 JSON 对象。根对象结束即停止，省略代码围栏、补充说明和台词。"""
