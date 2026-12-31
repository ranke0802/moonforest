# MoonForest

![MoonForest](https://raw.githubusercontent.com/ranke0802/moonforest/archer/ArcherPreview/public/v03/share-0.4.jpg)

A dark fantasy action RPG that runs in your browser. You ride to a village at the edge of a forest and look for the Saint who vanished there. In the second chapter, you are the Saint.

**Play now: https://moonforest.pages.dev**

Free, nothing to install, no account. It runs on a PC and on a phone held sideways, in the latest Chrome, Edge or Safari with graphics acceleration turned on. English, 한국어, 日本語, Tiếng Việt, 简体中文. Your saves stay in your browser; you can export them to a file.

## Two chapters

1. **The Warrior.** Rika comes home after five years as a mercenary. Elena, an apprentice saint, has not been heard from in six months, and the Church wants her found. Rika asks around the village and follows the trail across the plains and through the forest to a cave.
2. **Elena's Spring.** One year earlier. You play Elena, who heals and throws light, and Joachim, who guards the palisade with a longsword, and you change between them in a fight.

"New Game" lets you begin with either. If you have not played before, begin with the first.

## Controls

| | PC | Phone |
|---|---|---|
| Move | W A S D | left thumb |
| Turn the camera | drag with the right mouse button | drag the screen |
| Quick cut | left click, or J | tap the sword button |
| Take a guard, then cut from guard to guard | hold left click and drag, or hold J and press W A S D | hold the sword button and drag |
| Parry | move your guard to the side that turns red | the same |
| Dodge, sprint | Shift, hold Shift | boot button, hold it |
| Jump | Space | jump button |
| Talk, look | E | the sword button turns into a speech bubble |
| Horse | H | horse's-head button |
| Potions | 1 to 4 | potion button |
| Bag, status and skills | I, C | buttons at the top |
| Chapter 2: change places, heal | Tab, F | the other's portrait, healing button |

A guard you hold also blocks. An enemy that has begun an attack does not stop because you hit it: deal with the attack first.

## How it is made

One developer makes MoonForest with AI tools: ChatGPT and Gemini for the 2D art, Meshy and Tripo for the 3D models, ElevenLabs for the music, part of the sound effects and the narration of the prologue, Claude and Codex (and in December Gemini) for the code. What each of them made is written in [NOTICE.txt](https://github.com/ranke0802/moonforest/blob/archer/ArcherPreview/public/NOTICE.txt). The engine is [Babylon.js](https://www.babylonjs.com/).

## Credits

- AI tools, models, motion, software: [NOTICE.txt](https://github.com/ranke0802/moonforest/blob/archer/ArcherPreview/public/NOTICE.txt)
- Sounds: [AUDIO_CREDITS.txt](https://github.com/ranke0802/moonforest/blob/archer/ArcherPreview/public/AUDIO_CREDITS.txt), horse: [AUDIO_CREDITS.txt](https://github.com/ranke0802/moonforest/blob/archer/ArcherPreview/public/v03/horse-audio-r1/AUDIO_CREDITS.txt)
- Licenses of the bundled software: [THIRD_PARTY_LICENSES.txt](https://github.com/ranke0802/moonforest/blob/archer/ArcherPreview/public/THIRD_PARTY_LICENSES.txt)

## Running it from the source

Node 24 (22.12 at least). The web game is in [`ArcherPreview/`](https://github.com/ranke0802/moonforest/tree/archer/ArcherPreview) on the `archer` branch.

```sh
git checkout archer
npm run setup    # installs what ArcherPreview needs
npm run dev      # then open http://127.0.0.1:4173/moonforest-0.4.html
npm test
```

## Licence

No open-source licence is given for this repository as a whole. Assets of others keep the terms of their makers, as named in the credits.

An earlier Unity prototype in this repository is described in [Docs/unity-prototype.md](Docs/unity-prototype.md).

---

## 한국어

브라우저에서 바로 하는 다크 판타지 액션 RPG입니다. 사라진 성녀를 찾아 숲의 경계 마을로 갑니다. 2장에서는 그 성녀가 되어 플레이합니다.

**바로 하기: https://moonforest.pages.dev** (무료, 설치와 가입 없음, PC와 가로로 든 폰, 최신 크롬·엣지·사파리)

- **1장 전사 편**: 오 년 만에 고향에 돌아온 용병 리카가, 여섯 달째 소식이 끊긴 견습 성녀 엘레나를 찾습니다.
- **2장 엘레나의 봄**: 일 년 전입니다. 치유하고 빛을 쏘는 엘레나와, 장검으로 목책을 지키는 요아힘을 번갈아 플레이합니다.
- 조작은 위의 표와 같고, 게임이 처음 싸움에서 하나씩 알려 줍니다.
- 개발자 한 사람이 AI 도구로 만듭니다: 2D 그림은 ChatGPT와 Gemini, 3D 모델은 Meshy와 Tripo, 음악과 효과음 일부와 프롤로그 낭독은 ElevenLabs, 코드는 Claude와 Codex(12월에는 Gemini도). 무엇을 무엇으로 만들었는지는 [NOTICE.txt](https://github.com/ranke0802/moonforest/blob/archer/ArcherPreview/public/NOTICE.txt)에 있습니다.
- 저장소 전체에 오픈소스 라이선스를 부여하지 않았습니다. 다른 사람의 자산은 각자의 조건을 따릅니다.
- 같은 저장소에 있는 이전 Unity 시제품의 글은 [Docs/unity-prototype.md](Docs/unity-prototype.md)로 옮겼습니다.
