#!/usr/bin/env python3
"""Build the PonyChat introduction images.

Renders the infographics (zh / en) from the saved screenshots and HTML
templates through headless Chrome. Optionally updates screenshots from PNGs.

Usage (repo root):
    .\\.venv\\Scripts\\python.exe scripts/docs/build_intro_images.py [--raw RAW_DIR] [--only NAME ...]

Outputs go to docs/assets/intro/{screens,zh,en}. The HTML sources are written
to docs/assets/intro/src so they can be inspected or re-rendered.
"""
from __future__ import annotations

import argparse
import html
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "assets" / "intro"
SRC = OUT / "src"
SCREENS = OUT / "screens"
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")
# These URLs are relative to the HTML rendered in docs/assets/intro/src.
FONTS = "../../../../PonyChat-Website/Main/frontend/src/assets/fonts"
LOGO = "../../../../logo/logoBK512.png"

# (output name, filename in --raw, max width)
RAW_SCREENS = [
    ("android-list", "android-list.png", 640),
    ("android-chat", "android-chat.png", 640),
    ("android-story", "android-story.png", 640),
    ("android-modes", "android-modes.png", 640),
    ("android-creator", "android-creator.png", 1400),
    ("creator-presets", "creator-presets.png", 1400),
    ("web-hall", "web-hall.png", 1440),
    ("web-chat", "web-chat.png", 1440),
    ("web-music", "web-music.png", 1440),
    ("web-voice", "web-voice.png", 1440),
    ("web-mbti", "web-mbti-mlp.png", 1440),
    ("ponytown-map", "web-ponytown-map.png", 1440),
    ("ponytown-creator", "web-ponytown-creator.png", 1440),
    ("ponytown-certified", "web-ponytown-certified.png", 1440),
]

ICONS = {
    "memory": "M12 2L2 7l10 5 10-5-10-5z M2 17l10 5 10-5 M2 12l10 5 10-5",
    "bell": "M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9 M13.7 21a2 2 0 01-3.4 0",
    "mic": "M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3z M19 10v2a7 7 0 01-14 0v-2 M12 19v3",
    "users": "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2 M9 11a4 4 0 100-8 4 4 0 000 8z M23 21v-2a4 4 0 00-3-3.87 M16 3.13a4 4 0 010 7.75",
    "book": "M4 19.5A2.5 2.5 0 016.5 17H20 M4 19.5A2.5 2.5 0 006.5 22H20V2H6.5A2.5 2.5 0 004 4.5v15z",
    "game": "M6 12h4 M8 10v4 M15 13h.01 M18 11h.01 M17.32 5H6.68a4 4 0 00-3.98 3.59l-.5 5A4 4 0 006.18 18c1 0 1.9-.5 2.4-1.3L9 16h6l.42.7c.5.8 1.4 1.3 2.4 1.3a4 4 0 003.98-4.41l-.5-5A4 4 0 0017.32 5z",
    "chip": "M5 5h14v14H5z M9 9h6v6H9z M9 1v3 M15 1v3 M9 20v3 M15 20v3 M20 9h3 M20 14h3 M1 9h3 M1 14h3",
    "music": "M9 18V5l12-2v13 M9 18a3 3 0 11-6 0 3 3 0 016 0z M21 16a3 3 0 11-6 0 3 3 0 016 0z",
    "server": "M2 4h20v6H2z M2 14h20v6H2z M6 7h.01 M6 17h.01",
    "globe": "M12 2a10 10 0 100 20 10 10 0 000-20z M2 12h20 M12 2a15 15 0 010 20 15 15 0 010-20z",
    "phone": "M7 2h10a2 2 0 012 2v16a2 2 0 01-2 2H7a2 2 0 01-2-2V4a2 2 0 012-2z M12 18h.01",
    "chat": "M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z",
    "pen": "M12 20h9 M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z",
    "heart": "M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z",
    "search": "M11 19a8 8 0 100-16 8 8 0 000 16z M21 21l-4.35-4.35",
    "cloud": "M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z",
    "cube": "M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z M3.27 6.96L12 12.01l8.73-5.05 M12 22.08V12",
    "folder": "M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z",
    "terminal": "M4 17l6-6-6-6 M12 19h8",
    "check": "M20 6L9 17l-5-5",
}


def icon(name: str, size: int = 28, color: str = "currentColor") -> str:
    parts = ICONS[name].split(" M")
    parts = [parts[0]] + ["M" + p for p in parts[1:]]
    paths = "".join(f'<path d="{d}"/>' for d in parts)
    return (
        f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" '
        f'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{paths}</svg>'
    )


