# VIBEVILLE 리메이크

브라우저에서 자유롭게 탐험할 수 있는 스타일라이즈 3D 해안 마을 **VIBEVILLE**을
Three.js(TypeScript + Vite, WebGL2)로 재구현한 프로젝트입니다. 두 개의 장면
(**Saffron Reach** — 염색공 마을, **Tern Inlet** — 강변 포구)과 세 가지 시간대
(**Daylight / Dusk / Night**), 밀짚모자와 빨간 스카프, 큰 배낭을 맨 여행자와
그 뒤를 따르는 거위 네 마리가 포함됩니다.

- **원본/출처**: [vibeville.ynot.games/remake/en](https://vibeville.ynot.games/remake/en/)
- **원본 영상 게시물**: [Danny Postma의 X 게시물](https://x.com/dannypostma/status/2125521082711244920)
- **배포 페이지 (GitHub Pages)**: https://sigco3111.github.io/vibeville-remake-Ember-1.1/

> `refs/` 폴더의 이미지 16장은 비교·검증을 위한 참조 프레임입니다.

## 실행 방법

```bash
pnpm install
pnpm dev        # http://0.0.0.0:5288 에서 개발 서버 실행
```

브라우저에서 http://localhost:5288 을 엽니다. 프로덕션 빌드는 `pnpm build`로
생성합니다. GitHub Pages 배포는 `main` 브랜치 푸시 시 GitHub Actions
(`.github/workflows/deploy.yml`)가 `VITE_BASE=/vibeville-remake-Ember-1.1/`
환경으로 빌드해 배포합니다.

## 조작법

- **드래그** — 카메라 궤도 회전(orbit), **스크롤** — 줌. 카메라는 여행자를 따라갑니다.
- **WASD**(방향키 포함) — 여행자 이동. 팔 흔들림과 발걸음, 흔들리는 스카프가 애니메이션됩니다.
- **H** — 전체 UI 숨기기/다시 표시.
- 오른쪽 위 드롭다운 — 장면(Saffron Reach / Tern Inlet)과 시간대(Daylight / Dusk / Night) 전환.

## 구현 내용

### 장면 구성

- **Saffron Reach**: 언덕 위 풍차(도는 붉은 날개), 태양 문양이 그려진 진한 파란
  목조 기둥집, 굴뚝에서 연기가 나는 붉은 기와집들, 줄에 걸린 빨강·노랑·파랑
  염색 천, 시장 정자 아래 노랑·빨강·파랑 염료 통 세 개, 천이 나선형으로 감긴
  높은 탑과 건조대, 돌 아치 다리와 언덕 돌계단, 밀밭·채소밭, 양과 거위,
  줄무늬 차양이 있는 선착장과 매든 돛단배, 가로등·통·수레·오렌지 바구니·토기,
  멀리 보이는 거대한 회백색 바위 아치.
- **Tern Inlet**: 굽이치는 강과 모래사장, 줄무늬 차양 선착장과 돛단배, 파란
  기둥집, 붉은 기와 오두막, 헛간, 양, 라벤더·양귀비·야생화가 가득한 초원,
  멀리 V자 대형으로 나는 새 떼.

### 표현 방식

- **붓놀림**: 모든 표면에 캔버스 절차 생성 구아슈 스트로크 텍스처(초원, 기와,
  목재 판자, 돌담, 초가, 수목, 암층)를 적용하고, 월드 공간 기반 브러시 노이즈를
  재질 셰이더에 주입해 명암 경계 자체가 붓터치처럼 깨지도록 했습니다.
- **수목**: 주황빛 가을 활엽수를 잎 덩어리 클러스터로, 짙은 녹색 사이프러스와
  우산소나무를 별도로 제작했습니다.
- **구름**: 햇빛 받는 윗부분이 밝고 아랫부분이 청회색인 볼륨감 있는 만화풍
  적운을 구체 클러스터로 만들었습니다.
- **산과 바위**: 낮은 폴리곤 면과 암층 방향 브러시마크를 결합했고, 먼 산에는
  대기 원근법을 적용했습니다.
- **물**: 터콰이즈 수면에 흰색 붓터치 물결, 해안 거품 띠, 반사(Reflector)를
  적용했습니다. 반사 렌더링은 건물·나무·배·캐릭터 등 주요 객체만으로 제한하고
  (풀·꽃·구름·연기는 별도 레이어로 반사 패스에서 제외), 반사 타깃은 768px,
  MSAA 없음, 그림자는 격프레임 갱신으로 GPU 부하를 관리합니다.
- **밤**: 짙은 파란 팔레트, 달과 별, 실제 포인트 라이트인 가로등·랜턴,
  물가에 부서져 비치는 빛줄기, 건물·나무 모서리를 스치는 달빛.

### 주변 애니메이션

풍차 날개 회전, 굴뚝 연기, 하늘을 가로지르는 새 떼, 흔들리는 배, 움직이는
물결, 바람에 흔들리는 풀과 천, 풀을 뜯는 양과 졸졸 따라오는 거위.

## 검증 도구

```bash
pnpm shots           # 카메라 프리셋 16종 캡처 + 원본과 나란히 비교 (shots/compare_*.jpg)
pnpm shots --perf    # 프리셋별 FPS 측정 (shots/perf.json)
pnpm shots --soak    # 장면/조명 30회 전환 후 리소스 증가 검증
node scripts/walk-test.mjs   # WASD 이동 스모크 테스트
```

`window.__VIBEVILLE__` 디버그 API가 장면/조명 전환, 카메라 프리셋 선택,
프레임 시간·드로우 콜·삼각형 수·`renderer.info.memory`·WebGL 컨텍스트 손실
여부 보고, `WEBGL_debug_renderer_info` 기반 렌더러 확인을 제공합니다.

### 성능 측정 결과

헤드리스 Chrome에서 `WEBGL_debug_renderer_info`로 확인한 렌더러는
**ANGLE Metal Renderer: Apple M4**(실제 GPU, SwiftShader가 아님)입니다.
1728×972에서 전 프리셋 60fps(16.6ms, vsync 상한)를 측정했고, 프레임당
삼각형은 약 5.3만~8만으로 100만 삼각형 예산보다 훨씬 아래입니다.
소크 테스트에서는 전환 30회 후에도 지오메트리/텍스처 수가 변하지 않았습니다.
자세한 기록은 `PROGRESS.md`와 `shots/perf.json`에 있습니다.

## 프로젝트 구조

- `src/main.ts` — 렌더러, 하늘·조명 리그, 컨트롤, 여행자+거위 추종, 카메라 프리셋, 디버그 API
- `src/world.ts` — 지형 높이맵과 정점 색상, 두 장면 조립, 물 반사, 거품, 산맥, 바위 아치
- `src/builders.ts` — 주택·풍차·나선탑·나무·배·선착장·다리·소품·생물 제작자, 인스턴싱 산포
- `src/textures.ts` / `src/materials.ts` — 절차적 구아슈 텍스처와 월드 공간 브러시 셰이더
- `STYLE.md` — 팔레트·재질·조명 스터디, `PROGRESS.md` — 마일스톤 로그와 측정 기록

## 원본 프롬프트

이 프로젝트는 아래 원본 프롬프트(출처:
https://vibeville.ynot.games/remake/en/)를 지침으로 한 번의 패스로 제작했습니다.

<details>
<summary>원본 프롬프트 전문 보기</summary>

# Recreate VIBEVILLE in one pass: a stylized 3D coastal village for the browser

The attached 2×2 grid shows four stills from Danny Postma’s VIBEVILLE footage (https://x.com/dannypostma/status/2125521082711244920):
- Top left: Saffron Reach, Daylight. A close-up of the dyers’ workshop.
- Top right: Saffron Reach, Night. A wide view of the village.
- Bottom left: Tern Inlet, Daylight. A close-up of the dock and the traveler.
- Bottom right: Tern Inlet, Daylight. A wide view of the inlet.

All 16 reference frames (1728 px wide) are available at `https://vibeville.ynot.games/remake/refs/<name>.jpg`. Use these names:
saffron_t00, saffron_t03, saffron_t06, saffron_t09, saffron_t12, saffron_t15, saffron_t18, saffron_t21, saffron_t24, tern_t00, tern_t02, tern_t04, tern_t06, tern_t08, tern_t10, tern_t12.
Download them all into `refs/` and study each one before you start.

**You have one pass. There will be no second round of feedback.** Finish the work independently without stopping to ask questions. When you need to make a trade-off, use your judgment and record your reasoning in PROGRESS.md.

## What to build
Build a 3D village you can explore freely in the browser. It needs two scenes, a choice of lighting and a playable character. No game objectives are necessary.

**Interface** (HTML over the canvas)
- Top left: a sunburst next to the widely spaced wordmark `VIBEVILLE`, both in dark forest green.
- Top right: a translucent cream panel with rounded corners and two dropdowns, one for the scene and one for the time of day (Daylight / Dusk / Night).
- Bottom left: the current scene name in large cream serif type with a subtle shadow.
- Bottom right: a small hint reading “Drag to orbit · Scroll to zoom · WASD to walk · H to hide”.
- Press H to hide or restore the entire interface.

**Controls**
- Drag to orbit and scroll to zoom.
- Move the traveler with WASD. Animate their arm swing and stride, and have the camera follow.
- Give the traveler a straw hat, a red scarf and a large backpack. Four geese follow behind.

**Saffron Reach (the dyers’ village)**
- A hilltop windmill with turning red sails.
- A dark blue timber house on stilts, with a sun emblem on the wall and arched windows.
- Several red-tiled houses with smoking chimneys.
- Red, yellow and blue lengths of dyed fabric hanging on a line.
- Three dye vats beneath a market pavilion, filled with yellow, red and blue dye respectively.
- A tall tower wrapped in a spiral of colorful fabric, with a drying rack nearby.
- A stone arch bridge leading to stone steps up the hill.
- Wheat fields, vegetable plots, sheep and geese.
- A striped awning over the dock and a small sailboat moored alongside.
- Street lamps, barrels, a handcart, baskets of oranges and clay pots.
- A huge pale gray rock arch in the distance, in the upper left of the view.

**Tern Inlet**
- A bend in the river with a sandy beach.
- A dock with a striped awning and a moored sailboat.
- A blue stilt house, a red-tiled cottage, a barn and sheep.
- Lavender, poppies and wildflowers in the grass.
- A distant flock of birds flying in a V formation.

**Night**
- A deep blue palette, a moon and hand-painted clouds in the night sky.
- Warm yellow light in the windows. Use actual point lights for street lamps and lanterns.
- Narrow, broken reflections of lights on the water.
- Moonlight catching the edges of buildings and trees.

**Ambient animation**: turn the windmill sails, send smoke up the chimneys and birds across the sky, rock the boat gently, move the water, sway the grass and fabric in the wind, and give the sheep and geese idle animations.

## Art direction (where the look can go wrong)
1. **The brushwork gives the village its character.** Use faceted low-poly geometry with hand-painted gouache strokes on every surface. Make short, directional strokes visible on grass, tree crowns, mountains, rocks, water and roofs. Vary both temperature and value within each patch of color. Layer original brush textures using world-space coordinates or triplanar mapping, letting them affect both the color and the transition between light and shadow. Avoid flat low-poly fills and conventional toon shading.
2. **Trees.** Build the crowns of orange autumn broadleaf trees from clusters of painted leaves. Use plenty of dark green, tapering cypresses and just a few umbrella pines.
3. **Clouds.** Build fluffy cartoon cumulus clouds with volume, bright sunlit tops and blue-gray undersides. Avoid flat, jagged bands.
4. **Mountains and rocks.** Combine low-poly facets with brush marks that follow the rock strata. Use atmospheric perspective on distant mountains.
5. **Color.** Keep colors saturated and clear. Keep the middle distance from looking gray or washed out, and use fog and atmospheric perspective sparingly. Check the result numerically: calculate average saturation and brightness for the reference frames and your screenshots, and bring them within a few percentage points of each other.
6. **Water.** Use turquoise water with white painted ripples, a line of foam at the shore and visible reflections of houses and boats.

## Technical requirements
- Use TypeScript, Vite and Three.js (WebGL2), with three as the sole runtime dependency.
- Make every asset yourself. Generate geometry in code and textures procedurally, or use image generation for original textures. Do not download third-party models or textures.
- Target a steady 60 fps in Chrome at 1080p on an M2 Pro or equivalent GPU. Stay under one million triangles and instance repeated objects.
- **Water reflections can exhaust the GPU:**
  - Render only major objects such as tree crowns, buildings, boats and characters into the reflection. Use a sparse terrain mesh and skip individual flowers, grass and paving stones.
  - Do not switch render targets partway through drawing the main scene into a multisampled target.
  - Update reflections and shadows on different frames.
  - Keep at most two frames queued on the GPU.

  These issues caused GPU timeouts and resets in an earlier build.
- Prevent resource leaks when switching scenes or lighting. Dispose of render targets, textures and geometry when they are no longer needed.
- Run the dev server with `--host 0.0.0.0 --port 5288`.

## Verification (set this up before working on the art)
1. Expose a debugging interface at `window.__VIBEVILLE__` that can:
   - Switch scenes and lighting, and select camera presets.
   - Report frame times, draw calls, triangle counts, `renderer.info.memory` and whether the WebGL context has been lost.
2. Match each reference frame with a camera preset that reproduces its viewpoint.
3. `pnpm shots`: use Playwright (`channel: 'chrome'`) to capture every preset. Use ffmpeg to place each capture beside its reference frame in `shots/compare_*.jpg`. Fail the script if the draw call count is zero or the context is lost.
4. `pnpm shots --perf`: measure frame rates across all presets in a single page session. `pnpm shots --soak`: switch scenes and lighting 30 times in succession and verify that geometry and texture counts do not grow.
5. Use `WEBGL_debug_renderer_info` to confirm that rendering runs on a real GPU. If the sandbox only offers SwiftShader, explicitly write “Performance unverified” in PROGRESS.md. Never draw performance conclusions from software-rendered frame rates.
6. For each scene, do at least three passes: capture screenshots, inspect the comparisons, list the discrepancies and revise the scene.

## Milestones (commit and update PROGRESS.md after each one)
- M0 — Style study. Write STYLE.md with the palette (hex values), materials, brushwork, lighting and an inventory for each scene.
- M1 — Foundation. Build the interface, camera, debug API, screenshot tools and performance scripts.
- M2 — Tern Inlet. Start with this simpler scene. Include the traveler, the geese and all three lighting settings: Daylight, Dusk and Night.
- M3 — Saffron Reach. Include every landmark and all three lighting settings: Daylight, Dusk and Night.
- M4 — Polish. Refine brushwork, clouds, reflections, night lighting, ambient animation and color matching. Run performance and soak tests, and finish the README.

## Delivery
Finish with a summary in English covering:
- What you built and how to run it.
- Where to find the comparison images.
- A table of measured performance, including the renderer used.
- Where the result still differs from the reference frames.

</details>
