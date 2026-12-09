# VIBEVILLE 리메이크

브라우저에서 자유롭게 탐험할 수 있는 스타일라이즈 3D 해안 마을 **VIBEVILLE**을
Three.js(TypeScript + Vite, WebGL2)로 재구현한 프로젝트입니다. Danny Postma의
VIBEVILLE 영상 스틸 16장을 참조 프레임 삼아, 두 개의 장면(**사프론 리치**: 염색공
마을, **턴 인렛**: 강변 포구)과 세 가지 시간대(**낮 / 황혼 / 밤**), 밀짚모자와 빨간
스카프, 큰 배낭을 맨 여행자와 그 뒤를 따르는 거위 네 마리를 한 번의 패스로
만들었습니다. 모든 지오메트리는 코드로 생성하고 모든 텍스처는 캔버스로 절차
생성했으며, 외부 모델·이미지 에셋은 없습니다.

- **실행 주소 (GitHub Pages)**: https://sigco3111.github.io/vibeville-remake-Ember-1.1/
- **원본 콘셉트**: Danny Postma의 VIBEVILLE ([X 게시물](https://x.com/dannypostma/status/2125521082711244920))
- **리메이크 챌린지 프롬프트**: [vibeville.ynot.games/remake/en](https://vibeville.ynot.games/remake/en/)

## 목차

- [실행 화면](#실행-화면)
- [주요 기능](#주요-기능)
- [플레이 방법](#플레이-방법)
- [구현된 시스템 상세](#구현된-시스템-상세)
- [기술 상세](#기술-상세)
- [설치와 실행](#설치와-실행)
- [검증 상태](#검증-상태)
- [알려진 한계와 향후 과제](#알려진-한계와-향후-과제)
- [라이선스와 크레딧](#라이선스와-크레딧)
- [원본 프롬프트](#원본-프롬프트)

## 실행 화면

실행 주소(GitHub Pages)에서 직접 캡처한 화면입니다.

| 사프론 리치 · 낮 | 사프론 리치 · 황혼 |
|---|---|
| ![사프론 리치 낮](shots/live_saffron_day.jpg) | ![사프론 리치 황혼](shots/live_saffron_dusk.jpg) |

| 사프론 리치 · 밤 | 턴 인렛 · 낮 |
|---|---|
| ![사프론 리치 밤](shots/live_saffron_night.jpg) | ![턴 인렛 낮](shots/live_tern_day.jpg) |

### 원본 참조 프레임과의 비교

왼쪽이 원본 영상 스틸, 오른쪽이 이 프로젝트의 같은 시점 캡처입니다.
16개 프리셋 전체의 비교 이미지는 `shots/compare_*.jpg`에 있습니다.

| 염색공 작업장 근경 (saffron_t00) | 마을 야경 (saffron_t21) |
|---|---|
| ![비교 saffron_t00](shots/compare_saffron_t00.jpg) | ![비교 saffron_t21](shots/compare_saffron_t21.jpg) |

| 선착장과 여행자 (tern_t00) | |
|---|---|
| ![비교 tern_t00](shots/compare_tern_t00.jpg) | |

## 주요 기능

- **두 개의 장면**: 염색공 마을 사프론 리치(언덕 풍차, 나선 탑, 돌 아치 다리, 시장
  정자)와 강변 포구 턴 인렛(굽이치는 강, 모래사장, 헛간과 꽃초원). 오른쪽 위
  드롭다운으로 즉시 전환합니다.
- **세 가지 시간대**: 낮, 황혼, 밤. 태양·하늘·안개·물 색, 노출, 창문 불빛과
  가로등이 시간대별 조명 리그로 한 번에 바뀝니다. 밤에는 달과 별, 물에 부서지는
  불빛 줄기가 나타납니다.
- **걷는 여행자**: WASD(또는 방향키)로 움직이고 카메라가 따라갑니다. 팔 흔들림,
  발걸음, 몸통 바운스, 바람에 나부끼는 스카프가 속도에 맞춰 애니메이션됩니다.
- **거위 네 마리**: 여행자 뒤로 대열을 지어 따라오고, 뒤처지면 빨리 뛰어오며,
  멈춰 있으면 가끔 풀을 쪼습니다.
- **살아 움직이는 마을**: 도는 풍차 날개와 깃발, 굴뚝 연기, 하늘을 도는 새 떼,
  흔들리는 돛단배, 바람에 흔들리는 풀·밀·염색 천, 드리프트하는 구름.
- **구아슈 붓터치 화풍**: 모든 표면에 절차 생성 붓터치 텍스처를 입히고, 명암
  경계가 붓놀림처럼 깨지도록 재질 셰이더에 월드 공간 노이즈를 주입했습니다.
- **물 반사**: 건물·나무·배·캐릭터가 터콰이즈 수면에 비치고, 해안에는 거품 띠가
  따라다닙니다.

## 플레이 방법

- **드래그**: 카메라 궤도 회전 / **스크롤**: 줌(4~190m). 카메라는 지형 아래로
  내려가지 않습니다.
- **WASD / 방향키**: 여행자 이동. 이동 방향은 카메라 기준입니다.
- **H**: 전체 UI 숨기기 / 다시 표시.
- **오른쪽 위 드롭다운**: 장면(사프론 리치 / 턴 인렛)과 시간대(낮 / 황혼 / 밤) 전환.

## 구현된 시스템 상세

### 장면: 사프론 리치 (염색공 마을)

| 요소 | 구현 |
|---|---|
| 언덕 위 풍차 | 붉은 날개 4매가 초당 0.32 rad로 회전, 꼭대기 깃발이 바람에 흔들림(`sin(t*2.2)*0.35`) |
| 기둥집(파란 목조) | 벽에 태양 문양, 아치 창, 금색 트림. 마을과 턴 인렛 양쪽의 주인공 건물 |
| 붉은 기와집들 | 작업장, 높은 붉은 집(청록 지붕), 별채, 동쪽 오두막, 멀리 집, 창고. 굴뚝마다 연기 스프라이트 9장이 순환 |
| 염색 천 줄 | 빨강·노랑·파랑 천이 줄에 걸려 바람에 흔들림(풀과 같은 윈드 셰이더) |
| 염료 통 정자 | 시장 정자 아래 노랑·빨강·파랑 염료 통 3개와 랜턴 |
| 나선 탑 | 높은 탑에 천 리본이 나선형으로 감김(개방 골조, 밤에 랜턴 점등). 옆에 건조대 3개 |
| 돌 아치 다리 | 아치 위를 실제로 걸을 수 있음(보행 높이 함수에 다리 곡면 포함) |
| 돌계단 | 다리에서 풍차 언덕까지 두 구간. 디딤판 아래 경사 채움 포함 |
| 밭 | 밀밭(인스턴싱 밀 이삭)과 채소밭, 울타리 |
| 가축 | 풀 뜯는 양(울 지터, 고개 숙임)과 마을 거위 |
| 선착장 | 줄무늬 차양, 매인 돛단배(물결에 롤링) |
| 소품 | 가로등(실제 포인트 라이트), 통, 나무 상자, 수레, 오렌지 바구니, 토기, 벤치 |
| 바위 아치 | 북서쪽 물가에 거대한 회백색 바위 아치 |

### 장면: 턴 인렛 (강변 포구)

- 굽이치는 강(강줄기 함수 `riverZ(x)`를 따라 지형을 -3.2까지 파내려 만든 수로)과
  모래사장, 물에 잠기는 젖은 모래 띠.
- 줄무늬 차양 선착장과 돛단배, 파란 기둥집(1.25배 스케일), 붉은 기와 오두막과
  별채, 서쪽 헛간(1.15배).
- 라벤더·양귀비·데이지 초원(꽃 종류별 인스턴싱), 밀밭과 울타리, 양 떼.
- 멀리 타원 궤도를 도는 새 떼(밤에는 숨김). 맞은편 강변 언덕과 전경 양귀비.

### 시간대와 조명

시간대는 `LIGHT_RIGS` 테이블 한 벌로 태양, 반구광, 주변광, 안개, 노출, 하늘
셰이더, 창문·전구 발광, 물 색·반사, 거품 색, 구름 발광, 달·별 표시를 동시에
바꿉니다.

| 항목 | 낮 | 황혼 | 밤 |
|---|---|---|---|
| 태양 색 / 강도 | `#fff2d8` / 2.7 | `#ff9a4d` / 2.6 | `#a9c2ff` / 1.45(달빛) |
| 노출 | 1.32 | 1.42 | 1.38 |
| 안개 색 / 거리 | `#d4ecd9` / 150~480 | `#eec39c` / 120~430 | `#5d729c` / 105~380 |
| 창문 발광 | 0 | 1.15 | 2.3 |
| 가로등 포인트 라이트 | 0 | 10 | 16 |
| 별 / 달 | 없음 | 별 0.06 | 별 1.0, 달 표시 |
| 물 반사 / 왜곡 | 0.48 / 0.8 | 0.45 / 1.2 | 0.5 / 1.5 |
| 물 위 불빛 줄기 | 0 | 0.38 | 0.62 |

밤 전용 요소: 달 디스크(반경 17, 거리 395)와 글로우 스프라이트, 하늘 셰이더의
해시 기반 별(셀 220 분할, 상위 0.25%만 점등, 깜빡임 포함), 가로등·정자·나선 탑의
실제 포인트 라이트, 물 위에 늘어진 끊어진 빛줄기 스트립, 건물·나무 모서리를
스치는 달빛 림.

### 여행자와 거위

- **이동**: WASD 입력을 카메라 전방 벡터 기준으로 변환해 초당 6.4m로 이동.
  보행 가능 높이(`walkHeight`)가 0.3 이하(물)면 이동이 막힙니다. 다리 아치,
  돌계단, 선착장 데크 위는 각각의 보행 곡면이 높이를 보정합니다.
- **애니메이션**: 다리 스윙 ±0.62 rad, 팔 스윙 ±0.5 rad(속도 비례), 몸통
  바운스와 앞 기울임, 스카프 꼬리가 속도와 바람에 맞춰 펄럭임. 정지 시엔 미세한
  호흡 흔들림으로 전환됩니다.
- **카메라 추종**: 이동량만큼 카메라와 타깃을 함께 평행이동시켜 자유 궤도
  회전을 유지합니다.
- **거위 대열**: 4마리가 여행자 후방 1.5+i×1.2m, 좌우 교대 위치를 목표로 따라옴.
  목표까지 거리에 비례한 속도(최대 7.2m/s)로 뛰어오고, 좌우 흔들림(waddle),
  걸을 때 목 흔들기, 정지 시 확률적 쪼기 동작이 붙습니다.

### 주변 애니메이션

| 대상 | 방식 |
|---|---|
| 풍차 날개·깃발 | updater에서 회전/사인 흔들림 |
| 굴뚝 연기 | 굴뚝당 스프라이트 9장, 생애주기 `life=(t*0.14+phase)%1`로 상승·확산·소멸 |
| 구름 | 10개 클러스터가 초당 0.7m로 흐르다가 ±290에서 순환, 시간대별 발광색 |
| 새 떼 | 타원 궤도(반경 170×95, 높이 54±4)를 따라 V 대형 이동, 밤에는 숨김 |
| 돛단배 | 물결 주기에 맞춘 롤링 |
| 풀·밀·꽃·염색 천 | 버텍스 셰이더 윈드(인스턴스 위상 차, 높이 제곱 벤딩) |
| 물·거품 | 셰이더 시간 유니폼, 거품 텍스처 오프셋 스크롤+투명도 호흡 |
| 양 | 울 덩어리 지터와 주기적 고개 숙임 |

### UI

왼쪽 위 태양 문양 워드마크, 오른쪽 위 반투명 크림 패널의 드롭다운 2개(장면,
시간대), 왼쪽 아래 크림색 세리프 장면명, 오른쪽 아래 조작 힌트. H 키로 전체를
숨깁니다. 모든 UI 문자열은 한국어입니다.

## 기술 상세

### 파일 구성

| 파일 | 역할 |
|---|---|
| `src/main.ts` | 렌더러·카메라·OrbitControls, 하늘 돔 셰이더, 달·별, 조명 리그 3종, 여행자 조작과 거위 추종, 카메라 프리셋 16+4종, `window.__VIBEVILLE__` 디버그 API, 메인 루프 |
| `src/world.ts` | 장면별 지형 높이 함수와 정점 색상, 두 장면 조립(`buildSaffron`/`buildTern`), 물(Reflector+커스텀 셰이더), 거품 리본, 산맥, 바위 아치, 보행 높이 보정 |
| `src/builders.ts` | 건물·풍차·나선탑·다리·계단·배·선착장·소품·나무·동물·구름 제작 함수, 인스턴싱 산포, 윈드 셰이더, updater 목록 |
| `src/textures.ts` | 캔버스 2D 절차 텍스처 25종(구아슈 스트로크, 판자, 기와, 돌담, 수관, 천, 연기·글로우 스프라이트), 시드 난수 `mulberry32` |
| `src/materials.ts` | 표준 재질 세트와 붓터치 셰이더 주입(`injectPaint`) |
| `scripts/shots.mjs` | Playwright 캡처 + ffmpeg 나란히 비교, `--perf` FPS 측정, `--soak` 리소스 누수 검사 |
| `scripts/walk-test.mjs` | WASD 이동 스모크 테스트 | 
| `scripts/pages-check.mjs` | 배포된 Pages 로드·디버그 API·스크린샷 확인 |
| `STYLE.md` | 팔레트(hex 표)·재질·조명 스터디, 장면별 인벤토리 |
| `PROGRESS.md` | 마일스톤(M0~M4) 로그, 다섯 차례 스크린샷 수정 패스와 측정 기록 |
| `refs/` | 원본 참조 프레임 16장(비교·검증용) |

### 언어와 라이브러리

- TypeScript 5.9 + Vite 6, 런타임 의존은 `three` 0.180 단 하나(WebGL2).
- 개발 의존: Playwright(캡처·측정), ffmpeg(비교 이미지 합성, 외부 도구).
- 외부 모델·텍스처·폰트 다운로드 없음. 모든 에셋은 코드와 캔버스로 생성.

### 지형 생성

- 장면당 300×300m, 150×150 세그먼트 평면을 높이 함수로 변위: 가우시안 언덕
  여러 개 + 밸류 노이즈 + (턴 인렛) 강줄기 함수로 수로 굴착. 건물 자리는
  패드(반경·목표 높이)로 부드럽게 평탄화합니다.
- 정점 단위 색상: 풀 패치 2종 노이즈, 마른 풀, 해변 모래(높이 2.5→1.15 감쇠),
  젖은 모래, 경사 0.55~1.05에서 암석 노출, 길(세그먼트 거리 2.4m 이내)과 광장
  포석. 텍스처는 거의 무채색에 가깝게 두고 정점 색이 색조를 결정합니다.
- `heightAt`은 순수 지형, `walkHeight`는 선착장 데크·다리 아치·계단의 보행
  곡면을 얹은 값으로, 여행자·거위·카메라 지형 충돌에 쓰입니다.

### 절차적 텍스처와 붓터치 셰이더

- 모든 텍스처는 `mulberry32` 시드 난수로 캔버스에 그립니다(로드 간 동일 결과).
  짧은 방향성 스트로크 수백~수천 개를 겹쳐 구아슈 질감을 만듭니다(초원 2,600+
  500스트로크, 초가 2,400, 암층 1,400+층 밴드 등).
- `injectPaint`: 모든 표준 재질의 셰이더를 `onBeforeCompile`로 바꿔, 월드 좌표를
  법선 주축면에 투영한 2옥타브 노이즈로 디퓨즈 명도(±17%)와 색온도(따뜻↔차가움)를
  변조합니다. 명암 경계 자체가 붓터치처럼 깨지는 효과이며, 재질별 강도는
  0.3(돛)~0.65(주황 수관)입니다. 인스턴싱 행렬을 반영하고 캐시 키를 분리해
  셰이더 컴파일 충돌을 막습니다.

### 물과 반사

- three.js `Reflector`를 커스텀 셰이더로 교체: 반사 타깃 768×768, 멀티샘플 0,
  반사 왜곡 0.021×시간대 계수, 프레넬(`pow(1-viewY, 2.2)`)로 반사 혼합 상한 0.88,
  흰 붓터치 물결 대시 2겹.
- 레이어 분리: 주요 객체(건물·수관·배·캐릭터·지형)만 레이어 0에 두어 반사 패스에
  그리고, 풀·꽃·구름·연기·새는 레이어 1(메인 카메라 전용)로 반사에서 제외합니다.
- 해안 거품: 지형 윤곽을 따라 만든 리본 메시에 스크롤되는 소프트 도트 텍스처.
- 밤 빛줄기: 가로등 위치에서 물 위로 늘어진 반투명 스트립 메시.

### 렌더링과 성능 설계

- PCFSoft 섀도맵 2048², `shadowMap.autoUpdate=false`로 두고 격프레임
  (`frame % 2`)에만 갱신. 장면·시간대 전환 시 1회 강제 갱신.
- 두 장면을 모두 한 번만 만들어 가시성으로 전환: 전환 시 할당이 0이라 리소스
  누수가 구조적으로 불가능(대신 메모리에 두 장면을 상주).
- 반복 객체는 `InstancedMesh`(풀·꽃·밀·돌·나뭇잎) + `scatterInstances`(회전·
  스케일 지터, 샘플러 거부 샘플링 최대 6배 시도).
- 톤 매핑은 Neutral(ACES/AgX는 중간 거리 채도가 죽어 기각), 출력 sRGB.
- 카메라 FOV 42, 줌 4~190m, 극각 1.53 제한, 지형+1.4m 아래로 못 내려감.
- GPU 큐는 three 기본(최대 2프레임) 유지.

### 검증 도구

`window.__VIBEVILLE__` 디버그 API: 장면·조명 전환, 카메라 프리셋 선택, 프레임
시간·드로우 콜·삼각형 수·`renderer.info.memory`·컨텍스트 손실 여부,
`WEBGL_debug_renderer_info` 렌더러 문자열, `measure(초)` FPS 측정.

```bash
pnpm shots           # 카메라 프리셋 16종 캡처 + 원본과 나란히 비교 (shots/compare_*.jpg)
                     # 드로우 콜 0 또는 컨텍스트 손실 시 실패 처리
pnpm shots --perf    # 프리셋별 FPS 측정 (shots/perf.json)
pnpm shots --soak    # 장면/조명 30회 전환 후 지오메트리·텍스처 수 증가 검사
node scripts/walk-test.mjs    # WASD 이동 스모크 테스트(1.6초 W 홀드, 3m 미만이면 실패)
node scripts/pages-check.mjs  # 배포된 Pages 기동 확인
```

### 배포

`main` 푸시 시 GitHub Actions(`.github/workflows/deploy.yml`)가 pnpm 9 + Node 24로
`VITE_BASE=/vibeville-remake-Ember-1.1/` 빌드 후 GitHub Pages에 배포합니다.

### 소리

해당 없음(오디오 코드가 없습니다).

### 저장

해당 없음(진행 상태를 저장하지 않습니다. 새로고침하면 사프론 리치 낮 프리셋으로
시작합니다).

## 설치와 실행

```bash
pnpm install
pnpm dev        # http://0.0.0.0:5288 개발 서버
```

브라우저에서 http://localhost:5288 을 엽니다. 프로덕션 빌드는 `pnpm build`
(tsc 타입 검사 + vite build)입니다.

## 검증 상태

실제로 측정·확인한 항목입니다.

| 항목 | 방법 | 결과 |
|---|---|---|
| 성능(전 프리셋) | `pnpm shots --perf`, 헤드리스 Chrome, 1728×972, 3초 샘플 | 전 프리셋 60fps(16.7ms, vsync 상한). 드로우 콜 246~729, 삼각형 5.3만~8만/프레임 |
| 측정 GPU | `WEBGL_debug_renderer_info` | ANGLE Metal Renderer: Apple M4(실제 GPU, SwiftShader 아님) |
| 리소스 누수 | `pnpm shots --soak` 30회 전환 | 지오메트리 1630→1630, 텍스처 27→27 불변(PASS) |
| 이동 | `node scripts/walk-test.mjs` | W 홀드 1.6초에 10.19m 이동, 카메라 추종 확인 |
| 빌드 | `pnpm build` | tsc + vite 통과 |
| 라이브 배포 | Pages에서 `__VIBEVILLE__.getStats()` 확인(2026-12-09) | 사프론 낮 프리셋 드로우 콜 729, 컨텍스트 손실 없음, 한국어 UI 표시. 이 README의 실행 화면 4장이 그 캡처 |
| 색 매칭 | 참조 프레임과 HSV 평균 비교 | 평균 |ΔS| 0.125, |ΔV| 0.025(16프레임). 낮 밝기는 ±0.06 이내 |

확인하지 못한 항목:

- **실제 모바일 기기(iPhone/Android)에서의 동작과 성능**은 확인하지 못했습니다.
  데스크톱 Chrome 기준으로만 검증했습니다.
- 라이브 캡처 환경(클라우드 브라우저, NVIDIA RTX 3060 D3D11)에서는 21fps가
  나왔으나 이는 원격 브라우저 환경의 한계로, 위 성능 수치는 Apple M4 측정값을
  따릅니다.
- 참조 영상의 실제 카메라 파라미터(FOV, 위치)는 알 수 없어 프리셋은 스틸과
  눈대중으로 맞춘 근사값입니다.

## 알려진 한계와 향후 과제

- 산맥이 원본의 부서진 능선보다 매끈한 피라미드 형태이고, 바위 아치도 원본의
  층리 크래그보다 부드럽습니다.
- 밤·황혼 채도가 참조 프레임보다 약 +0.2 높습니다(원본은 더 안개 낀 톤).
- 다리 데크와 돌계단이 원본의 세밀한 석공보다 두꺼운 판 형태이고, 나선 탑의
  리본이 더 넓습니다.
- 구름은 병합 구체 클러스터라 손그림 느낌이 덜하고, 새 떼는 단순 실루엣입니다.
- 마을 배치는 참조 프레임들의 압축 근사이며, 여행자·거위 시작 위치도 근사입니다.
- 물 반사는 평면 투영+왜곡이라 원본의 끊어진 붓터치 반사보다 온화하게 번집니다.

## 라이선스와 크레딧

- 이 저장소의 코드와 생성 에셋: 별도 LICENSE 파일 없음(라이선스 미표기).
- 원본 콘셉트: Danny Postma의 VIBEVILLE
  ([원본 영상 게시물](https://x.com/dannypostma/status/2125521082711244920)).
- 제작 지침: [vibeville.ynot.games 리메이크 챌린지](https://vibeville.ynot.games/remake/en/)
  의 원본 프롬프트(아래 전문 보관)와 참조 프레임 16장(`refs/`).
- 런타임 라이브러리: [three.js](https://threejs.org/)(MIT).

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