def e(text: str) -> str:
    return html.escape(text, quote=False)


BASE_CSS = f"""
@font-face {{ font-family: 'Outfit'; src: url('{FONTS}/outfit-700.ttf'); font-weight: 700; }}
@font-face {{ font-family: 'Outfit'; src: url('{FONTS}/outfit-500.ttf'); font-weight: 500; }}
@font-face {{ font-family: 'Inter'; src: url('{FONTS}/inter-400.ttf'); font-weight: 400; }}
@font-face {{ font-family: 'Inter'; src: url('{FONTS}/inter-600.ttf'); font-weight: 600; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
:root {{
  --bg: #0b1222; --card: rgba(30,41,59,.72); --stroke: rgba(148,163,184,.16);
  --text: #e0f2fe; --muted: #94a3b8; --dim: #64748b;
  --from: #9f86d6; --to: #4ebfcf; --mid: #bbb0ea; --btn: #7549d4; --ok: #35b890; --warn: #e8b04a;
}}
html, body {{ width: 100%; height: 100%; }}
body {{
  font-family: 'Inter', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif; color: var(--text);
  background:
    radial-gradient(ellipse 70% 55% at 50% -15%, rgba(159,134,214,.28), transparent),
    radial-gradient(ellipse 55% 45% at 105% 105%, rgba(78,191,207,.2), transparent),
    radial-gradient(ellipse 45% 40% at -5% 90%, rgba(159,134,214,.14), transparent),
    var(--bg);
  overflow: hidden; position: relative;
}}
body::before {{
  content: ''; position: absolute; inset: 0; opacity: .9;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cg fill='none' stroke='%2394a3b8' stroke-opacity='0.07'%3E%3Cpath d='M0 24h48M24 0v48'/%3E%3C/g%3E%3C/svg%3E");
}}
.wrap {{ position: relative; z-index: 1; width: 100%; height: 100%; padding: 56px 72px; display: flex; flex-direction: column; }}
.display {{ font-family: 'Outfit', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif; font-weight: 700; letter-spacing: -.02em; }}
.grad {{ background: linear-gradient(135deg, var(--from), var(--to)); -webkit-background-clip: text; background-clip: text; color: transparent; }}
.kicker {{ font-size: 18px; font-weight: 600; letter-spacing: .1em; color: var(--mid); text-transform: uppercase; }}
h1.title {{ font-size: 52px; line-height: 1.15; margin-top: 10px; }}
p.lead {{ font-size: 22px; color: var(--muted); line-height: 1.55; margin-top: 12px; }}
.card {{ background: var(--card); border: 1px solid var(--stroke); border-radius: 22px; padding: 26px 28px; box-shadow: 0 18px 50px rgba(2,6,23,.38); }}
.chip {{ display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 999px; font-size: 18px; font-weight: 600;
  border: 1px solid rgba(159,134,214,.42); background: linear-gradient(110deg, rgba(117,73,212,.25), rgba(78,191,207,.13)); color: #cfe9f6; }}
.ico {{ width: 56px; height: 56px; border-radius: 16px; display: grid; place-items: center; color: #d9d2f5;
  background: linear-gradient(135deg, rgba(159,134,214,.34), rgba(78,191,207,.22)); border: 1px solid rgba(159,134,214,.45); flex: none; }}
.brandbar {{ display: flex; align-items: center; gap: 14px; }}
.brandbar img {{ width: 48px; height: 48px; border-radius: 13px; }}
.brandbar span {{ font-family: 'Outfit'; font-weight: 700; font-size: 28px; }}
.phone {{ position: relative; border-radius: 44px; padding: 10px; background: linear-gradient(160deg, #2a3350, #111827); border: 1px solid rgba(255,255,255,.14);
  box-shadow: 0 30px 70px rgba(2,6,23,.65), 0 0 0 2px rgba(0,0,0,.4); }}
.phone img {{ display: block; width: 100%; height: auto; border-radius: 34px; }}
.foot {{ margin-top: auto; font-size: 16px; color: var(--dim); display: flex; justify-content: space-between; align-items: center; }}
"""


def page(body: str, extra_css: str = "") -> str:
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{BASE_CSS}{extra_css}</style></head><body>{body}</body></html>"


def screen(name: str) -> str:
    return f"../screens/{name}.jpg"


# --------------------------------------------------------------------------- texts
T = {
    "zh": {
        "tagline": "接入最先进的智能网络，开启你的故事",
        "hero_title": "把对话交给记忆，<br>把陪伴交给时间。",
        "hero_lead": "与 My Little Pony 角色一对一聊天。她记得你说过的话，会主动来找你，也会陪你玩一局。",
        "chips": ["长期记忆", "主动消息", "角色语音", "小马世界", "陪玩游戏"],
        "foot_hero": "ponychat.org · Android 客户端 · 网页轻量聊天",
        "cap_kicker": "核心体验",
        "cap_title": "一个会记得你的 AI 伴侣",
        "cap_lead": "围绕「人与角色」的长期关系设计，而不是泛社交。",
        "caps": [
            ("memory", "长期记忆", "整理偏好、共同经历和关系线索，在合适的时候带回对话。"),
            ("bell", "主动消息", "角色会主动问候、提起约定，并支持定时跟进与话题延续。"),
            ("mic", "角色语音", "语音回复、播放与文字同步显示，让每个角色都有自己的声音。"),
            ("users", "角色大厅", "浏览公开角色的主页、头像、相册、16 型人格与档案，也可创建自己的角色。"),
            ("book", "小马世界知识", "日常对话可结合小马知识库，让故事更贴近角色所在的世界。"),
            ("game", "游戏与陪玩", "Galgame、中国象棋、斗地主与像素小马谷，从聊天延伸到共同游玩。"),
        ],
        "modes_kicker": "会话模式",
        "modes_title": "同一位角色，三种相处方式",
        "modes_lead": "在 Android 会话标题下一键切换；各模式拥有独立的上下文与数据边界。",
        "modes": [
            ("chat", "普通", "Chat", ["日常私聊与临时群聊", "长期记忆 · 主动消息", "语音回复与轻量陪玩"], "有长期记忆"),
            ("pen", "创造", "Create", ["独立的创作会话", "可管理上下文与回复版本", "适合构思情节与写作"], "独立上下文"),
            ("game", "游戏", "Game", ["好感度导向的 Galgame", "环境、身体与心理分层", "与普通长期记忆隔离"], "记忆隔离"),
        ],
        "modes_note": "剧情模式（独立剧本与结局重玩）仍在规划中。",
        "arch_kicker": "它如何运作",
        "arch_title": "从手机到本地模型的完整链路",
        "arch_lead": "对话后端运行在自有主机上，网页、网盘与音乐站由海外服务器托管。",
        "arch_clients": "客户端",
        "arch_backend": "后端",
        "arch_entry": "访问入口",
        "arch_core": "PonyChat 后端 · FastAPI + SQLite",
        "arch_models": "模型与服务",
        "arch_sites": "独立站点",
        "clients": [("phone", "Android App", "完整体验：聊天、创造、游戏"), ("globe", "官网 · 网页聊天", "下载、轻量聊天、角色大厅"), ("chip", "Companion", "自研设备上的受控操作（开发验证）")],
        "entries": ["HTTPS 入口（国内线路）", "HTTPS 入口（海外线路）", "最新 APK 分发"],
        "core": ["对话 Agent", "长期记忆", "主动消息", "角色大厅与素材", "游戏与陪玩", "管理后台"],
        "models": [("cloud", "大语言模型", "云端认知链 + 本地 Gemma 表达"), ("mic", "语音合成", "Qwen3TTS · CosyVoice"), ("search", "搜索", "自托管搜索服务"), ("book", "小马知识库", "MLP RAG 检索")],
        "sites": ["官网", "PonyDrive 网盘", "MLP Music", "MBTI 测试", "像素小马谷", "语音实验室", "LLM 聊天站"],
        "eco_kicker": "生态版图",
        "eco_title": "不止是聊天：围绕小马的一整个小宇宙",
        "eco_lead": "App、网页与独立子站，共同围绕小马角色展开。",
        "eco_hub": "PonyChat",
        "eco_hub_sub": "My Little Pony 角色 AI 伴侣",
        "eco_nodes": [
            ("phone", "Android 客户端", "聊天 · 创造 · 游戏 · 语音"),
            ("globe", "官网与网页聊天", "无需注册即可体验"),
            ("users", "角色大厅", "认证角色与公开档案"),
            ("music", "MLP Music", "播放器 · 歌词 · 乐谱跟谱"),
            ("cube", "像素小马谷", "地图 · 角色工坊 · 图鉴"),
            ("mic", "语音实验室", "CosyVoice / Qwen3TTS"),
            ("heart", "MBTI 测试", "标准版与小马情境版"),
            ("folder", "PonyDrive", "独立私人网盘"),
            ("chip", "Companion", "自研设备受控操作"),
            ("terminal", "LLM 聊天站", "OpenAI 兼容接口前端"),
        ],
        "road_kicker": "进展与规划",
        "road_title": "从聊天，走向真正的陪伴",
        "road_lead": "以「追平网恋体验」为长期目标，逐阶段推进。",
        "road_status": {"done": "已完成", "doing": "进行中", "todo": "待开始", "dev": "开发验证"},
        "road": [
            ("done", "基础能力", "后端、Android、主站与核心聊天链路"),
            ("done", "长期记忆", "记忆提取、上下文摘要与合规基础"),
            ("done", "主动消息", "角色主动找你，定时跟进"),
            ("doing", "聊天陪玩 + 语音", "本机 TTS 语音回复，陪玩持续完善"),
            ("todo", "音乐共同欣赏", "与记忆和主动消息联动"),
            ("todo", "视频共同讨论", "链接解析与画面讨论"),
            ("dev", "游戏 AI / 设备执行", "象棋、斗地主可用；Companion 首轮闭环"),
        ],
    },
    "en": {
        "tagline": "Step into a smarter network, and begin your story",
        "hero_title": "Hand your conversations<br>to memory, and companionship to time.",
        "hero_lead": "One-on-one chats with My Little Pony characters. She remembers what you said, reaches out first, and plays a round with you.",
        "chips": ["Long-term memory", "Proactive messages", "Character voice", "Pony world", "Play together"],
        "foot_hero": "ponychat.org · Android app · lightweight web chat",
        "cap_kicker": "Core experience",
        "cap_title": "An AI companion that remembers you",
        "cap_lead": "Designed around lasting relationships between people and characters, not general social networking.",
        "caps": [
            ("memory", "Long-term memory", "Preferences, shared moments and relationship cues are organised and brought back at the right time."),
            ("bell", "Proactive messages", "Characters greet you, bring up promises and follow up on schedule."),
            ("mic", "Character voice", "Voice replies with synchronised text, so every character has a voice of their own."),
            ("users", "Character hall", "Browse public characters, albums, 16-type personalities and profiles — or create your own."),
            ("book", "Pony-world knowledge", "Everyday chats can draw on a Pony knowledge base to stay true to the world."),
            ("game", "Games & play", "Galgame, Chinese chess, Dou Dizhu and Pixel Ponyville extend chat into shared play."),
        ],
        "modes_kicker": "Conversation modes",
        "modes_title": "One character, three ways to spend time",
        "modes_lead": "Switch with one tap under the conversation title on Android; each mode keeps its own context and data boundary.",
        "modes": [
            ("chat", "Chat", "Normal", ["Daily private chat and temporary group chat", "Long-term memory · proactive messages", "Voice replies and light companion play"], "Remembers you"),
            ("pen", "Create", "Creation", ["A separate writing session", "Manage context and reply versions", "For plotting and storytelling"], "Own context"),
            ("game", "Game", "Galgame", ["Affection-driven Galgame", "Scene · body · inner-thought layers", "Isolated from chat memory"], "Isolated memory"),
        ],
        "modes_note": "Story mode (standalone scripts with replayable endings) is still being planned.",
        "arch_kicker": "How it works",
        "arch_title": "The full path from phone to local models",
        "arch_lead": "The chat backend runs on our own host; the website, drive and music site are hosted overseas.",
        "arch_clients": "Clients",
        "arch_backend": "Backend",
        "arch_entry": "Entry points",
        "arch_core": "PonyChat backend · FastAPI + SQLite",
        "arch_models": "Models & services",
        "arch_sites": "Standalone sites",
        "clients": [("phone", "Android app", "Full experience: chat, create, play"), ("globe", "Website · web chat", "Download, light chat, character hall"), ("chip", "Companion", "Controlled actions on our own device (in validation)")],
        "entries": ["HTTPS entry (China route)", "HTTPS entry (overseas route)", "Latest APK distribution"],
        "core": ["Chat agent", "Long-term memory", "Proactive messages", "Character hall & assets", "Games & companion play", "Admin console"],
        "models": [("cloud", "Language models", "Cloud reasoning chain + local Gemma"), ("mic", "Speech synthesis", "Qwen3TTS · CosyVoice"), ("search", "Search", "Self-hosted search service"), ("book", "Pony knowledge base", "MLP RAG retrieval")],
        "sites": ["Website", "PonyDrive", "MLP Music", "MBTI quiz", "Pixel Ponyville", "Voice Lab", "LLM chat site"],
        "eco_kicker": "The ecosystem",
        "eco_title": "More than chat: a small universe around Ponies",
        "eco_lead": "The app, the web and standalone sites all revolve around the Pony characters.",
        "eco_hub": "PonyChat",
        "eco_hub_sub": "AI companionship with My Little Pony characters",
        "eco_nodes": [
            ("phone", "Android app", "Chat · create · play · voice"),
            ("globe", "Website & web chat", "Try it without signing up"),
            ("users", "Character hall", "Certified characters & profiles"),
            ("music", "MLP Music", "Player · lyrics · score follow"),
            ("cube", "Pixel Ponyville", "Map · pony workshop · gallery"),
            ("mic", "Voice Lab", "CosyVoice / Qwen3TTS"),
            ("heart", "MBTI quiz", "Standard and Pony editions"),
            ("folder", "PonyDrive", "Standalone private drive"),
            ("chip", "Companion", "Controlled device actions"),
            ("terminal", "LLM chat site", "OpenAI-compatible front end"),
        ],
        "road_kicker": "Progress & roadmap",
        "road_title": "From chatting to real companionship",
        "road_lead": "Our long-term goal is to match the feeling of an online relationship, one stage at a time.",
        "road_status": {"done": "Done", "doing": "In progress", "todo": "Planned", "dev": "In validation"},
        "road": [
            ("done", "Foundations", "Backend, Android, website and core chat pipeline"),
            ("done", "Long-term memory", "Memory extraction, summaries and compliance basics"),
            ("done", "Proactive messages", "Characters reach out and follow up on schedule"),
            ("doing", "Chat companion + voice", "Local TTS voice replies; companion play keeps improving"),
            ("todo", "Listening together", "Linked with memory and proactive messages"),
            ("todo", "Watching together", "Link parsing and on-screen discussion"),
            ("dev", "Game AI / device control", "Chess and Dou Dizhu playable; first Companion loop closed"),
        ],
    },
}


# --------------------------------------------------------------------------- renderers
def r_hero(lang: str) -> tuple[str, int, int]:
    t = T[lang]
    chips = "".join(f'<span class="chip">{e(c)}</span>' for c in t["chips"])
    css = """
    .hero { display: grid; grid-template-columns: 1fr 640px; gap: 40px; flex: 1; min-height: 0; }
    .left { display: flex; flex-direction: column; justify-content: center; padding-bottom: 20px; }
    .left h1 { font-size: 66px; line-height: 1.12; margin: 22px 0 22px; }
    .left p { font-size: 25px; color: var(--muted); line-height: 1.6; max-width: 700px; }
    .chips { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 34px; max-width: 760px; }
    .right { position: relative; }
    .right .phone { position: absolute; width: 260px; }
    .p1 { left: -10px; top: 120px; transform: rotate(-6deg); }
    .p2 { left: 175px; top: 10px; z-index: 2; width: 300px !important; }
    .p3 { left: 360px; top: 130px; transform: rotate(6deg); }
    .tag { font-size: 20px; color: var(--mid); margin-top: 6px; }
    """
    body = f"""
    <div class="wrap" style="padding:56px 72px 40px">
      <div class="brandbar"><img src="{LOGO}"><span>PonyChat</span></div>
      <div class="hero">
        <div class="left">
          <div class="kicker">{e(t['tagline'])}</div>
          <h1 class="display grad">{t['hero_title']}</h1>
          <p>{e(t['hero_lead'])}</p>
          <div class="chips">{chips}</div>
        </div>
        <div class="right">
          <div class="phone p1"><img src="{screen('android-list')}"></div>
          <div class="phone p3"><img src="{screen('android-story')}"></div>
          <div class="phone p2"><img src="{screen('android-chat')}"></div>
        </div>
      </div>
      <div class="foot"><span>{e(t['foot_hero'])}</span><span>My Little Pony fan project</span></div>
    </div>"""
    return page(body, css), 1600, 900


def r_capabilities(lang: str) -> tuple[str, int, int]:
    t = T[lang]
    cards = "".join(
        f'<div class="card cap"><div class="ico">{icon(i, 30)}</div><div><h3 class="display">{e(h)}</h3><p>{e(d)}</p></div></div>'
        for i, h, d in t["caps"]
    )
    css = """
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 36px; flex: 1; }
    .cap { display: flex; flex-direction: column; gap: 20px; }
    .cap h3 { font-size: 34px; margin-bottom: 12px; }
    .cap p { font-size: 23px; line-height: 1.6; color: var(--muted); }
    """
    body = f"""<div class="wrap">
      <div class="kicker">{e(t['cap_kicker'])}</div>
      <h1 class="title display">{e(t['cap_title'])}</h1><p class="lead">{e(t['cap_lead'])}</p>
      <div class="grid">{cards}</div>
      <div class="foot"><span>PonyChat · ponychat.org</span><span>01 / Core</span></div></div>"""
    return page(body, css), 1600, 960


def r_modes(lang: str) -> tuple[str, int, int]:
    t = T[lang]
    cols = ""
    for ic, name, sub, items, badge in t["modes"]:
        lis = "".join(f"<li>{e(x)}</li>" for x in items)
        cols += f"""<div class="card mode"><div class="mhead"><div class="ico">{icon(ic, 30)}</div>
          <div><div class="display mname">{e(name)}</div><div class="msub">{e(sub)}</div></div></div>
          <ul>{lis}</ul><span class="chip">{e(badge)}</span></div>"""
    css = """
    .row { display: grid; grid-template-columns: 1fr 1fr 1fr 330px; gap: 24px; margin-top: 34px; flex: 1; min-height: 0; }
    .mode { display: flex; flex-direction: column; gap: 18px; padding-block: 22px; }
    .mhead { display: flex; align-items: center; gap: 18px; }
    .mname { font-size: 38px; } .msub { font-size: 18px; color: var(--mid); letter-spacing: .08em; text-transform: uppercase; }
    .mode ul { list-style: none; display: grid; gap: 16px; font-size: 24px; color: #cbd5e1; line-height: 1.4; align-content: start; flex: 1; }
    .mode li { padding-left: 26px; position: relative; }
    .mode li::before { content: ''; position: absolute; left: 0; top: .6em; width: 10px; height: 10px; border-radius: 50%; background: linear-gradient(135deg, var(--from), var(--to)); }
    .mode .chip { align-self: flex-start; }
    .shot { position: relative; display: flex; justify-content: center; align-items: flex-start; overflow: hidden; border-radius: 22px; }
    .shot .phone { height: 100%; max-width: 100%; }
    .shot .phone img { width: auto; max-width: 100%; height: 100%; object-fit: contain; }
    .note { margin: 20px 0 14px; font-size: 19px; color: var(--muted); }
    """
    body = f"""<div class="wrap">
      <div class="kicker">{e(t['modes_kicker'])}</div>
      <h1 class="title display">{e(t['modes_title'])}</h1><p class="lead">{e(t['modes_lead'])}</p>
      <div class="row">{cols}<div class="shot"><div class="phone"><img src="{screen('android-modes')}"></div></div></div>
      <p class="note">{e(t['modes_note'])}</p>
      <div class="foot"><span>PonyChat · Android</span><span>02 / Modes</span></div></div>"""
    return page(body, css), 1600, 800


def r_architecture(lang: str) -> tuple[str, int, int]:
    t = T[lang]
    clients = "".join(
        f'<div class="card node"><div class="ico">{icon(i, 26)}</div><div><b>{e(h)}</b><span>{e(d)}</span></div></div>' for i, h, d in t["clients"]
    )
    entries = "".join(f'<div class="pill">{e(x)}</div>' for x in t["entries"])
    core = "".join(f'<div class="pill core">{e(x)}</div>' for x in t["core"])
    models = "".join(
        f'<div class="card node small"><div class="ico s">{icon(i, 22)}</div><div><b>{e(h)}</b><span>{e(d)}</span></div></div>' for i, h, d in t["models"]
    )
    sites = "".join(f'<span class="chip sm">{e(x)}</span>' for x in t["sites"])
    css = """
    .wrap { padding-top: 44px; }
    h1.title { font-size: 46px; }
    .layers { display: grid; gap: 14px; margin-top: 22px; flex: 1; min-height: 0; }
    .layer { display: grid; grid-template-columns: 170px 1fr; gap: 20px; align-items: center; }
    .lname { font-size: 18px; font-weight: 600; color: var(--mid); letter-spacing: .06em; text-align: right; }
    .three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
    .four { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
    .node { display: flex; align-items: center; gap: 16px; padding: 16px 20px; }
    .node b { display: block; font-size: 21px; font-family: 'Outfit', 'Microsoft YaHei UI', sans-serif; }
    .node span { display: block; font-size: 16px; color: var(--muted); margin-top: 3px; line-height: 1.4; }
    .node.small { padding: 14px 16px; } .ico.s { width: 44px; height: 44px; border-radius: 13px; }
    .pill { text-align: center; padding: 12px 14px; border-radius: 14px; font-size: 19px; font-weight: 600; background: rgba(51,65,85,.55); border: 1px dashed rgba(159,134,214,.5); color: #d5e6f2; }
    .pill.core { background: linear-gradient(135deg, rgba(117,73,212,.35), rgba(78,191,207,.2)); border: 1px solid rgba(159,134,214,.5); border-style: solid; }
    .corebox { padding: 18px 22px; border-radius: 22px; border: 1px solid rgba(159,134,214,.5); background: rgba(30,41,59,.6); box-shadow: 0 0 60px rgba(159,134,214,.15); }
    .corebox h4 { font-family: 'Outfit'; font-size: 22px; margin-bottom: 12px; }
    .six { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; }
    .arrow { text-align: center; color: var(--dim); font-size: 22px; line-height: .6; }
    .chip.sm { font-size: 17px; padding: 6px 14px; margin: 3px; }
    .sites { display: flex; flex-wrap: wrap; }
    """
    body = f"""<div class="wrap">
      <div class="kicker">{e(t['arch_kicker'])}</div>
      <h1 class="title display">{e(t['arch_title'])}</h1><p class="lead" style="font-size:20px;margin-top:6px">{e(t['arch_lead'])}</p>
      <div class="layers">
        <div class="layer"><div class="lname">{e(t['arch_clients'])}</div><div class="three">{clients}</div></div>
        <div class="arrow">▼</div>
        <div class="layer"><div class="lname">{e(t['arch_entry'])}</div><div class="three">{entries}</div></div>
        <div class="arrow">▼</div>
        <div class="layer"><div class="lname">{e(t['arch_backend'])}</div><div class="corebox"><h4>{e(t['arch_core'])}</h4><div class="six">{core}</div></div></div>
        <div class="arrow">▼</div>
        <div class="layer"><div class="lname">{e(t['arch_models'])}</div><div class="four">{models}</div></div>
        <div class="layer" style="margin-top:6px"><div class="lname">{e(t['arch_sites'])}</div><div class="sites">{sites}</div></div>
      </div>
      <div class="foot" style="margin-top:12px"><span>PonyChat · ponychat.org</span><span>03 / Architecture</span></div></div>"""
    return page(body, css), 1600, 1000


def r_ecosystem(lang: str) -> tuple[str, int, int]:
    t = T[lang]
    nodes = ""
    for ic, h, d in t["eco_nodes"]:
        nodes += f'<div class="card eco"><div class="ico">{icon(ic, 28)}</div><div><b>{e(h)}</b><span>{e(d)}</span></div></div>'
    css = """
    .stage { display: grid; grid-template-columns: 1fr 1fr 1fr; grid-template-rows: repeat(4, 1fr); gap: 20px 24px; margin-top: 30px; flex: 1; min-height: 0; }
    .eco { display: flex; align-items: center; gap: 18px; padding: 18px 22px; }
    .eco b { display: block; font-family: 'Outfit', 'Microsoft YaHei UI', sans-serif; font-size: 24px; }
    .eco span { display: block; font-size: 17px; color: var(--muted); margin-top: 4px; }
    .hub { grid-column: 2; grid-row: 2 / span 2; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 28px; gap: 14px;
      background: linear-gradient(145deg, rgba(117,73,212,.45), rgba(78,191,207,.28)); border: 1px solid rgba(187,176,234,.65); box-shadow: 0 0 90px rgba(159,134,214,.32); }
    .hub img { width: 112px; height: 112px; border-radius: 28px; box-shadow: 0 10px 40px rgba(0,0,0,.5); }
    .hub b { font-family: 'Outfit'; font-size: 40px; }
    .hub span { font-size: 19px; color: #d3dcf7; padding: 0 28px; text-align: center; }
    """
    # explicit placement: hub in the centre, 10 nodes around it
    place = [(1, 1), (2, 1), (3, 1), (1, 2), (3, 2), (1, 3), (3, 3), (1, 4), (2, 4), (3, 4)]
    cells = ""
    for (ic, h, d), (c, r) in zip(t["eco_nodes"], place):
        cells += f'<div class="card eco" style="grid-column:{c};grid-row:{r}"><div class="ico">{icon(ic, 28)}</div><div><b>{e(h)}</b><span>{e(d)}</span></div></div>'
    body = f"""<div class="wrap">
      <div class="kicker">{e(t['eco_kicker'])}</div>
      <h1 class="title display">{e(t['eco_title'])}</h1><p class="lead">{e(t['eco_lead'])}</p>
      <div class="stage">{cells}
        <div class="hub"><img src="{LOGO}"><b>{e(t['eco_hub'])}</b><span>{e(t['eco_hub_sub'])}</span></div></div>
      <div class="foot"><span>PonyChat · ponychat.org</span><span>04 / Ecosystem</span></div></div>"""
    return page(body, css), 1600, 1000


def r_roadmap(lang: str) -> tuple[str, int, int]:
    t = T[lang]
    colors = {"done": "var(--ok)", "doing": "var(--to)", "todo": "var(--dim)", "dev": "var(--warn)"}
    items = ""
    for i, (st, name, desc) in enumerate(t["road"], 1):
        items += f"""<div class="step"><div class="dot" style="background:{colors[st]}">{icon('check', 18, '#0b1222') if st == 'done' else i}</div>
          <div class="card sc"><span class="st" style="color:{colors[st]};border-color:{colors[st]}">{e(t['road_status'][st])}</span>
          <h3 class="display">{e(name)}</h3><p>{e(desc)}</p></div></div>"""
    css = """
    .track { position: relative; display: grid; grid-template-columns: repeat(7, 1fr); gap: 14px; margin-top: 44px; align-content: start; }
    .track::before { content: ''; position: absolute; left: 3%; right: 3%; top: 17px; height: 4px; border-radius: 2px; background: linear-gradient(90deg, var(--ok) 0 40%, var(--to) 45%, rgba(100,116,139,.6) 60%); }
    .step { position: relative; display: flex; flex-direction: column; gap: 22px; }
    .dot { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; color: #0b1222; font-size: 18px; position: relative; z-index: 1; box-shadow: 0 0 0 6px var(--bg); }
    .sc { padding: 20px 18px; flex: 1; }
    .sc h3 { font-size: 26px; margin: 14px 0 10px; line-height: 1.25; }
    .sc p { font-size: 19px; color: var(--muted); line-height: 1.55; }
    .st { display: inline-block; font-size: 15px; font-weight: 600; padding: 3px 10px; border-radius: 999px; border: 1px solid; }
    """
    body = f"""<div class="wrap">
      <div class="kicker">{e(t['road_kicker'])}</div>
      <h1 class="title display">{e(t['road_title'])}</h1><p class="lead">{e(t['road_lead'])}</p>
      <div class="track">{items}</div>
      <div class="foot"><span>PonyChat · ponychat.org</span><span>05 / Roadmap</span></div></div>"""
    return page(body, css), 1600, 700


RENDERERS = {
    "hero": r_hero,
    "capabilities": r_capabilities,
    "modes": r_modes,
    "architecture": r_architecture,
    "ecosystem": r_ecosystem,
    "roadmap": r_roadmap,
}


# --------------------------------------------------------------------------- pipeline
def to_jpeg(src: Path, dst: Path, max_width: int, quality: int = 86) -> None:
    img = Image.open(src)
    if img.mode in ("RGBA", "LA", "P"):
        bg = Image.new("RGB", img.size, (15, 23, 42))
        rgba = img.convert("RGBA")
        bg.paste(rgba, mask=rgba.split()[-1])
        img = bg
    else:
        img = img.convert("RGB")
    if img.width > max_width:
        img = img.resize((max_width, round(img.height * max_width / img.width)), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst, "JPEG", quality=quality, optimize=True, progressive=True)


def prepare_screens(raw: Path) -> None:
    for name, filename, width in RAW_SCREENS:
        path = raw / filename
        if path.is_file():
            to_jpeg(path, SCREENS / f"{name}.jpg", width)


def render(name: str, lang: str) -> Path:
    doc, width, height = RENDERERS[name](lang)
    SRC.mkdir(parents=True, exist_ok=True)
    html_path = SRC / f"{name}.{lang}.html"
    html_path.write_text(doc, encoding="utf-8")
    out_dir = OUT / lang
    out_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / f"{name}.png"
        profile = Path(tmp) / "profile"
        subprocess.run(
            [str(CHROME), "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1",
             f"--user-data-dir={profile}", f"--window-size={width},{height}", "--virtual-time-budget=4000",
             f"--screenshot={png}", html_path.as_uri()],
            check=True, capture_output=True,
        )
        dst = out_dir / f"{name}.jpg"
        to_jpeg(png, dst, width, 90)
    return dst


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw", type=Path, help="Directory holding new Android or web screenshots as PNGs")
    parser.add_argument("--only", nargs="*", help="Render only these infographic names")
    parser.add_argument("--no-screens", action="store_true")
    args = parser.parse_args()
    if args.raw and not args.no_screens:
        prepare_screens(args.raw)
    for name in args.only or RENDERERS:
        for lang in ("zh", "en"):
            print("rendered", render(name, lang).relative_to(ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
